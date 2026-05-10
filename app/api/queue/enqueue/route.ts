/**
 * POST /api/queue/enqueue
 * Manually enqueue a ScheduledPost into BullMQ.
 * Used for "Publish Now" & rescheduling actions from the UI.
 */

import { NextResponse }   from "next/server";
import { requireUser }    from "@/lib/auth";
import { prisma }         from "@/lib/prisma";
import { enqueuePost }    from "@/lib/queue/queues";
import { schedulePost }   from "@/lib/posting/scheduler";
import { z }              from "zod";

const schema = z.object({
  scheduledPostId: z.string(),
  publishAt:       z.string().datetime().optional(),  // ISO – delay until this time
  priority:        z.number().int().min(0).max(100).default(0),
});

export async function POST(req: Request) {
  const user   = await requireUser();
  const body   = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const { scheduledPostId, publishAt, priority } = parsed.data;

  const post = await prisma.scheduledPost.findFirst({
    where: { id: scheduledPostId, userId: user.id },
  });
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  if (["PUBLISHED", "PUBLISHING"].includes(post.status))
    return NextResponse.json({ error: "Post already published or in progress" }, { status: 409 });

  try {
    const publishDate = publishAt ? new Date(publishAt) : new Date();
    const delayMs     = Math.max(0, publishDate.getTime() - Date.now());

    const bullJob = await enqueuePost(
      {
        scheduledPostId,
        userId:      user.id,
        platform:    post.platform,
        attempt:     post.retryCount + 1,
        maxAttempts: post.maxRetries,
      },
      delayMs,
      priority
    );

    // Update post status
    await prisma.scheduledPost.update({
      where: { id: scheduledPostId },
      data: {
        status:          delayMs > 0 ? "SCHEDULED" : "QUEUED",
        scheduledAt:     publishDate,
        bullmqJobId:     bullJob.id,
        bullmqQueueName: "nexusai:posts",
        errorMessage:    null,
      },
    });

    // Track in QueueJob
    const queueJob = await prisma.queueJob.upsert({
      where:  { bullmqJobId: bullJob.id! },
      create: {
        userId:          user.id,
        bullmqJobId:     bullJob.id!,
        queueName:       "nexusai:posts",
        jobName:         "publish-post",
        payload:         { scheduledPostId, platform: post.platform },
        status:          delayMs > 0 ? "DELAYED" : "WAITING",
        delay:           delayMs,
        scheduledPostId,
      },
      update: { status: delayMs > 0 ? "DELAYED" : "WAITING", updatedAt: new Date() },
    });

    return NextResponse.json({ bullmqJobId: bullJob.id, queueJob }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Enqueue failed" },
      { status: 500 }
    );
  }
}
