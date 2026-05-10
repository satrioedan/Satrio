import { create } from "zustand";

export type ThumbnailStyle = "YOUTUBE" | "INSTAGRAM" | "TIKTOK" | "TWITTER" | "BLOG" | "CUSTOM";
export type GenerationStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

export interface ThumbnailVariant {
  url: string;
  selected: boolean;
  label: string;
}

export interface ThumbnailItem {
  id: string;
  title: string;
  prompt: string;
  style: ThumbnailStyle;
  status: GenerationStatus;
  variants: ThumbnailVariant[];
  selectedUrl?: string | null;
  editedUrl?: string | null;
  width: number;
  height: number;
  errorMsg?: string | null;
  costUsd?: number | null;
  createdAt: string;
}

interface ThumbnailStore {
  thumbnails: ThumbnailItem[];
  isGenerating: boolean;
  editingId: string | null;

  setThumbnails: (items: ThumbnailItem[]) => void;
  addThumbnail: (item: ThumbnailItem) => void;
  updateThumbnail: (id: string, updates: Partial<ThumbnailItem>) => void;
  removeThumbnail: (id: string) => void;
  setGenerating: (v: boolean) => void;
  setEditingId: (id: string | null) => void;
  selectVariant: (thumbnailId: string, variantIndex: number) => void;
}

export const useThumbnailStore = create<ThumbnailStore>((set) => ({
  thumbnails: [],
  isGenerating: false,
  editingId: null,

  setThumbnails: (thumbnails) => set({ thumbnails }),
  addThumbnail: (item) => set((s) => ({ thumbnails: [item, ...s.thumbnails] })),
  updateThumbnail: (id, updates) =>
    set((s) => ({
      thumbnails: s.thumbnails.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    })),
  removeThumbnail: (id) =>
    set((s) => ({ thumbnails: s.thumbnails.filter((t) => t.id !== id) })),
  setGenerating: (v) => set({ isGenerating: v }),
  setEditingId: (id) => set({ editingId: id }),
  selectVariant: (thumbnailId, variantIndex) =>
    set((s) => ({
      thumbnails: s.thumbnails.map((t) => {
        if (t.id !== thumbnailId) return t;
        const variants = t.variants.map((v, i) => ({
          ...v,
          selected: i === variantIndex,
        }));
        return { ...t, variants, selectedUrl: variants[variantIndex]?.url ?? null };
      }),
    })),
}));
