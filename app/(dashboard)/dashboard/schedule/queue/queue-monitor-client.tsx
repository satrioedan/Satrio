"use client";

import { useEffect, useState, useCallback } from "react";
import { toast }      from "sonner";
import { format }     from "date-fns";
import {
  Activity, RefreshCw, Trash2, Youtube, Facebook,
  Instagram, CheckCircle2, XCircle, Loader2, Clock,
  Pause, BarChart3, Play, Server,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Badge }    from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useQueueStore, type QueueJobItem, type QueueStats } from "@/store/schedule-store";

const STATUS_CFG: Record<string, { label: string; variant: any; icon: React.ElementType; color: string }> = {
  WAITING:   { label: "Waiting",   variant: "secondary",  icon: Clock,        color: "text-muted-foreground" },
  ACTIVE:    { label: "Active",    variant: "processing", icon: Loader2,      color: "text-blue-400"          },
  COMPLETED: { label: "Done",      variant: "success",    icon: CheckCircle2, color: "text-green-400"         },
  FAILED:    { label: "Failed",    variant: "error",      icon: XCircle,      color: "text-red-400"           },
  DELAYED:   { label: "Delayed",   variant: "warning",    icon: Clock,        color: "text-yellow-400"        },
  PAUSED:    { label: "Paused",    variant: "outline",    icon: Pause,        color: "text-orange-400"        },
  CANCELLED: { label: "Cancelled", variant: "outline",    icon: XCircle,      color: "text-muted-foreground" },
};

const QUEUE_LABELS: Record<string, string> = {
  "nexusai:posts":         "Post Queue",
  "nexusai:notifications": "Notification Queue",
  "nexusai:retries":       "Retry Queue",
};

const PLATFORM_ICONS: Record<string, React.ElementType> = {
  YOUTUBE: Youtube, FACEBOOK: Facebook, INSTAGRAM: Instagram,
  TIKTOK: Activity, TWITTER: Activity,
};

interface Props {
  initialJobs:  QueueJobItem[];
  initialStats: QueueStats | null;
}

