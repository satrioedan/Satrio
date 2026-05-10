import { create } from "zustand";

export type CostProvider = "OPENAI" | "ANTHROPIC" | "GOOGLE" | "XAI" | "HIGGSFIELD";

export interface CostEntry {
  id: string;
  provider: CostProvider;
  service: string;
  model?: string | null;
  tokens?: number | null;
  costUsd: number;
  createdAt: string;
}

export interface CostSummary {
  totalCost: number;
  totalTokens: number;
  byProvider: Record<string, { cost: number; tokens: number; count: number }>;
  byService: Record<string, { cost: number; count: number }>;
  dailyCosts: { date: string; cost: number }[];
  thisMonth: number;
  lastMonth: number;
}

interface CostStore {
  entries: CostEntry[];
  summary: CostSummary | null;
  dateRange: "7d" | "30d" | "90d" | "all";

  setEntries: (entries: CostEntry[]) => void;
  addEntry: (entry: CostEntry) => void;
  setSummary: (summary: CostSummary) => void;
  setDateRange: (range: "7d" | "30d" | "90d" | "all") => void;
}

export const useCostStore = create<CostStore>((set) => ({
  entries: [],
  summary: null,
  dateRange: "30d",

  setEntries: (entries) => set({ entries }),
  addEntry: (entry) => set((s) => ({ entries: [entry, ...s.entries] })),
  setSummary: (summary) => set({ summary }),
  setDateRange: (dateRange) => set({ dateRange }),
}));
