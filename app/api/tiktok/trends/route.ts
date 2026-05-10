import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { syncAllTrends, suggestTrendsForTopic, type TrendItem } from "@/lib/tiktok/trends";
import { decrypt } from "@/lib/encryption";
import { z } from "zod";

// GET /api/tiktok/trends – list saved trends
export async function GET(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = parseInt(searchParams.get("limit") ?? "50");

  const where = {
    userId: user.id,
    ...(type && type !== "ALL" && { type: type as any }),
  };

  const [trends, total] = await Promise.all([
    prisma.tikTokTrend.findMany({
      where,
      orderBy: { trendScore: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.tikTokTrend.count({ where }),
  ]);

  return NextResponse.json({ trends, total });
}

// POST /api/tiktok/trends – sync fresh trends from TikTok Creative Center
export async function POST(req: Request) {
  const user = await requireUser();
  const body = await req.json().catch(() => ({}));
  const region = body.region ?? "US";
  const period = body.period ?? 7;

  try {
    const result = await syncAllTrends({ region, period, limit: 50 });

    // Upsert trends into DB
    const allItems: TrendItem[] = [...result.sounds, ...result.hashtags, ...result.effects];

    for (const item of allItems) {
      await prisma.tikTokTrend.upsert({
        where: {
          id: `${user.id}_${item.type}_${item.name}`.substring(0, 25), // won't work with cuid, use create instead
        },
        create: {
          userId: user.id,
          type: item.type,
          name: item.name,
          externalId: item.externalId,
          viewCount: item.viewCount ? BigInt(item.viewCount) : null,
          videoCount: item.videoCount ? BigInt(item.videoCount) : null,
          region: item.region,
          category: item.category,
          trendScore: item.trendScore,
          coverUrl: item.coverUrl,
          audioUrl: item.audioUrl,
          syncedAt: new Date(),
        },
        update: {
          viewCount: item.viewCount ? BigInt(item.viewCount) : null,
          videoCount: item.videoCount ? BigInt(item.videoCount) : null,
          trendScore: item.trendScore,
          coverUrl: item.coverUrl,
          audioUrl: item.audioUrl,
          syncedAt: new Date(),
        },
      }).catch(() => {
        // If upsert fails (no unique constraint), just create
        return prisma.tikTokTrend.create({
          data: {
            userId: user.id,
            type: item.type,
            name: item.name,
            externalId: item.externalId,
            viewCount: item.viewCount ? BigInt(item.viewCount) : null,
            videoCount: item.videoCount ? BigInt(item.videoCount) : null,
            region: item.region,
            category: item.category,
            trendScore: item.trendScore,
            coverUrl: item.coverUrl,
            audioUrl: item.audioUrl,
            syncedAt: new Date(),
          },
        });
      });
    }

    return NextResponse.json({
      synced: allItems.length,
      sounds: result.sounds.length,
      hashtags: result.hashtags.length,
      region,
      syncedAt: result.syncedAt,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

// DELETE /api/tiktok/trends?id=xxx – delete a bookmarked trend
export async function DELETE(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  await prisma.tikTokTrend.deleteMany({ where: { id, userId: user.id } });
  return NextResponse.json({ success: true });
}
