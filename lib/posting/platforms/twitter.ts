/**
 * Twitter / X API v2 Client
 * Docs: https://developer.twitter.com/en/docs/twitter-api
 *
 * OAuth 2.0 (User Context) with PKCE – scopes:
 *   tweet.read, tweet.write, users.read, offline.access
 *
 * Supports:
 *  - Single tweet (text + media)
 *  - Threads (multiple tweets)
 *  - Polls
 *  - Media upload (images, videos)
 */

import { decrypt } from "@/lib/encryption";
import { prisma }  from "@/lib/prisma";

const TW_BASE        = "https://api.twitter.com/2";
const TW_UPLOAD_BASE = "https://upload.twitter.com/1.1";

// ─── Token helper ─────────────────────────────────────────────────────────────

async function getToken(socialAccountId: string): Promise<string> {
  const acc = await prisma.socialAccount.findUniqueOrThrow({
    where: { id: socialAccountId },
  });
  return decrypt(acc.encryptedAccessToken);
}

async function twPost<T>(
  endpoint:    string,
  accessToken: string,
  body:        Record<string, unknown>
): Promise<T> {
  const res = await fetch(`${TW_BASE}${endpoint}`, {
    method:  "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization:  `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json();
  if (!res.ok) {
    const detail = data?.detail ?? data?.errors?.[0]?.message ?? `Twitter error: ${res.status}`;
    throw new Error(detail);
  }
  return data as T;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TweetParams {
  text:            string;
  replySettings?:  "everyone" | "mentionedUsers" | "following";
  replyToTweetId?: string;
  mediaIds?:       string[];
}

export interface PollParams {
  text:            string;
  pollOptions:     string[];   // 2-4 options, max 25 chars each
  pollDurationMin: number;     // 5 to 10080 (7 days)
  replySettings?:  "everyone" | "mentionedUsers" | "following";
}

export interface ThreadParams {
  tweets: Omit<TweetParams, "replyToTweetId">[];
  replySettings?: "everyone" | "mentionedUsers" | "following";
}

export interface TweetResult {
  tweetId:  string;
  tweetUrl: string;
  text:     string;
}

export interface MediaUploadResult {
  mediaId: string;
}

// ─── Post single tweet ────────────────────────────────────────────────────────

export async function postTweet(
  socialAccountId: string,
  params:          TweetParams
): Promise<TweetResult> {
  const token = await getToken(socialAccountId);

  const body: Record<string, unknown> = {
    text: params.text.substring(0, 280),
  };

  if (params.replySettings) {
    body.reply_settings = params.replySettings;
  }
  if (params.replyToTweetId) {
    body.reply = { in_reply_to_tweet_id: params.replyToTweetId };
  }
  if (params.mediaIds?.length) {
    body.media = { media_ids: params.mediaIds };
  }

  const res = await twPost<{ data: { id: string; text: string } }>(
    "/tweets", token, body
  );

  const tweetId = res.data.id;
  return {
    tweetId,
    tweetUrl: `https://twitter.com/i/web/status/${tweetId}`,
    text:     res.data.text,
  };
}

// ─── Post poll ────────────────────────────────────────────────────────────────

export async function postPoll(
  socialAccountId: string,
  params:          PollParams
): Promise<TweetResult> {
  const token = await getToken(socialAccountId);

  const body: Record<string, unknown> = {
    text: params.text.substring(0, 280),
    poll: {
      options:         params.pollOptions.slice(0, 4).map((o) => ({ label: o.substring(0, 25) })),
      duration_minutes: Math.min(10080, Math.max(5, params.pollDurationMin)),
    },
  };

  if (params.replySettings) {
    body.reply_settings = params.replySettings;
  }

  const res = await twPost<{ data: { id: string; text: string } }>(
    "/tweets", token, body
  );

  return {
    tweetId:  res.data.id,
    tweetUrl: `https://twitter.com/i/web/status/${res.data.id}`,
    text:     res.data.text,
  };
}

// ─── Post thread ──────────────────────────────────────────────────────────────

export async function postThread(
  socialAccountId: string,
  params:          ThreadParams
): Promise<TweetResult[]> {
  const results: TweetResult[] = [];
  let replyToId: string | undefined;

  for (const tweet of params.tweets) {
    const result = await postTweet(socialAccountId, {
      ...tweet,
      replyToTweetId: replyToId,
      replySettings:  params.replySettings,
    });
    results.push(result);
    replyToId = result.tweetId;

    // Small delay to avoid rate limiting
    if (params.tweets.indexOf(tweet) < params.tweets.length - 1) {
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  return results;
}

// ─── Media upload (v1.1 endpoint) ────────────────────────────────────────────

/**
 * Upload an image or video to Twitter's media upload API.
 * Returns a media_id_string to attach to tweets.
 *
 * Note: For videos, uses chunked upload (INIT → APPEND → FINALIZE).
 */
export async function uploadMedia(
  socialAccountId: string,
  mediaBuffer:     Buffer,
  mimeType:        string
): Promise<MediaUploadResult> {
  const token = await getToken(socialAccountId);
  const totalBytes = mediaBuffer.byteLength;
  const isVideo    = mimeType.startsWith("video/");

  // INIT
  const initRes = await fetch(`${TW_UPLOAD_BASE}/media/upload.json`, {
    method:  "POST",
    headers: {
      Authorization:  `Bearer ${token}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      command:     "INIT",
      total_bytes: String(totalBytes),
      media_type:  mimeType,
      ...(isVideo && { media_category: "tweet_video" }),
    }),
  });

  if (!initRes.ok) throw new Error(`Twitter media INIT failed: ${initRes.status}`);
  const initData = await initRes.json();
  const mediaId  = initData.media_id_string as string;

  // APPEND (5 MB chunks)
  const CHUNK = 5 * 1024 * 1024;
  let segment = 0;

  for (let offset = 0; offset < totalBytes; offset += CHUNK) {
    const chunk = mediaBuffer.slice(offset, offset + CHUNK);
    const fd    = new FormData();
    fd.append("command",         "APPEND");
    fd.append("media_id",        mediaId);
    fd.append("segment_index",   String(segment++));
    fd.append("media",           new Blob([chunk], { type: mimeType }), "chunk");

    const appRes = await fetch(`${TW_UPLOAD_BASE}/media/upload.json`, {
      method:  "POST",
      headers: { Authorization: `Bearer ${token}` },
      body:    fd,
    });
    if (!appRes.ok) throw new Error(`Twitter media APPEND failed: ${appRes.status}`);
  }

  // FINALIZE
  const finRes = await fetch(`${TW_UPLOAD_BASE}/media/upload.json`, {
    method:  "POST",
    headers: {
      Authorization:  `Bearer ${token}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ command: "FINALIZE", media_id: mediaId }),
  });

  if (!finRes.ok) throw new Error(`Twitter media FINALIZE failed: ${finRes.status}`);
  const finData = await finRes.json();

  // Poll if processing required (videos)
  if (finData.processing_info?.state === "pending") {
    await pollMediaProcessing(mediaId, token);
  }

  return { mediaId };
}

async function pollMediaProcessing(
  mediaId: string,
  token:   string
): Promise<void> {
  const deadline = Date.now() + 5 * 60 * 1000;

  while (Date.now() < deadline) {
    const res = await fetch(
      `${TW_UPLOAD_BASE}/media/upload.json?command=STATUS&media_id=${mediaId}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const data = await res.json();
    const state: string = data?.processing_info?.state ?? "succeeded";

    if (state === "succeeded") return;
    if (state === "failed") {
      throw new Error(`Twitter media processing failed: ${JSON.stringify(data?.processing_info?.error)}`);
    }

    const wait = (data?.processing_info?.check_after_secs ?? 5) * 1000;
    await new Promise((r) => setTimeout(r, wait));
  }

  throw new Error("Twitter media processing timeout");
}

// ─── OAuth helpers ────────────────────────────────────────────────────────────

export function buildTwitterAuthUrl(state: string, codeChallenge: string): string {
  const params = new URLSearchParams({
    response_type:         "code",
    client_id:             process.env.TWITTER_CLIENT_ID!,
    redirect_uri:          `${process.env.NEXT_PUBLIC_APP_URL}/api/social/twitter/callback`,
    scope:                 "tweet.read tweet.write users.read offline.access",
    state,
    code_challenge:        codeChallenge,
    code_challenge_method: "S256",
  });
  return `https://twitter.com/i/oauth2/authorize?${params}`;
}

export async function exchangeTwitterCode(
  code:         string,
  codeVerifier: string
): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
  const res = await fetch("https://api.twitter.com/2/oauth2/token", {
    method:  "POST",
    headers: {
      "Content-Type":  "application/x-www-form-urlencoded",
      Authorization:   `Basic ${Buffer.from(
        `${process.env.TWITTER_CLIENT_ID}:${process.env.TWITTER_CLIENT_SECRET}`
      ).toString("base64")}`,
    },
    body: new URLSearchParams({
      grant_type:    "authorization_code",
      code,
      redirect_uri:  `${process.env.NEXT_PUBLIC_APP_URL}/api/social/twitter/callback`,
      code_verifier: codeVerifier,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error_description ?? `Twitter token exchange failed: ${res.status}`);
  }

  const data = await res.json();
  return {
    accessToken:  data.access_token,
    refreshToken: data.refresh_token,
    expiresIn:    data.expires_in ?? 7200,
  };
}

export async function refreshTwitterToken(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresIn:   number;
}> {
  const res = await fetch("https://api.twitter.com/2/oauth2/token", {
    method:  "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization:  `Basic ${Buffer.from(
        `${process.env.TWITTER_CLIENT_ID}:${process.env.TWITTER_CLIENT_SECRET}`
      ).toString("base64")}`,
    },
    body: new URLSearchParams({
      grant_type:    "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  if (!res.ok) throw new Error(`Twitter token refresh failed: ${res.status}`);
  const data = await res.json();
  return {
    accessToken:  data.access_token,
    refreshToken: data.refresh_token ?? refreshToken,
    expiresIn:    data.expires_in ?? 7200,
  };
}

export async function getTwitterUser(
  accessToken: string
): Promise<{ id: string; username: string; name: string; profileImageUrl: string }> {
  const res = await fetch(
    `${TW_BASE}/users/me?user.fields=profile_image_url,username`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) throw new Error("Failed to fetch Twitter user");
  const { data } = await res.json();
  return {
    id:              data.id,
    username:        data.username,
    name:            data.name,
    profileImageUrl: data.profile_image_url ?? "",
  };
}
