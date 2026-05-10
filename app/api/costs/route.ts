import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { subDays, startOfDay, startOfMonth, endOfMonth, subMonths } from "date-fns";

export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const range = searchParams.get("range") ?? "30d";
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = parseInt(searchParams.get("limit") ?? "50");

  // Calculate date range
  let dateFrom: Date;
  const now = new Date();

  switch (range) {
    case "7d":
      dateFrom = subDays(now, 7);
      break;
    case "30d":
      dateFrom = subDays(now, 30);
      break;
    case "90d":
      dateFrom = subDays(now, 90);
      break;
    case "all":
      dateFrom = new Date("2020-01-01");
      break;
    default:
      dateFrom = subDays(now, 30);
  }

  // Fetch entries in range
  const entries = await prisma.costEntry.findMany({
    where: {
      userId: user.id,
      createdAt: { gte: dateFrom },
    },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * limit,
    take: limit,
  });

  const allEntries = await prisma.costEntry.findMany({
    where: {
      userId: user.id,
      createdAt: { gte: dateFrom },
    },
    orderBy: { createdAt: "desc" },
  });

  // Compute summary
  let totalCost = 0;
  let totalTokens = 0;
  const byProvider: Record<string, { cost: number; tokens: number; count: number }> = {};
  const byService: Record<string, { cost: number; count: number }> = {};
  const dailyMap: Record<string, number> = {};

  for (const entry of allEntries) {
    totalCost += entry.costUsd;
    totalTokens += entry.tokens ?? 0;

    // By provider
    if (!byProvider[entry.provider]) byProvider[entry.provider] = { cost: 0, tokens: 0, count: 0 };
    byProvider[entry.provider].cost += entry.costUsd;
    byProvider[entry.provider].tokens += entry.tokens ?? 0;
    byProvider[entry.provider].count += 1;

    // By service
    if (!byService[entry.service]) byService[entry.service] = { cost: 0, count: 0 };
    byService[entry.service].cost += entry.costUsd;
    byService[entry.service].count += 1;

    // Daily
    const day = startOfDay(entry.createdAt).toISOString().split("T")[0];
    dailyMap[day] = (dailyMap[day] ?? 0) + entry.costUsd;
  }

  const dailyCosts = Object.entries(dailyMap)
    .map(([date, cost]) => ({ date, cost }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // This month / last month totals
  const thisMonthStart = startOfMonth(now);
  const thisMonthEnd = endOfMonth(now);
  const lastMonthStart = startOfMonth(subMonths(now, 1));
  const lastMonthEnd = endOfMonth(subMonths(now, 1));

  const [thisMonthEntries, lastMonthEntries] = await Promise.all([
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
    thisMonth: thisMonthEntries._sum.costUsd ?? 0,
    lastMonth: lastMonthEntries._sum.costUsd ?? 0,
  };

  return NextResponse.json({ entries, summary, total: allEntries.length, page, limit });
}
