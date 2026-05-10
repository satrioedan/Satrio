import { Header }          from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { AnalyticsClient } from "./analytics-client";
import { subDays, startOfMonth, endOfMonth, subMonths, format } from "date-fns";

export const dynamic = "force-dynamic";

export default async function AgencyAnalyticsPage() {
  const user = await getOrCreateUser();
  if (!user) return null;
  const agency = await prisma.agency.findUnique({ where: { ownerId: user.id } });
  if (!agency) return <div className="p-6 text-muted-foreground">Create your agency first.</div>;

  const now = new Date();
  const dateFrom = subDays(now, 30);

  const [
    totalClients, activeClients,
    totalProjects, activeProjects,
    pendingApprovals, approvedThisPeriod,
    issuedInvoices, paidInvoices,
    overdueInvoices, openRequests,
    revenueThisMonth, revenueLastMonth,
    recentActivity, approvalBreakdown,
    topClientsRaw, paidInvoiceList,
  ] = await Promise.all([
    prisma.client.count({ where: { agencyId: agency.id } }),
    prisma.client.count({ where: { agencyId: agency.id, status: "ACTIVE" } }),
    prisma.clientProject.count({ where: { agencyId: agency.id } }),
    prisma.clientProject.count({ where: { agencyId: agency.id, status: "ACTIVE" } }),
    prisma.contentApproval.count({ where: { agencyId: agency.id, status: { in: ["PENDING_REVIEW","IN_REVIEW"] } } }),
    prisma.contentApproval.count({ where: { agencyId: agency.id, status: "APPROVED", approvedAt: { gte: dateFrom } } }),
    prisma.invoice.count({ where: { agencyId: agency.id, status: "ISSUED" } }),
    prisma.invoice.count({ where: { agencyId: agency.id, status: "PAID" } }),
    prisma.invoice.count({ where: { agencyId: agency.id, status: "OVERDUE" } }),
    prisma.contentRequest.count({ where: { agencyId: agency.id, status: "OPEN" } }),
    prisma.invoice.aggregate({ where: { agencyId: agency.id, status: "PAID", paidAt: { gte: startOfMonth(now) } }, _sum: { total: true } }),
    prisma.invoice.aggregate({ where: { agencyId: agency.id, status: "PAID", paidAt: { gte: startOfMonth(subMonths(now, 1)), lte: endOfMonth(subMonths(now, 1)) } }, _sum: { total: true } }),
    prisma.contentApproval.findMany({ where: { agencyId: agency.id, createdAt: { gte: dateFrom } }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, title: true, status: true, contentType: true, createdAt: true, client: { select: { name: true } } } }),
    prisma.contentApproval.groupBy({ by: ["status"], where: { agencyId: agency.id }, _count: true }),
    prisma.invoice.groupBy({ by: ["clientId"], where: { agencyId: agency.id, status: "PAID" }, _sum: { total: true }, _count: true, orderBy: { _sum: { total: "desc" } }, take: 5 }),
    prisma.invoice.findMany({ where: { agencyId: agency.id, status: "PAID", paidAt: { gte: dateFrom } }, select: { paidAt: true, total: true } }),
  ]);

  // Revenue chart
  const dailyRevenue: Record<string, number> = {};
  for (const inv of paidInvoiceList) {
    const day = format(new Date(inv.paidAt!), "yyyy-MM-dd");
    dailyRevenue[day] = (dailyRevenue[day] ?? 0) + inv.total;
  }
  const revenueChart = Object.entries(dailyRevenue)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, revenue]) => ({ date, revenue }));

  // Top clients
  const topClientDetails = await prisma.client.findMany({
    where:  { id: { in: topClientsRaw.map((c) => c.clientId) } },
    select: { id: true, name: true, logoUrl: true },
  });

  return (
    <div>
      <Header title="Agency Analytics" description="Performance overview, revenue trends and client insights" />
      <div className="p-6">
        <AnalyticsClient
          overview={{ totalClients, activeClients, totalProjects, activeProjects, pendingApprovals, approvedThisPeriod, issuedInvoices, paidInvoices, overdueInvoices, openRequests, revenueThisMonth: revenueThisMonth._sum.total ?? 0, revenueLastMonth: revenueLastMonth._sum.total ?? 0 }}
          revenueChart={revenueChart}
          approvalBreakdown={approvalBreakdown.map((b) => ({ status: b.status, count: b._count }))}
          topClients={topClientsRaw.map((c) => ({ clientId: c.clientId, revenue: c._sum.total ?? 0, invoices: c._count, client: topClientDetails.find((d) => d.id === c.clientId) }))}
          recentActivity={recentActivity.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() }))}
        />
      </div>
    </div>
  );
}
