import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { createHeyGenClient } from "@/lib/avatar/heygen";
import { createHedraClient } from "@/lib/avatar/hedra";

export async function GET(_: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const user = await requireUser();
  const { jobId } = await params;

  const job = await prisma.avatarJob.findFirst({ where: { id: jobId, userId: user.id } });
  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (["COMPLETED", "FAILED"].includes(job.status)) return NextResponse.json({ job });
  if (!job.externalJobId) return NextResponse.json({ job });

  const apiKeyRecord = await prisma.apiKey.findFirst({
    where: { userId: user.id, provider: job.provider, isActive: true },
  });
  if (!apiKeyRecord) return NextResponse.json({ job });

  const decryptedKey = decrypt(apiKeyRecord.encryptedKey);

  try {
    let status: string = "PROCESSING";
    let outputUrl: string | undefined;
    let thumbnailUrl: string | undefined;
    let duration: number | undefined;
    let errorMsg: string | undefined;

    if (job.provider === "HEYGEN") {
      const client = createHeyGenClient(decryptedKey);
      const result = await client.getVideoStatus(job.externalJobId);
      status = result.status === "completed" ? "COMPLETED" : result.status === "failed" ? "FAILED" : "PROCESSING";
      outputUrl = result.videoUrl;
      thumbnailUrl = result.thumbnailUrl;
      duration = result.duration;
      errorMsg = result.error;
    } else {
      const client = createHedraClient(decryptedKey);
      const result = await client.getJobStatus(job.externalJobId);
      status = result.status === "completed" ? "COMPLETED" : result.status === "failed" ? "FAILED" : "PROCESSING";
      outputUrl = result.videoUrl;
      errorMsg = result.error;
    }

    const updated = await prisma.avatarJob.update({
      where: { id: job.id },
      data: {
        status: status as any,
        outputUrl,
        thumbnailUrl,
        durationSecs: duration,
        errorMessage: errorMsg,
        pollingAttempts: { increment: 1 },
        ...(status === "COMPLETED" || status === "FAILED" ? { completedAt: new Date() } : {}),
      },
    });

    return NextResponse.json({ job: updated });
  } catch {
    return NextResponse.json({ job });
  }
}
