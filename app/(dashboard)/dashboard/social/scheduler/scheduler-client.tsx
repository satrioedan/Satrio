"use client";

import { useState, useEffect } from "react";
import { toast }               from "sonner";
import { format }              from "date-fns";
import {
  Calendar, Youtube, Facebook, CheckCircle2, XCircle,
  Clock, Loader2, Trash2, ExternalLink, Play, Filter,
  RefreshCw, BarChart3, Activity,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Badge }    from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface PostRow {
  id:            string;
  platform:      "YOUTUBE" | "FACEBOOK";
  postType:      string;
  status:        string;
  title:         string | null;
  description:   string | null;
  scheduledAt:   string | null;
  publishedAt:   string | null;
  platformUrl:   string | null;
  errorMessage:  string | null;
  retryCount:    number;
  createdAt:     string;
  accountName:   string;
  accountAvatar: string | null;
}

interface JobRow {
  id:            string;
  platform:      string;
  status:        string;
  attemptNumber: number;
  startedAt:     string | null;
  completedAt:   string | null;
  errorMessage:  string | null;
  createdAt:     string;
}

interface Stats {
  total:     number;
  scheduled: number;
  published: number;
  failed:    number;
  draft:     number;
}

interface Props {
  initialPosts: PostRow[];
  initialJobs:  JobRow[];
  stats:        Stats;
}

const STATUS_CFG: Record<string, { label: string; variant: any; icon: React.ElementType }> = {
  DRAFT:      { label: "Draft",      variant: "outline",    icon: Clock         },
  SCHEDULED:  { label: "Scheduled",  variant: "warning",    icon: Calendar      },
  QUEUED:     { label: "Queued",     variant: "processing", icon: Loader2       },
  PUBLISHING: { label: "Publishing", variant: "processing", icon: Loader2       },
  PUBLISHED:  { label: "Published",  variant: "success",    icon: CheckCircle2  },
  FAILED:     { label: "Failed",     variant: "error",      icon: XCircle       },
  CANCELLED:  { label: "Cancelled",  variant: "outline",    icon: XCircle       },
  PAUSED:     { label: "Paused",     variant: "secondary",  icon: Clock         },
};

