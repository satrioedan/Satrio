/**
 * Instagram Graph API Client  (via Facebook Graph API)
 * Docs: https://developers.facebook.com/docs/instagram-api
 *
 * Requires:
 *  - Instagram Professional/Creator account
 *  - Connected Facebook Page
 *  - instagram_basic, instagram_content_publish, pages_read_engagement scopes
 *
 * Media publish flow (all formats):
 *  1. Create media container  → POST /{ig-user-id}/media
 *  2. Publish the container   → POST /{ig-user-id}/media_publish
 */

import { decrypt }  from "@/lib/encryption";
import { prisma }   from "@/lib/prisma";

const GRAPH = "https://graph.facebook.com/v20.0";

// ─── Token helper ─────────────────────────────────────────────────────────────

async function getToken(socialAccountId: string): Promise<string> {
  const acc = await prisma.socialAccount.findUniqueOrThrow({
    where: { id: socialAccountId },
  });
  return decrypt(acc.encryptedAccessToken);
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface IgImagePostParams {
  imageUrl:   string;
  caption?:   string;
  hashtags?:  string[];
  locationId?: string;
}

export interface IgVideoPostParams {
  videoUrl:   string;
  caption?:   string;
  hashtags?:  string[];
  thumbOffset?: number;  // ms thumbnail
}

export interface IgCarouselParams {
  mediaItems: { imageUrl?: string; videoUrl?: string; isVideo?: boolean }[];
  caption?:   string;
  hashtags?:  string[];
}

export interface IgStoryParams {
  mediaUrl:  string;
  isVideo?:  boolean;
}

export interface IgPostResult {
  postId:   string;
  postUrl?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildCaption(caption?: string, hashtags?: string[]): string {
  const base = caption ?? "";
  const tags = hashtags?.length ? "\n\n" + hashtags.map((h) => `#${h}`).join(" ") : "";
  return base + tags;
}

async function gPost<T>(
  path:        string,
  accessToken: string,
  body:        Record<string, unknown>
): Promise<T> {
  const res = await fetch(`${GRAPH}${path}`, {
    method:  "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization:  `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ ...body, access_token: accessToken }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message ?? `Instagram API error ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// ─── Publish: Single Image ─────────────────────────────────────────────────────

export async function publishIgImage(
  socialAccountId: string,
  igUserId:        string,
  params:          IgImagePostParams
): Promise<IgPostResult> {
  const token   = await getToken(socialAccountId);
  const caption = buildCaption(params.caption, params.hashtags);

  // Step 1 – create container
  const { id: containerId } = await gPost<{ id: string }>(
    `/${igUserId}/media`,
    token,
    { image_url: params.imageUrl, caption, location_id: params.locationId }
  );

  // Step 2 – publish
  const { id: postId } = await gPost<{ id: string }>(
    `/${igUserId}/media_publish`,
    token,
    { creation_id: containerId }
  );

  return {
    postId,
    postUrl: `https://www.instagram.com/p/${postId}/`,
  };
}

// ─── Publish: Reel / Video ────────────────────────────────────────────────────

export async function publishIgReel(
  socialAccountId: string,
  igUserId:        string,
  params:          IgVideoPostParams
): Promise<IgPostResult> {
  const token   = await getToken(socialAccountId);
  const caption = buildCaption(params.caption, params.hashtags);

  // Step 1 – create container (Reels)
  const { id: containerId } = await gPost<{ id: string }>(
    `/${igUserId}/media`,
    token,
    {
      media_type:   "REELS",
      video_url:    params.videoUrl,
      caption,
      thumb_offset: params.thumbOffset ?? 0,
      share_to_feed: true,
    }
  );

  // Step 2 – wait for container to be ready (poll status)
  await pollIgContainer(igUserId, containerId, token);

  // Step 3 – publish
  const { id: postId } = await gPost<{ id: string }>(
    `/${igUserId}/media_publish`,
    token,
    { creation_id: containerId }
  );

  return {
    postId,
    postUrl: `https://www.instagram.com/reel/${postId}/`,
  };
}

// ─── Publish: Story ───────────────────────────────────────────────────────────

export async function publishIgStory(
  socialAccountId: string,
  igUserId:        string,
  params:          IgStoryParams
): Promise<IgPostResult> {
  const token = await getToken(socialAccountId);

  const containerBody: Record<string, unknown> = params.isVideo
    ? { media_type: "STORIES", video_url: params.mediaUrl }
    : { media_type: "STORIES", image_url: params.mediaUrl };

  const { id: containerId } = await gPost<{ id: string }>(
    `/${igUserId}/media`, token, containerBody
  );

  if (params.isVideo) await pollIgContainer(igUserId, containerId, token);

  const { id: postId } = await gPost<{ id: string }>(
    `/${igUserId}/media_publish`, token, { creation_id: containerId }
  );

  return { postId };
}

// ─── Publish: Carousel ────────────────────────────────────────────────────────

export async function publishIgCarousel(
  socialAccountId: string,
  igUserId:        string,
  params:          IgCarouselParams
): Promise<IgPostResult> {
  const token   = await getToken(socialAccountId);
  const caption = buildCaption(params.caption, params.hashtags);

  // Step 1 – create a container for each item
  const childIds: string[] = [];

  for (const item of params.mediaItems) {
    const body: Record<string, unknown> = item.isVideo
      ? { media_type: "VIDEO", video_url: item.videoUrl, is_carousel_item: true }
      : { image_url: item.imageUrl, is_carousel_item: true };

    const { id } = await gPost<{ id: string }>(
      `/${igUserId}/media`, token, body
    );
    if (item.isVideo) await pollIgContainer(igUserId, id, token);
    childIds.push(id);
  }

  // Step 2 – create carousel container
  const { id: carouselId } = await gPost<{ id: string }>(
    `/${igUserId}/media`,
    token,
    { media_type: "CAROUSEL", children: childIds.join(","), caption }
  );

  // Step 3 – publish
  const { id: postId } = await gPost<{ id: string }>(
    `/${igUserId}/media_publish`, token, { creation_id: carouselId }
  );

  return {
    postId,
    postUrl: `https://www.instagram.com/p/${postId}/`,
  };
}

// ─── Container poll ───────────────────────────────────────────────────────────

async function pollIgContainer(
  igUserId:    string,
  containerId: string,
  token:       string,
  maxWaitSec = 300,
  intervalSec = 5
): Promise<void> {
  const deadline = Date.now() + maxWaitSec * 1000;

  while (Date.now() < deadline) {
    const res = await fetch(
      `${GRAPH}/${containerId}?fields=status_code,status&access_token=${token}`
    );
    const data = await res.json();
    const code: string = data?.status_code ?? "";

    if (code === "FINISHED") return;
    if (code === "ERROR" || code === "EXPIRED") {
      throw new Error(`Instagram container error: ${code} – ${data?.status ?? ""}`);
    }

    await new Promise((r) => setTimeout(r, intervalSec * 1000));
  }

  throw new Error("Instagram container readiness timeout");
}

// ─── Get IG user ID from social account metadata ──────────────────────────────

export function getIgUserId(metadata: Record<string, unknown> | null): string {
  const id = metadata?.igUserId ?? metadata?.platformAccountId;
  if (!id) throw new Error("Instagram user ID not found in account metadata");
  return String(id);
}
