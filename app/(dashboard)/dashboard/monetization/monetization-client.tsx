"use client";

import { useState, useEffect } from "react";
import { toast }   from "sonner";
import { format }  from "date-fns";
import {
  DollarSign, TrendingUp, Plus, Trash2, Eye, MousePointerClick,
  BarChart3, PieChart, Loader2, Youtube, Zap, Link2, Briefcase,
  ShoppingBag, Monitor, RefreshCw, Activity,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Input }    from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label }    from "@/components/ui/label";
import { Badge }    from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn }       from "@/lib/utils";
import { useMonetizationStore, type MonetizationSource, type MonetizationEntry } from "@/store/monetization-store";

const TYPE_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  YOUTUBE_ADSENSE:       { label: "YouTube AdSense",       icon: Youtube,    color: "text-red-400",    bg: "bg-red-500/10"    },
  TIKTOK_CREATOR_FUND:   { label: "TikTok Creator Fund",   icon: Zap,        color: "text-cyan-400",   bg: "bg-cyan-500/10"   },
  TIKTOK_LIVE_GIFT:      { label: "TikTok Live Gifts",     icon: Zap,        color: "text-cyan-400",   bg: "bg-cyan-500/10"   },
  INSTAGRAM_BADGE:       { label: "Instagram Badges",      icon: Activity,   color: "text-pink-400",   bg: "bg-pink-500/10"   },
  INSTAGRAM_REEL_BONUS:  { label: "Instagram Reel Bonus",  icon: Activity,   color: "text-pink-400",   bg: "bg-pink-500/10"   },
  FACEBOOK_INSTREAM:     { label: "Facebook In-Stream",    icon: Monitor,    color: "text-blue-400",   bg: "bg-blue-500/10"   },
  AFFILIATE:             { label: "Affiliate Links",       icon: Link2,      color: "text-green-400",  bg: "bg-green-500/10"  },
  BRAND_DEAL:            { label: "Brand Deal",            icon: Briefcase,  color: "text-violet-400", bg: "bg-violet-500/10" },
  SPONSORSHIP:           { label: "Sponsorship",           icon: Briefcase,  color: "text-violet-400", bg: "bg-violet-500/10" },
  MERCHANDISE:           { label: "Merchandise",           icon: ShoppingBag,color: "text-orange-400", bg: "bg-orange-500/10" },
  SUBSCRIPTION:          { label: "Subscription",          icon: DollarSign, color: "text-emerald-400",bg: "bg-emerald-500/10"},
  CONSULTING:            { label: "Consulting",            icon: Briefcase,  color: "text-amber-400",  bg: "bg-amber-500/10"  },
  OTHER:                 { label: "Other",                 icon: DollarSign, color: "text-slate-400",  bg: "bg-slate-500/10"  },
};

interface Snapshot { period: string; totalRevenue: number }

interface Props {
  initialSources: MonetizationSource[];
  initialEntries: MonetizationEntry[];
  aggregates:     { totalRevenue: number; totalViews: number; totalClicks: number; avgCpm: number; avgCtr: number };
  revenueChart:   { date: string; revenue: number }[];
  byType:         Record<string, number>;
  snapshots:      Snapshot[];
}

