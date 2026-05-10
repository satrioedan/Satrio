"use client";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Youtube, Upload, Sparkles, Loader2, Plus, Clock, CheckCircle2,
  XCircle, ExternalLink, Trash2, Play, AlignLeft, Hash, List,
  RefreshCw, AlertTriangle, Users, Send,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Input }    from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label }    from "@/components/ui/label";
import { Badge }    from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn }     from "@/lib/utils";
import { useSocialStore, type SocialAccount, type ScheduledPost } from "@/store/social-store";
import { YT_CATEGORIES } from "@/lib/youtube/client";

interface CommunityPost {
  id: string; content: string; imageUrl: string | null; pollOptions: string[];
  isPoll: boolean; status: string; scheduledAt: string | null;
  publishedAt: string | null; platformPostId: string | null;
  errorMessage: string | null; createdAt: string;
}

interface Props {
  ytAccounts:      SocialAccount[];
  initialPosts:    ScheduledPost[];
  communityPosts:  CommunityPost[];
  hasOpenAI:       boolean;
}

const STATUS_CFG: Record<string, { label: string; color: string; variant: any }> = {
  DRAFT:      { label: "Draft",      color: "text-muted-foreground", variant: "outline"    },
  SCHEDULED:  { label: "Scheduled",  color: "text-yellow-400",       variant: "warning"    },
  QUEUED:     { label: "Queued",     color: "text-blue-400",         variant: "processing" },
  PUBLISHING: { label: "Publishing", color: "text-blue-400",         variant: "processing" },
  PUBLISHED:  { label: "Published",  color: "text-green-400",        variant: "success"    },
  FAILED:     { label: "Failed",     color: "text-red-400",          variant: "error"      },
};

