"use client";

import { useEffect, useState } from "react";
import { toast }               from "sonner";
import {
  Youtube, Facebook, Link2, Trash2, RefreshCw,
  CheckCircle2, AlertTriangle, Users, Video,
  Eye, ExternalLink, Power,
} from "lucide-react";
import { Button }     from "@/components/ui/button";
import { Badge }      from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch }     from "@/components/ui/switch";
import { cn }         from "@/lib/utils";
import { useSocialStore, type SocialAccount } from "@/store/social-store";
import { formatDistanceToNow } from "date-fns";

interface Props { initialAccounts: SocialAccount[] }

const PLATFORM_CFG = {
  YOUTUBE: {
    label: "YouTube",
    icon:   Youtube,
    color:  "text-red-400",
    bg:     "bg-red-500/10",
    border: "border-red-500/30",
    connectHref: "/api/social/youtube/connect",
    connectLabel: "Connect YouTube Channel",
  },
  FACEBOOK: {
    label: "Facebook",
    icon:   Facebook,
    color:  "text-blue-400",
    bg:     "bg-blue-500/10",
    border: "border-blue-500/30",
    connectHref: "/api/social/facebook/connect",
    connectLabel: "Connect Facebook Pages",
  },
  INSTAGRAM: {
    label: "Instagram",
    icon:   Link2,
    color:  "text-pink-400",
    bg:     "bg-pink-500/10",
    border: "border-pink-500/30",
    connectHref: "#",
    connectLabel: "Coming Soon",
  },
  TIKTOK: {
    label: "TikTok",
    icon:   Video,
    color:  "text-cyan-400",
    bg:     "bg-cyan-500/10",
    border: "border-cyan-500/30",
    connectHref: "#",
    connectLabel: "Coming Soon",
  },
} as const;

function fmtNum(n: string | number | undefined): string {
  if (n === undefined || n === null) return "—";
  const num = typeof n === "string" ? parseInt(n, 10) : n;
  if (isNaN(num)) return "—";
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000)     return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

