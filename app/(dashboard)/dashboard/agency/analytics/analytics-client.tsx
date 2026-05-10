"use client";

import { format } from "date-fns";
import {
  Users, FolderOpen, FileCheck, DollarSign, MessageSquare,
  TrendingUp, TrendingDown, CheckCircle2, XCircle, Clock,
  BarChart3, ArrowUpRight, ArrowDownRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge }    from "@/components/ui/badge";
import { cn }       from "@/lib/utils";
import { formatCurrency } from "@/lib/agency/invoice-generator";

interface Props {
  overview: {
    totalClients: number; activeClients: number;
    totalProjects: number; activeProjects: number;
    pendingApprovals: number; approvedThisPeriod: number;
    issuedInvoices: number; paidInvoices: number; overdueInvoices: number;
    openRequests: number;
    revenueThisMonth: number; revenueLastMonth: number;
  };
  revenueChart:        { date: string; revenue: number }[];
  approvalBreakdown:   { status: string; count: number }[];
  topClients:          { clientId: string; revenue: number; invoices: number; client?: { id: string; name: string; logoUrl: string | null } | undefined }[];
  recentActivity:      { id: string; title: string; status: string; contentType: string; createdAt: string; client: { name: string } | null }[];
}

const STATUS_CFG: Record<string, { label: string; color: string; variant: any }> = {
  DRAFT:              { label: "Draft",         color: "text-muted-foreground", variant: "outline"    },
  PENDING_REVIEW:     { label: "Pending",        color: "text-yellow-400",       variant: "warning"    },
  IN_REVIEW:          { label: "In Review",      color: "text-blue-400",         variant: "processing" },
  REVISION_REQUESTED: { label: "Revision",       color: "text-orange-400",       variant: "warning"    },
  APPROVED:           { label: "Approved",       color: "text-green-400",        variant: "success"    },
  REJECTED:           { label: "Rejected",       color: "text-red-400",          variant: "error"      },
  PUBLISHED:          { label: "Published",      color: "text-emerald-400",      variant: "success"    },
};

