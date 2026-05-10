import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { createElevenLabsClient } from "@/lib/dubbing/elevenlabs";
import { z } from "zod";

const schema = z.object({
  sourceVideoUrl: z.string().url().optional(),
  sourceAudioUrl: z.string().url().optional(),
  sourceLanguage: z.string().default("en"),
  targetLanguages: z.array(z.string()).min(1).max(10),
  voiceCloneId: z.string().optional(),
  enableLipSync: z.boolean().default(true),
  preserveMusic: z.boolean().default(true),
});

export async function POST(req: Request) {
  const user = await requireUser();
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const d = parsed.data;
  if (!d.sourceVideoUrl && !d.sourceAudioUrl)
    return NextResponse.json({ error: "sourceVideoUrl or sourceAudioUrl required" }, { status: 400 });

  const apiKey = await prisma.apiKey.findFirst({
    where: { userId: user.id, provider: "ELEVENLABS", isActive: true },
  });
  if (!apiKey)
    return NextResponse.json({ error: "ElevenLabs API key required. Add in Settings → API Keys." }, { status: 400 });

  const client = createElevenLabsClient(decrypt(apiKey.encryptedKey));

  const job = await prisma.dubbingJob.create({
    data: {
      userId: user.id,
      status: "PENDING",
      sourceVideoUrl: d.sourceVideoUrl,
      sourceAudioUrl: d.sourceAudioUrl,
      sourceLanguage: d.sourceLanguage,
      targetLanguages: d.targetLanguages,
      voiceCloneId: d.voiceCloneId,
      enableLipSync: d.enableLipSync,
      preserveMusic: d.preserveMusic,
      startedAt: new Date(),
    },
  });

  try {
    const result = await client.startDubbing({
      sourceUrl: d.sourceVideoUrl ?? d.sourceAudioUrl!,
      sourceLanguage: d.sourceLanguage,
      targetLanguages: d.targetLanguages,
      voiceCloneId: d.voiceCloneId,
      preserveMusic: d.preserveMusic,
      enableLipSync: d.enableLipSync,
    });

    const updated = await prisma.dubbingJob.update({
      where: { id: job.id },
      data: { externalJobId: result.dubbingId, status: "PROCESSING" },
    });

    await prisma.apiKey.update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } });
    return NextResponse.json({ job: updated }, { status: 201 });
  } catch (err) {
    await prisma.dubbingJob.update({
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
    prisma.dubbingJob.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.dubbingJob.count({ where: { userId: user.id } }),
  ]);

  return NextResponse.json({ jobs, total });
}