export function YouTubeClient({ ytAccounts, initialPosts, communityPosts: initComm, hasOpenAI }: Props) {
  const { posts, setPosts, addPost, updatePost, removePost } = useSocialStore();
  const [tab, setTab]               = useState("upload");
  const [selAccount, setSelAccount] = useState(ytAccounts[0]?.id ?? "");
  const [loading, setLoading]       = useState(false);
  const [genLoading, setGenLoading] = useState(false);

  // Upload form
  const [videoUrl,   setVideoUrl]   = useState("");
  const [thumbUrl,   setThumbUrl]   = useState("");
  const [title,      setTitle]      = useState("");
  const [desc,       setDesc]       = useState("");
  const [tags,       setTags]       = useState("");
  const [category,   setCategory]   = useState("22");
  const [privacy,    setPrivacy]    = useState("public");
  const [isShorts,   setIsShorts]   = useState(false);
  const [schedAt,    setSchedAt]    = useState("");
  const [notify,     setNotify]     = useState(true);
  const [chapters,   setChapters]   = useState("");
  const [topic,      setTopic]      = useState("");

  // Community form
  const [commContent, setCommContent] = useState("");
  const [commImg,     setCommImg]     = useState("");
  const [pollOpts,    setPollOpts]    = useState("");
  const [commPosts,   setCommPosts]   = useState<CommunityPost[]>(initComm);
  const [commLoading, setCommLoading] = useState(false);

  useEffect(() => {
    const ytPosts = initialPosts.filter((p) => p.platform === "YOUTUBE");
    const existing = posts.filter((p) => p.platform !== "YOUTUBE");
    setPosts([...ytPosts, ...existing]);
  }, []); // eslint-disable-line

  const ytPosts = posts.filter((p) => p.platform === "YOUTUBE");

  // ── Smart Metadata ──────────────────────────────────────────────
  async function handleGenMeta() {
    if (!topic.trim()) { toast.error("Enter a topic first"); return; }
    setGenLoading(true);
    try {
      const res  = await fetch("/api/social/youtube/smart-metadata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, isShorts }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setTitle(data.metadata.title ?? "");
      setDesc(data.metadata.description ?? "");
      setTags((data.metadata.tags ?? []).join(", "));
      if (data.metadata.chapters?.length) {
        setChapters(
          data.metadata.chapters
            .map((c: { title: string; startTime: number }) => `${c.startTime} ${c.title}`)
            .join("\n")
        );
      }
      toast.success("Smart metadata generated!");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setGenLoading(false); }
  }

  // ── Schedule / Upload ────────────────────────────────────────────
  async function handleSubmit() {
    if (!selAccount)  { toast.error("Select a YouTube channel"); return; }
    if (!videoUrl)    { toast.error("Enter a video URL");         return; }
    if (!title.trim()){ toast.error("Title is required");         return; }

    const parsedChapters = chapters.trim()
      ? chapters.trim().split("\n").map((line) => {
          const parts = line.trim().split(" ");
          const t     = parseInt(parts[0], 10) || 0;
          const name  = parts.slice(1).join(" ") || "Chapter";
          return { startTime: t, title: name };
        })
      : undefined;

    setLoading(true);
    try {
      const res  = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          socialAccountId:     selAccount,
          platform:            "YOUTUBE",
          postType:            isShorts ? "YT_SHORT" : "YT_VIDEO",
          title,
          description:         desc,
          tags:                tags.split(",").map((t) => t.trim()).filter(Boolean),
          videoUrl,
          thumbnailUrl:        thumbUrl || undefined,
          ytCategory:          category,
          ytPrivacy:           privacy,
          ytIsShorts:          isShorts,
          ytChapters:          parsedChapters,
          ytNotifySubscribers: notify,
          scheduledAt:         schedAt || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // Publish immediately if no schedule
      if (!schedAt) {
        const pubRes  = await fetch(`/api/social/posts/${data.post.id}`, { method: "POST" });
        const pubData = await pubRes.json();
        addPost(pubData.post);
        toast.success("Video upload started!");
      } else {
        addPost(data.post);
        toast.success(`Scheduled for ${format(new Date(schedAt), "MMM d, HH:mm")}`);
      }

      // Reset form
      setVideoUrl(""); setThumbUrl(""); setTitle(""); setDesc("");
      setTags(""); setSchedAt(""); setChapters("");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  // ── Community Post ───────────────────────────────────────────────
  async function handleCommunityPost() {
    if (!selAccount || !commContent.trim()) {
      toast.error("Select account and enter content"); return;
    }
    setCommLoading(true);
    try {
      const res  = await fetch("/api/social/youtube/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          socialAccountId: selAccount,
          content:         commContent,
          imageUrl:        commImg || undefined,
          pollOptions:     pollOpts ? pollOpts.split("\n").filter(Boolean) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCommPosts((prev) => [data.post, ...prev]);
      setCommContent(""); setCommImg(""); setPollOpts("");
      toast.success("Community post published!");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setCommLoading(false); }
  }

  async function handleDeletePost(id: string) {
    try {
      await fetch(`/api/social/posts/${id}`, { method: "DELETE" });
      removePost(id);
      toast.success("Deleted");
    } catch { toast.error("Failed to delete"); }
  }

  if (ytAccounts.length === 0) {
    return (
      <Card className="border-dashed border-red-500/20">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <Youtube className="w-12 h-12 text-red-400 mb-4" />
          <p className="font-semibold text-lg mb-2">No YouTube Channel Connected</p>
          <p className="text-sm text-muted-foreground mb-6">Connect your channel to start automating uploads</p>
          <a href="/api/social/youtube/connect">
            <Button className="bg-red-500 hover:bg-red-600 text-white border-0">
              <Youtube className="w-4 h-4 mr-2" /> Connect YouTube
            </Button>
          </a>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Account selector */}
      <div className="flex items-center gap-3">
        <Label className="shrink-0">Channel:</Label>
        <Select value={selAccount} onValueChange={setSelAccount}>
          <SelectTrigger className="w-72">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ytAccounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                <span className="flex items-center gap-2">
                  <Youtube className="w-3.5 h-3.5 text-red-400" />
                  {a.accountName}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <a href="/api/social/youtube/connect">
          <Button variant="outline" size="sm" className="h-8">
            <Plus className="w-3.5 h-3.5 mr-1" /> Add Channel
          </Button>
        </a>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="upload">
            <Upload className="w-3.5 h-3.5 mr-1.5" /> Upload Video
          </TabsTrigger>
          <TabsTrigger value="community">
            <AlignLeft className="w-3.5 h-3.5 mr-1.5" /> Community Posts
          </TabsTrigger>
          <TabsTrigger value="history">
            <List className="w-3.5 h-3.5 mr-1.5" /> History
            <Badge variant="secondary" className="ml-1.5 text-[10px]">{ytPosts.length}</Badge>
          </TabsTrigger>
        </TabsList>

        {/* ── Upload ─────────────────────────────────────────────── */}
        <TabsContent value="upload" className="mt-6">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="space-y-5">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    Smart Metadata (AI)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {!hasOpenAI && (
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Add OpenAI key in Settings to use AI metadata generation
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Input
                      placeholder="Video topic / title idea..."
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="flex-1"
                    />
                    <Button
                      onClick={handleGenMeta}
                      disabled={genLoading || !hasOpenAI}
                      className="bg-gradient-nexus border-0 text-white hover:opacity-90 shrink-0"
                    >
                      {genLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    </Button>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Switch checked={isShorts} onCheckedChange={setIsShorts} />
                    <span>YouTube Shorts mode</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Video Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Video URL *</Label>
                    <Input placeholder="https://..." value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Title *</Label>
                    <Input placeholder="Enter video title..." value={title} onChange={(e) => setTitle(e.target.value)} />
                    <p className="text-[10px] text-muted-foreground text-right">{title.length}/100</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Description</Label>
                    <Textarea placeholder="Video description..." value={desc} onChange={(e) => setDesc(e.target.value)} rows={5} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tags (comma-separated)</Label>
                    <Input placeholder="tag1, tag2, tag3..." value={tags} onChange={(e) => setTags(e.target.value)} />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Chapters (one per line: &quot;60 Chapter Title&quot;)</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    placeholder={"0 Intro\n60 Main Topic\n300 Conclusion"}
                    value={chapters}
                    onChange={(e) => setChapters(e.target.value)}
                    rows={4}
                    className="font-mono text-xs"
                  />
                </CardContent>
              </Card>
            </div>

            <div className="space-y-5">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Thumbnail & Settings</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Thumbnail URL</Label>
                    <Input placeholder="https://... (1280×720 JPG/PNG)" value={thumbUrl} onChange={(e) => setThumbUrl(e.target.value)} />
                    {thumbUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumbUrl} alt="thumb preview" className="w-full aspect-video object-cover rounded-lg mt-2" />
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Category</Label>
                      <Select value={category} onValueChange={setCategory}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {YT_CATEGORIES.map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Privacy</Label>
                      <Select value={privacy} onValueChange={setPrivacy}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="public">Public</SelectItem>
                          <SelectItem value="unlisted">Unlisted</SelectItem>
                          <SelectItem value="private">Private</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <Label className="cursor-pointer">Notify subscribers</Label>
                    <Switch checked={notify} onCheckedChange={setNotify} />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Schedule</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Publish Date &amp; Time (leave empty to publish now)</Label>
                    <Input type="datetime-local" value={schedAt} onChange={(e) => setSchedAt(e.target.value)} />
                  </div>
                  <Button
                    className="w-full bg-red-500 hover:bg-red-600 text-white border-0 h-11"
                    onClick={handleSubmit}
                    disabled={loading}
                  >
                    {loading ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Processing...</>
                    ) : schedAt ? (
                      <><Clock className="w-4 h-4 mr-2" />Schedule Upload</>
                    ) : (
                      <><Upload className="w-4 h-4 mr-2" />Upload Now</>
                    )}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ── Community ───────────────────────────────────────────── */}
        <TabsContent value="community" className="mt-6">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Users className="w-4 h-4 text-red-400" /> New Community Post
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Content *</Label>
                  <Textarea
                    placeholder="Share an update with your community..."
                    value={commContent}
                    onChange={(e) => setCommContent(e.target.value)}
                    rows={4}
                  />
                  <p className="text-[10px] text-muted-foreground text-right">{commContent.length}/5000</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Image URL (optional)</Label>
                  <Input placeholder="https://..." value={commImg} onChange={(e) => setCommImg(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Poll Options (one per line, optional)</Label>
                  <Textarea
                    placeholder={"Option A\nOption B\nOption C"}
                    value={pollOpts}
                    onChange={(e) => setPollOpts(e.target.value)}
                    rows={3}
                  />
                </div>
                <Button
                  className="w-full bg-red-500 hover:bg-red-600 text-white border-0"
                  onClick={handleCommunityPost}
                  disabled={commLoading}
                >
                  {commLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                  Post to Community
                </Button>
              </CardContent>
            </Card>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Recent Community Posts</h3>
              {commPosts.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    No community posts yet
                  </CardContent>
                </Card>
              ) : commPosts.map((p) => (
                <Card key={p.id}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm line-clamp-3 flex-1">{p.content}</p>
                      <Badge variant={STATUS_CFG[p.status]?.variant ?? "outline"} className="text-[10px] shrink-0">
                        {STATUS_CFG[p.status]?.label ?? p.status}
                      </Badge>
                    </div>
                    {p.isPoll && (
                      <div className="flex flex-wrap gap-1">
                        {p.pollOptions.map((o, i) => (
                          <Badge key={i} variant="secondary" className="text-xs">{o}</Badge>
                        ))}
                      </div>
                    )}
                    <p className="text-[10px] text-muted-foreground">
                      {format(new Date(p.createdAt), "MMM d, HH:mm")}
                      {p.platformPostId && ` • ID: ${p.platformPostId}`}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ── History ─────────────────────────────────────────────── */}
        <TabsContent value="history" className="mt-6">
          {ytPosts.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center text-muted-foreground">
                No YouTube posts yet. Upload or schedule a video above.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {ytPosts.map((p) => {
                const cfg = STATUS_CFG[p.status] ?? STATUS_CFG.DRAFT;
                return (
                  <Card key={p.id}>
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center shrink-0">
                        {p.ytIsShorts ? <Play className="w-5 h-5 text-red-400" /> : <Youtube className="w-5 h-5 text-red-400" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate">{p.title ?? "Untitled"}</p>
                          <Badge variant={cfg.variant} className="text-[10px] shrink-0">{cfg.label}</Badge>
                          {p.ytIsShorts && <Badge variant="secondary" className="text-[10px]">Shorts</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {format(new Date(p.createdAt), "MMM d, HH:mm")}
                          {p.scheduledAt && ` • Sched: ${format(new Date(p.scheduledAt), "MMM d, HH:mm")}`}
                          {p.ytPrivacy && ` • ${p.ytPrivacy}`}
                        </p>
                        {p.errorMessage && (
                          <p className="text-xs text-red-400 mt-1">{p.errorMessage}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {p.platformUrl && (
                          <a href={p.platformUrl} target="_blank" rel="noopener noreferrer">
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Button>
                          </a>
                        )}
                        <Button
                          variant="ghost" size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => handleDeletePost(p.id)}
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
        </TabsContent>
      </Tabs>
    </div>
  );
}
