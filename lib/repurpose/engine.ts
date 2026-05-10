/**
 * Content Repurposing Engine
 * Long-form → Shorts / Reels / TikTok / Clips / Stories
 *
 * Strategy:
 *   1. Transcribe long video (Whisper)
 *   2. Use AI to identify "viral moments" / key highlights
 *   3. Generate clip metadata (start, end, hook text)
 *   4. Output instructions for FFmpeg crop/cut (or call external API)
 */

export type RepurposeFormat = "SHORT" | "REEL" | "TIKTOK" | "CLIP" | "STORY";

export interface RepurposeConfig {
  sourceVideoUrl: string;
  sourceDuration?: number;
  sourceTitle?: string;
  targetFormat: RepurposeFormat;
  maxClips: number;
  clipDuration: number;         // max seconds per clip
  addCaptions: boolean;
  addHook: boolean;
  aspectRatio: "9:16" | "16:9" | "1:1";
}

export interface RepurposeClip {
  title: string;
  hookText: string;             // attention-grabbing opening line
  startTime: number;            // seconds in source video
  endTime: number;
  duration: number;
  transcript: string;           // text for this segment
  hashtags: string[];
  viralScore: number;           // 0-100
  suggestedCaption: string;
}

export interface RepurposeResult {
  clips: RepurposeClip[];
  totalClips: number;
  sourceTitle: string;
  sourceUrl: string;
}

// ─── Main repurposing function ──────────────────────────────────────────────

export async function repurposeVideo(
  config: RepurposeConfig,
  openaiApiKey: string,
  transcript?: string
): Promise<RepurposeResult> {
  // Step 1: Get transcript if not provided
  let fullTranscript = transcript ?? "";

  if (!fullTranscript) {
    // Use Whisper to transcribe
    const formData = new FormData();
    const videoRes = await fetch(config.sourceVideoUrl);
    if (!videoRes.ok) throw new Error("Failed to fetch source video");

    const blob = await videoRes.blob();
    formData.append("file", blob, "video.mp4");
    formData.append("model", "whisper-1");
    formData.append("response_format", "verbose_json");
    formData.append("timestamp_granularities[]", "segment");

    const whisperRes = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${openaiApiKey}` },
      body: formData,
    });

    if (!whisperRes.ok) throw new Error("Whisper transcription failed");
    const whisperData = await whisperRes.json();
    fullTranscript = (whisperData.segments ?? [])
      .map((s: any) => `[${Math.round(s.start)}s] ${s.text.trim()}`)
      .join("\n");
  }

  // Step 2: AI identifies best clip moments
  const clips = await identifyViralMoments(
    fullTranscript,
    config,
    openaiApiKey
  );

  return {
    clips,
    totalClips: clips.length,
    sourceTitle: config.sourceTitle ?? "Untitled Video",
    sourceUrl: config.sourceVideoUrl,
  };
}

// ─── AI Viral Moment Detection ──────────────────────────────────────────────

async function identifyViralMoments(
  transcript: string,
  config: RepurposeConfig,
  openaiApiKey: string
): Promise<RepurposeClip[]> {
  const formatContext: Record<RepurposeFormat, string> = {
    SHORT: "YouTube Shorts (≤60s, vertical 9:16, hook in first 2 seconds)",
    REEL: "Instagram/Facebook Reels (≤90s, vertical 9:16, visual-first)",
    TIKTOK: "TikTok (≤3min, vertical 9:16, trendy, gen-z appeal)",
    CLIP: "Highlight clips (any length, best moments)",
    STORY: "Stories (15s segments, quick impact)",
  };

  const prompt = `You are a viral content strategist. Analyze this video transcript and identify the ${config.maxClips} best moments to repurpose as ${formatContext[config.targetFormat]}.

VIDEO TITLE: "${config.sourceTitle ?? "Unknown"}"
MAX CLIP DURATION: ${config.clipDuration} seconds
TARGET FORMAT: ${config.targetFormat}

TRANSCRIPT (with timestamps):
"""
${transcript.substring(0, 6000)}
"""

For each clip, provide:
1. The exact start/end timestamps (in seconds)
2. A viral hook (attention-grabbing opening line to ADD to the clip)
3. A short title for the clip
4. Suggested caption with hashtags
5. Viral potential score (0-100)

Respond with ONLY valid JSON:
{
  "clips": [
    {
      "title": "...",
      "hookText": "...",
      "startTime": <number>,
      "endTime": <number>,
      "transcript": "<key quote from this segment>",
      "hashtags": ["..."],
      "viralScore": <number>,
      "suggestedCaption": "..."
    }
  ]
}

RULES:
- Each clip must be ≤${config.clipDuration}s
- Hook should be a single powerful sentence to overlay at the start
- Prioritize emotional peaks, controversial takes, surprising facts, humor
- Viral score: consider shareability, relatability, and emotional impact
- Hashtags should be trending-friendly (5-8 per clip)
- Ensure clips don't overlap significantly`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openaiApiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 2000,
    }),
  });

  if (!res.ok) throw new Error("AI clip identification failed");

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content ?? "{}";
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) return [];

  const parsed = JSON.parse(match[0]);
  const rawClips = parsed.clips ?? [];

  return rawClips
    .slice(0, config.maxClips)
    .map((clip: any) => ({
      title: clip.title ?? "Clip",
      hookText: clip.hookText ?? "",
      startTime: Math.max(0, Number(clip.startTime) || 0),
      endTime: Number(clip.endTime) || config.clipDuration,
      duration: (Number(clip.endTime) || config.clipDuration) - (Number(clip.startTime) || 0),
      transcript: clip.transcript ?? "",
      hashtags: Array.isArray(clip.hashtags) ? clip.hashtags : [],
      viralScore: Math.min(100, Math.max(0, Number(clip.viralScore) || 50)),
      suggestedCaption: clip.suggestedCaption ?? "",
    }));
}

// ─── FFmpeg command generation for clip extraction ────────────────────────────

export function generateClipCommand(
  inputPath: string,
  outputPath: string,
  startTime: number,
  endTime: number,
  aspectRatio: "9:16" | "16:9" | "1:1"
): string {
  const duration = endTime - startTime;

  const cropFilter: Record<string, string> = {
    "9:16": "crop=ih*9/16:ih",       // crop width from center
    "1:1": "crop=min(iw\\,ih):min(iw\\,ih)",
    "16:9": "",                       // no crop needed if source is 16:9
  };

  const scaleFilter: Record<string, string> = {
    "9:16": "scale=1080:1920",
    "1:1": "scale=1080:1080",
    "16:9": "scale=1920:1080",
  };

  const crop = cropFilter[aspectRatio];
  const scale = scaleFilter[aspectRatio];
  const vf = [crop, scale].filter(Boolean).join(",");

  return `ffmpeg -ss ${startTime} -i "${inputPath}" -t ${duration} -vf "${vf}" -c:v libx264 -c:a aac -preset fast "${outputPath}"`;
}

// ─── Batch clip extraction commands ──────────────────────────────────────────

export function generateBatchCommands(
  inputPath: string,
  clips: RepurposeClip[],
  outputDir: string,
  aspectRatio: "9:16" | "16:9" | "1:1"
): string[] {
  return clips.map((clip, i) => {
    const outputPath = `${outputDir}/clip_${i + 1}_${sanitizeFilename(clip.title)}.mp4`;
    return generateClipCommand(inputPath, outputPath, clip.startTime, clip.endTime, aspectRatio);
  });
}

function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .substring(0, 30);
}
