"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import { toast }      from "sonner";
import { format }     from "date-fns";
import dynamic        from "next/dynamic";
import {
  Calendar, Youtube, Facebook, Instagram, RefreshCw,
  CheckCircle2, XCircle, Clock, Loader2, ExternalLink,
  Trash2, Play, RotateCcw, AlertTriangle, Filter,
  LayoutGrid, List, CalendarDays,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Badge }    from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useCalendarStore, type CalendarEvent } from "@/store/schedule-store";

// Dynamically import FullCalendar to avoid SSR issues
const FullCalendar  = dynamic(() => import("@fullcalendar/react"), { ssr: false });
const DayGridPlugin = dynamic(() =>
  import("@fullcalendar/daygrid").then((m) => m.default), { ssr: false }
);
const TimeGridPlugin = dynamic(() =>
  import("@fullcalendar/timegrid").then((m) => m.default), { ssr: false }
);
const InteractionPlugin = dynamic(() =>
  import("@fullcalendar/interaction").then((m) => m.default), { ssr: false }
);
const ListPlugin = dynamic(() =>
  import("@fullcalendar/list").then((m) => m.default), { ssr: false }
);

// Full imports for calendar options
import dayGridPlugin     from "@fullcalendar/daygrid";
import timeGridPlugin    from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import listPlugin        from "@fullcalendar/list";
import FullCalendarCore from "@fullcalendar/react";

// ─── Platform Config ─────────────────────────────────────────────────────────

const PLATFORM_CFG: Record<string, {
  label: string; color: string; bg: string; icon: React.ElementType
}> = {
  YOUTUBE:   { label: "YouTube",   color: "text-red-400",   bg: "bg-red-500/10",     icon: Youtube   },
  FACEBOOK:  { label: "Facebook",  color: "text-blue-400",  bg: "bg-blue-500/10",    icon: Facebook  },
  INSTAGRAM: { label: "Instagram", color: "text-pink-400",  bg: "bg-pink-500/10",    icon: Instagram },
  TIKTOK:    { label: "TikTok",    color: "text-cyan-400",  bg: "bg-cyan-500/10",    icon: Clock     },
  TWITTER:   { label: "Twitter/X", color: "text-slate-400", bg: "bg-slate-500/10",   icon: Calendar  },
};

