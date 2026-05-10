"use client";

import { useEffect, useCallback } from "react";
import { toast }                   from "sonner";
import { format }                  from "date-fns";
import { formatDistanceToNow }     from "date-fns";
import {
  Bell, Check, CheckCheck, Trash2, ExternalLink,
  CheckCircle2, XCircle, AlertTriangle, Info,
  Youtube, Facebook, Instagram, Clock, Zap,
  RefreshCw, Loader2,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Badge }    from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useNotificationStore, type NotificationItem } from "@/store/schedule-store";

// ─── Notification type config ─────────────────────────────────────────────────

const TYPE_CFG: Record<string, {
  icon: React.ElementType;
  color: string;
  bg: string;
  label: string;
}> = {
  POST_PUBLISHED: { icon: CheckCircle2,  color: "text-green-400",  bg: "bg-green-500/10",  label: "Published"     },
  POST_FAILED:    { icon: XCircle,       color: "text-red-400",    bg: "bg-red-500/10",    label: "Failed"        },
  POST_RETRY:     { icon: RefreshCw,     color: "text-yellow-400", bg: "bg-yellow-500/10", label: "Retrying"      },
  POST_SCHEDULED: { icon: Clock,         color: "text-blue-400",   bg: "bg-blue-500/10",   label: "Scheduled"     },
  POST_CANCELLED: { icon: XCircle,       color: "text-slate-400",  bg: "bg-slate-500/10",  label: "Cancelled"     },
  QUEUE_STALLED:  { icon: AlertTriangle, color: "text-orange-400", bg: "bg-orange-500/10", label: "Queue Stalled" },
  TOKEN_EXPIRING: { icon: AlertTriangle, color: "text-yellow-400", bg: "bg-yellow-500/10", label: "Token Expiring"},
  TOKEN_EXPIRED:  { icon: XCircle,       color: "text-red-400",    bg: "bg-red-500/10",    label: "Token Expired" },
  BULK_COMPLETED: { icon: CheckCircle2,  color: "text-green-400",  bg: "bg-green-500/10",  label: "Bulk Done"     },
  BULK_FAILED:    { icon: AlertTriangle, color: "text-orange-400", bg: "bg-orange-500/10", label: "Bulk Failed"   },
  SYSTEM:         { icon: Info,          color: "text-blue-400",   bg: "bg-blue-500/10",   label: "System"        },
};

const PLATFORM_ICON: Record<string, React.ElementType> = {
  YOUTUBE:   Youtube,
  FACEBOOK:  Facebook,
  INSTAGRAM: Instagram,
  TIKTOK:    Zap,
  TWITTER:   Clock,
};

// ─── Component ────────────────────────────────────────────────────────────────

