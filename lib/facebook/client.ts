/**
 * Facebook Graph API v20 Client
 * Handles: Feed post, Reel upload, Story, Carousel
 */

import { decrypt } from "@/lib/encryption";
import { prisma }  from "@/lib/prisma";

const GRAPH = "https://graph.facebook.com/v20.0";

// ─── Token helper ─────────────────────────────────────────────────────────────

export async function getPageAccessToken(socialAccountId: string): Promise<string> {
  const account = await prisma.socialAccount.findUniqueOrThrow({
    where: { id: socialAccountId },
  });
  return decrypt(account.encryptedAccessToken);
}

async function gFetch(
  path:        string,
  accessToken: string,
  options:     RequestInit = {}
): Promise<Response> {
  const separator = path.includes("?") ? "&" : "?";
  return fetch(`${GRAPH}${path}${separator}access_token=${accessToken}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FeedPostParams {
  message:     string;
  link?:       string;
  imageUrls?:  string[];
  publishNow:  boolean;
  scheduledAt?: Date;
}

export interface ReelUploadParams {
  videoUrl:    string;
  description: string;
  publishNow:  boolean;
  scheduledAt?: Date;
}

export interface StoryParams {
  mediaUrl:    string;
  mediaType:   "image" | "video";
}

export interface CarouselItem {
  imageUrl:    string;
  title?:      string;
  description?: string;
  link?:       string;
}

export interface CarouselParams {
  message:     string;
  items:       CarouselItem[];
  link?:       string;
  publishNow:  boolean;
  scheduledAt?: Date;
}

export interface PostResult {
  postId:   string;
  postUrl?: string;
}

// ─── Feed Post ────────────────────────────────────────────────────────────────

export async function publishFeedPost(
  socialAccountId: string,
  pageId:          string,
  params:          FeedPostParams
): Promise<PostResult> {
  const token = await getPageAccessToken(socialAccountId);

  const body: Record<string, unknown> = {
    message: params.message,
  };

  if (params.link) body.link = params.link;

  if (!params.publishNow && params.scheduledAt) {
    body.published       = false;
    body.scheduled_publish_time = Math.floor(params.scheduledAt.getTime() / 1000);
  }

  // Multi-image post via /photos for each then link them
  if (params.imageUrls?.length) {
    if (params.imageUrls.length === 1) {
      body.url = params.imageUrls[0];
      const res = await gFetch(`/${pageId}/photos`, token, {
        method: "POST",
        body:   JSON.stringify(body),
      });
      if (!res.ok) await throwGraphError(res, "Feed photo post");
      const data = await res.json();
      return { postId: data.id, postUrl: `https://facebook.com/${data.id}` };
    }

    // Multi-photo: upload each as unpublished attachment then combine
    const photoIds: string[] = [];
    for (const url of params.imageUrls) {
      const pRes = await gFetch(`/${pageId}/photos`, token, {
        method: "POST",
        body:   JSON.stringify({ url, published: false }),
      });
      if (!pRes.ok) continue;
      const p = await pRes.json();
      photoIds.push(p.id);
    }

    const feedBody: Record<string, unknown> = {
      message:          params.message,
      attached_media:   photoIds.map((id) => ({ media_fbid: id })),
    };
    if (!params.publishNow && params.scheduledAt) {
      feedBody.published                = false;
      feedBody.scheduled_publish_time   = Math.floor(params.scheduledAt.getTime() / 1000);
    }
    const res = await gFetch(`/${pageId}/feed`, token, {
      method: "POST",
      body:   JSON.stringify(feedBody),
    });
    if (!res.ok) await throwGraphError(res, "Multi-photo feed post");
    const data = await res.json();
    return { postId: data.id, postUrl: `https://facebook.com/${data.id}` };
  }

  // Plain text post
  const res = await gFetch(`/${pageId}/feed`, token, {
    method: "POST",
    body:   JSON.stringify(body),
  });
  if (!res.ok) await throwGraphError(res, "Feed text post");
  const data = await res.json();
  return { postId: data.id, postUrl: `https://facebook.com/${data.id}` };
}

// ─── Reel Upload ──────────────────────────────────────────────────────────────

/**
 * Facebook Reels upload is a 3-step process:
 *  1. Initialize upload session
 *  2. Upload video bytes
 *  3. Publish
 */
