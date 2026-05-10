"use client";
import { create } from "zustand";

export type MonetizationType =
  | "YOUTUBE_ADSENSE" | "TIKTOK_CREATOR_FUND" | "TIKTOK_LIVE_GIFT"
  | "INSTAGRAM_BADGE" | "INSTAGRAM_REEL_BONUS" | "FACEBOOK_INSTREAM"
  | "AFFILIATE" | "BRAND_DEAL" | "SPONSORSHIP" | "MERCHANDISE"
  | "SUBSCRIPTION" | "CONSULTING" | "OTHER";

export interface MonetizationSource {
  id:          string;
  type:        MonetizationType;
  name:        string;
  platform:    string | null;
  accountId:   string | null;
  currency:    string;
  isActive:    boolean;
  notes:       string | null;
  createdAt:   string;
  _count?:     { entries: number };
}

export interface MonetizationEntry {
  id:           string;
  sourceId:     string;
  date:         string;
  amount:       number;
  currency:     string;
  amountUsd:    number;
  views:        number | null;
  clicks:       number | null;
  cpm:          number | null;
  ctr:          number | null;
  platform:     string | null;
  contentTitle: string | null;
  notes:        string | null;
  createdAt:    string;
  source?:      { name: string; type: string; platform: string | null };
}

export interface RevenueAggregates {
  totalRevenue: number;
  totalViews:   number;
  totalClicks:  number;
  avgCpm:       number;
  avgCtr:       number;
}

export interface RevenueChartPoint {
  date:    string;
  revenue: number;
}

interface MonetizationStore {
  sources:      MonetizationSource[];
  entries:      MonetizationEntry[];
  aggregates:   RevenueAggregates | null;
  revenueChart: RevenueChartPoint[];
  byType:       Record<string, number>;
  byPlatform:   Record<string, number>;
  dateRange:    "7d" | "30d" | "90d" | "365d";
  isLoading:    boolean;

  setSources:      (s: MonetizationSource[]) => void;
  addSource:       (s: MonetizationSource) => void;
  updateSource:    (id: string, u: Partial<MonetizationSource>) => void;
  removeSource:    (id: string) => void;
  setEntries:      (e: MonetizationEntry[]) => void;
  addEntry:        (e: MonetizationEntry) => void;
  removeEntry:     (id: string) => void;
  setAggregates:   (a: RevenueAggregates) => void;
  setRevenueChart: (c: RevenueChartPoint[]) => void;
  setByType:       (b: Record<string, number>) => void;
  setByPlatform:   (b: Record<string, number>) => void;
  setDateRange:    (r: "7d" | "30d" | "90d" | "365d") => void;
  setLoading:      (v: boolean) => void;
}

export const useMonetizationStore = create<MonetizationStore>((set) => ({
  sources:      [],
  entries:      [],
  aggregates:   null,
  revenueChart: [],
  byType:       {},
  byPlatform:   {},
  dateRange:    "30d",
  isLoading:    false,

  setSources:      (sources)      => set({ sources }),
  addSource:       (source)       => set((s) => ({ sources: [...s.sources, source] })),
  updateSource:    (id, u)        => set((s) => ({ sources: s.sources.map((src) => src.id === id ? { ...src, ...u } : src) })),
  removeSource:    (id)           => set((s) => ({ sources: s.sources.filter((src) => src.id !== id) })),
  setEntries:      (entries)      => set({ entries }),
  addEntry:        (entry)        => set((s) => ({ entries: [entry, ...s.entries] })),
  removeEntry:     (id)           => set((s) => ({ entries: s.entries.filter((e) => e.id !== id) })),
  setAggregates:   (aggregates)   => set({ aggregates }),
  setRevenueChart: (revenueChart) => set({ revenueChart }),
  setByType:       (byType)       => set({ byType }),
  setByPlatform:   (byPlatform)   => set({ byPlatform }),
  setDateRange:    (dateRange)    => set({ dateRange }),
  setLoading:      (v)            => set({ isLoading: v }),
}));
