import { create } from "zustand";

// ─── Avatar Store ─────────────────────────────────────────────────────────────
export interface AvatarJobItem {
  id: string;
  provider: "HEYGEN" | "HEDRA";
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  scriptText: string;
  voiceId?: string | null;
  avatarId?: string | null;
  avatarImageUrl?: string | null;
  language: string;
  aspectRatio: string;
  outputUrl?: string | null;
  thumbnailUrl?: string | null;
  durationSecs?: number | null;
  errorMessage?: string | null;
  createdAt: string;
}

interface AvatarStore {
  jobs: AvatarJobItem[];
  isGenerating: boolean;
  setJobs: (j: AvatarJobItem[]) => void;
  addJob: (j: AvatarJobItem) => void;
  updateJob: (id: string, u: Partial<AvatarJobItem>) => void;
  removeJob: (id: string) => void;
  setGenerating: (v: boolean) => void;
}

export const useAvatarStore = create<AvatarStore>((set) => ({
  jobs: [],
  isGenerating: false,
  setJobs: (jobs) => set({ jobs }),
  addJob: (job) => set((s) => ({ jobs: [job, ...s.jobs] })),
  updateJob: (id, updates) => set((s) => ({ jobs: s.jobs.map((j) => j.id === id ? { ...j, ...updates } : j) })),
  removeJob: (id) => set((s) => ({ jobs: s.jobs.filter((j) => j.id !== id) })),
  setGenerating: (v) => set({ isGenerating: v }),
}));

// ─── Dubbing Store ────────────────────────────────────────────────────────────
export interface DubbingJobItem {
  id: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  sourceVideoUrl?: string | null;
  sourceLanguage: string;
  targetLanguages: string[];
  enableLipSync: boolean;
  outputs?: { language: string; audioUrl: string; videoUrl?: string }[] | null;
  errorMessage?: string | null;
  createdAt: string;
}

interface DubbingStore {
  jobs: DubbingJobItem[];
  isProcessing: boolean;
  setJobs: (j: DubbingJobItem[]) => void;
  addJob: (j: DubbingJobItem) => void;
  updateJob: (id: string, u: Partial<DubbingJobItem>) => void;
  removeJob: (id: string) => void;
  setProcessing: (v: boolean) => void;
}

export const useDubbingStore = create<DubbingStore>((set) => ({
  jobs: [],
  isProcessing: false,
  setJobs: (jobs) => set({ jobs }),
  addJob: (job) => set((s) => ({ jobs: [job, ...s.jobs] })),
  updateJob: (id, updates) => set((s) => ({ jobs: s.jobs.map((j) => j.id === id ? { ...j, ...updates } : j) })),
  removeJob: (id) => set((s) => ({ jobs: s.jobs.filter((j) => j.id !== id) })),
  setProcessing: (v) => set({ isProcessing: v }),
}));

// ─── Subtitle Store ───────────────────────────────────────────────────────────
export interface SubtitleJobItem {
  id: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  videoUrl: string;
  language: string;
  style: string;
  outputVideoUrl?: string | null;
  transcript?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}

interface SubtitleStore {
  jobs: SubtitleJobItem[];
  isProcessing: boolean;
  setJobs: (j: SubtitleJobItem[]) => void;
  addJob: (j: SubtitleJobItem) => void;
  updateJob: (id: string, u: Partial<SubtitleJobItem>) => void;
  removeJob: (id: string) => void;
  setProcessing: (v: boolean) => void;
}

export const useSubtitleStore = create<SubtitleStore>((set) => ({
  jobs: [],
  isProcessing: false,
  setJobs: (jobs) => set({ jobs }),
  addJob: (job) => set((s) => ({ jobs: [job, ...s.jobs] })),
  updateJob: (id, updates) => set((s) => ({ jobs: s.jobs.map((j) => j.id === id ? { ...j, ...updates } : j) })),
  removeJob: (id) => set((s) => ({ jobs: s.jobs.filter((j) => j.id !== id) })),
  setProcessing: (v) => set({ isProcessing: v }),
}));

