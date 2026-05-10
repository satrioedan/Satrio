import { NextResponse } from "next/server";
import { requireUser }  from "@/lib/auth";
import { prisma }       from "@/lib/prisma";
import { z }            from "zod";
import { subDays, format, startOfMonth } from "date-fns";

const schema = z.object({
  sourceId:     z.string(),
  date:         z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  amount:       z.number().min(0),
  currency:     z.string().default("USD"),
  amountUsd:    z.number().min(0),
  views:        z.number().int().optional(),
  clicks:       z.number().int().optional(),
  cpm:          z.number().optional(),
  ctr:          z.number().optional(),
  platform:     z.string().optional(),
  contentId:    z.string().optional(),
  contentTitle: z.string().optional(),
  notes:        z.string().optional(),
});

export async function GET(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const sourceId = searchParams.get("sourceId");
  const range    = searchParams.get("range") ?? "30d";
  const page     = parseInt(searchParams.get("page") ?? "1");
  const limit    = parseInt(searchParams.get("limit") ?? "50");

  const dateFrom = range === "7d"  ? subDays(new Date(), 7)
                 : range === "90d" ? subDays(new Date(), 90)
                 : range === "365d"? subDays(new Date(), 365)
                 : subDays(new Date(), 30);

  const where = {
    userId: user.id,
    date:   { gte: dateFrom },
    ...(sourceId && { sourceId }),
  };

  const [entries, total, aggregates] = await Promise.all([
    prisma.monetizationEntry.findMany({
      where,
      orderBy: { date: "desc" },
      skip:    (page - 1) * limit,
      take:    limit,
      include: { source: { select: { name: true, type: true, platform: true } } },
    }),
    prisma.monetizationEntry.count({ where }),
    prisma.monetizationEntry.aggregate({
      where,
      _sum:  { amountUsd: true, views: true, clicks: true },
      _avg:  { cpm: true, ctr: true },
    }),
  ]);

  // Daily revenue chart
  const allEntries = await prisma.monetizationEntry.findMany({
    where,
    select: { date: true, amountUsd: true, platform: true, source: { select: { type: true } } },
  });

  const dailyMap: Record<string, number> = {};
  for (const e of allEntries) {
    const day = format(new Date(e.date), "yyyy-MM-dd");
    dailyMap[day] = (dailyMap[day] ?? 0) + e.amountUsd;
  }
  const revenueChart = Object.entries(dailyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, revenue]) => ({ date, revenue }));

  // By type breakdown
  const byType: Record<string, number> = {};
  for (const e of allEntries) {
    const t = e.source.type;
    byType[t] = (byType[t] ?? 0) + e.amountUsd;
  }

  // By platform breakdown
  const byPlatform: Record<string, number> = {};
  for (const e of allEntries) {
    const p = e.platform ?? e.source.type;
    byPlatform[p] = (byPlatform[p] ?? 0) + e.amountUsd;
  }

  return NextResponse.json({
    entries,
    total,
    page,
    limit,
    aggregates: {
      totalRevenue: aggregates._sum.amountUsd ?? 0,
      totalViews:   Number(aggregates._sum.views ?? 0),
      totalClicks:  aggregates._sum.clicks ?? 0,
      avgCpm:       aggregates._avg.cpm ?? 0,
      avgCtr:       aggregates._avg.ctr ?? 0,
    },
    revenueChart,
    byType,
    byPlatform,
  });
}

export async function POST(req: Request) {
  const user   = await requireUser();
  const body   = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  // Verify source belongs to user
  const source = await prisma.monetizationSource.findFirst({ where: { id: parsed.data.sourceId, userId: user.id } });
  if (!source) return NextResponse.json({ error: "Source not found" }, { status: 404 });

  const entry = await prisma.monetizationEntry.create({
    data: {
      userId: user.id,
      ...parsed.data,
      date: new Date(parsed.data.date),
      views: parsed.data.views ? BigInt(parsed.data.views) : null,
    },
    include: { source: { select: { name: true, type: true } } },
  });

  // Upsert revenue snapshot
  const period = format(new Date(parsed.data.date), "yyyy-MM");
  await prisma.revenueSnapshot.upsert({
    where:  { userId_period: { userId: user.id, period } },
    create: { userId: user.id, period, totalRevenue: parsed.data.amountUsd },
    update: { totalRevenue: { increment: parsed.data.amountUsd } },
  });

  return NextResponse.json({ entry }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const entry = await prisma.monetizationEntry.findFirst({ where: { id, userId: user.id } });
  if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.monetizationEntry.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
