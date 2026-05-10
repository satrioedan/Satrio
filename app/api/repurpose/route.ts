import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { repurposeVideo } from "@/lib/repurpose/engine";
import { z } from "zod";

const schema = z.object({
  sourceVideoUrl: z.string().url(),
  sourceDuration: z.number().optional(),
  sourceTitle: z.string().optional(),
  targetFormat: z.enum(["SHORT", "REEL", "TIKTOK", "CLIP", "STORY"]).default("SHORT"),
  maxClips: z.number().int().min(1).max(10).default(3),
  clipDuration: z.number().int().min(10).max(180).default(60),
  addCaptions: z.boolean().default(true),
  addHook: z.boolean().default(true),
  aspectRatio: z.enum(["9:16", "16:9", "1:1"]).default("9:16"),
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
    return NextResponse.json({ error: "OpenAI key required for content repurposing." }, { status: 400 });

  const job = await prisma.repurposeJob.create({
    data: {
      userId: user.id,
      status: "PROCESSING",
      sourceVideoUrl: d.sourceVideoUrl,
      sourceDuration: d.sourceDuration,
      sourceTitle: d.sourceTitle,
      targetFormat: d.targetFormat,
      maxClips: d.maxClips,
      clipDuration: d.clipDuration,
      addCaptions: d.addCaptions,
      addHook: d.addHook,
      aspectRatio: d.aspectRatio,
      startedAt: new Date(),
    },
  });

  try {
    const result = await repurposeVideo(
      {
        sourceVideoUrl: d.sourceVideoUrl,
        sourceDuration: d.sourceDuration,
        sourceTitle: d.sourceTitle,
        targetFormat: d.targetFormat,
        maxClips: d.maxClips,
        clipDuration: d.clipDuration,
        addCaptions: d.addCaptions,
        addHook: d.addHook,
        aspectRatio: d.aspectRatio,
      },
      decrypt(apiKey.encryptedKey)
    );

    const updated = await prisma.repurposeJob.update({
      where: { id: job.id },
      data: {
        status: "COMPLETED",
        clips: result.clips as any,
        outputCount: result.totalClips,
        completedAt: new Date(),
      },
    });

    await prisma.apiKey.update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } });
    return NextResponse.json({ job: updated, clips: result.clips }, { status: 201 });
  } catch (err) {
    await prisma.repurposeJob.update({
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
    prisma.repurposeJob.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.repurposeJob.count({ where: { userId: user.id } }),
  ]);

  return NextResponse.json({ jobs, total });
}
