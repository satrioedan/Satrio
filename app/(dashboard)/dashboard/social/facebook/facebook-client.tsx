"use client";

import { useState, useEffect } from "react";
import { toast }               from "sonner";
import { format }              from "date-fns";
import {
  Facebook, Upload, Loader2, Plus, Clock, CheckCircle2,
  ExternalLink, Trash2, Image, Video, LayoutGrid,
  BookOpen, List, Send, AlertTriangle, Play,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Input }    from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label }    from "@/components/ui/label";
import { Badge }    from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useSocialStore, type SocialAccount, type ScheduledPost, type PostType } from "@/store/social-store";

interface Props {
  fbAccounts:   SocialAccount[];
  initialPosts: ScheduledPost[];
}

const STATUS_CFG: Record<string, { label: string; variant: any }> = {
  DRAFT:      { label: "Draft",      variant: "outline"    },
  SCHEDULED:  { label: "Scheduled",  variant: "warning"    },
  QUEUED:     { label: "Queued",     variant: "processing" },
  PUBLISHING: { label: "Publishing", variant: "processing" },
  PUBLISHED:  { label: "Published",  variant: "success"    },
  FAILED:     { label: "Failed",     variant: "error"      },
};

const POST_TYPE_CFG: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  FB_FEED:     { label: "Feed Post",  icon: BookOpen,    color: "text-blue-400" },
  FB_REEL:     { label: "Reel",       icon: Play,        color: "text-purple-400" },
  FB_STORY:    { label: "Story",      icon: BookOpen,    color: "text-pink-400" },
  FB_CAROUSEL: { label: "Carousel",   icon: LayoutGrid,  color: "text-cyan-400" },
};

