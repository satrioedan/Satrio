import { Header } from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CostTrackerClient } from "./cost-tracker-client";
import { subDays, startOfDay, startOfMonth, endOfMonth, subMonths } from "date-fns";

export const dynamic = "force-dynamic";

export default async function CostsPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const now = new Date();
  const dateFrom = subDays(now, 30);

  const allEntries = await prisma.costEntry.findMany({
    where: { userId: user.id, createdAt: { gte: dateFrom } },
    orderBy: { createdAt: "desc" },
  });

  // Compute summary server-side
  let totalCost = 0;
  let totalTokens = 0;
  const byProvider: Record<string, { cost: number; tokens: number; count: number }> = {};
  const byService: Record<string, { cost: number; count: number }> = {};
  const dailyMap: Record<string, number> = {};

  for (const entry of allEntries) {
    totalCost += entry.costUsd;
    totalTokens += entry.tokens ?? 0;

    if (!byProvider[entry.provider]) byProvider[entry.provider] = { cost: 0, tokens: 0, count: 0 };
    byProvider[entry.provider].cost += entry.costUsd;
    byProvider[entry.provider].tokens += entry.tokens ?? 0;
    byProvider[entry.provider].count += 1;

    if (!byService[entry.service]) byService[entry.service] = { cost: 0, count: 0 };
    byService[entry.service].cost += entry.costUsd;
    byService[entry.service].count += 1;

    const day = startOfDay(entry.createdAt).toISOString().split("T")[0];
    dailyMap[day] = (dailyMap[day] ?? 0) + entry.costUsd;
  }

  const dailyCosts = Object.entries(dailyMap)
    .map(([date, cost]) => ({ date, cost }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const thisMonthStart = startOfMonth(now);
  const thisMonthEnd = endOfMonth(now);
  const lastMonthStart = startOfMonth(subMonths(now, 1));
  const lastMonthEnd = endOfMonth(subMonths(now, 1));

  const [thisMonthAgg, lastMonthAgg] = await Promise.all([
    prisma.costEntry.aggregate({
      where: { userId: user.id, createdAt: { gte: thisMonthStart, lte: thisMonthEnd } },
      _sum: { costUsd: true },
    }),
    prisma.costEntry.aggregate({
      where: { userId: user.id, createdAt: { gte: lastMonthStart, lte: lastMonthEnd } },
      _sum: { costUsd: true },
    }),
  ]);

  const summary = {
    totalCost,
    totalTokens,
    byProvider,
    byService,
    dailyCosts,
    thisMonth: thisMonthAgg._sum.costUsd ?? 0,
    lastMonth: lastMonthAgg._sum.costUsd ?? 0,
  };

  return (
    <div>
      <Header
        title="Cost Tracker"
        description="Monitor your AI usage costs across all providers"
      />
      <div className="p-6">
        <CostTrackerClient
          initialEntries={allEntries.map((e) => ({
            id: e.id,
            provider: e.provider as any,
            service: e.service,
            model: e.model,
            tokens: e.tokens,
            costUsd: e.costUsd,
            createdAt: e.createdAt.toISOString(),
          }))}
          initialSummary={summary}
        />
      </div>
    </div>
  );
}
