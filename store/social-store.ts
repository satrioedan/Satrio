"use client";
import { create } from "zustand";

export type SocialPlatform = "YOUTUBE" | "FACEBOOK" | "INSTAGRAM" | "TIKTOK";
export type PostStatus =
  | "DRAFT" | "SCHEDULED" | "QUEUED" | "PUBLISHING"
  | "PUBLISHED" | "FAILED" | "CANCELLED" | "PAUSED";
export type PostType =
  | "YT_VIDEO" | "YT_SHORT" | "YT_COMMUNITY"
  | "FB_FEED"  | "FB_REEL"  | "FB_STORY"   | "FB_CAROUSEL"
  | "GENERIC_VIDEO" | "GENERIC_IMAGE" | "GENERIC_TEXT";

export interface SocialAccount {
  id:                string;
  platform:          SocialPlatform;
  platformAccountId: string;
  accountName:       string;
  accountHandle:     string | null;
  avatarUrl:         string | null;
  isActive:          boolean;
  tokenExpiresAt:    string | null;
  scopes:            string[];
  metadata:          Record<string, unknown> | null;
  createdAt:         string;
}

export interface ScheduledPost {
  id:              string;
  socialAccountId: string;
  platform:        SocialPlatform;
  postType:        PostType;
  status:          PostStatus;
  title:           string | null;
  description:     string | null;
  tags:            string[];
  hashtags:        string[];
  videoUrl:        string | null;
  imageUrls:       string[];
  thumbnailUrl:    string | null;
  ytCategory:      string | null;
  ytPrivacy:       string | null;
  ytIsShorts:      boolean;
  ytChapters:      { title: string; startTime: number }[] | null;
  fbPageId:        string | null;
  fbCarouselItems: unknown[] | null;
  scheduledAt:     string | null;
  publishedAt:     string | null;
  timezone:        string;
  platformPostId:  string | null;
  platformUrl:     string | null;
  errorMessage:    string | null;
  retryCount:      number;
  aiGenerated:     boolean;
  createdAt:       string;
}

interface SocialStore {
  accounts:      SocialAccount[];
  posts:         ScheduledPost[];
  activeTab:     string;
  setAccounts:   (a: SocialAccount[]) => void;
  addAccount:    (a: SocialAccount) => void;
  removeAccount: (id: string) => void;
  setPosts:      (p: ScheduledPost[]) => void;
  addPost:       (p: ScheduledPost) => void;
  updatePost:    (id: string, u: Partial<ScheduledPost>) => void;
  removePost:    (id: string) => void;
  setActiveTab:  (t: string) => void;
}

export const useSocialStore = create<SocialStore>((set) => ({
  accounts:      [],
  posts:         [],
  activeTab:     "youtube",
  setAccounts:   (accounts)     => set({ accounts }),
  addAccount:    (account)      => set((s) => ({ accounts: [...s.accounts, account] })),
  removeAccount: (id)           => set((s) => ({ accounts: s.accounts.filter((a) => a.id !== id) })),
  setPosts:      (posts)        => set({ posts }),
  addPost:       (post)         => set((s) => ({ posts: [post, ...s.posts] })),
  updatePost:    (id, updates)  => set((s) => ({ posts: s.posts.map((p) => p.id === id ? { ...p, ...updates } : p) })),
  removePost:    (id)           => set((s) => ({ posts: s.posts.filter((p) => p.id !== id) })),
  setActiveTab:  (activeTab)    => set({ activeTab }),
}));
