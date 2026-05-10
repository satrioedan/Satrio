/**
 * YouTube Data API v3 Client
 * Handles: video upload (resumable), metadata update,
 *          thumbnail set, community posts, chapters injection
 */

import { refreshYoutubeToken } from "@/lib/oauth/youtube";
import { encrypt, decrypt }    from "@/lib/encryption";
import { prisma }               from "@/lib/prisma";

const YT_API = "https://www.googleapis.com/youtube/v3";
const YT_UPLOAD = "https://www.googleapis.com/upload/youtube/v3";

// ─── Token management ────────────────────────────────────────────────────────

export async function getValidAccessToken(socialAccountId: string): Promise<string> {
  const account = await prisma.socialAccount.findUniqueOrThrow({
    where: { id: socialAccountId },
  });

  const now = new Date();
  const expiresAt = account.tokenExpiresAt;
  const isExpired = !expiresAt || expiresAt <= now;

  if (!isExpired) {
    return decrypt(account.encryptedAccessToken);
  }

  // Refresh
  if (!account.encryptedRefreshToken) {
    throw new Error("No refresh token stored – user must reconnect YouTube.");
  }
  const refreshToken = decrypt(account.encryptedRefreshToken);
  const newTokens = await refreshYoutubeToken(refreshToken);

  await prisma.socialAccount.update({
    where: { id: socialAccountId },
    data: {
      encryptedAccessToken: encrypt(newTokens.access_token),
      tokenExpiresAt: new Date(Date.now() + newTokens.expires_in * 1000),
    },
  });

  return newTokens.access_token;
}

async function ytFetch(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<Response> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers ?? {}),
    },
  });
  return res;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface VideoMetadata {
  title:               string;
  description:         string;
  tags:                string[];
  categoryId:          string;   // "22" = People & Blogs, "24" = Entertainment etc.
  privacyStatus:       "public" | "private" | "unlisted";
  madeForKids:         boolean;
  notifySubscribers:   boolean;
  defaultLanguage?:    string;
  recordingDate?:      string;  // ISO date
  chapters?:           VideoChapter[];
}

export interface VideoChapter {
  title:     string;
  startTime: number; // seconds
}

export interface UploadResult {
  videoId:   string;
  title:     string;
  status:    string;
  videoUrl:  string;
}

// ─── Upload (Resumable) ───────────────────────────────────────────────────────

/**
 * Upload video via YouTube resumable upload API.
 * videoBuffer: raw video bytes (Buffer / Uint8Array)
 * mimeType:    typically "video/mp4"
 */
export async function uploadVideo(
  socialAccountId: string,
  videoBuffer:     Buffer,
  mimeType:        string,
  metadata:        VideoMetadata
): Promise<UploadResult> {
  const accessToken = await getValidAccessToken(socialAccountId);

  // Build description with chapters
  const description = buildDescriptionWithChapters(
    metadata.description,
    metadata.chapters
  );

  const snippet = {
    title:           metadata.title,
    description,
    tags:            metadata.tags,
    categoryId:      metadata.categoryId,
    defaultLanguage: metadata.defaultLanguage ?? "en",
  };

  const status = {
    privacyStatus:       metadata.privacyStatus,
    madeForKids:         metadata.madeForKids,
    selfDeclaredMadeForKids: metadata.madeForKids,
    notifySubscribers:   metadata.notifySubscribers,
  };

  // Step 1 – initiate resumable session
  const initRes = await ytFetch(
    `${YT_UPLOAD}/videos?uploadType=resumable&part=snippet,status`,
    accessToken,
    {
      method:  "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Upload-Content-Type":   mimeType,
        "X-Upload-Content-Length": String(videoBuffer.byteLength),
      },
      body: JSON.stringify({ snippet, status }),
    }
  );

  if (!initRes.ok) {
    const err = await initRes.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `Upload initiation failed: ${initRes.status}`);
  }

  const uploadUrl = initRes.headers.get("Location");
  if (!uploadUrl) throw new Error("No upload URL returned from YouTube");

  // Step 2 – stream body to upload URL
  const uploadRes = await fetch(uploadUrl, {
    method:  "PUT",
    headers: {
      "Content-Type":   mimeType,
      "Content-Length": String(videoBuffer.byteLength),
    },
    body: videoBuffer,
  });

  if (!uploadRes.ok) {
    const err = await uploadRes.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `Upload failed: ${uploadRes.status}`);
  }

  const data = await uploadRes.json();
  const videoId = data.id as string;

  return {
    videoId,
    title:    metadata.title,
    status:   data.status?.uploadStatus ?? "uploaded",
    videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
  };
}

