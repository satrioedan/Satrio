import { create } from "zustand";

export interface SEOResult {
  id: string;
  inputText: string;
  platform: string;
  titles: string[];
  descriptions: string[];
  hashtags: string[];
  keywords: string[];
  clickbaitScore: number;
  seoScore: number;
  suggestions: string[];
  costUsd?: number | null;
  createdAt: string;
}

interface SEOStore {
  results: SEOResult[];
  activeResult: SEOResult | null;
  isAnalyzing: boolean;

  setResults: (results: SEOResult[]) => void;
  addResult: (result: SEOResult) => void;
  removeResult: (id: string) => void;
  setActiveResult: (result: SEOResult | null) => void;
  setAnalyzing: (v: boolean) => void;
}

export const useSEOStore = create<SEOStore>((set) => ({
  results: [],
  activeResult: null,
  isAnalyzing: false,

  setResults: (results) => set({ results }),
  addResult: (result) => set((s) => ({ results: [result, ...s.results], activeResult: result })),
  removeResult: (id) =>
    set((s) => ({
      results: s.results.filter((r) => r.id !== id),
      activeResult: s.activeResult?.id === id ? null : s.activeResult,
    })),
  setActiveResult: (result) => set({ activeResult: result }),
  setAnalyzing: (v) => set({ isAnalyzing: v }),
}));
