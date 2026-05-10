/**
 * Auto Subtitle Generation & Burning Service
 *
 * Architecture:
 *   1. Transcribe video via OpenAI Whisper API
 *   2. Generate SRT/VTT with word-level timestamps
 *   3. Burn subtitles onto video via FFmpeg (server-side) or return overlay data
 *
 * Styles: MODERN (word-highlight), CLASSIC, KARAOKE, BOLD, MINIMAL
 */

export type SubtitleStyleType = "MODERN" | "CLASSIC" | "KARAOKE" | "BOLD" | "MINIMAL";

export interface SubtitleConfig {
  language: string;
  style: SubtitleStyleType;
  position: "top" | "middle" | "bottom";
  fontSize: number;
  fontColor: string;
  bgColor: string;
  maxWordsPerLine: number;
}

export interface TranscriptSegment {
  id: number;
  start: number;  // seconds
  end: number;
  text: string;
  words?: { word: string; start: number; end: number }[];
}

export interface SubtitleResult {
  segments: TranscriptSegment[];
  srt: string;
  vtt: string;
  fullText: string;
}

// ─── Transcription via Whisper ─────────────────────────────────────────────

export async function transcribeVideo(
  videoUrl: string,
  openaiApiKey: string,
  language?: string
): Promise<SubtitleResult> {
  // Fetch video/audio
  const mediaRes = await fetch(videoUrl);
  if (!mediaRes.ok) throw new Error("Failed to fetch video for transcription");

  const blob = await mediaRes.blob();
  const formData = new FormData();
  formData.append("file", blob, "video.mp4");
  formData.append("model", "whisper-1");
  formData.append("response_format", "verbose_json");
  formData.append("timestamp_granularities[]", "word");
  formData.append("timestamp_granularities[]", "segment");
  if (language) formData.append("language", language);

  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${openaiApiKey}` },
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `Whisper transcription failed: ${res.status}`);
  }

  const data = await res.json();
  const segments: TranscriptSegment[] = (data.segments ?? []).map((seg: any, i: number) => ({
    id: i + 1,
    start: seg.start,
    end: seg.end,
    text: seg.text.trim(),
    words: seg.words?.map((w: any) => ({
      word: w.word,
      start: w.start,
      end: w.end,
    })),
  }));

  const fullText = segments.map((s) => s.text).join(" ");
  const srt = generateSRT(segments);
  const vtt = generateVTT(segments);

  return { segments, srt, vtt, fullText };
}

// ─── SRT Generator ──────────────────────────────────────────────────────────

export function generateSRT(segments: TranscriptSegment[]): string {
  return segments.map((seg) => {
    const startTime = formatSRTTime(seg.start);
    const endTime = formatSRTTime(seg.end);
    return `${seg.id}\n${startTime} --> ${endTime}\n${seg.text}\n`;
  }).join("\n");
}

// ─── VTT Generator ──────────────────────────────────────────────────────────

export function generateVTT(segments: TranscriptSegment[]): string {
  const header = "WEBVTT\n\n";
  const body = segments.map((seg) => {
    const startTime = formatVTTTime(seg.start);
    const endTime = formatVTTTime(seg.end);
    return `${startTime} --> ${endTime}\n${seg.text}\n`;
  }).join("\n");
  return header + body;
}

// ─── Style-specific subtitle data for frontend rendering ─────────────────────

export interface StyledSubtitle {
  id: number;
  startMs: number;
  endMs: number;
  text: string;
  words: {
    word: string;
    startMs: number;
    endMs: number;
    isHighlighted?: boolean;
  }[];
}

export function generateStyledSubtitles(
  segments: TranscriptSegment[],
  config: SubtitleConfig
): StyledSubtitle[] {
  const styled: StyledSubtitle[] = [];

  for (const seg of segments) {
    if (!seg.words?.length) {
      styled.push({
        id: seg.id,
        startMs: Math.round(seg.start * 1000),
        endMs: Math.round(seg.end * 1000),
        text: seg.text,
        words: seg.text.split(" ").map((w) => ({
          word: w,
          startMs: Math.round(seg.start * 1000),
          endMs: Math.round(seg.end * 1000),
        })),
      });
      continue;
    }

    // Split into chunks of maxWordsPerLine
    const wordChunks = chunk(seg.words, config.maxWordsPerLine);

    for (const wordGroup of wordChunks) {
      if (!wordGroup.length) continue;
      styled.push({
        id: styled.length + 1,
        startMs: Math.round(wordGroup[0].start * 1000),
        endMs: Math.round(wordGroup[wordGroup.length - 1].end * 1000),
        text: wordGroup.map((w) => w.word).join(" "),
        words: wordGroup.map((w) => ({
          word: w.word,
          startMs: Math.round(w.start * 1000),
          endMs: Math.round(w.end * 1000),
        })),
      });
    }
  }

  return styled;
}

// ─── FFmpeg burn command generator (for server-side processing) ───────────────

export function generateBurnCommand(
  inputPath: string,
  srtPath: string,
  outputPath: string,
  config: SubtitleConfig
): string {
  const styleMap: Record<SubtitleStyleType, string> = {
    MODERN: `FontName=Montserrat,FontSize=${config.fontSize},PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BackColour=&H80000000,Outline=2,Shadow=1,MarginV=60,Alignment=2`,
    CLASSIC: `FontName=Arial,FontSize=${config.fontSize - 4},PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=3,Outline=1,Shadow=0,MarginV=30,Alignment=2`,
    KARAOKE: `FontName=Impact,FontSize=${config.fontSize + 4},PrimaryColour=&H0000FFFF,SecondaryColour=&H00FF00FF,OutlineColour=&H00000000,Outline=3,Shadow=2,MarginV=50,Alignment=2`,
    BOLD: `FontName=Bebas Neue,FontSize=${config.fontSize + 8},PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,Outline=4,Shadow=3,MarginV=200,Alignment=5`,
    MINIMAL: `FontName=Helvetica,FontSize=${config.fontSize - 6},PrimaryColour=&H00CCCCCC,OutlineColour=&H00000000,Outline=0,Shadow=0,MarginV=20,Alignment=2`,
  };

  const style = styleMap[config.style] ?? styleMap.MODERN;

  return `ffmpeg -i "${inputPath}" -vf "subtitles='${srtPath}':force_style='${style}'" -c:a copy "${outputPath}"`;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatSRTTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad3(ms)}`;
}

function formatVTTTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad3(ms)}`;
}

function pad(n: number): string { return String(n).padStart(2, "0"); }
function pad3(n: number): string { return String(n).padStart(3, "0"); }

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}
