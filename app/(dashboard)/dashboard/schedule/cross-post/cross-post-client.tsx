"use client";

import { useState } from "react";
import { toast }    from "sonner";
import {
  GitMerge, Youtube, Facebook, Instagram, Clock, Hash,
  Plus, Trash2, Loader2, Send, Calendar, Sparkles, Check,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Input }    from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label }    from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge }    from "@/components/ui/badge";
import { Switch }   from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type Platform = "YOUTUBE" | "FACEBOOK" | "INSTAGRAM" | "TIKTOK" | "TWITTER";

const PLATFORM_CFG: Record<Platform, {
  label: string; color: string; bg: string; border: string; icon: React.ElementType;
  defaultPostType: string;
}> = {
  YOUTUBE:   { label: "YouTube",   color: "text-red-400",   bg: "bg-red-500/10",   border: "border-red-500/30",   icon: Youtube,   defaultPostType: "YT_VIDEO"  },
  FACEBOOK:  { label: "Facebook",  color: "text-blue-400",  bg: "bg-blue-500/10",  border: "border-blue-500/30",  icon: Facebook,  defaultPostType: "FB_FEED"   },
  INSTAGRAM: { label: "Instagram", color: "text-pink-400",  bg: "bg-pink-500/10",  border: "border-pink-500/30",  icon: Instagram, defaultPostType: "IG_IMAGE"  },
  TIKTOK:    { label: "TikTok",    color: "text-cyan-400",  bg: "bg-cyan-500/10",  border: "border-cyan-500/30",  icon: Hash,      defaultPostType: "TT_VIDEO"  },
  TWITTER:   { label: "Twitter/X", color: "text-slate-400", bg: "bg-slate-500/10", border: "border-slate-500/30", icon: Clock,     defaultPostType: "TW_TWEET"  },
};

interface Account {
  id:                string;
  platform:          Platform;
  accountName:       string;
  accountHandle:     string | null;
  avatarUrl:         string | null;
  platformAccountId: string;
}

interface PlatformTarget {
  platform:        Platform;
  socialAccountId: string;
  postType:        string;
  description?:    string;  // override
  hashtags?:       string;  // override
  fbPageId?:       string;
  ytPrivacy?:      string;
  ttPrivacyLevel?: string;
}

interface Props { accounts: Account[] }

