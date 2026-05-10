/**
 * Facebook Graph API OAuth 2.0 helper
 *
 * Scopes requested:
 *   pages_manage_posts, pages_read_engagement,
 *   pages_show_list, publish_video, instagram_basic,
 *   instagram_content_publish, public_profile, email
 *
 * Flow:
 *   1. /api/social/facebook/connect  → redirect to Facebook consent
 *   2. /api/social/facebook/callback → exchange code for long-lived token, list pages
 */

const FB_APP_ID     = process.env.FACEBOOK_APP_ID!;
const FB_APP_SECRET = process.env.FACEBOOK_APP_SECRET!;
const REDIRECT_URI  = `${process.env.NEXT_PUBLIC_APP_URL}/api/social/facebook/callback`;
const GRAPH_URL     = "https://graph.facebook.com/v20.0";

const FB_SCOPES = [
  "pages_manage_posts",
  "pages_read_engagement",
  "pages_show_list",
  "publish_video",
  "public_profile",
  "email",
];

// ─── OAuth URL ───────────────────────────────────────────────────────────────

export function buildFacebookAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id:     FB_APP_ID,
    redirect_uri:  REDIRECT_URI,
    response_type: "code",
    scope:         FB_SCOPES.join(","),
    state,
  });
  return `https://www.facebook.com/v20.0/dialog/oauth?${params}`;
}

// ─── Token Exchange ───────────────────────────────────────────────────────────

export interface FbTokens {
  access_token: string;
  token_type:   string;
  expires_in?:  number;
}

export async function exchangeFacebookCode(code: string): Promise<FbTokens> {
  const res = await fetch(
    `${GRAPH_URL}/oauth/access_token?` +
      new URLSearchParams({
        client_id:     FB_APP_ID,
        client_secret: FB_APP_SECRET,
        redirect_uri:  REDIRECT_URI,
        code,
      })
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `FB token exchange failed: ${res.status}`);
  }
  return res.json();
}

/** Exchange a short-lived token for a long-lived one (60 days) */
export async function getLongLivedToken(shortToken: string): Promise<FbTokens> {
  const res = await fetch(
    `${GRAPH_URL}/oauth/access_token?` +
      new URLSearchParams({
        grant_type:        "fb_exchange_token",
        client_id:         FB_APP_ID,
        client_secret:     FB_APP_SECRET,
        fb_exchange_token: shortToken,
      })
  );
  if (!res.ok) throw new Error("Failed to get long-lived Facebook token");
  return res.json();
}

// ─── Pages ────────────────────────────────────────────────────────────────────

export interface FacebookPage {
  id:           string;
  name:         string;
  access_token: string;   // page-level token
  category:     string;
  fan_count?:   number;
  picture?:     string;
}

export async function getFacebookPages(userToken: string): Promise<FacebookPage[]> {
  const res = await fetch(
    `${GRAPH_URL}/me/accounts?fields=id,name,access_token,category,fan_count,picture&access_token=${userToken}`
  );
  if (!res.ok) throw new Error("Failed to list Facebook pages");
  const data = await res.json();
  return (data.data ?? []).map((p: any) => ({
    ...p,
    picture: p.picture?.data?.url ?? null,
  }));
}

export async function getFacebookProfile(userToken: string) {
  const res = await fetch(
    `${GRAPH_URL}/me?fields=id,name,picture&access_token=${userToken}`
  );
  if (!res.ok) throw new Error("Failed to fetch Facebook profile");
  return res.json();
}
