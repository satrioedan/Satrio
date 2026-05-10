import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { transcribeVideo } from "@/lib/subtitles/burner";
import { z } from "zod";

const schema = z.object({
  videoUrl: z.string().url(),
  language: z.string().default("en"),
  style: z.enum(["MODERN", "CLASSIC", "KARAOKE", "BOLD", "MINIMAL"]).default("MODERN"),
  position: z.enum(["top", "middle", "bottom"]).default("bottom"),
  fontSize: z.number().int().min(12).max(72).default(24),
  fontColor: z.string().default("#FFFFFF"),
  bgColor: z.string().default("#000000CC"),
  maxWords: z.number().int().min(1).max(10).default(3),
});

export async function POST(req: Request) {
  const user = await requireUser();
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const d = parsed.data;

  const apiKey = await prisma.apiKey.findFirst({
    where: { userId: user.id, provider: "OPENAI", isActive: true },
  });
  if (!apiKey)
    return NextResponse.json({ error: "OpenAI API key required for transcription." }, { status: 400 });

  const job = await prisma.subtitleJob.create({
    data: {
      userId: user.id,
      status: "PROCESSING",
      videoUrl: d.videoUrl,
      language: d.language,
      style: d.style,
      position: d.position,
      fontSize: d.fontSize,
      fontColor: d.fontColor,
      bgColor: d.bgColor,
      maxWords: d.maxWords,
      startedAt: new Date(),
    },
  });

  try {
    const openaiKey = decrypt(apiKey.encryptedKey);
    const result = await transcribeVideo(d.videoUrl, openaiKey, d.language);

    const updated = await prisma.subtitleJob.update({
      where: { id: job.id },
      data: {
        status: "COMPLETED",
        srtUrl: null,  // Would store uploaded SRT in production
        vttUrl: null,
        transcript: result.fullText,
        completedAt: new Date(),
      },
    });

    await prisma.apiKey.update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } });

    return NextResponse.json({
      job: updated,
      srt: result.srt,
      vtt: result.vtt,
      segments: result.segments,
    }, { status: 201 });
  } catch (err) {
    await prisma.subtitleJob.update({
      where: { id: job.id },
      data: { status: "FAILED", errorMessage: (err as Error).message },
    });
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = parseInt(searchParams.get("limit") ?? "20");

  const [jobs, total] = await Promise.all([
    prisma.subtitleJob.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.subtitleJob.count({ where: { userId: user.id } }),
  ]);

  return NextResponse.json({ jobs, total });
}