export function CrossPostClient({ accounts }: Props) {
  const [loading,       setLoading]       = useState(false);
  const [title,         setTitle]         = useState("");
  const [description,   setDescription]   = useState("");
  const [hashtags,      setHashtags]       = useState("");
  const [videoUrl,      setVideoUrl]       = useState("");
  const [imageUrls,     setImageUrls]      = useState("");
  const [thumbnailUrl,  setThumbnailUrl]   = useState("");
  const [scheduledAt,   setScheduledAt]    = useState("");
  const [publishNow,    setPublishNow]     = useState(true);
  const [adaptContent,  setAdaptContent]   = useState(true);
  const [targets,       setTargets]        = useState<PlatformTarget[]>([]);
  const [result,        setResult]         = useState<{ crossPostGroupId: string; posts: { id: string; platform: string }[] } | null>(null);

  const availablePlatforms = [
    ...new Set(accounts.map((a) => a.platform)),
  ] as Platform[];

  function addTarget(platform: Platform) {
    if (targets.find((t) => t.platform === platform)) {
      toast.error(`${PLATFORM_CFG[platform].label} already added`);
      return;
    }
    const acc = accounts.find((a) => a.platform === platform);
    if (!acc) { toast.error(`No ${platform} account connected`); return; }

    setTargets([...targets, {
      platform,
      socialAccountId: acc.id,
      postType:        PLATFORM_CFG[platform].defaultPostType,
    }]);
  }

  function removeTarget(platform: Platform) {
    setTargets(targets.filter((t) => t.platform !== platform));
  }

  function updateTarget(platform: Platform, updates: Partial<PlatformTarget>) {
    setTargets(targets.map((t) => t.platform === platform ? { ...t, ...updates } : t));
  }

  async function handleSubmit() {
    if (!targets.length)     { toast.error("Select at least one platform"); return; }
    if (!videoUrl && !imageUrls && !description) {
      toast.error("Add a video URL, image URL, or description"); return;
    }
    if (!publishNow && !scheduledAt) { toast.error("Set a publish time or enable Publish Now"); return; }

    setLoading(true);
    try {
      const res = await fetch("/api/schedule/cross-post", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          title:        title || undefined,
          description:  description || undefined,
          hashtags:     hashtags ? hashtags.split(",").map((h) => h.trim()).filter(Boolean) : [],
          videoUrl:     videoUrl || undefined,
          imageUrls:    imageUrls ? imageUrls.split(",").map((u) => u.trim()).filter(Boolean) : [],
          thumbnailUrl: thumbnailUrl || undefined,
          publishNow,
          scheduledAt:  !publishNow ? scheduledAt : undefined,
          adaptContent,
          platforms:    targets.map((t) => ({
            socialAccountId: t.socialAccountId,
            platform:        t.platform,
            postType:        t.postType,
            description:     t.description || undefined,
            hashtags:        t.hashtags ? t.hashtags.split(",").map((h) => h.trim()) : undefined,
            fbPageId:        t.fbPageId || undefined,
            ytPrivacy:       t.ytPrivacy || undefined,
            ttPrivacyLevel:  t.ttPrivacyLevel || undefined,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setResult(data);
      toast.success(`Cross-posted to ${data.posts.length} platforms!`);
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Success result */}
      {result && (
        <Card className="border-green-500/30 bg-green-500/5">
          <CardContent className="p-4 flex items-center gap-3">
            <Check className="w-5 h-5 text-green-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-green-300">
                {publishNow ? "Posts queued for publishing!" : "Posts scheduled!"}
              </p>
              <p className="text-xs text-green-400/70">
                Group ID: {result.crossPostGroupId} · {result.posts.map((p) => p.platform).join(", ")}
              </p>
            </div>
            <Button
              variant="outline" size="sm" className="ml-auto text-xs"
              onClick={() => setResult(null)}
            >
              New Cross Post
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Base content */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              Base Content
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input placeholder="Post title..." value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Caption / Description</Label>
              <Textarea
                placeholder="Write your content here. It will be adapted per platform automatically."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Hashtags (comma-separated, no #)</Label>
              <Input placeholder="travel, lifestyle, trending" value={hashtags} onChange={(e) => setHashtags(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Video URL (for video posts)</Label>
              <Input placeholder="https://cdn.example.com/video.mp4" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Image URLs (comma-separated)</Label>
              <Input placeholder="https://img1.jpg, https://img2.jpg" value={imageUrls} onChange={(e) => setImageUrls(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Thumbnail URL (YouTube)</Label>
              <Input placeholder="https://thumb.jpg (1280×720)" value={thumbnailUrl} onChange={(e) => setThumbnailUrl(e.target.value)} />
            </div>

            <div className="flex items-center justify-between border-t border-border pt-3">
              <div>
                <Label className="cursor-pointer">AI Adapt Content Per Platform</Label>
                <p className="text-[11px] text-muted-foreground mt-0.5">Automatically optimize caption length & format</p>
              </div>
              <Switch checked={adaptContent} onCheckedChange={setAdaptContent} />
            </div>
          </CardContent>
        </Card>

        {/* Platform targets */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Target Platforms</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Add platform buttons */}
              <div className="flex flex-wrap gap-2">
                {availablePlatforms.map((platform) => {
                  const cfg     = PLATFORM_CFG[platform];
                  const Icon    = cfg.icon;
                  const added   = targets.some((t) => t.platform === platform);
                  return (
                    <button
                      key={platform}
                      onClick={() => added ? removeTarget(platform) : addTarget(platform)}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all",
                        added
                          ? `${cfg.bg} ${cfg.border} ${cfg.color}`
                          : "border-border text-muted-foreground hover:border-border/60"
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {cfg.label}
                      {added && <Check className="w-3 h-3 ml-0.5" />}
                    </button>
                  );
                })}
              </div>

              {targets.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">
                  Click platforms above to add targets
                </p>
              )}

              {/* Per-platform settings */}
              {targets.map((t) => {
                const cfg  = PLATFORM_CFG[t.platform];
                const Icon = cfg.icon;
                const accs = accounts.filter((a) => a.platform === t.platform);

                return (
                  <div key={t.platform} className={cn("p-3 rounded-xl border space-y-2", cfg.border, cfg.bg)}>
                    <div className="flex items-center gap-2">
                      <Icon className={cn("w-4 h-4", cfg.color)} />
                      <span className={cn("text-sm font-medium", cfg.color)}>{cfg.label}</span>
                      <Button
                        variant="ghost" size="icon"
                        className="h-6 w-6 ml-auto text-muted-foreground hover:text-destructive"
                        onClick={() => removeTarget(t.platform)}
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[10px]">Account</Label>
                        <Select value={t.socialAccountId} onValueChange={(v) => updateTarget(t.platform, { socialAccountId: v })}>
                          <SelectTrigger className="h-7 text-[11px]"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {accs.map((a) => (
                              <SelectItem key={a.id} value={a.id}>{a.accountName}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {t.platform === "YOUTUBE" && (
                        <div className="space-y-1">
                          <Label className="text-[10px]">Privacy</Label>
                          <Select value={t.ytPrivacy ?? "public"} onValueChange={(v) => updateTarget(t.platform, { ytPrivacy: v })}>
                            <SelectTrigger className="h-7 text-[11px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="public">Public</SelectItem>
                              <SelectItem value="unlisted">Unlisted</SelectItem>
                              <SelectItem value="private">Private</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                      {t.platform === "TIKTOK" && (
                        <div className="space-y-1">
                          <Label className="text-[10px]">Privacy</Label>
                          <Select value={t.ttPrivacyLevel ?? "PUBLIC_TO_EVERYONE"} onValueChange={(v) => updateTarget(t.platform, { ttPrivacyLevel: v })}>
                            <SelectTrigger className="h-7 text-[11px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="PUBLIC_TO_EVERYONE">Public</SelectItem>
                              <SelectItem value="MUTUAL_FOLLOW_FRIENDS">Friends</SelectItem>
                              <SelectItem value="SELF_ONLY">Only Me</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>

                    {/* Caption override */}
                    <div className="space-y-1">
                      <Label className="text-[10px]">Caption Override (optional)</Label>
                      <Textarea
                        className="text-[11px] min-h-[48px]"
                        placeholder={`Custom caption for ${cfg.label}...`}
                        value={t.description ?? ""}
                        onChange={(e) => updateTarget(t.platform, { description: e.target.value })}
                        rows={2}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Schedule */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Publishing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Publish Now</Label>
                <Switch checked={publishNow} onCheckedChange={setPublishNow} />
              </div>
              {!publishNow && (
                <div className="space-y-1.5">
                  <Label>Scheduled Date & Time</Label>
                  <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
                </div>
              )}

              <Button
                className="w-full bg-gradient-nexus border-0 text-white hover:opacity-90 h-11"
                onClick={handleSubmit}
                disabled={loading || targets.length === 0}
              >
                {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <GitMerge className="w-4 h-4 mr-2" />}
                {publishNow
                  ? `Cross Post to ${targets.length} Platform${targets.length !== 1 ? "s" : ""} Now`
                  : `Schedule Cross Post`
                }
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
