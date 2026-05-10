import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { suggestTrendsForTopic, type TrendItem } from "@/lib/tiktok/trends";
import { z } from "zod";

const schema = z.object({
  topic: z.string().min(3).max(200),
});

export async function POST(req: Request) {
  const user = await requireUser();
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const apiKey = await prisma.apiKey.findFirst({
    where: { userId: user.id, provider: "OPENAI", isActive: true },
  });
  if (!apiKey)
    return NextResponse.json({ error: "OpenAI key required for trend suggestions" }, { status: 400 });

  // Get user's saved trends
  const dbTrends = await prisma.tikTokTrend.findMany({
    where: { userId: user.id },
    orderBy: { trendScore: "desc" },
    take: 50,
  });

  if (!dbTrends.length)
    return NextResponse.json({ error: "No trends synced. Sync TikTok trends first." }, { status: 400 });

  const trends: TrendItem[] = dbTrends.map((t) => ({
    type: t.type as any,
    name: t.name,
    externalId: t.externalId ?? undefined,
    viewCount: t.viewCount ? Number(t.viewCount) : undefined,
    videoCount: t.videoCount ? Number(t.videoCount) : undefined,
    region: t.region,
    category: t.category ?? undefined,
    trendScore: t.trendScore ?? 0,
    coverUrl: t.coverUrl ?? undefined,
    audioUrl: t.audioUrl ?? undefined,
  }));

  try {
    const result = await suggestTrendsForTopic(
      parsed.data.topic,
      trends,
      decrypt(apiKey.encryptedKey)
    );
    return NextResponse.json({ suggestions: result });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