export async function uploadReel(
  socialAccountId: string,
  pageId:          string,
  params:          ReelUploadParams
): Promise<PostResult> {
  const token = await getPageAccessToken(socialAccountId);

  // 1 – Init
  const initRes = await gFetch(`/${pageId}/video_reels`, token, {
    method: "POST",
    body:   JSON.stringify({ upload_phase: "start" }),
  });
  if (!initRes.ok) await throwGraphError(initRes, "Reel init");
  const { video_id, upload_url } = await initRes.json() as {
    video_id:   string;
    upload_url: string;
  };

  // 2 – Stream video from URL to upload_url
  const videoRes = await fetch(params.videoUrl);
  if (!videoRes.ok) throw new Error("Cannot fetch reel video from source URL");

  const contentLength = videoRes.headers.get("content-length") ?? "0";
  const videoBuffer   = Buffer.from(await videoRes.arrayBuffer());

  const uploadRes = await fetch(upload_url, {
    method:  "POST",
    headers: {
      Authorization:    `OAuth ${token}`,
      "Content-Type":   "video/mp4",
      "Content-Length": contentLength,
      offset:           "0",
      file_size:        contentLength,
    },
    body: videoBuffer,
  });
  if (!uploadRes.ok) throw new Error(`Reel video upload failed: ${uploadRes.status}`);

  // 3 – Publish
  const publishBody: Record<string, unknown> = {
    upload_phase:  "finish",
    video_id,
    description:   params.description,
    published:     params.publishNow,
  };
  if (!params.publishNow && params.scheduledAt) {
    publishBody.published             = false;
    publishBody.scheduled_publish_time = Math.floor(params.scheduledAt.getTime() / 1000);
  }

  const pubRes = await gFetch(`/${pageId}/video_reels`, token, {
    method: "POST",
    body:   JSON.stringify(publishBody),
  });
  if (!pubRes.ok) await throwGraphError(pubRes, "Reel publish");

  return {
    postId:  video_id,
    postUrl: `https://facebook.com/reel/${video_id}`,
  };
}

// ─── Story ────────────────────────────────────────────────────────────────────

export async function publishStory(
  socialAccountId: string,
  pageId:          string,
  params:          StoryParams
): Promise<PostResult> {
  const token = await getPageAccessToken(socialAccountId);

  const endpoint   = params.mediaType === "video"
    ? `/${pageId}/video_stories`
    : `/${pageId}/photo_stories`;

  const bodyKey    = params.mediaType === "video" ? "upload_phase" : "url";

  if (params.mediaType === "image") {
    const res = await gFetch(endpoint, token, {
      method: "POST",
      body:   JSON.stringify({ [bodyKey]: params.mediaUrl }),
    });
    if (!res.ok) await throwGraphError(res, "Image story");
    const data = await res.json();
    return { postId: data.id };
  }

  // Video story: init → upload → publish
  const initRes = await gFetch(`/${pageId}/video_stories`, token, {
    method: "POST",
    body:   JSON.stringify({ upload_phase: "start" }),
  });
  if (!initRes.ok) await throwGraphError(initRes, "Story video init");
  const { video_id, upload_url } = await initRes.json() as {
    video_id:   string;
    upload_url: string;
  };

  const videoRes    = await fetch(params.mediaUrl);
  const videoBuffer = Buffer.from(await videoRes.arrayBuffer());
  const cl          = String(videoBuffer.byteLength);

  await fetch(upload_url, {
    method:  "POST",
    headers: {
      Authorization:  `OAuth ${token}`,
      "Content-Type": "video/mp4",
      offset:         "0",
      file_size:      cl,
    },
    body: videoBuffer,
  });

  const pubRes = await gFetch(`/${pageId}/video_stories`, token, {
    method: "POST",
    body:   JSON.stringify({ upload_phase: "finish", video_id, published: true }),
  });
  if (!pubRes.ok) await throwGraphError(pubRes, "Story video publish");

  return { postId: video_id };
}

// ─── Carousel ─────────────────────────────────────────────────────────────────

export async function publishCarousel(
  socialAccountId: string,
  pageId:          string,
  params:          CarouselParams
): Promise<PostResult> {
  const token = await getPageAccessToken(socialAccountId);

  const child_attachments = params.items.map((item) => {
    const att: Record<string, unknown> = {
      image_hash: item.imageUrl, // In production use FB image hash; URL works for hosted images
      link:       item.link ?? `https://facebook.com/${pageId}`,
    };
    if (item.title)       att.name        = item.title;
    if (item.description) att.description = item.description;
    return att;
  });

  const body: Record<string, unknown> = {
    message:          params.message,
    link:             params.link ?? `https://facebook.com/${pageId}`,
    child_attachments,
    multi_share_optimized: true,
  };

  if (!params.publishNow && params.scheduledAt) {
    body.published                = false;
    body.scheduled_publish_time   = Math.floor(params.scheduledAt.getTime() / 1000);
  }

  const res = await gFetch(`/${pageId}/feed`, token, {
    method: "POST",
    body:   JSON.stringify(body),
  });
  if (!res.ok) await throwGraphError(res, "Carousel post");
  const data = await res.json();
  return { postId: data.id, postUrl: `https://facebook.com/${data.id}` };
}

// ─── Get Post Insights ────────────────────────────────────────────────────────

export async function getPostInsights(
  socialAccountId: string,
  postId:          string
): Promise<Record<string, number>> {
  const token = await getPageAccessToken(socialAccountId);

  const res = await gFetch(
    `/${postId}/insights?metric=post_impressions,post_engaged_users,post_reactions_by_type_total`,
    token
  );
  if (!res.ok) return {};

  const data = await res.json();
  const out: Record<string, number> = {};
  for (const item of data.data ?? []) {
    out[item.name] = item.values?.[0]?.value ?? 0;
  }
  return out;
}

// ─── Error helper ─────────────────────────────────────────────────────────────

async function throwGraphError(res: Response, context: string): Promise<never> {
  const body = await res.json().catch(() => ({}));
  const msg  = body?.error?.message ?? `Facebook Graph API error ${res.status}`;
  throw new Error(`[${context}] ${msg}`);
}
