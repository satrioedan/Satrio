import { Header }              from "@/components/layout/header";
import { getOrCreateUser }     from "@/lib/auth";
import { prisma }              from "@/lib/prisma";
import { MonetizationClient }  from "./monetization-client";
import { subDays, format }     from "date-fns";

export const dynamic = "force-dynamic";

export default async function MonetizationPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const dateFrom = subDays(new Date(), 30);

  const [sources, entries, aggregates] = await Promise.all([
    prisma.monetizationSource.findMany({
      where:   { userId: user.id },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { entries: true } } },
    }),
    prisma.monetizationEntry.findMany({
      where:   { userId: user.id, date: { gte: dateFrom } },
      orderBy: { date: "desc" },
      take:    100,
      include: { source: { select: { name: true, type: true, platform: true } } },
    }),
    prisma.monetizationEntry.aggregate({
      where: { userId: user.id, date: { gte: dateFrom } },
      _sum:  { amountUsd: true, clicks: true },
      _avg:  { cpm: true, ctr: true },
    }),
  ]);

  // Revenue chart
  const allEntries = await prisma.monetizationEntry.findMany({
    where:  { userId: user.id, date: { gte: dateFrom } },
    select: { date: true, amountUsd: true, source: { select: { type: true } } },
  });
  const dailyMap: Record<string, number> = {};
  for (const e of allEntries) {
    const day = format(new Date(e.date), "yyyy-MM-dd");
    dailyMap[day] = (dailyMap[day] ?? 0) + e.amountUsd;
  }
  const revenueChart = Object.entries(dailyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, revenue]) => ({ date, revenue }));

  const byType: Record<string, number> = {};
  for (const e of allEntries) {
    byType[e.source.type] = (byType[e.source.type] ?? 0) + e.amountUsd;
  }

  // Monthly trend
  const snapshots = await prisma.revenueSnapshot.findMany({
    where:   { userId: user.id },
    orderBy: { period: "desc" },
    take:    12,
  });

  return (
    <div>
      <Header title="Monetization Tracker" description="Track YouTube AdSense, TikTok fund, affiliate revenue and brand deals" />
      <div className="p-6">
        <MonetizationClient
          initialSources={sources.map((s) => ({
            id:        s.id, type: s.type as any, name: s.name, platform: s.platform,
            accountId: s.accountId, currency: s.currency, isActive: s.isActive,
            notes:     s.notes, createdAt: s.createdAt.toISOString(), _count: s._count,
          }))}
          initialEntries={entries.map((e) => ({
            id:           e.id, sourceId: e.sourceId, date: e.date.toISOString(),
            amount:       e.amount, currency: e.currency, amountUsd: e.amountUsd,
            views:        e.views ? Number(e.views) : null, clicks: e.clicks,
            cpm:          e.cpm, ctr: e.ctr, platform: e.platform,
            contentTitle: e.contentTitle, notes: e.notes,
            createdAt:    e.createdAt.toISOString(),
            source:       e.source as any,
          }))}
          aggregates={{
            totalRevenue: aggregates._sum.amountUsd ?? 0,
            totalViews:   0,
            totalClicks:  aggregates._sum.clicks ?? 0,
            avgCpm:       aggregates._avg.cpm ?? 0,
            avgCtr:       aggregates._avg.ctr ?? 0,
          }}
          revenueChart={revenueChart}
          byType={byType}
          snapshots={snapshots.map((s) => ({
            period:       s.period,
            totalRevenue: s.totalRevenue,
          }))}
        />
      </div>
    </div>
  );
}