export function SchedulerClient({ initialPosts, initialJobs, stats }: Props) {
  const [posts,       setPosts]       = useState<PostRow[]>(initialPosts);
  const [jobs,        setJobs]        = useState<JobRow[]>(initialJobs);
  const [filterPlatform, setFilterPlatform] = useState("ALL");
  const [filterStatus,   setFilterStatus]   = useState("ALL");
  const [publishing,  setPublishing]  = useState<string | null>(null);

  const filtered = posts.filter((p) => {
    if (filterPlatform !== "ALL" && p.platform !== filterPlatform) return false;
    if (filterStatus   !== "ALL" && p.status   !== filterStatus)   return false;
    return true;
  });

  async function handlePublishNow(id: string) {
    setPublishing(id);
    try {
      const res  = await fetch(`/api/social/posts/${id}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPosts((prev) =>
        prev.map((p) => p.id === id ? { ...p, status: data.post.status, publishedAt: data.post.publishedAt, platformUrl: data.post.platformUrl } : p)
      );
      toast.success("Published!");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setPublishing(null); }
  }

  async function handleDelete(id: string) {
    try {
      await fetch(`/api/social/posts/${id}`, { method: "DELETE" });
      setPosts((prev) => prev.filter((p) => p.id !== id));
      toast.success("Deleted");
    } catch { toast.error("Failed to delete"); }
  }

  async function handleCancel(id: string) {
    try {
      await fetch(`/api/social/posts/${id}`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ status: "CANCELLED" }),
      });
      setPosts((prev) => prev.map((p) => p.id === id ? { ...p, status: "CANCELLED" } : p));
      toast.success("Cancelled");
    } catch { toast.error("Failed to cancel"); }
  }

  const statCards = [
    { label: "Total",     value: stats.total,     icon: BarChart3,    color: "text-violet-400", bg: "bg-violet-500/10" },
    { label: "Scheduled", value: stats.scheduled, icon: Calendar,     color: "text-yellow-400", bg: "bg-yellow-500/10" },
    { label: "Published", value: stats.published, icon: CheckCircle2, color: "text-green-400",  bg: "bg-green-500/10"  },
    { label: "Failed",    value: stats.failed,    icon: XCircle,      color: "text-red-400",    bg: "bg-red-500/10"    },
  ];

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", s.bg)}>
                  <Icon className={cn("w-5 h-5", s.color)} />
                </div>
                <div>
                  <p className="text-2xl font-bold">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <Select value={filterPlatform} onValueChange={setFilterPlatform}>
          <SelectTrigger className="w-40 h-9">
            <SelectValue placeholder="Platform" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Platforms</SelectItem>
            <SelectItem value="YOUTUBE">YouTube</SelectItem>
            <SelectItem value="FACEBOOK">Facebook</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-40 h-9">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {Object.entries(STATUS_CFG).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-muted-foreground">{filtered.length} posts</span>
      </div>

      {/* Posts table */}
      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-muted-foreground text-sm">
            No scheduled posts found
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((p) => {
            const cfg    = STATUS_CFG[p.status] ?? STATUS_CFG.DRAFT;
            const SIcon  = cfg.icon;
            const isYT   = p.platform === "YOUTUBE";
            const canPub = ["DRAFT", "SCHEDULED", "FAILED"].includes(p.status);
            const canCan = ["SCHEDULED", "DRAFT"].includes(p.status);
            return (
              <Card key={p.id} className={cn("transition-all", p.status === "PUBLISHED" && "opacity-70")}>
                <CardContent className="p-4 flex items-center gap-4">
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                    isYT ? "bg-red-500/10" : "bg-blue-500/10"
                  )}>
                    {isYT
                      ? <Youtube   className="w-5 h-5 text-red-400" />
                      : <Facebook  className="w-5 h-5 text-blue-400" />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium truncate max-w-xs">
                        {p.title ?? p.description?.substring(0, 50) ?? "Untitled"}
                      </p>
                      <Badge variant={cfg.variant} className="text-[10px] flex items-center gap-0.5 shrink-0">
                        <SIcon className={cn("w-2.5 h-2.5", ["QUEUED","PUBLISHING"].includes(p.status) && "animate-spin")} />
                        {cfg.label}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px] shrink-0">
                        {p.postType.replace("_", " ")}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 text-[11px] text-muted-foreground">
                      <span>{p.accountName}</span>
                      {p.scheduledAt && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(p.scheduledAt), "MMM d, HH:mm")}
                        </span>
                      )}
                      {p.publishedAt && (
                        <span className="flex items-center gap-1 text-green-400">
                          <CheckCircle2 className="w-3 h-3" />
                          {format(new Date(p.publishedAt), "MMM d, HH:mm")}
                        </span>
                      )}
                      {p.retryCount > 0 && (
                        <span className="text-yellow-400">Retry #{p.retryCount}</span>
                      )}
                    </div>
                    {p.errorMessage && (
                      <p className="text-xs text-red-400 mt-1 line-clamp-1">{p.errorMessage}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {canPub && (
                      <Button
                        variant="outline" size="sm"
                        className="h-7 text-xs"
                        disabled={publishing === p.id}
                        onClick={() => handlePublishNow(p.id)}
                      >
                        {publishing === p.id
                          ? <Loader2 className="w-3 h-3 animate-spin" />
                          : <Play className="w-3 h-3 mr-1" />
                        }
                        Publish
                      </Button>
                    )}
                    {canCan && (
                      <Button
                        variant="ghost" size="icon"
                        className="h-7 w-7 text-muted-foreground"
                        onClick={() => handleCancel(p.id)}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </Button>
                    )}
                    {p.platformUrl && (
                      <a href={p.platformUrl} target="_blank" rel="noopener noreferrer">
                        <Button variant="ghost" size="icon" className="h-7 w-7">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Button>
                      </a>
                    )}
                    <Button
                      variant="ghost" size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() => handleDelete(p.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Job log */}
      {jobs.length > 0 && (
        <div className="space-y-3 mt-8">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Activity className="w-4 h-4 text-muted-foreground" />
            Recent Job Log
          </h2>
          <Card>
            <CardContent className="p-0 divide-y divide-border">
              {jobs.map((j) => (
                <div key={j.id} className="flex items-center gap-3 px-4 py-3">
                  <div className={cn(
                    "w-2 h-2 rounded-full shrink-0",
                    j.status === "SUCCESS"  ? "bg-green-400" :
                    j.status === "FAILED"   ? "bg-red-400"   :
                    j.status === "RUNNING"  ? "bg-blue-400 animate-pulse" : "bg-muted"
                  )} />
                  <Badge variant="outline" className="text-[10px] shrink-0">{j.platform}</Badge>
                  <span className={cn("text-xs font-medium",
                    j.status === "SUCCESS" ? "text-green-400" :
                    j.status === "FAILED"  ? "text-red-400"   : "text-muted-foreground"
                  )}>{j.status}</span>
                  {j.attemptNumber > 1 && (
                    <span className="text-[10px] text-yellow-400">Attempt #{j.attemptNumber}</span>
                  )}
                  {j.errorMessage && (
                    <span className="text-xs text-red-400 flex-1 truncate">{j.errorMessage}</span>
                  )}
                  <span className="text-[10px] text-muted-foreground ml-auto shrink-0">
                    {format(new Date(j.createdAt), "MMM d, HH:mm:ss")}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