export function FacebookClient({ fbAccounts, initialPosts }: Props) {
  const { posts, setPosts, addPost, removePost } = useSocialStore();
  const [tab,        setTab]        = useState("compose");
  const [postTab,    setPostTab]    = useState<PostType>("FB_FEED");
  const [selAccount, setSelAccount] = useState(fbAccounts[0]?.id ?? "");
  const [loading,    setLoading]    = useState(false);

  // Feed form
  const [feedMsg,    setFeedMsg]    = useState("");
  const [feedImgs,   setFeedImgs]   = useState("");       // comma-separated URLs
  const [feedLink,   setFeedLink]   = useState("");
  const [feedSched,  setFeedSched]  = useState("");

  // Reel form
  const [reelUrl,    setReelUrl]    = useState("");
  const [reelDesc,   setReelDesc]   = useState("");
  const [reelSched,  setReelSched]  = useState("");

  // Story form
  const [storyUrl,   setStoryUrl]   = useState("");
  const [storyType,  setStoryType]  = useState<"image" | "video">("image");

  // Carousel form
  const [carMsg,     setCarMsg]     = useState("");
  const [carItems,   setCarItems]   = useState(
    '[{"imageUrl":"","title":"","description":"","link":""}]'
  );
  const [carSched,   setCarSched]   = useState("");

  useEffect(() => {
    const fbPosts = initialPosts.filter((p) => p.platform === "FACEBOOK");
    const rest    = posts.filter((p) => p.platform !== "FACEBOOK");
    setPosts([...fbPosts, ...rest]);
  }, []); // eslint-disable-line

  const fbPosts = posts.filter((p) => p.platform === "FACEBOOK");
  const selAcc  = fbAccounts.find((a) => a.id === selAccount);

  async function submit(postType: PostType, extra: Record<string, unknown>, schedAt?: string) {
    if (!selAccount) { toast.error("Select a Facebook page"); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/social/posts", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          socialAccountId: selAccount,
          platform:        "FACEBOOK",
          postType,
          fbPageId:        selAcc?.platformAccountId,
          scheduledAt:     schedAt || undefined,
          ...extra,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (!schedAt) {
        const pubRes  = await fetch(`/api/social/posts/${data.post.id}`, { method: "POST" });
        const pubData = await pubRes.json();
        addPost(pubData.post);
        toast.success("Post published!");
      } else {
        addPost(data.post);
        toast.success(`Scheduled for ${format(new Date(schedAt), "MMM d, HH:mm")}`);
      }
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  async function handleDeletePost(id: string) {
    try {
      await fetch(`/api/social/posts/${id}`, { method: "DELETE" });
      removePost(id);
      toast.success("Deleted");
    } catch { toast.error("Failed to delete"); }
  }

  if (fbAccounts.length === 0) {
    return (
      <Card className="border-dashed border-blue-500/20">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <Facebook className="w-12 h-12 text-blue-400 mb-4" />
          <p className="font-semibold text-lg mb-2">No Facebook Page Connected</p>
          <p className="text-sm text-muted-foreground mb-6">
            Connect your Facebook pages to start posting automatically
          </p>
          <a href="/api/social/facebook/connect">
            <Button className="bg-blue-600 hover:bg-blue-700 text-white border-0">
              <Facebook className="w-4 h-4 mr-2" /> Connect Facebook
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
        <Label className="shrink-0">Page:</Label>
        <Select value={selAccount} onValueChange={setSelAccount}>
          <SelectTrigger className="w-72">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {fbAccounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                <span className="flex items-center gap-2">
                  <Facebook className="w-3.5 h-3.5 text-blue-400" />
                  {a.accountName}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <a href="/api/social/facebook/connect">
          <Button variant="outline" size="sm" className="h-8">
            <Plus className="w-3.5 h-3.5 mr-1" /> Add Page
          </Button>
        </a>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="compose">
            <Send className="w-3.5 h-3.5 mr-1.5" /> Compose
          </TabsTrigger>
          <TabsTrigger value="history">
            <List className="w-3.5 h-3.5 mr-1.5" /> History
            <Badge variant="secondary" className="ml-1.5 text-[10px]">{fbPosts.length}</Badge>
          </TabsTrigger>
        </TabsList>

        {/* ── Compose ─────────────────────────────────────────────── */}
        <TabsContent value="compose" className="mt-6">
          <Tabs value={postTab as string} onValueChange={(v) => setPostTab(v as PostType)}>
            <TabsList>
              <TabsTrigger value="FB_FEED">
                <BookOpen className="w-3.5 h-3.5 mr-1.5" /> Feed
              </TabsTrigger>
              <TabsTrigger value="FB_REEL">
                <Video className="w-3.5 h-3.5 mr-1.5" /> Reel
              </TabsTrigger>
              <TabsTrigger value="FB_STORY">
                <Image className="w-3.5 h-3.5 mr-1.5" /> Story
              </TabsTrigger>
              <TabsTrigger value="FB_CAROUSEL">
                <LayoutGrid className="w-3.5 h-3.5 mr-1.5" /> Carousel
              </TabsTrigger>
            </TabsList>

            {/* Feed */}
            <TabsContent value="FB_FEED" className="mt-5">
              <Card className="max-w-2xl">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Feed Post</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Message *</Label>
                    <Textarea
                      placeholder="What's on your mind?"
                      value={feedMsg}
                      onChange={(e) => setFeedMsg(e.target.value)}
                      rows={4}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Image URLs (comma-separated, up to 10)</Label>
                    <Input placeholder="https://img1.jpg, https://img2.jpg" value={feedImgs} onChange={(e) => setFeedImgs(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Link (optional)</Label>
                    <Input placeholder="https://yoursite.com" value={feedLink} onChange={(e) => setFeedLink(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Schedule (leave empty to post now)</Label>
                    <Input type="datetime-local" value={feedSched} onChange={(e) => setFeedSched(e.target.value)} />
                  </div>
                  <Button
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white border-0 h-11"
                    disabled={loading || !feedMsg.trim()}
                    onClick={() => submit("FB_FEED", {
                      description: feedMsg,
                      imageUrls:   feedImgs ? feedImgs.split(",").map((s) => s.trim()).filter(Boolean) : [],
                      title:       feedLink || undefined,
                    }, feedSched)}
                  >
                    {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                    {feedSched ? "Schedule Post" : "Post Now"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Reel */}
            <TabsContent value="FB_REEL" className="mt-5">
              <Card className="max-w-2xl">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Upload Reel</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Video URL * (MP4)</Label>
                    <Input placeholder="https://cdn.example.com/video.mp4" value={reelUrl} onChange={(e) => setReelUrl(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Description</Label>
                    <Textarea placeholder="Reel description..." value={reelDesc} onChange={(e) => setReelDesc(e.target.value)} rows={3} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Schedule</Label>
                    <Input type="datetime-local" value={reelSched} onChange={(e) => setReelSched(e.target.value)} />
                  </div>
                  <Button
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white border-0 h-11"
                    disabled={loading || !reelUrl}
                    onClick={() => submit("FB_REEL", { videoUrl: reelUrl, description: reelDesc }, reelSched)}
                  >
                    {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                    {reelSched ? "Schedule Reel" : "Upload Reel Now"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Story */}
            <TabsContent value="FB_STORY" className="mt-5">
              <Card className="max-w-2xl">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Post Story</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setStoryType("image")}
                      className={cn("flex items-center gap-2 p-3 rounded-xl border text-sm font-medium transition-all",
                        storyType === "image" ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-border/60"
                      )}
                    >
                      <Image className="w-4 h-4" /> Image Story
                    </button>
                    <button
                      onClick={() => setStoryType("video")}
                      className={cn("flex items-center gap-2 p-3 rounded-xl border text-sm font-medium transition-all",
                        storyType === "video" ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-border/60"
                      )}
                    >
                      <Video className="w-4 h-4" /> Video Story
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    <Label>{storyType === "image" ? "Image" : "Video"} URL *</Label>
                    <Input
                      placeholder={storyType === "image" ? "https://img.jpg" : "https://video.mp4"}
                      value={storyUrl}
                      onChange={(e) => setStoryUrl(e.target.value)}
                    />
                  </div>
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Stories expire after 24 hours and cannot be scheduled in advance
                  </div>
                  <Button
                    className="w-full bg-pink-600 hover:bg-pink-700 text-white border-0 h-11"
                    disabled={loading || !storyUrl}
                    onClick={() => submit("FB_STORY", {
                      videoUrl:  storyType === "video" ? storyUrl : undefined,
                      imageUrls: storyType === "image" ? [storyUrl] : [],
                    })}
                  >
                    {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <BookOpen className="w-4 h-4 mr-2" />}
                    Post Story Now
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Carousel */}
            <TabsContent value="FB_CAROUSEL" className="mt-5">
              <Card className="max-w-2xl">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Carousel Post</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Main Message</Label>
                    <Textarea placeholder="Carousel caption..." value={carMsg} onChange={(e) => setCarMsg(e.target.value)} rows={3} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Carousel Items (JSON array)</Label>
                    <Textarea
                      className="font-mono text-xs"
                      rows={8}
                      value={carItems}
                      onChange={(e) => setCarItems(e.target.value)}
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Each item: {"{ imageUrl, title?, description?, link? }"}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Schedule</Label>
                    <Input type="datetime-local" value={carSched} onChange={(e) => setCarSched(e.target.value)} />
                  </div>
                  <Button
                    className="w-full bg-cyan-600 hover:bg-cyan-700 text-white border-0 h-11"
                    disabled={loading}
                    onClick={() => {
                      let items;
                      try { items = JSON.parse(carItems); } catch { toast.error("Invalid JSON in carousel items"); return; }
                      submit("FB_CAROUSEL", { description: carMsg, fbCarouselItems: items }, carSched);
                    }}
                  >
                    {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <LayoutGrid className="w-4 h-4 mr-2" />}
                    {carSched ? "Schedule Carousel" : "Post Carousel Now"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </TabsContent>

        {/* ── History ─────────────────────────────────────────────── */}
        <TabsContent value="history" className="mt-6">
          {fbPosts.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center text-muted-foreground">
                No Facebook posts yet
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {fbPosts.map((p) => {
                const statusCfg  = STATUS_CFG[p.status] ?? STATUS_CFG.DRAFT;
                const typeCfg    = POST_TYPE_CFG[p.postType] ?? { label: p.postType, icon: Send, color: "text-muted-foreground" };
                const TypeIcon   = typeCfg.icon;
                return (
                  <Card key={p.id}>
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
                        <TypeIcon className={cn("w-5 h-5", typeCfg.color)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className="text-[10px]">{typeCfg.label}</Badge>
                          <Badge variant={statusCfg.variant} className="text-[10px]">{statusCfg.label}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-1 mt-0.5">
                          {p.description ?? p.title ?? "No content"}
                        </p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          {format(new Date(p.createdAt), "MMM d, HH:mm")}
                          {p.scheduledAt && ` • Scheduled: ${format(new Date(p.scheduledAt), "MMM d, HH:mm")}`}
                        </p>
                        {p.errorMessage && (
                          <p className="text-xs text-red-400 mt-1">{p.errorMessage}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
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
