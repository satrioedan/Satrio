/**
 * YouTube OAuth 2.0 + Data API v3 helper
 *
 * Scopes requested:
 *   https://www.googleapis.com/auth/youtube.upload
 *   https://www.googleapis.com/auth/youtube
 *   https://www.googleapis.com/auth/youtube.force-ssl
 *
 * Flow:
 *   1. User hits /api/social/youtube/connect  → redirect to Google consent screen
 *   2. Google redirects to /api/social/youtube/callback?code=...
 *   3. We exchange code for tokens, fetch channel info, store in SocialAccount
 */

const GOOGLE_CLIENT_ID     = process.env.GOOGLE_CLIENT_ID!;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET!;
const REDIRECT_URI         = `${process.env.NEXT_PUBLIC_APP_URL}/api/social/youtube/callback`;

const YOUTUBE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube",
  "https://www.googleapis.com/auth/youtube.force-ssl",
  "https://www.googleapis.com/auth/userinfo.profile",
  "https://www.googleapis.com/auth/userinfo.email",
];

// ─── OAuth URL ───────────────────────────────────────────────────────────────

export function buildYoutubeAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id:     GOOGLE_CLIENT_ID,
    redirect_uri:  REDIRECT_URI,
    response_type: "code",
    scope:         YOUTUBE_SCOPES.join(" "),
    access_type:   "offline",   // get refresh_token
    prompt:        "consent",   // force re-consent so we always get refresh_token
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

// ─── Token Exchange ───────────────────────────────────────────────────────────

export interface OAuthTokens {
  access_token:  string;
  refresh_token: string | null;
  expires_in:    number;          // seconds
  scope:         string;
  token_type:    string;
}

export async function exchangeYoutubeCode(code: string): Promise<OAuthTokens> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id:     GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri:  REDIRECT_URI,
      grant_type:    "authorization_code",
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error_description ?? `Token exchange failed: ${res.status}`);
  }
  return res.json();
}

export async function refreshYoutubeToken(refreshToken: string): Promise<OAuthTokens> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id:     GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      grant_type:    "refresh_token",
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error_description ?? `Token refresh failed: ${res.status}`);
  }
  return res.json();
}

// ─── Channel Info ─────────────────────────────────────────────────────────────

export interface YoutubeChannel {
  id:              string;
  title:           string;
  description:     string;
  customUrl:       string;
  thumbnailUrl:    string;
  subscriberCount: string;
  videoCount:      string;
  viewCount:       string;
}

export async function getYoutubeChannel(accessToken: string): Promise<YoutubeChannel> {
  const res = await fetch(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!res.ok) throw new Error(`Failed to fetch channel: ${res.status}`);
  const data = await res.json();

  const channel = data.items?.[0];
  if (!channel) throw new Error("No YouTube channel found for this account");

  return {
    id:              channel.id,
    title:           channel.snippet.title,
    description:     channel.snippet.description ?? "",
    customUrl:       channel.snippet.customUrl ?? "",
    thumbnailUrl:    channel.snippet.thumbnails?.default?.url ?? "",
    subscriberCount: channel.statistics?.subscriberCount ?? "0",
    videoCount:      channel.statistics?.videoCount ?? "0",
    viewCount:       channel.statistics?.viewCount ?? "0",
  };
}
