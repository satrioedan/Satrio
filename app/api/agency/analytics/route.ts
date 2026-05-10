import { NextResponse } from "next/server";
import { getAgencyContext } from "@/lib/agency/context";
import { assertPermission } from "@/lib/agency/permissions";
import { prisma }           from "@/lib/prisma";
import { subDays, startOfMonth, endOfMonth, subMonths, format } from "date-fns";

export async function GET(req: Request) {
  const ctx    = await getAgencyContext();
  assertPermission(ctx.role, "analytics:view");

  const { searchParams } = new URL(req.url);
  const range  = searchParams.get("range") ?? "30d";

  const now      = new Date();
  const dateFrom = range === "7d"  ? subDays(now, 7)
                 : range === "90d" ? subDays(now, 90)
                 : subDays(now, 30);

  // ── Core counts ─────────────────────────────────────────────
  const [
    totalClients,
    activeClients,
    totalProjects,
    activeProjects,
    pendingApprovals,
    approvedThisPeriod,
    issuedInvoices,
    paidInvoices,
    overdueInvoices,
    revenueThisMonth,
    revenueLastMonth,
    contentRequests,
    recentActivity,
  ] = await Promise.all([
    prisma.client.count({ where: { agencyId: ctx.agencyId } }),
    prisma.client.count({ where: { agencyId: ctx.agencyId, status: "ACTIVE" } }),
    prisma.clientProject.count({ where: { agencyId: ctx.agencyId } }),
    prisma.clientProject.count({ where: { agencyId: ctx.agencyId, status: "ACTIVE" } }),
    prisma.contentApproval.count({ where: { agencyId: ctx.agencyId, status: { in: ["PENDING_REVIEW","IN_REVIEW"] } } }),
    prisma.contentApproval.count({ where: { agencyId: ctx.agencyId, status: "APPROVED", approvedAt: { gte: dateFrom } } }),
    prisma.invoice.count({ where: { agencyId: ctx.agencyId, status: "ISSUED" } }),
    prisma.invoice.count({ where: { agencyId: ctx.agencyId, status: "PAID" } }),
    prisma.invoice.count({ where: { agencyId: ctx.agencyId, status: "OVERDUE" } }),
    prisma.invoice.aggregate({ where: { agencyId: ctx.agencyId, status: "PAID", paidAt: { gte: startOfMonth(now) } }, _sum: { total: true } }),
    prisma.invoice.aggregate({ where: { agencyId: ctx.agencyId, status: "PAID", paidAt: { gte: startOfMonth(subMonths(now,1)), lte: endOfMonth(subMonths(now,1)) } }, _sum: { total: true } }),
    prisma.contentRequest.count({ where: { agencyId: ctx.agencyId, status: "OPEN" } }),
    prisma.contentApproval.findMany({
      where:   { agencyId: ctx.agencyId, createdAt: { gte: dateFrom } },
      orderBy: { createdAt: "desc" },
      take:    10,
      select:  { id: true, title: true, status: true, contentType: true, createdAt: true, client: { select: { name: true } } },
    }),
  ]);

  // ── Revenue over time ────────────────────────────────────────
  const paidInvoiceList = await prisma.invoice.findMany({
    where:   { agencyId: ctx.agencyId, status: "PAID", paidAt: { gte: dateFrom } },
    select:  { paidAt: true, total: true },
  });

  const dailyRevenue: Record<string, number> = {};
  for (const inv of paidInvoiceList) {
    const day = format(new Date(inv.paidAt!), "yyyy-MM-dd");
    dailyRevenue[day] = (dailyRevenue[day] ?? 0) + inv.total;
  }
  const revenueChart = Object.entries(dailyRevenue)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, revenue]) => ({ date, revenue }));

  // ── Approval status breakdown ────────────────────────────────
  const approvalBreakdown = await prisma.contentApproval.groupBy({
    by:    ["status"],
    where: { agencyId: ctx.agencyId },
    _count: true,
  });

  // ── Top clients by invoice value ─────────────────────────────
  const topClients = await prisma.invoice.groupBy({
    by:    ["clientId"],
    where: { agencyId: ctx.agencyId, status: "PAID" },
    _sum:  { total: true },
    _count: true,
    orderBy: { _sum: { total: "desc" } },
    take: 5,
  });

  const topClientIds = topClients.map((c) => c.clientId);
  const topClientDetails = await prisma.client.findMany({
    where:  { id: { in: topClientIds } },
    select: { id: true, name: true, logoUrl: true },
  });

  const topClientsEnriched = topClients.map((c) => ({
    ...c,
    client: topClientDetails.find((d) => d.id === c.clientId),
    revenue: c._sum.total ?? 0,
  }));

  return NextResponse.json({
    overview: {
      totalClients,
      activeClients,
      totalProjects,
      activeProjects,
      pendingApprovals,
      approvedThisPeriod,
      issuedInvoices,
      paidInvoices,
      overdueInvoices,
      openRequests: contentRequests,
      revenueThisMonth: revenueThisMonth._sum.total ?? 0,
      revenueLastMonth: revenueLastMonth._sum.total ?? 0,
    },
    revenueChart,
    approvalBreakdown,
    topClients: topClientsEnriched,
    recentActivity,
  });
}
