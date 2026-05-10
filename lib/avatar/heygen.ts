/**
 * HeyGen API Client – AI Avatar Video Generation
 * Docs: https://docs.heygen.com/reference
 *
 * Flow: Create video → Poll status → Get result URL
 */

const HEYGEN_BASE = "https://api.heygen.com/v2";

export interface HeyGenVideoParams {
  script: string;
  avatarId?: string;         // HeyGen avatar ID (default: a built-in avatar)
  voiceId?: string;          // HeyGen voice ID
  language?: string;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  background?: string;       // URL or hex color
  title?: string;
}

export interface HeyGenVideoResult {
  videoId: string;
  status: "pending" | "processing" | "completed" | "failed";
  videoUrl?: string;
  thumbnailUrl?: string;
  duration?: number;
  error?: string;
}

export class HeyGenClient {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const res = await fetch(`${HEYGEN_BASE}${endpoint}`, {
      ...options,
      headers: {
        "X-Api-Key": this.apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...((options.headers as Record<string, string>) ?? {}),
      },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message ?? err.error ?? `HeyGen API error: ${res.status}`);
    }
    const json = await res.json();
    return json.data ?? json;
  }

  /**
   * Create a talking avatar video
   */
  async createVideo(params: HeyGenVideoParams): Promise<{ videoId: string }> {
    const body = {
      video_inputs: [
        {
          character: {
            type: "avatar",
            avatar_id: params.avatarId ?? "default",
            avatar_style: "normal",
          },
          voice: {
            type: "text",
            input_text: params.script,
            voice_id: params.voiceId ?? "en-US-JennyNeural",
            speed: 1.0,
          },
          background: params.background
            ? { type: "image", value: params.background }
            : { type: "color", value: "#1a1a2e" },
        },
      ],
      dimension: this.getDimension(params.aspectRatio ?? "16:9"),
      title: params.title ?? "NexusAI Avatar Video",
    };

    const result = await this.request<{ video_id: string }>("/video/generate", {
      method: "POST",
      body: JSON.stringify(body),
    });

    return { videoId: result.video_id };
  }

  /**
   * Poll video generation status
   */
  async getVideoStatus(videoId: string): Promise<HeyGenVideoResult> {
    const result = await this.request<{
      status: string;
      video_url?: string;
      thumbnail_url?: string;
      duration?: number;
      error?: { message?: string };
    }>(`/video_status.get?video_id=${videoId}`);

    return {
      videoId,
      status: this.mapStatus(result.status),
      videoUrl: result.video_url,
      thumbnailUrl: result.thumbnail_url,
      duration: result.duration,
      error: result.error?.message,
    };
  }

  /**
   * List available avatars
   */
  async listAvatars(): Promise<{ avatarId: string; name: string; imageUrl: string }[]> {
    const result = await this.request<{ avatars: any[] }>("/avatars");
    return (result.avatars ?? []).map((a: any) => ({
      avatarId: a.avatar_id,
      name: a.avatar_name,
      imageUrl: a.preview_image_url ?? "",
    }));
  }

  /**
   * List available voices
   */
  async listVoices(): Promise<{ voiceId: string; name: string; language: string; gender: string }[]> {
    const result = await this.request<{ voices: any[] }>("/voices");
    return (result.voices ?? []).map((v: any) => ({
      voiceId: v.voice_id,
      name: v.display_name ?? v.name,
      language: v.language,
      gender: v.gender ?? "unknown",
    }));
  }

  private getDimension(aspectRatio: string): { width: number; height: number } {
    switch (aspectRatio) {
      case "9:16": return { width: 1080, height: 1920 };
      case "1:1":  return { width: 1080, height: 1080 };
      default:     return { width: 1920, height: 1080 };
    }
  }

  private mapStatus(s: string): HeyGenVideoResult["status"] {
    if (s === "completed" || s === "done") return "completed";
    if (s === "failed" || s === "error") return "failed";
    if (s === "processing" || s === "rendering") return "processing";
    return "pending";
  }
}

export function createHeyGenClient(apiKey: string): HeyGenClient {
  return new HeyGenClient(apiKey);
}
