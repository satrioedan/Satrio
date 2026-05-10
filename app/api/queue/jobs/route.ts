/**
 * GET    /api/queue/jobs  – list QueueJobs for the current user
 * DELETE /api/queue/jobs  – cancel a queued job
 */

import { NextResponse } from "next/server";
import { requireUser }  from "@/lib/auth";
import { prisma }       from "@/lib/prisma";
import { cancelJob, getQueueStats } from "@/lib/queue/queues";

export async function GET(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);

  const status    = searchParams.get("status");
  const queueName = searchParams.get("queue");
  const page      = parseInt(searchParams.get("page") ?? "1");
  const limit     = parseInt(searchParams.get("limit") ?? "30");
  const includeStats = searchParams.get("stats") === "true";

  const where = {
    userId: user.id,
    ...(status    && { status:    status    as any }),
    ...(queueName && { queueName }),
  };

  const [jobs, total, stats] = await Promise.all([
    prisma.queueJob.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip:    (page - 1) * limit,
      take:    limit,
      include: {
        scheduledPost: {
          select: {
            title: true, description: true, platform: true, status: true,
            scheduledAt: true, platformUrl: true,
          },
        },
      },
    }),
    prisma.queueJob.count({ where }),
    includeStats ? getQueueStats() : null,
  ]);

  return NextResponse.json({ jobs, total, page, limit, ...(stats && { queueStats: stats }) });
}

export async function DELETE(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const job = await prisma.queueJob.findFirst({ where: { id, userId: user.id } });
  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Remove from BullMQ
  const removed = await cancelJob(job.queueName, job.bullmqJobId).catch(() => false);

  // Mark in DB
  await prisma.queueJob.update({
    where: { id },
    data:  { status: "CANCELLED", finishedAt: new Date() },
  });

  // Revert ScheduledPost to DRAFT
  if (job.scheduledPostId) {
    await prisma.scheduledPost.update({
      where: { id: job.scheduledPostId },
      data:  { status: "DRAFT", bullmqJobId: null },
    }).catch(() => {});
  }

  return NextResponse.json({ success: true, removedFromQueue: removed });
}
