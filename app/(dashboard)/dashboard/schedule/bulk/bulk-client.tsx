"use client";

import { useState, useEffect } from "react";
import { toast }               from "sonner";
import { format }              from "date-fns";
import {
  Plus, Trash2, Loader2, Youtube, Facebook, Instagram,
  Clock, CheckCircle2, XCircle, BarChart3, Calendar,
  Layers, Play, Pause, LayoutGrid, Zap, RefreshCw,
  ChevronDown, ChevronUp, Hash,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Input }    from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label }    from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge }    from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Switch }   from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useBulkStore, type BulkScheduleItem } from "@/store/schedule-store";

type Platform = "YOUTUBE" | "FACEBOOK" | "INSTAGRAM" | "TIKTOK" | "TWITTER";
type PostType = string;

interface PostItem {
  socialAccountId: string;
  platform:        Platform;
  postType:        PostType;
  title:           string;
  description:     string;
  hashtags:        string;
  videoUrl:        string;
  imageUrls:       string;
  thumbnailUrl:    string;
}

interface Account {
  id:                string;
  platform:          Platform;
  accountName:       string;
  accountHandle:     string | null;
  avatarUrl:         string | null;
  platformAccountId: string;
}

const PLATFORM_CFG: Record<Platform, { label: string; color: string; bg: string; icon: React.ElementType; postTypes: { value: string; label: string }[] }> = {
  YOUTUBE:   {
    label: "YouTube", color: "text-red-400", bg: "bg-red-500/10", icon: Youtube,
    postTypes: [
      { value: "YT_VIDEO", label: "Video" },
      { value: "YT_SHORT", label: "Short" },
      { value: "YT_COMMUNITY", label: "Community Post" },
    ],
  },
  FACEBOOK:  {
    label: "Facebook", color: "text-blue-400", bg: "bg-blue-500/10", icon: Facebook,
    postTypes: [
      { value: "FB_FEED",     label: "Feed Post" },
      { value: "FB_REEL",     label: "Reel" },
      { value: "FB_STORY",    label: "Story" },
      { value: "FB_CAROUSEL", label: "Carousel" },
    ],
  },
  INSTAGRAM: {
    label: "Instagram", color: "text-pink-400", bg: "bg-pink-500/10", icon: Instagram,
    postTypes: [
      { value: "IG_IMAGE",    label: "Image" },
      { value: "IG_VIDEO",    label: "Video" },
      { value: "IG_REEL",     label: "Reel" },
      { value: "IG_STORY",    label: "Story" },
      { value: "IG_CAROUSEL", label: "Carousel" },
    ],
  },
  TIKTOK: {
    label: "TikTok", color: "text-cyan-400", bg: "bg-cyan-500/10", icon: Hash,
    postTypes: [{ value: "TT_VIDEO", label: "Video" }],
  },
  TWITTER: {
    label: "Twitter/X", color: "text-slate-400", bg: "bg-slate-500/10", icon: Clock,
    postTypes: [
      { value: "TW_TWEET",  label: "Tweet" },
      { value: "TW_THREAD", label: "Thread" },
      { value: "TW_POLL",   label: "Poll" },
    ],
  },
};

const STATUS_CFG: Record<string, { label: string; variant: any; icon: React.ElementType; color: string }> = {
  DRAFT:     { label: "Draft",     variant: "outline",    icon: Clock,        color: "text-muted-foreground" },
  ACTIVE:    { label: "Active",    variant: "processing", icon: Loader2,      color: "text-blue-400"          },
  PAUSED:    { label: "Paused",    variant: "warning",    icon: Pause,        color: "text-yellow-400"        },
  COMPLETED: { label: "Completed", variant: "success",    icon: CheckCircle2, color: "text-green-400"         },
  CANCELLED: { label: "Cancelled", variant: "outline",    icon: XCircle,      color: "text-muted-foreground" },
};

interface Props {
  accounts:     Account[];
  initialBulks: BulkScheduleItem[];
}

function defaultPost(accounts: Account[]): PostItem {
  const acc = accounts[0];
  return {
    socialAccountId: acc?.id ?? "",
    platform:        (acc?.platform ?? "YOUTUBE") as Platform,
    postType:        "YT_VIDEO",
    title:           "",
    description:     "",
    hashtags:        "",
    videoUrl:        "",
    imageUrls:       "",
    thumbnailUrl:    "",
  };
}

