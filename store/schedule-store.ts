"use client";
import { create } from "zustand";

// ─── Types ────────────────────────────────────────────────────────────────────

export type QueueJobStatus =
  | "WAITING" | "ACTIVE" | "COMPLETED" | "FAILED"
  | "DELAYED" | "PAUSED" | "CANCELLED";

export interface QueueJobItem {
  id:              string;
  bullmqJobId:     string;
  queueName:       string;
  jobName:         string;
  status:          QueueJobStatus;
  attempts:        number;
  maxAttempts:     number;
  failedReason:    string | null;
  scheduledPostId: string | null;
  processedAt:     string | null;
  finishedAt:      string | null;
  createdAt:       string;
  scheduledPost?: {
    title:       string | null;
    platform:    string;
    status:      string;
    scheduledAt: string | null;
  } | null;
}

export interface QueueStats {
  posts:         Record<string, number>;
  notifications: Record<string, number>;
  retries:       Record<string, number>;
}

export interface NotificationItem {
  id:              string;
  type:            string;
  title:           string;
  message:         string;
  isRead:          boolean;
  scheduledPostId: string | null;
  platformUrl:     string | null;
  platform:        string | null;
  createdAt:       string;
}

export interface BulkScheduleItem {
  id:              string;
  name:            string;
  description:     string | null;
  status:          string;
  startAt:         string | null;
  intervalMinutes: number;
  timezone:        string;
  platforms:       string[];
  crossPost:       boolean;
  totalPosts:      number;
  publishedCount:  number;
  failedCount:     number;
  pendingCount:    number;
  createdAt:       string;
}

export interface CalendarEvent {
  id:    string;
  title: string;
  start: string;
  end?:  string;
  backgroundColor: string;
  borderColor:     string;
  textColor:       string;
  extendedProps:   {
    postId:           string;
    platform:         string;
    postType:         string;
    status:           string;
    accountName:      string;
    avatarUrl:        string | null;
    thumbnailUrl:     string | null;
    platformUrl:      string | null;
    errorMessage:     string | null;
    retryCount:       number;
    scheduledAt:      string | null;
    publishedAt:      string | null;
    description:      string | null;
    videoUrl:         string | null;
    imageUrls:        string[];
    hashtags:         string[];
    bulkScheduleId:   string | null;
    crossPostGroupId: string | null;
  };
}

// ─── Calendar store ───────────────────────────────────────────────────────────

interface CalendarStore {
  events:          CalendarEvent[];
  selectedEvent:   CalendarEvent | null;
  viewMode:        "dayGridMonth" | "timeGridWeek" | "timeGridDay" | "listWeek";
  filterPlatform:  string;
  filterStatus:    string;
  isLoading:       boolean;
  isEventDialogOpen: boolean;

  setEvents:       (events: CalendarEvent[]) => void;
  addEvent:        (event: CalendarEvent) => void;
  updateEvent:     (id: string, updates: Partial<CalendarEvent>) => void;
  removeEvent:     (id: string) => void;
  setSelectedEvent:(event: CalendarEvent | null) => void;
  setViewMode:     (mode: CalendarStore["viewMode"]) => void;
  setFilterPlatform: (p: string) => void;
  setFilterStatus:   (s: string) => void;
  setLoading:      (v: boolean) => void;
  setEventDialogOpen: (v: boolean) => void;
}

export const useCalendarStore = create<CalendarStore>((set) => ({
  events:          [],
  selectedEvent:   null,
  viewMode:        "timeGridWeek",
  filterPlatform:  "ALL",
  filterStatus:    "ALL",
  isLoading:       false,
  isEventDialogOpen: false,

  setEvents:        (events)  => set({ events }),
  addEvent:         (event)   => set((s) => ({ events: [...s.events, event] })),
  updateEvent:      (id, u)   => set((s) => ({ events: s.events.map((e) => e.id === id ? { ...e, ...u } : e) })),
  removeEvent:      (id)      => set((s) => ({ events: s.events.filter((e) => e.id !== id) })),
  setSelectedEvent: (event)   => set({ selectedEvent: event, isEventDialogOpen: !!event }),
  setViewMode:      (mode)    => set({ viewMode: mode }),
  setFilterPlatform: (p)      => set({ filterPlatform: p }),
  setFilterStatus:   (s)      => set({ filterStatus: s }),
  setLoading:       (v)       => set({ isLoading: v }),
  setEventDialogOpen: (v)     => set({ isEventDialogOpen: v }),
}));