export function SocialAccountsClient({ initialAccounts }: Props) {
  const { accounts, setAccounts, removeAccount, updatePost } = useSocialStore();
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => { setAccounts(initialAccounts); }, []); // eslint-disable-line

  async function handleDisconnect(id: string) {
    if (!confirm("Disconnect this account? Scheduled posts will be cancelled.")) return;
    setDeleting(id);
    try {
      const res = await fetch(`/api/social/accounts?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      removeAccount(id);
      toast.success("Account disconnected");
    } catch { toast.error("Failed to disconnect"); }
    finally   { setDeleting(null); }
  }

  async function handleToggle(id: string, isActive: boolean) {
    try {
      await fetch("/api/social/accounts", {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ id, isActive }),
      });
      // update local state via store
      useSocialStore.getState().setAccounts(
        useSocialStore.getState().accounts.map((a) => a.id === id ? { ...a, isActive } : a)
      );
      toast.success(isActive ? "Account enabled" : "Account paused");
    } catch { toast.error("Update failed"); }
  }

  const ytAccounts = accounts.filter((a) => a.platform === "YOUTUBE");
  const fbAccounts = accounts.filter((a) => a.platform === "FACEBOOK");
  const hasExpired = (a: SocialAccount) =>
    a.tokenExpiresAt && new Date(a.tokenExpiresAt) <= new Date();

  return (
    <div className="space-y-8 max-w-4xl">

      {/* ── YouTube ─────────────────────────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Youtube className="w-5 h-5 text-red-400" />
            <h2 className="text-base font-semibold">YouTube Channels</h2>
            <Badge variant="outline" className="text-[10px]">{ytAccounts.length} connected</Badge>
          </div>
          <a href="/api/social/youtube/connect">
            <Button size="sm" className="bg-red-500/20 text-red-300 border border-red-500/30 hover:bg-red-500/30">
              <Link2 className="w-3.5 h-3.5 mr-1.5" />
              {ytAccounts.length ? "Add Channel" : "Connect YouTube"}
            </Button>
          </a>
        </div>

        {ytAccounts.length === 0 ? (
          <Card className="border-dashed border-red-500/20">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center mb-4">
                <Youtube className="w-7 h-7 text-red-400" />
              </div>
              <p className="font-medium mb-1">No YouTube channels connected</p>
              <p className="text-sm text-muted-foreground mb-4">
                Connect your channel to auto-upload videos, manage metadata, and schedule posts
              </p>
              <a href="/api/social/youtube/connect">
                <Button className="bg-red-500 hover:bg-red-600 text-white border-0">
                  <Youtube className="w-4 h-4 mr-2" />
                  Connect with Google
                </Button>
              </a>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {ytAccounts.map((acc) => {
              const meta   = acc.metadata ?? {};
              const expired = hasExpired(acc);
              return (
                <Card key={acc.id} className={cn("transition-all", !acc.isActive && "opacity-60")}>
                  <CardContent className="p-4 flex items-center gap-4">
                    {acc.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={acc.avatarUrl} alt={acc.accountName}
                        className="w-12 h-12 rounded-full object-cover shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center shrink-0">
                        <Youtube className="w-6 h-6 text-red-400" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold truncate">{acc.accountName}</p>
                        {acc.accountHandle && (
                          <span className="text-xs text-muted-foreground">@{acc.accountHandle}</span>
                        )}
                        {expired ? (
                          <Badge variant="error" className="text-[10px]">
                            <AlertTriangle className="w-2.5 h-2.5 mr-1" />Token Expired
                          </Badge>
                        ) : (
                          <Badge variant="success" className="text-[10px]">
                            <CheckCircle2 className="w-2.5 h-2.5 mr-1" />Connected
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {fmtNum(meta.subscriberCount as string)} subscribers
                        </span>
                        <span className="flex items-center gap-1">
                          <Video className="w-3 h-3" />
                          {fmtNum(meta.videoCount as string)} videos
                        </span>
                        <span className="flex items-center gap-1">
                          <Eye className="w-3 h-3" />
                          {fmtNum(meta.viewCount as string)} views
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        checked={acc.isActive}
                        onCheckedChange={(v) => handleToggle(acc.id, v)}
                      />
                      {expired && (
                        <a href="/api/social/youtube/connect">
                          <Button variant="outline" size="sm" className="h-8 text-xs">
                            <RefreshCw className="w-3 h-3 mr-1" />Reconnect
                          </Button>
                        </a>
                      )}
                      <a
                        href={`https://youtube.com/channel/${acc.platformAccountId}`}
                        target="_blank" rel="noopener noreferrer"
                      >
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Button>
                      </a>
                      <Button
                        variant="ghost" size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        disabled={deleting === acc.id}
                        onClick={() => handleDisconnect(acc.id)}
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
      </section>

      {/* ── Facebook ────────────────────────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Facebook className="w-5 h-5 text-blue-400" />
            <h2 className="text-base font-semibold">Facebook Pages</h2>
            <Badge variant="outline" className="text-[10px]">{fbAccounts.length} connected</Badge>
          </div>
          <a href="/api/social/facebook/connect">
            <Button size="sm" className="bg-blue-500/20 text-blue-300 border border-blue-500/30 hover:bg-blue-500/30">
              <Link2 className="w-3.5 h-3.5 mr-1.5" />
              {fbAccounts.length ? "Add Page" : "Connect Facebook"}
            </Button>
          </a>
        </div>

        {fbAccounts.length === 0 ? (
          <Card className="border-dashed border-blue-500/20">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 flex items-center justify-center mb-4">
                <Facebook className="w-7 h-7 text-blue-400" />
              </div>
              <p className="font-medium mb-1">No Facebook pages connected</p>
              <p className="text-sm text-muted-foreground mb-4">
                Connect your pages to post Feed, Reels, Stories, and Carousels automatically
              </p>
              <a href="/api/social/facebook/connect">
                <Button className="bg-blue-600 hover:bg-blue-700 text-white border-0">
                  <Facebook className="w-4 h-4 mr-2" />
                  Connect with Facebook
                </Button>
              </a>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {fbAccounts.map((acc) => {
              const meta   = acc.metadata ?? {};
              const expired = hasExpired(acc);
              return (
                <Card key={acc.id} className={cn(!acc.isActive && "opacity-60")}>
                  <CardContent className="p-4 flex items-center gap-4">
                    {acc.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={acc.avatarUrl} alt={acc.accountName}
                        className="w-12 h-12 rounded-full object-cover shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center shrink-0">
                        <Facebook className="w-6 h-6 text-blue-400" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold truncate">{acc.accountName}</p>
                        {expired ? (
                          <Badge variant="error" className="text-[10px]">Token Expired</Badge>
                        ) : (
                          <Badge variant="success" className="text-[10px]">Connected</Badge>
                        )}
                        <Badge variant="secondary" className="text-[10px]">
                          {(meta.category as string) ?? "Page"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {fmtNum(meta.fanCount as number)} followers •{" "}
                        Page ID: {acc.platformAccountId} •{" "}
                        {acc.tokenExpiresAt
                          ? `Expires ${formatDistanceToNow(new Date(acc.tokenExpiresAt), { addSuffix: true })}`
                          : "No expiry"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        checked={acc.isActive}
                        onCheckedChange={(v) => handleToggle(acc.id, v)}
                      />
                      {expired && (
                        <a href="/api/social/facebook/connect">
                          <Button variant="outline" size="sm" className="h-8 text-xs">
                            <RefreshCw className="w-3 h-3 mr-1" />Reconnect
                          </Button>
                        </a>
                      )}
                      <Button
                        variant="ghost" size="icon"
                        className="h-8 w-8 text-destructive"
                        disabled={deleting === acc.id}
                        onClick={() => handleDisconnect(acc.id)}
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
      </section>

      {/* ── Coming soon ─────────────────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-muted-foreground">Coming Soon</h2>
        <div className="grid grid-cols-2 gap-3">
          {(["INSTAGRAM", "TIKTOK"] as const).map((platform) => {
            const cfg = PLATFORM_CFG[platform];
            const Icon = cfg.icon;
            return (
              <Card key={platform} className={cn("border-dashed", cfg.border, "opacity-50")}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", cfg.bg)}>
                    <Icon className={cn("w-5 h-5", cfg.color)} />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{cfg.label}</p>
                    <p className="text-xs text-muted-foreground">Phase 4</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