export function MonetizationClient({ initialSources, initialEntries, aggregates, revenueChart, byType, snapshots }: Props) {
  const { sources, entries, setSources, setEntries, setAggregates, setRevenueChart, setByType, addSource, addEntry, removeSource, removeEntry } = useMonetizationStore();
  const [addSourceOpen, setAddSourceOpen] = useState(false);
  const [addEntryOpen,  setAddEntryOpen]  = useState(false);
  const [loading,       setLoading]       = useState(false);
  const [range,         setRange]         = useState("30d");

  // Source form
  const [sType,     setSType]     = useState<string>("YOUTUBE_ADSENSE");
  const [sName,     setSName]     = useState("");
  const [sPlatform, setSPlatform] = useState("");
  const [sAccount,  setSAccount]  = useState("");
  const [sCurrency, setSCurrency] = useState("USD");
  const [sNotes,    setSNotes]    = useState("");

  // Entry form
  const [eSourceId, setESourceId] = useState("");
  const [eDate,     setEDate]     = useState(format(new Date(), "yyyy-MM-dd"));
  const [eAmount,   setEAmount]   = useState("");
  const [eCurrency, setECurrency] = useState("USD");
  const [eAmountUsd,setEAmountUsd]= useState("");
  const [eViews,    setEViews]    = useState("");
  const [eClicks,   setEClicks]   = useState("");
  const [eCpm,      setECpm]      = useState("");
  const [ePlatform, setEPlatform] = useState("");
  const [eTitle,    setETitle]    = useState("");

  useEffect(() => {
    setSources(initialSources);
    setEntries(initialEntries);
    setAggregates(aggregates);
    setRevenueChart(revenueChart);
    setByType(byType);
  }, []); // eslint-disable-line

  // Auto-fill USD amount when same currency
  useEffect(() => { if (eCurrency === "USD") setEAmountUsd(eAmount); }, [eAmount, eCurrency]);

  async function handleAddSource() {
    if (!sName.trim()) { toast.error("Name required"); return; }
    setLoading(true);
    try {
      const res  = await fetch("/api/monetization/sources", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ type: sType, name: sName, platform: sPlatform || undefined, accountId: sAccount || undefined, currency: sCurrency, notes: sNotes || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      addSource(data.source);
      setAddSourceOpen(false);
      setSName(""); setSPlatform(""); setSAccount(""); setSNotes("");
      toast.success("Source added!");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  async function handleAddEntry() {
    if (!eSourceId || !eAmount) { toast.error("Source and amount required"); return; }
    setLoading(true);
    try {
      const res  = await fetch("/api/monetization/entries", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          sourceId: eSourceId, date: eDate, amount: parseFloat(eAmount),
          currency: eCurrency, amountUsd: parseFloat(eAmountUsd || eAmount),
          views:    eViews ? parseInt(eViews) : undefined,
          clicks:   eClicks ? parseInt(eClicks) : undefined,
          cpm:      eCpm ? parseFloat(eCpm) : undefined,
          platform: ePlatform || undefined, contentTitle: eTitle || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      addEntry(data.entry);
      setAddEntryOpen(false);
      toast.success("Entry added!");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  async function handleDeleteSource(id: string) {
    if (!confirm("Delete this source and all its entries?")) return;
    try {
      await fetch(`/api/monetization/sources?id=${id}`, { method: "DELETE" });
      removeSource(id);
      toast.success("Source deleted");
    } catch { toast.error("Failed"); }
  }

  async function handleDeleteEntry(id: string) {
    try {
      await fetch(`/api/monetization/entries?id=${id}`, { method: "DELETE" });
      removeEntry(id);
      toast.success("Entry removed");
    } catch { toast.error("Failed"); }
  }

  const totalRevenue  = entries.reduce((s, e) => s + e.amountUsd, 0);
  const maxChart      = Math.max(...(revenueChart.map((c) => c.revenue) ?? [0]), 0.001);
  const maxByType     = Math.max(...Object.values(byType), 0.001);

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: "Total Revenue",  value: `$${(aggregates.totalRevenue).toFixed(2)}`,   icon: DollarSign,         color: "text-green-400",  bg: "bg-green-500/10"  },
          { label: "Avg CPM",        value: `$${(aggregates.avgCpm).toFixed(2)}`,         icon: BarChart3,          color: "text-blue-400",   bg: "bg-blue-500/10"   },
          { label: "Avg CTR",        value: `${(aggregates.avgCtr).toFixed(2)}%`,         icon: MousePointerClick,  color: "text-violet-400", bg: "bg-violet-500/10" },
          { label: "Total Clicks",   value: aggregates.totalClicks.toLocaleString(),      icon: MousePointerClick,  color: "text-orange-400", bg: "bg-orange-500/10" },
          { label: "Active Sources", value: sources.filter((s) => s.isActive).length,    icon: Activity,           color: "text-emerald-400",bg: "bg-emerald-500/10"},
        ].map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center", s.bg)}>
                  <Icon className={cn("w-4 h-4", s.color)} />
                </div>
                <div>
                  <p className="text-lg font-bold">{s.value}</p>
                  <p className="text-[11px] text-muted-foreground">{s.label}</p>
                </div>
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
              <CardTitle className="text-sm flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />Daily Revenue (Last 30 Days)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {revenueChart.length === 0 ? (
                <div className="h-32 flex items-center justify-center text-muted-foreground text-sm">No data yet</div>
              ) : (
                <div className="flex items-end gap-1 h-32">
                  {revenueChart.slice(-30).map((d) => {
                    const height = (d.revenue / maxChart) * 100;
                    return (
                      <div key={d.date} className="flex-1 flex flex-col items-center group relative">
                        <div
                          className="w-full bg-primary/30 hover:bg-primary/60 rounded-t-sm transition-colors cursor-default"
                          style={{ height: `${Math.max(height, 2)}%` }}
                          title={`${d.date}: $${d.revenue.toFixed(2)}`}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="flex justify-between text-[10px] text-muted-foreground mt-2">
                {revenueChart.length > 0 && (
                  <>
                    <span>{revenueChart[0]?.date}</span>
                    <span>{revenueChart[revenueChart.length - 1]?.date}</span>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* By type breakdown */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <PieChart className="w-4 h-4 text-primary" />Revenue by Type
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(byType).length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No data</p>
            ) : Object.entries(byType).sort(([,a],[,b]) => b - a).map(([type, amt]) => {
              const cfg = TYPE_CONFIG[type] ?? TYPE_CONFIG.OTHER;
              const pct = (amt / maxByType) * 100;
              return (
                <div key={type} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className={cn("font-medium", cfg.color)}>{cfg.label}</span>
                    <span className="text-muted-foreground">${amt.toFixed(2)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%`, opacity: 0.7 }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="sources">
        <div className="flex items-center justify-between mb-4">
          <TabsList>
            <TabsTrigger value="sources">Sources ({sources.length})</TabsTrigger>
            <TabsTrigger value="entries">Entries ({entries.length})</TabsTrigger>
            <TabsTrigger value="monthly">Monthly Trend</TabsTrigger>
          </TabsList>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setAddSourceOpen(true)}>
              <Plus className="w-3.5 h-3.5 mr-1" />Add Source
            </Button>
            <Button size="sm" className="bg-gradient-nexus border-0 text-white hover:opacity-90" onClick={() => setAddEntryOpen(true)}>
              <Plus className="w-3.5 h-3.5 mr-1" />Log Revenue
            </Button>
          </div>
        </div>

        {/* Sources */}
        <TabsContent value="sources">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {sources.map((s) => {
              const cfg  = TYPE_CONFIG[s.type] ?? TYPE_CONFIG.OTHER;
              const Icon = cfg.icon;
              return (
                <Card key={s.id} className={cn("card-hover", !s.isActive && "opacity-60")}>
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", cfg.bg)}>
                      <Icon className={cn("w-5 h-5", cfg.color)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{s.name}</p>
                      <p className="text-[11px] text-muted-foreground">{cfg.label}</p>
                      <p className="text-[10px] text-muted-foreground">{s._count?.entries ?? 0} entries</p>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive shrink-0" onClick={() => handleDeleteSource(s.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
            {sources.length === 0 && (
              <div className="col-span-3 text-center py-8 text-muted-foreground text-sm">
                No revenue sources yet. Add your first one above.
              </div>
            )}
          </div>
        </TabsContent>

        {/* Entries */}
        <TabsContent value="entries">
          <div className="rounded-xl border border-border overflow-hidden">
            {entries.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-10">No entries. Log revenue above.</p>
            ) : (
              <div className="divide-y divide-border max-h-96 overflow-y-auto">
                {entries.map((e) => (
                  <div key={e.id} className="flex items-center gap-4 px-4 py-3 hover:bg-muted/20">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium">{e.source?.name ?? "Unknown"}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {format(new Date(e.date), "MMM d, yyyy")}
                        {e.contentTitle && ` · ${e.contentTitle}`}
                        {e.cpm && ` · CPM: $${e.cpm.toFixed(2)}`}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold text-green-400">${e.amountUsd.toFixed(2)}</p>
                      {e.views && <p className="text-[10px] text-muted-foreground">{e.views.toLocaleString()} views</p>}
                    </div>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive/60 hover:text-destructive shrink-0" onClick={() => handleDeleteEntry(e.id)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* Monthly trend */}
        <TabsContent value="monthly">
          <div className="rounded-xl border border-border overflow-hidden">
            {snapshots.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-10">No monthly data yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {snapshots.map((s) => (
                  <div key={s.period} className="flex items-center gap-4 px-4 py-3">
                    <p className="text-sm font-medium flex-1">{s.period}</p>
                    <p className="text-sm font-bold text-green-400">${s.totalRevenue.toFixed(2)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Add Source Dialog */}
      <Dialog open={addSourceOpen} onOpenChange={setAddSourceOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Revenue Source</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Type *</Label>
              <Select value={sType} onValueChange={setSType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(TYPE_CONFIG).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Name *</Label><Input placeholder="e.g. YouTube AdSense – Tech Channel" value={sName} onChange={(e) => setSName(e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Platform</Label><Input placeholder="youtube" value={sPlatform} onChange={(e) => setSPlatform(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Account ID</Label><Input placeholder="Channel ID" value={sAccount} onChange={(e) => setSAccount(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Currency</Label>
                <Select value={sCurrency} onValueChange={setSCurrency}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["USD","EUR","GBP","IDR"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5"><Label>Notes</Label><Textarea value={sNotes} onChange={(e) => setSNotes(e.target.value)} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddSourceOpen(false)}>Cancel</Button>
            <Button onClick={handleAddSource} disabled={loading} className="bg-gradient-nexus border-0 text-white hover:opacity-90">
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Add Source
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Entry Dialog */}
      <Dialog open={addEntryOpen} onOpenChange={setAddEntryOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Log Revenue Entry</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Source *</Label>
              <Select value={eSourceId} onValueChange={setESourceId}>
                <SelectTrigger><SelectValue placeholder="Select source…" /></SelectTrigger>
                <SelectContent>{sources.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Date *</Label><Input type="date" value={eDate} onChange={(e) => setEDate(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Currency</Label>
                <Select value={eCurrency} onValueChange={setECurrency}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["USD","EUR","GBP","IDR"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Amount *</Label><Input type="number" min="0" step="0.01" placeholder="0.00" value={eAmount} onChange={(e) => setEAmount(e.target.value)} /></div>
              {eCurrency !== "USD" && (
                <div className="space-y-1.5"><Label>Amount (USD)</Label><Input type="number" min="0" step="0.01" value={eAmountUsd} onChange={(e) => setEAmountUsd(e.target.value)} /></div>
              )}
              <div className="space-y-1.5"><Label>Views</Label><Input type="number" placeholder="0" value={eViews} onChange={(e) => setEViews(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>CPM ($)</Label><Input type="number" step="0.01" value={eCpm} onChange={(e) => setECpm(e.target.value)} /></div>
              <div className="space-y-1.5 col-span-2"><Label>Content Title</Label><Input placeholder="Video or post title" value={eTitle} onChange={(e) => setETitle(e.target.value)} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddEntryOpen(false)}>Cancel</Button>
            <Button onClick={handleAddEntry} disabled={loading} className="bg-gradient-nexus border-0 text-white hover:opacity-90">
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Log Entry
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