// ─── Queue store ──────────────────────────────────────────────────────────────

interface QueueStore {
  jobs:      QueueJobItem[];
  stats:     QueueStats | null;
  isLoading: boolean;

  setJobs:   (jobs: QueueJobItem[]) => void;
  addJob:    (job: QueueJobItem) => void;
  updateJob: (id: string, u: Partial<QueueJobItem>) => void;
  removeJob: (id: string) => void;
  setStats:  (stats: QueueStats) => void;
  setLoading: (v: boolean) => void;
}

export const useQueueStore = create<QueueStore>((set) => ({
  jobs:      [],
  stats:     null,
  isLoading: false,

  setJobs:    (jobs)   => set({ jobs }),
  addJob:     (job)    => set((s) => ({ jobs: [job, ...s.jobs] })),
  updateJob:  (id, u)  => set((s) => ({ jobs: s.jobs.map((j) => j.id === id ? { ...j, ...u } : j) })),
  removeJob:  (id)     => set((s) => ({ jobs: s.jobs.filter((j) => j.id !== id) })),
  setStats:   (stats)  => set({ stats }),
  setLoading: (v)      => set({ isLoading: v }),
}));

// ─── Notification store ───────────────────────────────────────────────────────

interface NotificationStore {
  notifications: NotificationItem[];
  unreadCount:   number;
  isOpen:        boolean;
  isLoading:     boolean;

  setNotifications: (n: NotificationItem[]) => void;
  addNotification:  (n: NotificationItem)   => void;
  markRead:         (id: string)             => void;
  markAllRead:      ()                       => void;
  removeNotification: (id: string)          => void;
  setUnreadCount:   (n: number)              => void;
  setOpen:          (v: boolean)             => void;
  setLoading:       (v: boolean)             => void;
}

export const useNotificationStore = create<NotificationStore>((set) => ({
  notifications: [],
  unreadCount:   0,
  isOpen:        false,
  isLoading:     false,

  setNotifications: (notifications) => set({ notifications }),
  addNotification:  (n) => set((s) => ({
    notifications: [n, ...s.notifications],
    unreadCount:   s.unreadCount + (n.isRead ? 0 : 1),
  })),
  markRead: (id) => set((s) => ({
    notifications: s.notifications.map((n) => n.id === id ? { ...n, isRead: true } : n),
    unreadCount:   Math.max(0, s.unreadCount - (s.notifications.find((n) => n.id === id && !n.isRead) ? 1 : 0)),
  })),
  markAllRead: () => set((s) => ({
    notifications: s.notifications.map((n) => ({ ...n, isRead: true })),
    unreadCount:   0,
  })),
  removeNotification: (id) => set((s) => ({
    notifications: s.notifications.filter((n) => n.id !== id),
    unreadCount:   s.unreadCount - (s.notifications.find((n) => n.id === id && !n.isRead) ? 1 : 0),
  })),
  setUnreadCount: (n) => set({ unreadCount: n }),
  setOpen:        (v) => set({ isOpen: v }),
  setLoading:     (v) => set({ isLoading: v }),
}));

// ─── Bulk schedule store ──────────────────────────────────────────────────────

interface BulkStore {
  bulks:     BulkScheduleItem[];
  isLoading: boolean;

  setBulks:   (b: BulkScheduleItem[]) => void;
  addBulk:    (b: BulkScheduleItem) => void;
  updateBulk: (id: string, u: Partial<BulkScheduleItem>) => void;
  removeBulk: (id: string) => void;
  setLoading: (v: boolean) => void;
}

export const useBulkStore = create<BulkStore>((set) => ({
  bulks:     [],
  isLoading: false,

  setBulks:   (bulks)  => set({ bulks }),
  addBulk:    (bulk)   => set((s) => ({ bulks: [bulk, ...s.bulks] })),
  updateBulk: (id, u)  => set((s) => ({ bulks: s.bulks.map((b) => b.id === id ? { ...b, ...u } : b) })),
  removeBulk: (id)     => set((s) => ({ bulks: s.bulks.filter((b) => b.id !== id) })),
  setLoading: (v)      => set({ isLoading: v }),
}));