export function NotificationCenter() {
  const {
    notifications, unreadCount, isOpen, isLoading,
    setNotifications, setUnreadCount, markRead, markAllRead,
    removeNotification, setOpen, setLoading,
  } = useNotificationStore();

  // Fetch on mount & when opened
  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch("/api/notifications?limit=30");
      const data = await res.json();
      if (res.ok) {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, [setLoading, setNotifications, setUnreadCount]);

  useEffect(() => {
    fetchNotifications();

    // Poll every 30 seconds for new notifications
    const interval = setInterval(fetchNotifications, 30_000);
    return () => clearInterval(interval);
  }, []); // eslint-disable-line

  // Poll more frequently when panel is open
  useEffect(() => {
    if (!isOpen) return;
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 10_000);
    return () => clearInterval(interval);
  }, [isOpen]); // eslint-disable-line

  async function handleMarkRead(id: string) {
    markRead(id);
    try {
      await fetch("/api/notifications", {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ ids: [id] }),
      });
    } catch { /* silent */ }
  }

  async function handleMarkAllRead() {
    markAllRead();
    try {
      await fetch("/api/notifications", {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ markAllRead: true }),
      });
      toast.success("All marked as read");
    } catch { /* silent */ }
  }

  async function handleDelete(id: string) {
    removeNotification(id);
    try {
      await fetch(`/api/notifications?id=${id}`, { method: "DELETE" });
    } catch { /* silent */ }
  }

  async function handleClearRead() {
    try {
      await fetch("/api/notifications?all=true", { method: "DELETE" });
      setNotifications(notifications.filter((n) => !n.isRead));
      toast.success("Read notifications cleared");
    } catch {
      toast.error("Failed to clear");
    }
  }

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative text-muted-foreground hover:text-foreground h-9 w-9"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-red-500 flex items-center justify-center text-[10px] font-bold text-white leading-none">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        className="w-96 p-0 shadow-2xl border-border"
        align="end"
        sideOffset={8}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Notifications</h3>
            {unreadCount > 0 && (
              <Badge className="text-[10px] bg-red-500/20 text-red-400 border-red-500/30 h-4 px-1.5">
                {unreadCount} new
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={fetchNotifications}
              disabled={isLoading}
            >
              <RefreshCw className={cn("w-3.5 h-3.5", isLoading && "animate-spin")} />
            </Button>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground hover:text-foreground"
                onClick={handleMarkAllRead}
              >
                <CheckCheck className="w-3.5 h-3.5 mr-1" />
                All read
              </Button>
            )}
          </div>
        </div>

        {/* List */}
        <ScrollArea className="max-h-[420px]">
          {isLoading && notifications.length === 0 ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center px-4">
              <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mb-3">
                <Bell className="w-6 h-6 text-muted-foreground/40" />
              </div>
              <p className="text-sm font-medium">All caught up!</p>
              <p className="text-xs text-muted-foreground mt-1">
                Notifications about your posts will appear here
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {notifications.map((n) => (
                <NotificationItem
                  key={n.id}
                  notification={n}
                  onRead={handleMarkRead}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </ScrollArea>

        {/* Footer */}
        {notifications.some((n) => n.isRead) && (
          <div className="border-t border-border px-4 py-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-xs text-muted-foreground h-7"
              onClick={handleClearRead}
            >
              <Trash2 className="w-3 h-3 mr-1.5" />
              Clear read notifications
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

// ─── Single notification item ─────────────────────────────────────────────────

function NotificationItem({
  notification: n,
  onRead,
  onDelete,
}: {
  notification: NotificationItem;
  onRead:       (id: string) => void;
  onDelete:     (id: string) => void;
}) {
  const cfg        = TYPE_CFG[n.type] ?? TYPE_CFG.SYSTEM;
  const Icon       = cfg.icon;
  const PlatformIcon = n.platform ? PLATFORM_ICON[n.platform] : null;

  return (
    <div
      className={cn(
        "flex gap-3 px-4 py-3 group hover:bg-muted/30 transition-colors",
        !n.isRead && "bg-primary/5 border-l-2 border-primary"
      )}
      onClick={() => !n.isRead && onRead(n.id)}
    >
      {/* Icon */}
      <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5", cfg.bg)}>
        {PlatformIcon ? (
          <PlatformIcon className={cn("w-4 h-4", cfg.color)} />
        ) : (
          <Icon className={cn("w-4 h-4", cfg.color)} />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-1">
          <p className={cn("text-xs font-medium leading-snug", !n.isRead && "text-foreground")}>
            {n.title}
          </p>
          <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
            {!n.isRead && (
              <button
                onClick={(e) => { e.stopPropagation(); onRead(n.id); }}
                className="p-0.5 rounded text-muted-foreground hover:text-foreground"
              >
                <Check className="w-3 h-3" />
              </button>
            )}
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(n.id); }}
              className="p-0.5 rounded text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[10px] text-muted-foreground/60">
            {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
          </span>
          {n.platformUrl && (
            <a
              href={n.platformUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-[10px] text-primary hover:underline flex items-center gap-0.5"
            >
              View <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
          {!n.isRead && (
            <div className="w-1.5 h-1.5 rounded-full bg-primary ml-auto" />
          )}
        </div>
      </div>
    </div>
  );
}