export function AnalyticsClient({ overview: o, revenueChart, approvalBreakdown, topClients, recentActivity }: Props) {
  const monthChange = o.revenueLastMonth > 0
    ? ((o.revenueThisMonth - o.revenueLastMonth) / o.revenueLastMonth) * 100
    : 0;
  const maxRevenue = Math.max(...(revenueChart.map((c) => c.revenue) ?? [0]), 0.001);
  const totalApprovals = approvalBreakdown.reduce((s, b) => s + b.count, 0) || 1;

  const kpiCards = [
    { label: "Total Clients",   value: o.totalClients,   sub: `${o.activeClients} active`,         icon: Users,       color: "text-blue-400",   bg: "bg-blue-500/10"   },
    { label: "Active Projects", value: o.activeProjects, sub: `${o.totalProjects} total`,           icon: FolderOpen,  color: "text-violet-400", bg: "bg-violet-500/10" },
    { label: "Pending Reviews", value: o.pendingApprovals, sub: `${o.approvedThisPeriod} approved this month`, icon: FileCheck, color: "text-yellow-400", bg: "bg-yellow-500/10" },
    { label: "Open Requests",   value: o.openRequests,   sub: "Awaiting action",                   icon: MessageSquare,color:"text-pink-400",   bg: "bg-pink-500/10"   },
    { label: "Revenue (Month)", value: formatCurrency(o.revenueThisMonth), sub: `${monthChange >= 0 ? "+" : ""}${monthChange.toFixed(1)}% vs last month`, icon: DollarSign, color: "text-green-400", bg: "bg-green-500/10" },
    { label: "Paid Invoices",   value: o.paidInvoices,   sub: `${o.issuedInvoices} outstanding · ${o.overdueInvoices} overdue`, icon: CheckCircle2, color: "text-emerald-400", bg: "bg-emerald-500/10" },
  ];

  return (
    <div className="space-y-6 max-w-6xl">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpiCards.map((k) => {
          const Icon = k.icon;
          return (
            <Card key={k.label}>
              <CardContent className="p-4">
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center mb-2", k.bg)}>
                  <Icon className={cn("w-4 h-4", k.color)} />
                </div>
                <p className="text-xl font-bold">{k.value}</p>
                <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">{k.label}</p>
                <p className="text-[10px] text-muted-foreground/60 mt-0.5">{k.sub}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue chart */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary" />Revenue (Last 30 Days)
                </CardTitle>
                <div className="flex items-center gap-1 text-xs">
                  {monthChange >= 0 ? (
                    <><ArrowUpRight className="w-3.5 h-3.5 text-green-400" /><span className="text-green-400">+{monthChange.toFixed(1)}%</span></>
                  ) : (
                    <><ArrowDownRight className="w-3.5 h-3.5 text-red-400" /><span className="text-red-400">{monthChange.toFixed(1)}%</span></>
                  )}
                  <span className="text-muted-foreground ml-1">vs last month</span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {revenueChart.length === 0 ? (
                <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">No revenue data yet</div>
              ) : (
                <>
                  <div className="flex items-end gap-1 h-40">
                    {revenueChart.map((d) => {
                      const h = (d.revenue / maxRevenue) * 100;
                      return (
                        <div key={d.date} className="flex-1 flex flex-col items-center group relative">
                          <div
                            className="w-full bg-primary/25 hover:bg-primary/50 rounded-t-sm transition-colors cursor-default"
                            style={{ height: `${Math.max(h, 2)}%` }}
                            title={`${d.date}: ${formatCurrency(d.revenue)}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-between text-[10px] text-muted-foreground mt-2 border-t border-border pt-1">
                    <span>{revenueChart[0]?.date}</span>
                    <span>{revenueChart[revenueChart.length - 1]?.date}</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Approval breakdown */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Approval Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {approvalBreakdown.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No approvals yet</p>
            ) : approvalBreakdown.map((b) => {
              const cfg  = STATUS_CFG[b.status] ?? { label: b.status, color: "text-muted-foreground", variant: "outline" };
              const pct  = (b.count / totalApprovals) * 100;
              return (
                <div key={b.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={cn("font-medium", cfg.color)}>{cfg.label}</span>
                    <span className="text-muted-foreground">{b.count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-primary/60" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top clients */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />Top Clients by Revenue
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topClients.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No paid invoices yet</p>
            ) : topClients.map((c, i) => (
              <div key={c.clientId} className="flex items-center gap-3">
                <span className="text-xs font-bold text-muted-foreground w-4">{i + 1}</span>
                {c.client?.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.client.logoUrl} alt={c.client.name} className="w-7 h-7 rounded-lg object-cover" />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500/20 to-blue-500/20 flex items-center justify-center text-xs font-bold text-primary">
                    {(c.client?.name ?? "?").charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{c.client?.name ?? "Unknown"}</p>
                  <p className="text-xs text-muted-foreground">{c.invoices} invoice{c.invoices !== 1 ? "s" : ""}</p>
                </div>
                <p className="text-sm font-bold text-green-400 shrink-0">{formatCurrency(c.revenue)}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Recent activity */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentActivity.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No recent activity</p>
            ) : recentActivity.map((a) => {
              const cfg = STATUS_CFG[a.status] ?? { label: a.status, variant: "outline", color: "text-muted-foreground" };
              return (
                <div key={a.id} className="flex items-center gap-3 py-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{a.title}</p>
                    <p className="text-[10px] text-muted-foreground">{a.client?.name ?? "—"} · {a.contentType}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={cfg.variant as any} className="text-[9px]">{cfg.label}</Badge>
                    <span className="text-[10px] text-muted-foreground">{format(new Date(a.createdAt), "MMM d")}</span>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
