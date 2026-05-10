import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { createHeyGenClient } from "@/lib/avatar/heygen";
import { createHedraClient } from "@/lib/avatar/hedra";
import { z } from "zod";

const schema = z.object({
  provider: z.enum(["HEYGEN", "HEDRA"]).default("HEYGEN"),
  scriptText: z.string().min(5).max(5000),
  voiceId: z.string().optional(),
  avatarId: z.string().optional(),
  avatarImageUrl: z.string().url().optional(),
  language: z.string().default("en"),
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).default("16:9"),
  background: z.string().optional(),
});

export async function POST(req: Request) {
  const user = await requireUser();
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const d = parsed.data;

  // Get API key for the provider
  const apiKeyRecord = await prisma.apiKey.findFirst({
    where: { userId: user.id, provider: d.provider, isActive: true },
  });
  if (!apiKeyRecord)
    return NextResponse.json(
      { error: `${d.provider} API key not configured. Add it in Settings → API Keys.` },
      { status: 400 }
    );

  const decryptedKey = decrypt(apiKeyRecord.encryptedKey);

  // Create DB record
  const job = await prisma.avatarJob.create({
    data: {
      userId: user.id,
      provider: d.provider,
      status: "PENDING",
      scriptText: d.scriptText,
      voiceId: d.voiceId,
      avatarId: d.avatarId,
      avatarImageUrl: d.avatarImageUrl,
      language: d.language,
      aspectRatio: d.aspectRatio,
      background: d.background,
      startedAt: new Date(),
    },
  });

  try {
    let externalJobId: string;

    if (d.provider === "HEYGEN") {
      const client = createHeyGenClient(decryptedKey);
      const result = await client.createVideo({
        script: d.scriptText,
        avatarId: d.avatarId,
        voiceId: d.voiceId,
        language: d.language,
        aspectRatio: d.aspectRatio,
        background: d.background,
      });
      externalJobId = result.videoId;
    } else {
      const client = createHedraClient(decryptedKey);
      const result = await client.generateTalkingHead({
        text: d.scriptText,
        voiceId: d.voiceId,
        avatarImageUrl: d.avatarImageUrl,
        aspectRatio: d.aspectRatio,
        language: d.language,
      });
      externalJobId = result.jobId;
    }

    const updated = await prisma.avatarJob.update({
      where: { id: job.id },
      data: { externalJobId, status: "PROCESSING" },
    });

    await prisma.apiKey.update({
      where: { id: apiKeyRecord.id },
      data: { lastUsedAt: new Date() },
    });

    return NextResponse.json({ job: updated }, { status: 201 });
  } catch (err) {
    await prisma.avatarJob.update({
      where: { id: job.id },
      data: { status: "FAILED", errorMessage: (err as Error).message },
    });
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
