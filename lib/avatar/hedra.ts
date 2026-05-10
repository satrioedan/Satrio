/**
 * Hedra API Client – Character-1 Talking Head Generation
 * Docs: https://docs.hedra.com
 *
 * Hedra creates realistic talking head videos from:
 *   - A face image (or avatar ID)
 *   - Audio (text-to-speech or uploaded audio)
 *
 * Flow: Upload portrait → Generate audio → Create video → Poll → Download
 */

const HEDRA_BASE = "https://mercury.dev.dream-ai.com/api";

export interface HedraVideoParams {
  text: string;
  voiceId?: string;          // Hedra voice ID
  avatarImageUrl?: string;   // Face portrait URL
  aspectRatio?: "16:9" | "9:16" | "1:1";
  language?: string;
}

export interface HedraVideoResult {
  jobId: string;
  status: "pending" | "processing" | "completed" | "failed";
  videoUrl?: string;
  error?: string;
}

export class HedraClient {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const res = await fetch(`${HEDRA_BASE}${endpoint}`, {
      ...options,
      headers: {
        "X-API-Key": this.apiKey,
        "Content-Type": "application/json",
        ...((options.headers as Record<string, string>) ?? {}),
      },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message ?? `Hedra API error: ${res.status}`);
    }
    return res.json();
  }

  /**
   * Step 1: Upload portrait image and get asset URL
   */
  async uploadPortrait(imageUrl: string): Promise<string> {
    // Fetch image then upload to Hedra
    const imgRes = await fetch(imageUrl);
    if (!imgRes.ok) throw new Error("Failed to fetch portrait image");

    const blob = await imgRes.blob();
    const formData = new FormData();
    formData.append("file", blob, "portrait.jpg");

    const res = await fetch(`${HEDRA_BASE}/v1/portrait`, {
      method: "POST",
      headers: { "X-API-Key": this.apiKey },
      body: formData,
    });

    if (!res.ok) throw new Error(`Portrait upload failed: ${res.status}`);
    const data = await res.json();
    return data.url ?? data.id;
  }

  /**
   * Step 2: Generate audio from text (TTS)
   */
  async generateAudio(text: string, voiceId?: string): Promise<string> {
    const result = await this.request<{ url: string }>("/v1/audio", {
      method: "POST",
      body: JSON.stringify({
        text,
        voice_id: voiceId ?? "default",
      }),
    });
    return result.url;
  }

  /**
   * Step 3: Create talking head video
   */
  async createVideo(params: {
    portraitUrl: string;
    audioUrl: string;
    aspectRatio?: string;
  }): Promise<{ jobId: string }> {
    const result = await this.request<{ job_id: string }>("/v1/characters", {
      method: "POST",
      body: JSON.stringify({
        type: "talking",
        portrait_url: params.portraitUrl,
        audio_url: params.audioUrl,
        aspect_ratio: params.aspectRatio ?? "16:9",
      }),
    });
    return { jobId: result.job_id };
  }

  /**
   * All-in-one: text + portrait → video job
   */
  async generateTalkingHead(params: HedraVideoParams): Promise<HedraVideoResult> {
    // Upload portrait
    const portraitUrl = params.avatarImageUrl
      ? await this.uploadPortrait(params.avatarImageUrl)
      : "default-portrait";

    // Generate audio
    const audioUrl = await this.generateAudio(params.text, params.voiceId);

    // Create video
    const { jobId } = await this.createVideo({
      portraitUrl,
      audioUrl,
      aspectRatio: params.aspectRatio,
    });

    return {
      jobId,
      status: "processing",
    };
  }

  /**
   * Poll job status
   */
  async getJobStatus(jobId: string): Promise<HedraVideoResult> {
    const result = await this.request<{
      status: string;
      video_url?: string;
      error?: string;
    }>(`/v1/characters/${jobId}`);

    return {
      jobId,
      status: this.mapStatus(result.status),
      videoUrl: result.video_url,
      error: result.error,
    };
  }

  private mapStatus(s: string): HedraVideoResult["status"] {
    if (s === "completed" || s === "done") return "completed";
    if (s === "failed" || s === "error") return "failed";
    if (s === "processing" || s === "rendering" || s === "in_progress") return "processing";
    return "pending";
  }
}

export function createHedraClient(apiKey: string): HedraClient {
  return new HedraClient(apiKey);
}
