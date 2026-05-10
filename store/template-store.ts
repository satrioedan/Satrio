import { create } from "zustand";

export type TemplateType = "CAPTION" | "THUMBNAIL" | "POST" | "SEO" | "VIDEO_SCRIPT";

export interface TemplateVariable {
  name: string;
  label: string;
  defaultValue: string;
  type: "text" | "textarea" | "select" | "number";
  options?: string[];
}

export interface TemplateItem {
  id: string;
  name: string;
  description?: string | null;
  type: TemplateType;
  category?: string | null;
  content: {
    body: string;        // Main template content with {{variable}} placeholders
    preview?: string;
  };
  variables: TemplateVariable[];
  isPublic: boolean;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

interface TemplateStore {
  templates: TemplateItem[];
  activeTemplate: TemplateItem | null;
  filterType: TemplateType | "ALL";
  searchQuery: string;

  setTemplates: (templates: TemplateItem[]) => void;
  addTemplate: (template: TemplateItem) => void;
  updateTemplate: (id: string, updates: Partial<TemplateItem>) => void;
  removeTemplate: (id: string) => void;
  setActiveTemplate: (template: TemplateItem | null) => void;
  setFilterType: (type: TemplateType | "ALL") => void;
  setSearchQuery: (q: string) => void;
}

export const useTemplateStore = create<TemplateStore>((set) => ({
  templates: [],
  activeTemplate: null,
  filterType: "ALL",
  searchQuery: "",

  setTemplates: (templates) => set({ templates }),
  addTemplate: (template) => set((s) => ({ templates: [template, ...s.templates] })),
  updateTemplate: (id, updates) =>
    set((s) => ({
      templates: s.templates.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    })),
  removeTemplate: (id) =>
    set((s) => ({
      templates: s.templates.filter((t) => t.id !== id),
      activeTemplate: s.activeTemplate?.id === id ? null : s.activeTemplate,
    })),
  setActiveTemplate: (template) => set({ activeTemplate: template }),
  setFilterType: (type) => set({ filterType: type }),
  setSearchQuery: (q) => set({ searchQuery: q }),
}));