export function BulkScheduleClient({ accounts, initialBulks }: Props) {
  const { bulks, setBulks, addBulk, removeBulk } = useBulkStore();

  const [tab, setTab]           = useState<"create" | "history">("create");
  const [loading, setLoading]   = useState(false);
  const [expandedId, setExpanded] = useState<string | null>(null);

  // Form
  const [name,           setName]           = useState("");
  const [desc,           setDesc]           = useState("");
  const [startAt,        setStartAt]        = useState("");
  const [interval,       setInterval]       = useState(60);
  const [timezone,       setTimezone]       = useState("UTC");
  const [publishNow,     setPublishNow]     = useState(false);
  const [posts,          setPosts]          = useState<PostItem[]>([]);

  useEffect(() => {
    setBulks(initialBulks);
    if (accounts.length > 0) {
      setPosts([defaultPost(accounts)]);
    }
  }, []); // eslint-disable-line

  function addPostRow() {
    setPosts([...posts, defaultPost(accounts)]);
  }

  function removePostRow(i: number) {
    setPosts(posts.filter((_, idx) => idx !== i));
  }

  function updatePostRow<K extends keyof PostItem>(i: number, key: K, val: PostItem[K]) {
    setPosts(posts.map((p, idx) => {
      if (idx !== i) return p;
      const updated = { ...p, [key]: val };
      // Auto-set postType when platform changes
      if (key === "platform") {
        const first = PLATFORM_CFG[val as Platform]?.postTypes[0]?.value ?? "YT_VIDEO";
        updated.postType = first as PostType;
      }
      return updated;
    }));
  }

  async function handleSubmit() {
    if (!name.trim())  { toast.error("Campaign name required");  return; }
    if (!posts.length) { toast.error("Add at least one post");    return; }
    if (!publishNow && !startAt) { toast.error("Set a start time or enable Publish Now"); return; }

    const mappedPosts = posts.map((p) => ({
      socialAccountId: p.socialAccountId,
      platform:        p.platform,
      postType:        p.postType,
      title:           p.title || undefined,
      description:     p.description || undefined,
      hashtags:        p.hashtags ? p.hashtags.split(",").map((h) => h.trim()).filter(Boolean) : [],
      videoUrl:        p.videoUrl || undefined,
      imageUrls:       p.imageUrls ? p.imageUrls.split(",").map((u) => u.trim()).filter(Boolean) : [],
      thumbnailUrl:    p.thumbnailUrl || undefined,
    }));

    setLoading(true);
    try {
      const res  = await fetch("/api/schedule/bulk", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          name,
          description: desc || undefined,
          startAt:     publishNow ? new Date().toISOString() : startAt,
          intervalMinutes: interval,
          timezone,
          publishNow,
          posts: mappedPosts,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      addBulk(data.bulk);
      toast.success(`Bulk schedule "${name}" created with ${mappedPosts.length} posts!`);
      setTab("history");
      setName(""); setDesc(""); setStartAt(""); setPosts([defaultPost(accounts)]);
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this bulk schedule? Unposted posts will be cancelled.")) return;
    try {
      // Cancel all posts in this bulk
      await fetch(`/api/schedule/bulk/${id}`, { method: "DELETE" }).catch(() => {});
      removeBulk(id);
      toast.success("Deleted");
    } catch { toast.error("Failed to delete"); }
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList>
          <TabsTrigger value="create">
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Create Campaign
          </TabsTrigger>
          <TabsTrigger value="history">
            <Layers className="w-3.5 h-3.5 mr-1.5" /> History
            <Badge variant="secondary" className="ml-1.5 text-[10px]">{bulks.length}</Badge>
          </TabsTrigger>
        </TabsList>

        {/* ── Create ─────────────────────────────────────────────────── */}
        <TabsContent value="create" className="mt-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Campaign Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Campaign Name *</Label>
                  <Input placeholder="e.g. Week 23 Product Launch" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <Textarea placeholder="Optional notes..." value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Schedule Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Publish Now</Label>
                  <Switch checked={publishNow} onCheckedChange={setPublishNow} />
                </div>
                {!publishNow && (
                  <div className="space-y-1.5">
                    <Label>Start At *</Label>
                    <Input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Interval (min)</Label>
                    <Input type="number" min={1} max={1440} value={interval} onChange={(e) => setInterval(Number(e.target.value))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Timezone</Label>
                    <Select value={timezone} onValueChange={setTimezone}>
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["UTC","Asia/Jakarta","Asia/Bangkok","America/New_York","America/Los_Angeles","Europe/London","Europe/Paris"].map((tz) => (
                          <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Posts list */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Posts ({posts.length})</CardTitle>
                <div className="text-xs text-muted-foreground">
                  {!publishNow && startAt && posts.length > 0 && (
                    <span>
                      Last post: {format(
                        new Date(new Date(startAt).getTime() + (posts.length - 1) * interval * 60_000),
                        "MMM d, HH:mm"
                      )}
                    </span>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {posts.map((p, i) => {
                const cfg       = PLATFORM_CFG[p.platform];
                const Icon      = cfg.icon;
                const accForPlatform = accounts.filter((a) => a.platform === p.platform);
                const scheduledAt = !publishNow && startAt
                  ? new Date(new Date(startAt).getTime() + i * interval * 60_000)
                  : null;

                return (
                  <div key={i} className="p-4 rounded-xl border border-border space-y-3">
                    <div className="flex items-center gap-2">
                      <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center", cfg.bg)}>
                        <Icon className={cn("w-4 h-4", cfg.color)} />
                      </div>
                      <span className="text-sm font-medium">Post #{i + 1}</span>
                      {scheduledAt && (
                        <Badge variant="secondary" className="text-[10px] ml-auto">
                          <Calendar className="w-2.5 h-2.5 mr-1" />
                          {format(scheduledAt, "MMM d, HH:mm")}
                        </Badge>
                      )}
                      <Button
                        variant="ghost" size="icon"
                        className="h-7 w-7 text-destructive ml-auto shrink-0"
                        onClick={() => removePostRow(i)}
                        disabled={posts.length === 1}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Platform</Label>
                        <Select value={p.platform} onValueChange={(v) => updatePostRow(i, "platform", v as Platform)}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {Object.entries(PLATFORM_CFG).map(([k, v]) => (
                              <SelectItem key={k} value={k}>{v.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Account</Label>
                        <Select value={p.socialAccountId} onValueChange={(v) => updatePostRow(i, "socialAccountId", v)}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select..." /></SelectTrigger>
                          <SelectContent>
                            {accForPlatform.length === 0
                              ? <div className="px-2 py-1.5 text-xs text-muted-foreground">No {p.platform} accounts</div>
                              : accForPlatform.map((a) => (
                                  <SelectItem key={a.id} value={a.id}>{a.accountName}</SelectItem>
                                ))
                            }
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Post Type</Label>
                        <Select value={p.postType} onValueChange={(v) => updatePostRow(i, "postType", v)}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {cfg.postTypes.map((pt) => (
                              <SelectItem key={pt.value} value={pt.value}>{pt.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Title</Label>
                        <Input className="h-8 text-xs" placeholder="Post title..." value={p.title} onChange={(e) => updatePostRow(i, "title", e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Hashtags (comma-separated)</Label>
                        <Input className="h-8 text-xs" placeholder="travel, lifestyle, vlog" value={p.hashtags} onChange={(e) => updatePostRow(i, "hashtags", e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Video URL</Label>
                        <Input className="h-8 text-xs" placeholder="https://cdn.example.com/video.mp4" value={p.videoUrl} onChange={(e) => updatePostRow(i, "videoUrl", e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Image URLs (comma-separated)</Label>
                        <Input className="h-8 text-xs" placeholder="https://img1.jpg, ..." value={p.imageUrls} onChange={(e) => updatePostRow(i, "imageUrls", e.target.value)} />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Caption / Description</Label>
                      <Textarea
                        className="text-xs min-h-[60px]"
                        placeholder="Post caption..."
                        value={p.description}
                        onChange={(e) => updatePostRow(i, "description", e.target.value)}
                        rows={2}
                      />
                    </div>
                  </div>
                );
              })}

              <Button variant="outline" size="sm" onClick={addPostRow} className="w-full">
                <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Post
              </Button>
            </CardContent>
          </Card>

          <Button
            className="w-full bg-gradient-nexus border-0 text-white hover:opacity-90 h-11"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : publishNow ? <Zap className="w-4 h-4 mr-2" /> : <Calendar className="w-4 h-4 mr-2" />}
            {publishNow ? `Publish ${posts.length} Posts Now` : `Schedule ${posts.length} Posts`}
          </Button>
        </TabsContent>

        {/* ── History ────────────────────────────────────────────────── */}
        <TabsContent value="history" className="mt-6">
          {bulks.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center text-muted-foreground text-sm">
                No bulk campaigns yet
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {bulks.map((b) => {
                const cfg      = STATUS_CFG[b.status] ?? STATUS_CFG.DRAFT;
                const Icon     = cfg.icon;
                const progress = b.totalPosts > 0
                  ? Math.round((b.publishedCount / b.totalPosts) * 100)
                  : 0;
                const isExpanded = expandedId === b.id;

                return (
                  <Card key={b.id}>
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-semibold">{b.name}</h3>
                            <Badge variant={cfg.variant} className="flex items-center gap-1 text-[10px]">
                              <Icon className={cn("w-2.5 h-2.5", b.status === "ACTIVE" && "animate-spin")} />
                              {cfg.label}
                            </Badge>
                            {b.platforms.map((p) => {
                              const pc = PLATFORM_CFG[p as Platform];
                              const PI = pc?.icon;
                              return PI ? (
                                <PI key={p} className={cn("w-3.5 h-3.5", pc.color)} />
                              ) : null;
                            })}
                          </div>
                          {b.description && (
                            <p className="text-xs text-muted-foreground mt-1">{b.description}</p>
                          )}
                          <div className="flex items-center gap-3 mt-1 text-[11px] text-muted-foreground">
                            {b.startAt && <span>📅 {format(new Date(b.startAt), "MMM d, HH:mm")}</span>}
                            <span>⏱ {b.intervalMinutes}min interval</span>
                            <span>{b.timezone}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="ghost" size="icon" className="h-7 w-7"
                            onClick={() => setExpanded(isExpanded ? null : b.id)}
                          >
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </Button>
                          <Button
                            variant="ghost" size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => handleDelete(b.id)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>

                      {/* Progress */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">{b.publishedCount}/{b.totalPosts} published</span>
                          <span className="flex gap-3 text-muted-foreground">
                            {b.failedCount > 0 && <span className="text-red-400">{b.failedCount} failed</span>}
                            <span>{b.pendingCount} pending</span>
                          </span>
                        </div>
                        <Progress value={progress} className="h-1.5" />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
