/**
 * TikTok Creative Center Trend Sync
 *
 * Scrapes/fetches trending data from TikTok Creative Center:
 *   - Trending sounds (music + original audio)
 *   - Trending hashtags
 *   - Trending effects
 *
 * Note: TikTok Creative Center doesn't have a public API.
 * We use their internal endpoints which may change.
 * Alternative: Use RapidAPI TikTok endpoints.
 */

export type TrendType = "SOUND" | "HASHTAG" | "EFFECT" | "CHALLENGE";

export interface TrendItem {
  type: TrendType;
  name: string;
  externalId?: string;
  viewCount?: number;
  videoCount?: number;
  region: string;
  category?: string;
  trendScore: number;      // 0-100
  coverUrl?: string;
  audioUrl?: string;
}

export interface TrendSyncResult {
  sounds: TrendItem[];
  hashtags: TrendItem[];
  effects: TrendItem[];
  syncedAt: string;
  region: string;
}

// ─── TikTok Creative Center endpoints ────────────────────────────────────────
// These are unofficial – may require periodic updates

const TCC_BASE = "https://ads.tiktok.com/creative_radar_api/v1/popular_trend";

export interface TrendFetchOptions {
  region?: string;      // US, ID, GB, BR, etc.
  period?: number;      // 7, 30, 120 days
  limit?: number;
  category?: string;
}

/**
 * Fetch trending sounds from TikTok Creative Center
 */
export async function fetchTrendingSounds(options: TrendFetchOptions = {}): Promise<TrendItem[]> {
  const { region = "US", period = 7, limit = 50 } = options;

  try {
    const params = new URLSearchParams({
      period: String(period),
      page: "1",
      limit: String(limit),
      country_code: region,
      sort_by: "vv",  // sort by video views
    });

    const res = await fetch(`${TCC_BASE}/sound/list?${params}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      // Fallback: return empty (TikTok may block)
      console.warn(`TikTok trends fetch failed: ${res.status}`);
      return [];
    }

    const data = await res.json();
    const items = data.data?.sound_list ?? data.data?.list ?? [];

    return items.map((item: any, i: number) => ({
      type: "SOUND" as TrendType,
      name: item.title ?? item.sound_name ?? `Sound #${i + 1}`,
      externalId: item.clip_id ?? item.id,
      viewCount: item.vv ?? item.video_views,
      videoCount: item.video_cnt ?? item.usage_count,
      region,
      category: item.category ?? null,
      trendScore: Math.max(0, 100 - i * 2),  // rank-based score
      coverUrl: item.cover ?? item.cover_url,
      audioUrl: item.play_url ?? item.audio_url,
    }));
  } catch (error) {
    console.error("Failed to fetch TikTok sounds:", error);
    return [];
  }
}

/**
 * Fetch trending hashtags from TikTok Creative Center
 */
export async function fetchTrendingHashtags(options: TrendFetchOptions = {}): Promise<TrendItem[]> {
  const { region = "US", period = 7, limit = 50 } = options;

  try {
    const params = new URLSearchParams({
      period: String(period),
      page: "1",
      limit: String(limit),
      country_code: region,
      sort_by: "vv",
    });

    const res = await fetch(`${TCC_BASE}/hashtag/list?${params}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        Accept: "application/json",
      },
    });

    if (!res.ok) return [];

    const data = await res.json();
    const items = data.data?.hashtag_list ?? data.data?.list ?? [];

    return items.map((item: any, i: number) => ({
      type: "HASHTAG" as TrendType,
      name: item.hashtag_name ?? item.name ?? `#trending${i}`,
      externalId: item.hashtag_id ?? item.id,
      viewCount: item.vv ?? item.publish_cnt,
      videoCount: item.video_cnt ?? item.publish_cnt,
      region,
      category: item.category ?? null,
      trendScore: Math.max(0, 100 - i * 2),
      coverUrl: item.cover ?? null,
    }));
  } catch (error) {
    console.error("Failed to fetch TikTok hashtags:", error);
    return [];
  }
}

/**
 * Sync all trending data for a region
 */
export async function syncAllTrends(options: TrendFetchOptions = {}): Promise<TrendSyncResult> {
  const region = options.region ?? "US";

  const [sounds, hashtags] = await Promise.all([
    fetchTrendingSounds(options),
    fetchTrendingHashtags(options),
  ]);

  return {
    sounds,
    hashtags,
    effects: [],  // Effects API not stable
    syncedAt: new Date().toISOString(),
    region,
  };
}

/**
 * Match trending content to a topic (AI-powered suggestion)
 */
export async function suggestTrendsForTopic(
  topic: string,
  trends: TrendItem[],
  openaiApiKey: string
): Promise<{ sounds: TrendItem[]; hashtags: TrendItem[]; reasoning: string }> {
  const trendList = trends
    .slice(0, 30)
    .map((t) => `[${t.type}] "${t.name}" (score: ${t.trendScore}, views: ${t.viewCount ?? 0})`)
    .join("\n");

  const prompt = `You are a TikTok content strategist. Given a video topic and list of trending sounds/hashtags, recommend the best matches.

TOPIC: "${topic}"

AVAILABLE TRENDS:
${trendList}

Respond with JSON:
{
  "recommended_sounds": ["exact name from list"],
  "recommended_hashtags": ["exact name from list"],
  "reasoning": "1-2 sentence explanation"
}

Rules:
- Pick 2-3 sounds and 5-7 hashtags that genuinely match the topic
- Only use names from the provided list
- Consider both relevance and trend score`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openaiApiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.5,
      max_tokens: 500,
    }),
  });

  if (!res.ok) throw new Error("AI trend suggestion failed");

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content ?? "{}";
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) return { sounds: [], hashtags: [], reasoning: "" };

  const parsed = JSON.parse(match[0]);

  const recSounds = trends.filter(
    (t) => t.type === "SOUND" && (parsed.recommended_sounds ?? []).includes(t.name)
  );
  const recHashtags = trends.filter(
    (t) => t.type === "HASHTAG" && (parsed.recommended_hashtags ?? []).includes(t.name)
  );

  return {
    sounds: recSounds,
    hashtags: recHashtags,
    reasoning: parsed.reasoning ?? "",
  };
}

// ─── Available regions ────────────────────────────────────────────────────────

export const TIKTOK_REGIONS = [
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "ID", label: "Indonesia" },
  { code: "BR", label: "Brazil" },
  { code: "IN", label: "India" },
  { code: "JP", label: "Japan" },
  { code: "KR", label: "South Korea" },
  { code: "DE", label: "Germany" },
  { code: "FR", label: "France" },
  { code: "MX", label: "Mexico" },
  { code: "TH", label: "Thailand" },
  { code: "VN", label: "Vietnam" },
  { code: "PH", label: "Philippines" },
  { code: "MY", label: "Malaysia" },
  { code: "SG", label: "Singapore" },
  { code: "AU", label: "Australia" },
  { code: "CA", label: "Canada" },
  { code: "IT", label: "Italy" },
  { code: "ES", label: "Spain" },
  { code: "TR", label: "Turkey" },
];
