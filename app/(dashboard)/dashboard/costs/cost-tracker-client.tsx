"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Zap,
  BarChart3,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useCostStore, type CostEntry, type CostSummary } from "@/store/cost-store";

const PROVIDER_COLORS: Record<string, { color: string; bg: string; label: string }> = {
  OPENAI: { color: "text-green-400", bg: "bg-green-500", label: "OpenAI" },
  ANTHROPIC: { color: "text-violet-400", bg: "bg-violet-500", label: "Claude" },
  GOOGLE: { color: "text-blue-400", bg: "bg-blue-500", label: "Gemini" },
  XAI: { color: "text-orange-400", bg: "bg-orange-500", label: "Grok" },
  HIGGSFIELD: { color: "text-pink-400", bg: "bg-pink-500", label: "Higgsfield" },
};

const SERVICE_LABELS: Record<string, string> = {
  chat: "Chat",
  thumbnail: "Thumbnails",
  seo: "SEO Suite",
  video: "Video Gen",
};

interface Props {
  initialEntries: CostEntry[];
  initialSummary: CostSummary;
}

export function CostTrackerClient({ initialEntries, initialSummary }: Props) {
  const { entries, summary, dateRange, setEntries, setSummary, setDateRange } = useCostStore();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setEntries(initialEntries);
    setSummary(initialSummary);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchData(range: "7d" | "30d" | "90d" | "all") {
    setDateRange(range);
    setLoading(true);
    try {
      const res = await fetch(`/api/costs?range=${range}`);
      const data = await res.json();
      if (res.ok) {
        setEntries(data.entries.map((e: any) => ({ ...e, createdAt: e.createdAt })));
        setSummary(data.summary);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  const s = summary ?? initialSummary;
  const monthChange = s.lastMonth > 0 ? ((s.thisMonth - s.lastMonth) / s.lastMonth) * 100 : 0;
  const maxDailyCost = Math.max(...(s.dailyCosts.map((d) => d.cost) || [0]), 0.001);

  // Find top provider
  const sortedProviders = Object.entries(s.byProvider).sort(([, a], [, b]) => b.cost - a.cost);
  const topProvider = sortedProviders[0];
  const totalProviderCost = sortedProviders.reduce((acc, [, v]) => acc + v.cost, 0) || 1;

  return (
    <div className="space-y-6">
      {/* Date Range Selector */}
      <div className="flex items-center gap-2">
        {(["7d", "30d", "90d", "all"] as const).map((r) => (
          <Button
            key={r}
            variant={dateRange === r ? "default" : "outline"}
            size="sm"
            className="h-8 text-xs"
            onClick={() => fetchData(r)}
          >
            {r === "all" ? "All Time" : `Last ${r.replace("d", " days")}`}
          </Button>
        ))}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Spend</p>
                <p className="text-3xl font-bold mt-1">${s.totalCost.toFixed(4)}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {dateRange === "all" ? "All time" : `Last ${dateRange.replace("d", " days")}`}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">This Month</p>
                <p className="text-3xl font-bold mt-1">${s.thisMonth.toFixed(4)}</p>
                <div className="flex items-center gap-1 mt-1">
                  {monthChange >= 0 ? (
                    <ArrowUpRight className="w-3 h-3 text-red-400" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3 text-green-400" />
                  )}
                  <span className={cn("text-xs", monthChange >= 0 ? "text-red-400" : "text-green-400")}>
                    {Math.abs(monthChange).toFixed(1)}% vs last month
                  </span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Tokens</p>
                <p className="text-3xl font-bold mt-1">
                  {s.totalTokens > 1000000
                    ? `${(s.totalTokens / 1000000).toFixed(1)}M`
                    : s.totalTokens > 1000
                      ? `${(s.totalTokens / 1000).toFixed(1)}K`
                      : s.totalTokens}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Processed</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center">
                <Zap className="w-5 h-5 text-violet-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">API Calls</p>
                <p className="text-3xl font-bold mt-1">{entries.length}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {sortedProviders.length} providers used
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center">
                <Activity className="w-5 h-5 text-orange-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Chart */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" />
                Daily Spending
              </CardTitle>
            </CardHeader>
            <CardContent>
              {s.dailyCosts.length === 0 ? (
                <div className="flex items-center justify-center py-12 text-muted-foreground text-sm">
                  No spending data yet
                </div>
              ) : (
                <div className="space-y-1">
                  {/* Simple bar chart */}
                  <div className="flex items-end gap-1 h-40">
                    {s.dailyCosts.slice(-30).map((day, i) => {
                      const height = (day.cost / maxDailyCost) * 100;
                      return (
                        <div key={day.date} className="flex-1 flex flex-col items-center gap-1 group relative">
                          <div
                            className="w-full bg-primary/20 hover:bg-primary/40 rounded-t-sm transition-colors cursor-pointer relative"
                            style={{ height: `${Math.max(height, 2)}%` }}
                          >
                            <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-popover border border-border rounded px-2 py-0.5 text-[10px] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-10">
                              ${day.cost.toFixed(4)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-between text-[10px] text-muted-foreground pt-1 border-t border-border">
                    <span>{s.dailyCosts.length > 0 ? format(new Date(s.dailyCosts[0].date), "MMM d") : ""}</span>
                    <span>{s.dailyCosts.length > 0 ? format(new Date(s.dailyCosts[s.dailyCosts.length - 1].date), "MMM d") : ""}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Provider Breakdown */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">By Provider</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {sortedProviders.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">No data</p>
              ) : (
                sortedProviders.map(([provider, data]) => {
                  const cfg = PROVIDER_COLORS[provider] ?? { color: "text-muted-foreground", bg: "bg-muted", label: provider };
                  const percentage = (data.cost / totalProviderCost) * 100;
                  return (
                    <div key={provider} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className={cn("font-medium", cfg.color)}>{cfg.label}</span>
                        <span className="text-muted-foreground">
                          ${data.cost.toFixed(4)} ({data.count} calls)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className={cn("h-full rounded-full transition-all", cfg.bg)}
                          style={{ width: `${percentage}%`, opacity: 0.7 }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">By Service</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {Object.entries(s.byService).length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">No data</p>
              ) : (
                Object.entries(s.byService)
                  .sort(([, a], [, b]) => b.cost - a.cost)
                  .map(([service, data]) => (
                    <div key={service} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          {SERVICE_LABELS[service] ?? service}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{data.count} uses</span>
                      </div>
                      <span className="text-xs font-medium">${data.cost.toFixed(4)}</span>
                    </div>
                  ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent Entries */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Recent Transactions</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {entries.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              No cost entries yet. Start using AI features to track spending.
            </div>
          ) : (
            <div className="divide-y divide-border max-h-96 overflow-y-auto">
              {entries.slice(0, 30).map((entry) => {
                const cfg = PROVIDER_COLORS[entry.provider] ?? { color: "text-muted-foreground", label: entry.provider };
                return (
                  <div key={entry.id} className="flex items-center gap-4 px-4 py-3 hover:bg-muted/30 transition-colors">
                    <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <DollarSign className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={cn("text-xs font-medium", cfg.color)}>{cfg.label}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {SERVICE_LABELS[entry.service] ?? entry.service}
                        </Badge>
                        {entry.model && (
                          <span className="text-[10px] text-muted-foreground">{entry.model}</span>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {format(new Date(entry.createdAt), "MMM d, HH:mm")}
                        {entry.tokens && ` • ${entry.tokens.toLocaleString()} tokens`}
                      </p>
                    </div>
                    <span className="text-sm font-medium shrink-0">
                      ${entry.costUsd.toFixed(6)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