export function QueueMonitorClient({ initialJobs, initialStats }: Props) {
  const { jobs, stats, isLoading, setJobs, setStats, removeJob, setLoading } = useQueueStore();
  const [filterQueue,  setFilterQueue]  = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [cancelling,   setCancelling]   = useState<string | null>(null);

  useEffect(() => {
    setJobs(initialJobs);
    if (initialStats) setStats(initialStats);
  }, []); // eslint-disable-line

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ stats: "true", limit: "50" });
      if (filterQueue  !== "ALL") params.set("queue",  filterQueue);
      if (filterStatus !== "ALL") params.set("status", filterStatus);

      const res  = await fetch(`/api/queue/jobs?${params}`);
      const data = await res.json();
      if (res.ok) {
        setJobs(data.jobs);
        if (data.queueStats) setStats(data.queueStats);
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, [filterQueue, filterStatus, setJobs, setStats, setLoading]);

  // Auto-refresh every 5s
  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 5000);
    return () => clearInterval(interval);
  }, [fetchJobs]);

  async function handleCancel(id: string) {
    setCancelling(id);
    try {
      const res = await fetch(`/api/queue/jobs?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error);
      removeJob(id);
      toast.success("Job cancelled");
    } catch (e) { toast.error((e as Error).message); }
    finally { setCancelling(null); }
  }

  const filtered = jobs.filter((j) => {
    if (filterQueue  !== "ALL" && j.queueName !== filterQueue)  return false;
    if (filterStatus !== "ALL" && j.status    !== filterStatus) return false;
    return true;
  });

  // Redis stats cards
  const queueCards = stats ? [
    { label: "Post Queue",   counts: stats.posts,         icon: Play,    color: "text-violet-400", bg: "bg-violet-500/10" },
    { label: "Notifications",counts: stats.notifications, icon: Activity, color: "text-blue-400",  bg: "bg-blue-500/10"   },
    { label: "Retries",      counts: stats.retries,       icon: RefreshCw, color: "text-yellow-400", bg: "bg-yellow-500/10" },
  ] : [];

  return (
    <div className="space-y-6">
      {/* Redis Queue Health */}
      {stats ? (
        <div className="grid grid-cols-3 gap-4">
          {queueCards.map((q) => {
            const Icon   = q.icon;
            const active = q.counts.active ?? 0;
            const waiting = q.counts.waiting ?? 0;
            const failed  = q.counts.failed  ?? 0;
            const done    = q.counts.completed ?? 0;
            return (
              <Card key={q.label}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", q.bg)}>
                      <Icon className={cn("w-4 h-4", q.color)} />
                    </div>
                    <span className="text-sm font-medium">{q.label}</span>
                    {active > 0 && (
                      <Badge variant="processing" className="ml-auto text-[10px]">
                        <Loader2 className="w-2.5 h-2.5 mr-1 animate-spin" />{active} active
                      </Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[
                      { label: "Waiting", value: waiting, color: "text-muted-foreground" },
                      { label: "Failed",  value: failed,  color: "text-red-400"           },
                      { label: "Done",    value: done,    color: "text-green-400"          },
                    ].map((s) => (
                      <div key={s.label}>
                        <p className={cn("text-lg font-bold", s.color)}>{s.value}</p>
                        <p className="text-[10px] text-muted-foreground">{s.label}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="border-yellow-500/30 bg-yellow-500/5">
          <CardContent className="p-4 flex items-center gap-3">
            <Server className="w-5 h-5 text-yellow-400" />
            <div>
              <p className="text-sm font-medium text-yellow-300">Redis Not Connected</p>
              <p className="text-xs text-yellow-400/70">Set REDIS_URL in .env.local and start Redis to enable BullMQ queue processing.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <Select value={filterQueue} onValueChange={setFilterQueue}>
          <SelectTrigger className="w-44 h-9 text-xs">
            <SelectValue placeholder="All Queues" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Queues</SelectItem>
            {Object.entries(QUEUE_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-36 h-9 text-xs">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {Object.keys(STATUS_CFG).map((k) => (
              <SelectItem key={k} value={k}>{STATUS_CFG[k].label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={fetchJobs} disabled={isLoading}>
          <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
        </Button>
        <span className="text-xs text-muted-foreground ml-auto">{filtered.length} jobs · auto-refreshing</span>
      </div>

      {/* Job list */}
      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-muted-foreground text-sm">
            No queue jobs found
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0 divide-y divide-border">
            {filtered.map((job) => {
              const cfg      = STATUS_CFG[job.status] ?? STATUS_CFG.WAITING;
              const SIcon    = cfg.icon;
              const platform = job.scheduledPost?.platform ?? "";
              const PIcon    = PLATFORM_ICONS[platform];
              const canCancel = ["WAITING", "DELAYED", "ACTIVE"].includes(job.status);

              return (
                <div key={job.id} className="flex items-center gap-4 px-4 py-3 hover:bg-muted/20 transition-colors">
                  {/* Platform icon */}
                  <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    {PIcon
                      ? <PIcon className="w-4 h-4 text-muted-foreground" />
                      : <Activity className="w-4 h-4 text-muted-foreground" />
                    }
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-medium text-muted-foreground">
                        {QUEUE_LABELS[job.queueName] ?? job.queueName}
                      </span>
                      <span className="text-xs text-muted-foreground/50">›</span>
                      <span className="text-xs font-medium">{job.jobName}</span>
                      <Badge variant={cfg.variant} className="flex items-center gap-1 text-[10px]">
                        <SIcon className={cn("w-2.5 h-2.5", job.status === "ACTIVE" && "animate-spin")} />
                        {cfg.label}
                      </Badge>
                      {job.attempts > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                          Attempt {job.attempts}/{job.maxAttempts}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                      {job.scheduledPost?.title ?? job.scheduledPost?.platform ?? `Job #${job.bullmqJobId}`}
                    </p>
                    {job.failedReason && (
                      <p className="text-[11px] text-red-400 mt-0.5 truncate">{job.failedReason}</p>
                    )}
                    <div className="flex items-center gap-3 mt-0.5 text-[10px] text-muted-foreground">
                      <span>{format(new Date(job.createdAt), "MMM d, HH:mm:ss")}</span>
                      {job.processedAt && (
                        <span>Started: {format(new Date(job.processedAt), "HH:mm:ss")}</span>
                      )}
                      {job.finishedAt && (
                        <span>Finished: {format(new Date(job.finishedAt), "HH:mm:ss")}</span>
                      )}
                    </div>
                  </div>

                  {canCancel && (
                    <Button
                      variant="ghost" size="icon"
                      className="h-7 w-7 text-destructive shrink-0"
                      disabled={cancelling === job.id}
                      onClick={() => handleCancel(job.id)}
                    >
                      {cancelling === job.id
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : <Trash2 className="w-3.5 h-3.5" />
                      }
                    </Button>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