// ─── Upload from URL ──────────────────────────────────────────────────────────

/** Fetch video from a URL then upload to YouTube */
export async function uploadVideoFromUrl(
  socialAccountId: string,
  videoUrl:        string,
  mimeType:        string,
  metadata:        VideoMetadata
): Promise<UploadResult> {
  const videoRes = await fetch(videoUrl);
  if (!videoRes.ok) throw new Error(`Failed to fetch video from URL: ${videoRes.status}`);

  const arrayBuffer = await videoRes.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  return uploadVideo(socialAccountId, buffer, mimeType, metadata);
}

// ─── Thumbnail ────────────────────────────────────────────────────────────────

export async function setVideoThumbnail(
  socialAccountId: string,
  videoId:         string,
  imageBuffer:     Buffer,
  mimeType:        "image/jpeg" | "image/png"
): Promise<void> {
  const accessToken = await getValidAccessToken(socialAccountId);

  const res = await ytFetch(
    `${YT_UPLOAD}/thumbnails/set?videoId=${videoId}&uploadType=media`,
    accessToken,
    {
      method:  "POST",
      headers: { "Content-Type": mimeType },
      body:    imageBuffer,
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `Thumbnail upload failed: ${res.status}`);
  }
}

export async function setVideoThumbnailFromUrl(
  socialAccountId: string,
  videoId:         string,
  imageUrl:        string
): Promise<void> {
  const imgRes = await fetch(imageUrl);
  if (!imgRes.ok) throw new Error("Failed to fetch thumbnail image");

  const contentType = imgRes.headers.get("content-type") ?? "image/jpeg";
  const buffer = Buffer.from(await imgRes.arrayBuffer());
  await setVideoThumbnail(
    socialAccountId,
    videoId,
    buffer,
    contentType.includes("png") ? "image/png" : "image/jpeg"
  );
}

// ─── Update Metadata ─────────────────────────────────────────────────────────

export async function updateVideoMetadata(
  socialAccountId: string,
  videoId:         string,
  metadata:        Partial<VideoMetadata>
): Promise<void> {
  const accessToken = await getValidAccessToken(socialAccountId);

  // Fetch existing snippet first (YouTube requires full snippet on update)
  const existing = await ytFetch(
    `${YT_API}/videos?part=snippet,status&id=${videoId}`,
    accessToken
  );
  if (!existing.ok) throw new Error("Failed to fetch video for update");
  const existingData = await existing.json();
  const existingItem = existingData.items?.[0];
  if (!existingItem) throw new Error("Video not found");

  const description = metadata.description !== undefined
    ? buildDescriptionWithChapters(metadata.description, metadata.chapters)
    : existingItem.snippet.description;

  const snippet = {
    ...existingItem.snippet,
    title:       metadata.title       ?? existingItem.snippet.title,
    description,
    tags:        metadata.tags        ?? existingItem.snippet.tags,
    categoryId:  metadata.categoryId  ?? existingItem.snippet.categoryId,
  };

  const status = {
    ...existingItem.status,
    privacyStatus: metadata.privacyStatus ?? existingItem.status.privacyStatus,
    madeForKids:   metadata.madeForKids   ?? existingItem.status.madeForKids,
  };

  const res = await ytFetch(
    `${YT_API}/videos?part=snippet,status`,
    accessToken,
    {
      method:  "PUT",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ id: videoId, snippet, status }),
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `Metadata update failed: ${res.status}`);
  }
}

// ─── Community Posts ─────────────────────────────────────────────────────────

export interface CommunityPostParams {
  text:        string;
  imageUrl?:   string;
  pollOptions?: string[];  // if provided, creates a poll
}

/**
 * Community posts use the YouTube Data API v3 "activities" endpoint.
 * Note: This endpoint requires channel membership / YouTube Partner Program
 * for some account types.
 */
