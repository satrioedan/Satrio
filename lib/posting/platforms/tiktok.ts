/**
 * TikTok Content Posting API Client
 * Docs: https://developers.tiktok.com/doc/content-posting-api-get-started
 *
 * OAuth 2.0 scopes needed:
 *   video.upload, video.publish
 *
 * Flow (Direct Post):
 *  1. POST /v2/post/publish/video/init/  → get upload_url + publish_id
 *  2. PUT  <upload_url>                  → upload video bytes
 *  3. GET  /v2/post/publish/status/fetch/ → poll until status = PUBLISH_COMPLETE
 *
 * Flow (File Post – video from public URL):
 *  1. POST /v2/post/publish/video/init/ with source_info.source = PULL_FROM_URL
 *  2. GET  /v2/post/publish/status/fetch/ → poll
 */

import { decrypt } from "@/lib/encryption";
import { prisma }  from "@/lib/prisma";

const TT_BASE = "https://open.tiktokapis.com";

// ─── Token helper ─────────────────────────────────────────────────────────────

async function getToken(socialAccountId: string): Promise<string> {
  const acc = await prisma.socialAccount.findUniqueOrThrow({
    where: { id: socialAccountId },
  });
  return decrypt(acc.encryptedAccessToken);
}

// ─── Types ────────────────────────────────────────────────────────────────────

export type TtPrivacyLevel =
  | "PUBLIC_TO_EVERYONE"
  | "MUTUAL_FOLLOW_FRIENDS"
  | "SELF_ONLY";

export interface TikTokVideoParams {
  title?:          string;   // caption / text
  hashtags?:       string[];
  privacyLevel?:   TtPrivacyLevel;
  duetDisabled?:   boolean;
  stitchDisabled?: boolean;
  commentDisabled?: boolean;
  videoCoverTimestampMs?: number;
}

export interface TikTokPublishByUrlParams extends TikTokVideoParams {
  videoUrl: string;   // public HTTPS video URL
}

export interface TikTokPublishResult {
  publishId: string;
  status:    "PROCESSING_DOWNLOAD" | "PROCESSING_UPLOAD" | "PUBLISH_COMPLETE" | "FAILED";
  shareUrl?: string;
  errorCode?: string;
}

// ─── Helper ──────────────────────────────────────────────────────────────────

function buildPostInfo(params: TikTokVideoParams): Record<string, unknown> {
  const caption = [
    params.title ?? "",
    ...(params.hashtags ?? []).map((h) => `#${h}`),
  ].filter(Boolean).join(" ").substring(0, 2200);

  return {
    title:                 caption,
    privacy_level:         params.privacyLevel ?? "PUBLIC_TO_EVERYONE",
    disable_duet:          params.duetDisabled ?? false,
    disable_stitch:        params.stitchDisabled ?? false,
    disable_comment:       params.commentDisabled ?? false,
    video_cover_timestamp_ms: params.videoCoverTimestampMs ?? 1000,
  };
}

async function ttPost<T>(
  endpoint:    string,
  accessToken: string,
  body:        Record<string, unknown>
): Promise<T> {
  const res = await fetch(`${TT_BASE}${endpoint}`, {
    method:  "POST",
    headers: {
      "Content-Type":  "application/json; charset=UTF-8",
      Authorization:   `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json();

  if (!res.ok || data?.error?.code !== "ok") {
    throw new Error(
      data?.error?.message ?? `TikTok API error: ${res.status}`
    );
  }
  return data as T;
}

// ─── Publish via URL (recommended, avoids large uploads) ──────────────────────

export async function publishTikTokVideoByUrl(
  socialAccountId: string,
  params:          TikTokPublishByUrlParams
): Promise<TikTokPublishResult> {
  const token = await getToken(socialAccountId);

  const body = {
    post_info: buildPostInfo(params),
    source_info: {
      source:    "PULL_FROM_URL",
      video_url: params.videoUrl,
    },
    post_mode: "DIRECT_POST",
    media_type: "VIDEO",
  };

  const res = await ttPost<{
    data: { publish_id: string };
  }>("/v2/post/publish/video/init/", token, body);

  const publishId = res.data.publish_id;

  // Poll for completion
  return pollTikTokStatus(publishId, token);
}

// ─── Direct upload (video buffer) ────────────────────────────────────────────

export async function publishTikTokVideoBuffer(
  socialAccountId: string,
  videoBuffer:     Buffer,
  params:          TikTokVideoParams
): Promise<TikTokPublishResult> {
  const token = await getToken(socialAccountId);

  const body = {
    post_info: buildPostInfo(params),
    source_info: {
      source:     "FILE_UPLOAD",
      video_size: videoBuffer.byteLength,
      chunk_size: videoBuffer.byteLength,
      total_chunk_count: 1,
    },
    post_mode: "DIRECT_POST",
    media_type: "VIDEO",
  };

  const initRes = await ttPost<{
    data: { publish_id: string; upload_url: string };
  }>("/v2/post/publish/video/init/", token, body);

  const { publish_id, upload_url } = initRes.data;

  // Upload binary chunk
  const uploadRes = await fetch(upload_url, {
    method:  "PUT",
    headers: {
      "Content-Type":      "video/mp4",
      "Content-Range":     `bytes 0-${videoBuffer.byteLength - 1}/${videoBuffer.byteLength}`,
      "Content-Length":    String(videoBuffer.byteLength),
    },
    body: videoBuffer,
  });

  if (!uploadRes.ok) {
    throw new Error(`TikTok video upload failed: ${uploadRes.status}`);
  }

  return pollTikTokStatus(publish_id, token);
}

// ─── Poll publish status ──────────────────────────────────────────────────────

export async function pollTikTokStatus(
  publishId:  string,
  token:      string,
  maxWaitSec = 300,
  intervalSec = 5
): Promise<TikTokPublishResult> {
  const deadline = Date.now() + maxWaitSec * 1000;

  while (Date.now() < deadline) {
    const res = await fetch(
      `${TT_BASE}/v2/post/publish/status/fetch/?publish_id=${publishId}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    const data = await res.json();
    const status = data?.data?.status as TikTokPublishResult["status"];

    if (status === "PUBLISH_COMPLETE") {
      return {
        publishId,
        status,
        shareUrl: data?.data?.share_url,
      };
    }

    if (status === "FAILED") {
      return {
        publishId,
        status,
        errorCode: String(data?.data?.fail_reason ?? "UNKNOWN"),
      };
    }

    await new Promise((r) => setTimeout(r, intervalSec * 1000));
  }

  throw new Error("TikTok publish status timeout");
}

// ─── Query creator info ───────────────────────────────────────────────────────

export async function getTikTokCreatorInfo(
  socialAccountId: string
): Promise<{ creatorAvatarUrl: string; creatorUsername: string; privacyLevelOptions: string[] }> {
  const token = await getToken(socialAccountId);

  const res = await fetch(
    `${TT_BASE}/v2/post/publish/creator_info/query/`,
    {
      method:  "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        Authorization:  `Bearer ${token}`,
      },
      body: JSON.stringify({}),
    }
  );

  const data = await res.json();
  return {
    creatorAvatarUrl:     data?.data?.creator_avatar_url ?? "",
    creatorUsername:      data?.data?.creator_username ?? "",
    privacyLevelOptions:  data?.data?.privacy_level_options ?? [],
  };
}