const STATUS_CFG: Record<string, { label: string; variant: any; color: string; icon: React.ElementType }> = {
  DRAFT:      { label: "Draft",      variant: "outline",    color: "text-muted-foreground", icon: Clock        },
  SCHEDULED:  { label: "Scheduled",  variant: "warning",    color: "text-yellow-400",       icon: Calendar     },
  QUEUED:     { label: "Queued",     variant: "processing", color: "text-blue-400",         icon: Loader2      },
  PUBLISHING: { label: "Publishing", variant: "processing", color: "text-violet-400",       icon: Loader2      },
  PUBLISHED:  { label: "Published",  variant: "success",    color: "text-green-400",        icon: CheckCircle2 },
  FAILED:     { label: "Failed",     variant: "error",      color: "text-red-400",          icon: XCircle      },
  CANCELLED:  { label: "Cancelled",  variant: "outline",    color: "text-muted-foreground", icon: XCircle      },
  PAUSED:     { label: "Paused",     variant: "secondary",  color: "text-orange-400",       icon: Clock        },
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface SocialAccountMin {
  id:                string;
  platform:          string;
  accountName:       string;
  accountHandle:     string | null;
  avatarUrl:         string | null;
  platformAccountId: string;
}

interface Stats {
  scheduled: number;
  published: number;
  failed:    number;
  total:     number;
}

interface Props {
  accounts: SocialAccountMin[];
  stats:    Stats;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function CalendarViewClient({ accounts, stats }: Props) {
  const {
    events, selectedEvent, viewMode, filterPlatform, filterStatus,
    isLoading, isEventDialogOpen,
    setEvents, setSelectedEvent, setViewMode, setFilterPlatform,
    setFilterStatus, setLoading, setEventDialogOpen, removeEvent, updateEvent,
  } = useCalendarStore();

  const calendarRef = useRef<any>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [currentRange, setCurrentRange]   = useState<{ start: Date; end: Date } | null>(null);

  // ── Fetch events ──────────────────────────────────────────────────────────

  const fetchEvents = useCallback(async (start?: Date, end?: Date) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (start)                     params.set("start", start.toISOString());
      if (end)                       params.set("end",   end.toISOString());
      if (filterPlatform !== "ALL")  params.set("platform", filterPlatform);
      if (filterStatus   !== "ALL")  params.set("status",   filterStatus);

      const res = await fetch(`/api/schedule/calendar?${params}`);
      if (!res.ok) throw new Error("Failed to fetch calendar events");
      const data = await res.json();
      setEvents(data);
    } catch (e) {
      toast.error("Failed to load calendar");
    } finally {
      setLoading(false);
    }
  }, [filterPlatform, filterStatus, setEvents, setLoading]);

  useEffect(() => {
    fetchEvents(currentRange?.start, currentRange?.end);
  }, [filterPlatform, filterStatus]); // eslint-disable-line

  // ── FullCalendar callbacks ────────────────────────────────────────────────

  function handleDatesSet(info: any) {
    const { start, end } = info;
    setCurrentRange({ start, end });
    fetchEvents(start, end);
  }

  function handleEventClick(info: any) {
    const event = events.find((e) => e.id === info.event.id);
    if (event) setSelectedEvent(event);
  }

  async function handleEventDrop(info: any) {
    const id = info.event.id;
    const newStart = info.event.start as Date;

    try {
      const res = await fetch(`/api/social/posts/${id}`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          scheduledAt: newStart.toISOString(),
          status:      "SCHEDULED",
        }),
      });
      if (!res.ok) throw new Error("Failed to reschedule");

      // Re-enqueue with new time
      await fetch("/api/queue/enqueue", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          scheduledPostId: id,
          publishAt:       newStart.toISOString(),
        }),
      });

      updateEvent(id, {
        start: newStart.toISOString(),
        extendedProps: { ...events.find((e) => e.id === id)?.extendedProps!, scheduledAt: newStart.toISOString() },
      });

      toast.success(`Rescheduled to ${format(newStart, "MMM d, HH:mm")}`);
    } catch (e) {
      info.revert();
      toast.error("Failed to reschedule");
    }
  }

  // ── Actions ───────────────────────────────────────────────────────────────

  async function handlePublishNow(postId: string) {
    setActionLoading("publish");
    try {
      const res = await fetch("/api/queue/enqueue", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ scheduledPostId: postId }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast.success("Post queued for immediate publishing!");
      setEventDialogOpen(false);
      fetchEvents(currentRange?.start, currentRange?.end);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setActionLoading(null);
    }
  }

  async function handleRetry(postId: string) {
    setActionLoading("retry");
    try {
      const res = await fetch(`/api/social/posts/${postId}/retry`, { method: "POST" });
      if (!res.ok) throw new Error((await res.json()).error);
      toast.success("Retry queued!");
      setEventDialogOpen(false);
      fetchEvents(currentRange?.start, currentRange?.end);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setActionLoading(null);
    }
  }

  async function handleDelete(postId: string) {
    if (!confirm("Delete this scheduled post?")) return;
    setActionLoading("delete");
    try {
      await fetch(`/api/social/posts/${postId}`, { method: "DELETE" });
      removeEvent(postId);
      setEventDialogOpen(false);
      toast.success("Post deleted");
    } catch {
      toast.error("Failed to delete");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleCancel(postId: string) {
    setActionLoading("cancel");
    try {
      await fetch(`/api/social/posts/${postId}`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ status: "CANCELLED" }),
      });
      setEventDialogOpen(false);
      toast.success("Post cancelled");
      fetchEvents(currentRange?.start, currentRange?.end);
    } catch {
      toast.error("Failed to cancel");
    } finally {
      setActionLoading(null);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  const ep = selectedEvent?.extendedProps;
  const platformCfg = ep?.platform ? PLATFORM_CFG[ep.platform] : null;
  const statusCfg   = ep?.status   ? STATUS_CFG[ep.status]     : null;

  const statCards = [
    { label: "Total",     value: stats.total,     color: "text-violet-400", bg: "bg-violet-500/10" },
    { label: "Scheduled", value: stats.scheduled, color: "text-yellow-400", bg: "bg-yellow-500/10" },
    { label: "Published", value: stats.published, color: "text-green-400",  bg: "bg-green-500/10"  },
    { label: "Failed",    value: stats.failed,    color: "text-red-400",    bg: "bg-red-500/10"    },
  ];

  return (
    <div className="space-y-4 h-full flex flex-col">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-3 shrink-0">
        {statCards.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-3 flex items-center gap-2">
              <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", s.bg)}>
                <Calendar className={cn("w-4 h-4", s.color)} />
              </div>
              <div>
                <p className="text-xl font-bold">{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap shrink-0">
        {/* View toggles */}
        <div className="flex items-center border border-border rounded-lg overflow-hidden">
          {(["dayGridMonth", "timeGridWeek", "timeGridDay", "listWeek"] as const).map((mode) => {
            const icons: Record<string, React.ElementType> = {
              dayGridMonth:  LayoutGrid,
              timeGridWeek:  CalendarDays,
              timeGridDay:   Calendar,
              listWeek:      List,
            };
            const labels: Record<string, string> = {
              dayGridMonth: "Month",
              timeGridWeek: "Week",
              timeGridDay:  "Day",
              listWeek:     "List",
            };
            const Icon = icons[mode];
            return (
              <button
                key={mode}
                onClick={() => {
                  setViewMode(mode);
                  calendarRef.current?.getApi()?.changeView(mode);
                }}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors",
                  viewMode === mode
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {labels[mode]}
              </button>
            );
          })}
        </div>

        {/* Platform filter */}
        <Select value={filterPlatform} onValueChange={setFilterPlatform}>
          <SelectTrigger className="w-36 h-9 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Platforms</SelectItem>
            {Object.entries(PLATFORM_CFG).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Status filter */}
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-36 h-9 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {Object.entries(STATUS_CFG).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          variant="ghost" size="icon"
          className="h-9 w-9"
          onClick={() => fetchEvents(currentRange?.start, currentRange?.end)}
          disabled={isLoading}
        >
          <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
        </Button>

        {/* Platform legend */}
        <div className="flex items-center gap-2 ml-auto">
          {Object.entries(PLATFORM_CFG).map(([k, v]) => (
            <div key={k} className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <div className="w-2.5 h-2.5 rounded-full" style={{
                backgroundColor:
                  k === "YOUTUBE"   ? "#ef4444"
                : k === "FACEBOOK"  ? "#3b82f6"
                : k === "INSTAGRAM" ? "#ec4899"
                : k === "TIKTOK"    ? "#06b6d4"
                : "#64748b"
              }} />
              {v.label}
            </div>
          ))}
        </div>
      </div>

      {/* Calendar */}
      <div className="flex-1 min-h-0">
        <FullCalendarCore
          ref={calendarRef}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
          initialView={viewMode}
          headerToolbar={{
            left:   "prev,next today",
            center: "title",
            right:  "",
          }}
          events={events}
          editable
          droppable
          selectable
          selectMirror
          dayMaxEvents
          nowIndicator
          eventClick={handleEventClick}
          eventDrop={handleEventDrop}
          datesSet={handleDatesSet}
          height="100%"
          eventTimeFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
          slotMinTime="06:00:00"
          slotMaxTime="23:00:00"
          themeSystem="standard"
          eventContent={(arg) => (
            <div className="flex items-center gap-1 px-1 py-0.5 overflow-hidden w-full">
              <div
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: arg.event.borderColor }}
              />
              <span className="text-[11px] font-medium truncate">{arg.event.title}</span>
            </div>
          )}
        />
      </div>

      {/* Event Detail Dialog */}
      <Dialog open={isEventDialogOpen} onOpenChange={setEventDialogOpen}>
        <DialogContent className="max-w-lg">
          {selectedEvent && ep && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  {platformCfg && (
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", platformCfg.bg)}>
                      <platformCfg.icon className={cn("w-5 h-5", platformCfg.color)} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <DialogTitle className="truncate text-base">
                      {selectedEvent.title.replace(/^.\s+/, "")}
                    </DialogTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {platformCfg?.label} · {ep.accountName}
                    </p>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-3 py-2">
                {/* Status + type */}
                <div className="flex items-center gap-2 flex-wrap">
                  {statusCfg && (
                    <Badge variant={statusCfg.variant} className="flex items-center gap-1">
                      <statusCfg.icon className={cn("w-3 h-3", ["QUEUED","PUBLISHING"].includes(ep.status) && "animate-spin")} />
                      {statusCfg.label}
                    </Badge>
                  )}
                  <Badge variant="outline" className="text-[10px]">
                    {ep.postType?.replace(/_/g, " ")}
                  </Badge>
                  {ep.retryCount > 0 && (
                    <Badge variant="warning" className="text-[10px]">Retry #{ep.retryCount}</Badge>
                  )}
                </div>

                {/* Thumbnail preview */}
                {(ep.thumbnailUrl || ep.imageUrls?.[0]) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ep.thumbnailUrl ?? ep.imageUrls[0]}
                    alt="Preview"
                    className="w-full aspect-video object-cover rounded-xl"
                  />
                )}

                {/* Description */}
                {ep.description && (
                  <p className="text-sm text-muted-foreground line-clamp-3">{ep.description}</p>
                )}

                {/* Hashtags */}
                {ep.hashtags?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {ep.hashtags.slice(0, 8).map((h: string) => (
                      <Badge key={h} variant="secondary" className="text-[10px]">#{h}</Badge>
                    ))}
                  </div>
                )}

                {/* Timing */}
                <div className="text-xs text-muted-foreground space-y-1">
                  {ep.scheduledAt && (
                    <p>📅 Scheduled: {format(new Date(ep.scheduledAt), "MMM d, yyyy HH:mm")}</p>
                  )}
                  {ep.publishedAt && (
                    <p className="text-green-400">✅ Published: {format(new Date(ep.publishedAt), "MMM d, yyyy HH:mm")}</p>
                  )}
                </div>

                {/* Error */}
                {ep.errorMessage && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-red-400">{ep.errorMessage}</p>
                  </div>
                )}
              </div>

              <DialogFooter className="flex-wrap gap-2">
                {/* View live post */}
                {ep.platformUrl && (
                  <a href={ep.platformUrl} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm">
                      <ExternalLink className="w-3.5 h-3.5 mr-1.5" /> View Post
                    </Button>
                  </a>
                )}

                {/* Publish now */}
                {["DRAFT","SCHEDULED","PAUSED"].includes(ep.status) && (
                  <Button
                    size="sm"
                    disabled={actionLoading === "publish"}
                    className="bg-gradient-nexus border-0 text-white hover:opacity-90"
                    onClick={() => handlePublishNow(ep.postId)}
                  >
                    {actionLoading === "publish" ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Play className="w-3.5 h-3.5 mr-1.5" />}
                    Publish Now
                  </Button>
                )}

                {/* Retry */}
                {ep.status === "FAILED" && (
                  <Button
                    size="sm" variant="outline"
                    disabled={actionLoading === "retry"}
                    onClick={() => handleRetry(ep.postId)}
                  >
                    {actionLoading === "retry" ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5 mr-1.5" />}
                    Retry
                  </Button>
                )}

                {/* Cancel */}
                {["DRAFT","SCHEDULED"].includes(ep.status) && (
                  <Button
                    size="sm" variant="outline"
                    disabled={actionLoading === "cancel"}
                    onClick={() => handleCancel(ep.postId)}
                  >
                    <XCircle className="w-3.5 h-3.5 mr-1.5" /> Cancel
                  </Button>
                )}

                {/* Delete */}
                <Button
                  size="sm" variant="ghost"
                  className="text-destructive"
                  disabled={actionLoading === "delete"}
                  onClick={() => handleDelete(ep.postId)}
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Delete
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