export async function publishCommunityPost(
  socialAccountId: string,
  params:          CommunityPostParams
): Promise<{ activityId: string }> {
  const accessToken = await getValidAccessToken(socialAccountId);

  const snippet: Record<string, unknown> = {
    type: params.pollOptions?.length ? "poll" : "textPost",
    description: params.text,
  };

  if (params.pollOptions?.length) {
    snippet.pollItems = params.pollOptions.map((o) => ({ displayText: o }));
  }

  const body: Record<string, unknown> = { snippet };

  if (params.imageUrl) {
    // Upload image first as bulletinPost — attach via contentDetails
    body.contentDetails = { bulletinPost: { resourceId: params.imageUrl } };
  }

  const res = await ytFetch(
    `${YT_API}/activities?part=snippet,contentDetails`,
    accessToken,
    {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(body),
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `Community post failed: ${res.status}`);
  }

  const data = await res.json();
  return { activityId: data.id };
}

// ─── AI Metadata Generator ────────────────────────────────────────────────────

export interface SmartMetadataInput {
  topic:         string;
  transcript?:   string;
  isShorts?:     boolean;
  openaiApiKey:  string;
}

export interface SmartMetadataResult {
  title:       string;
  description: string;
  tags:        string[];
  chapters:    VideoChapter[];
}

export async function generateSmartMetadata(
  input: SmartMetadataInput
): Promise<SmartMetadataResult> {
  const prompt = `You are a YouTube SEO expert. Generate metadata for a ${input.isShorts ? "YouTube Shorts" : "YouTube video"} about: "${input.topic}".
${input.transcript ? `\nTranscript excerpt:\n${input.transcript.substring(0, 2000)}` : ""}

Respond ONLY with valid JSON in this exact shape:
{
  "title": "<max 100 chars, punchy, SEO-optimised>",
  "description": "<300-500 word description with keywords, 3-5 paragraphs, include CTA>",
  "tags": ["<15 relevant tags>"],
  "chapters": [{"title":"Intro","startTime":0}, ...]
}

Rules:
- Title: front-load keyword, emotional hook, no ALL CAPS
- Description: first 2 lines visible before "more" – make them count
- Tags: mix broad + niche, no repetition
- Chapters: realistic timestamps ${input.isShorts ? "(omit chapters for Shorts)" : "(every 60-180 seconds)"}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method:  "POST",
    headers: {
      "Content-Type":  "application/json",
      Authorization:   `Bearer ${input.openaiApiKey}`,
    },
    body: JSON.stringify({
      model:       "gpt-4o-mini",
      messages:    [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens:  1200,
    }),
  });

  if (!res.ok) throw new Error("OpenAI call failed for smart metadata");

  const data  = await res.json();
  const text  = data.choices?.[0]?.message?.content ?? "{}";
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Could not parse AI metadata response");

  const parsed = JSON.parse(match[0]);
  return {
    title:       parsed.title       ?? "",
    description: parsed.description ?? "",
    tags:        parsed.tags        ?? [],
    chapters:    input.isShorts ? [] : (parsed.chapters ?? []),
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildDescriptionWithChapters(
  description: string,
  chapters?:   VideoChapter[]
): string {
  if (!chapters?.length) return description;

  const chapterLines = chapters
    .map((c) => `${formatSeconds(c.startTime)} ${c.title}`)
    .join("\n");

  return `${description}\n\n━━━━━━━━━━━━━━━━\n📌 CHAPTERS\n${chapterLines}`;
}

function formatSeconds(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0)
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// ─── YouTube Categories ───────────────────────────────────────────────────────

export const YT_CATEGORIES: { id: string; label: string }[] = [
  { id: "1",  label: "Film & Animation" },
  { id: "2",  label: "Autos & Vehicles" },
  { id: "10", label: "Music" },
  { id: "15", label: "Pets & Animals" },
  { id: "17", label: "Sports" },
  { id: "19", label: "Travel & Events" },
  { id: "20", label: "Gaming" },
  { id: "22", label: "People & Blogs" },
  { id: "23", label: "Comedy" },
  { id: "24", label: "Entertainment" },
  { id: "25", label: "News & Politics" },
  { id: "26", label: "Howto & Style" },
  { id: "27", label: "Education" },
  { id: "28", label: "Science & Technology" },
  { id: "29", label: "Nonprofits & Activism" },
];
