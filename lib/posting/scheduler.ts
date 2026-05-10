/**
 * Auto Posting Scheduler – Phase 5 Edition
 *
 * This replaces the Phase 3 cron-based scheduler.
 *
 * Architecture:
 *  OLD: Cron (every 1 min) → picks due posts → publishPost() inline
 *  NEW: Cron (every 1 min) → picks due posts → enqueuePost() → BullMQ Worker
 *
 * The BullMQ worker (workers/index.ts) handles the actual publishing,
 * retries, and notifications, keeping the cron route lightweight.
 *
 * Legacy processQueue() is kept for backward compatibility and as
 * a fallback when Redis is unavailable.
 */

import { prisma }      from "@/lib/prisma";
import { enqueuePost } from "@/lib/queue/queues";
import type { ScheduledPost } from "@prisma/client";

// ─── Enqueue due posts (called by cron every minute) ─────────────────────────

export async function processQueue(): Promise<{
  processed: number;
  enqueued:  number;
  skipped:   number;
  error?:    string;
}> {
  // Pick posts that are due and not already in queue
  const due = await prisma.scheduledPost.findMany({
    where: {
      status:      "SCHEDULED",
      scheduledAt: { lte: new Date() },
    },
    include: { socialAccount: { select: { isActive: true } } },
    take: 50,
  });

  if (!due.length) return { processed: 0, enqueued: 0, skipped: 0 };

  let enqueued = 0;
  let skipped  = 0;

  // Mark as QUEUED atomically first (prevents double-enqueue)
  await prisma.scheduledPost.updateMany({
    where: { id: { in: due.map((p) => p.id) } },
    data:  { status: "QUEUED" },
  });

  for (const post of due) {
    // Skip if social account is inactive or token likely expired
    if (!post.socialAccount.isActive) {
      await prisma.scheduledPost.update({
        where: { id: post.id },
        data:  {
          status:       "PAUSED",
          errorMessage: "Social account is inactive",
        },
      });
      skipped++;
      continue;
    }

    try {
      // Enqueue to BullMQ
      const bullJob = await enqueuePost(
        {
          scheduledPostId: post.id,
          userId:          post.userId,
          platform:        post.platform,
          attempt:         1,
          maxAttempts:     post.maxRetries,
        },
        0,        // no delay (already due)
        getPriority(post)
      );

      // Track QueueJob in Postgres
      await prisma.queueJob.create({
        data: {
          userId:          post.userId,
          bullmqJobId:     bullJob.id!,
          queueName:       "nexusai:posts",
          jobName:         "publish-post",
          payload:         { scheduledPostId: post.id, platform: post.platform },
          status:          "WAITING",
          scheduledPostId: post.id,
        },
      });

      // Store the BullMQ job ID on the post for reference
      await prisma.scheduledPost.update({
        where: { id: post.id },
        data:  { bullmqJobId: bullJob.id, bullmqQueueName: "nexusai:posts" },
      });

      enqueued++;
    } catch (err) {
      console.error(`[Scheduler] Failed to enqueue post ${post.id}:`, err);

      // Revert to SCHEDULED so it gets picked up next tick
      await prisma.scheduledPost.update({
        where: { id: post.id },
        data:  { status: "SCHEDULED" },
      });

      skipped++;
    }
  }

  return { processed: due.length, enqueued, skipped };
}

// ─── Direct publish (fallback when Redis is unavailable) ─────────────────────

export async function publishPostDirect(post: ScheduledPost): Promise<void> {
  const { dispatchPost } = await import("@/lib/posting/platforms/index");

  const postingJob = await prisma.postingJob.create({
    data: {
      userId:          post.userId,
      socialAccountId: post.socialAccountId,
      scheduledPostId: post.id,
      platform:        post.platform,
      status:          "RUNNING",
      startedAt:       new Date(),
      attemptNumber:   post.retryCount + 1,
    },
  });

  await prisma.scheduledPost.update({
    where: { id: post.id },
    data:  { status: "PUBLISHING" },
  });

  try {
    const result = await dispatchPost(post);

    await prisma.$transaction([
      prisma.scheduledPost.update({
        where: { id: post.id },
        data: {
          status:         "PUBLISHED",
          publishedAt:    new Date(),
          platformPostId: result.platformPostId,
          platformUrl:    result.platformUrl,
          errorMessage:   null,
        },
      }),
      prisma.postingJob.update({
        where: { id: postingJob.id },
        data: {
          status:          "SUCCESS",
          completedAt:     new Date(),
          responsePayload: result,
        },
      }),
    ]);
  } catch (err) {
    const errMsg   = err instanceof Error ? err.message : String(err);
    const newRetry = post.retryCount + 1;
    const isFinal  = newRetry >= post.maxRetries;

    await prisma.$transaction([
      prisma.scheduledPost.update({
        where: { id: post.id },
        data: {
          status:       isFinal ? "FAILED" : "SCHEDULED",
          errorMessage: errMsg,
          retryCount:   newRetry,
          scheduledAt:  isFinal ? post.scheduledAt : new Date(Date.now() + 5 * 60_000),
        },
      }),
      prisma.postingJob.update({
        where: { id: postingJob.id },
        data: {
          status:       isFinal ? "FAILED" : "RETRYING",
          completedAt:  new Date(),
          errorMessage: errMsg,
        },
      }),
    ]);

    throw err;
  }
}

// ─── Schedule a future post in BullMQ ────────────────────────────────────────

export async function schedulePost(
  scheduledPostId: string,
  userId:          string,
  platform:        string,
  scheduledAt:     Date,
  maxAttempts = 3
): Promise<string | undefined> {
  const delay = Math.max(0, scheduledAt.getTime() - Date.now());

  try {
    const bullJob = await enqueuePost(
      { scheduledPostId, userId, platform, attempt: 1, maxAttempts },
      delay
    );

    await prisma.scheduledPost.update({
      where: { id: scheduledPostId },
      data:  { bullmqJobId: bullJob.id, bullmqQueueName: "nexusai:posts" },
    });

    await prisma.queueJob.create({
      data: {
        userId,
        bullmqJobId:     bullJob.id!,
        queueName:       "nexusai:posts",
        jobName:         "publish-post",
        payload:         { scheduledPostId, platform },
        status:          delay > 0 ? "DELAYED" : "WAITING",
        delay:           delay,
        scheduledPostId,
      },
    });

    return bullJob.id ?? undefined;
  } catch (err) {
    console.error("[schedulePost] Failed:", err);
    return undefined;
  }
}

// ─── Cancel a scheduled BullMQ job ───────────────────────────────────────────

export async function cancelScheduledPost(scheduledPostId: string): Promise<void> {
  const post = await prisma.scheduledPost.findUnique({
    where: { id: scheduledPostId },
  });

  if (!post?.bullmqJobId || !post?.bullmqQueueName) return;

  try {
    const { cancelJob } = await import("@/lib/queue/queues");
    await cancelJob(post.bullmqQueueName, post.bullmqJobId);
  } catch {
    // Job may have already been processed
  }

  await prisma.queueJob.updateMany({
    where: { scheduledPostId },
    data:  { status: "CANCELLED" },
  });
}

// ─── Priority helper ──────────────────────────────────────────────────────────

function getPriority(post: ScheduledPost): number {
  // Higher priority for overdue posts
  if (!post.scheduledAt) return 0;
  const overdueMins = (Date.now() - post.scheduledAt.getTime()) / 60_000;
  if (overdueMins > 60) return 10;  // high priority
  if (overdueMins > 15) return 5;
  return 0;
}
