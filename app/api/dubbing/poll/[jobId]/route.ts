import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { createElevenLabsClient } from "@/lib/dubbing/elevenlabs";

export async function GET(_: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const user = await requireUser();
  const { jobId } = await params;

  const job = await prisma.dubbingJob.findFirst({ where: { id: jobId, userId: user.id } });
  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (["COMPLETED", "FAILED"].includes(job.status)) return NextResponse.json({ job });
  if (!job.externalJobId) return NextResponse.json({ job });

  const apiKey = await prisma.apiKey.findFirst({
    where: { userId: user.id, provider: "ELEVENLABS", isActive: true },
  });
  if (!apiKey) return NextResponse.json({ job });

  try {
    const client = createElevenLabsClient(decrypt(apiKey.encryptedKey));
    const result = await client.getDubbingStatus(job.externalJobId);

    const newStatus = result.status === "dubbed" ? "COMPLETED" : result.status === "failed" ? "FAILED" : "PROCESSING";

    const updated = await prisma.dubbingJob.update({
      where: { id: job.id },
      data: {
        status: newStatus as any,
        errorMessage: result.error,
        ...(newStatus === "COMPLETED" || newStatus === "FAILED" ? { completedAt: new Date() } : {}),
      },
    });

    return NextResponse.json({ job: updated });
  } catch {
    return NextResponse.json({ job });
  }
}