// ─── Affiliate Store ──────────────────────────────────────────────────────────
export interface AffiliateLinkItem {
  id: string;
  name: string;
  originalUrl: string;
  shortUrl?: string | null;
  platform: string;
  category?: string | null;
  commission?: number | null;
  isActive: boolean;
  clickCount: number;
  revenue: number;
  keywords: string[];
  createdAt: string;
}

interface AffiliateStore {
  links: AffiliateLinkItem[];
  setLinks: (l: AffiliateLinkItem[]) => void;
  addLink: (l: AffiliateLinkItem) => void;
  updateLink: (id: string, u: Partial<AffiliateLinkItem>) => void;
  removeLink: (id: string) => void;
}

export const useAffiliateStore = create<AffiliateStore>((set) => ({
  links: [],
  setLinks: (links) => set({ links }),
  addLink: (link) => set((s) => ({ links: [link, ...s.links] })),
  updateLink: (id, updates) => set((s) => ({ links: s.links.map((l) => l.id === id ? { ...l, ...updates } : l) })),
  removeLink: (id) => set((s) => ({ links: s.links.filter((l) => l.id !== id) })),
}));

// ─── TikTok Trends Store ──────────────────────────────────────────────────────
export interface TrendItem {
  id: string;
  type: "SOUND" | "HASHTAG" | "EFFECT" | "CHALLENGE";
  name: string;
  viewCount?: number | null;
  videoCount?: number | null;
  region: string;
  category?: string | null;
  trendScore?: number | null;
  coverUrl?: string | null;
  audioUrl?: string | null;
  isBookmarked: boolean;
  syncedAt: string;
}

interface TikTokStore {
  trends: TrendItem[];
  isSyncing: boolean;
  region: string;
  filterType: "ALL" | "SOUND" | "HASHTAG" | "EFFECT";
  setTrends: (t: TrendItem[]) => void;
  addTrends: (t: TrendItem[]) => void;
  toggleBookmark: (id: string) => void;
  setSyncing: (v: boolean) => void;
  setRegion: (r: string) => void;
  setFilterType: (t: "ALL" | "SOUND" | "HASHTAG" | "EFFECT") => void;
}

export const useTikTokStore = create<TikTokStore>((set) => ({
  trends: [],
  isSyncing: false,
  region: "US",
  filterType: "ALL",
  setTrends: (trends) => set({ trends }),
  addTrends: (newTrends) => set((s) => ({ trends: [...newTrends, ...s.trends] })),
  toggleBookmark: (id) => set((s) => ({
    trends: s.trends.map((t) => t.id === id ? { ...t, isBookmarked: !t.isBookmarked } : t),
  })),
  setSyncing: (v) => set({ isSyncing: v }),
  setRegion: (region) => set({ region }),
  setFilterType: (filterType) => set({ filterType }),
}));

// ─── Repurpose Store ──────────────────────────────────────────────────────────
export interface RepurposeClipItem {
  title: string;
  hookText: string;
  startTime: number;
  endTime: number;
  duration: number;
  transcript: string;
  hashtags: string[];
  viralScore: number;
  suggestedCaption: string;
}

export interface RepurposeJobItem {
  id: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  sourceVideoUrl: string;
  sourceTitle?: string | null;
  targetFormat: string;
  maxClips: number;
  clipDuration: number;
  clips: RepurposeClipItem[];
  outputCount: number;
  errorMessage?: string | null;
  createdAt: string;
}

interface RepurposeStore {
  jobs: RepurposeJobItem[];
  isProcessing: boolean;
  setJobs: (j: RepurposeJobItem[]) => void;
  addJob: (j: RepurposeJobItem) => void;
  updateJob: (id: string, u: Partial<RepurposeJobItem>) => void;
  removeJob: (id: string) => void;
  setProcessing: (v: boolean) => void;
}

export const useRepurposeStore = create<RepurposeStore>((set) => ({
  jobs: [],
  isProcessing: false,
  setJobs: (jobs) => set({ jobs }),
  addJob: (job) => set((s) => ({ jobs: [job, ...s.jobs] })),
  updateJob: (id, updates) => set((s) => ({ jobs: s.jobs.map((j) => j.id === id ? { ...j, ...updates } : j) })),
  removeJob: (id) => set((s) => ({ jobs: s.jobs.filter((j) => j.id !== id) })),
  setProcessing: (v) => set({ isProcessing: v }),
}));
