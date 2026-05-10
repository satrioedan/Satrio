/**
 * BullMQ Workers
 *
 * Run these in a SEPARATE Node.js process (not Next.js):
 *   npm run worker        → tsx workers/index.ts
 *   npm run worker:dev    → tsx watch workers/index.ts
 *
 * Workers share the same DB (Prisma) and Redis as the Next.js app
 * but run as long-lived background processes.
 *
 * Three workers:
 *  1. postWorker         – handles publish-post, bulk-publish, cross-publish
 *  2. retryWorker        – handles delayed retries
 *  3. notificationWorker – handles send-notification, send-email
 */

import { Worker, Job }         from "bullmq";
import { createDedicatedConnection } from "@/lib/queue/redis";
import {
  POST_QUEUE_NAME, NOTIFICATION_QUEUE_NAME, RETRY_QUEUE_NAME,
  JOB_PUBLISH_POST, JOB_BULK_PUBLISH, JOB_CROSS_PUBLISH, JOB_RETRY_POST,
  JOB_SEND_NOTIFICATION, JOB_SEND_EMAIL, JOB_CHECK_TOKEN_EXPIRY,
  type PublishPostJobData, type BulkPublishJobData, type CrossPublishJobData,
  type RetryPostJobData, type SendNotificationJobData, type SendEmailJobData,
  type CheckTokenExpiryJobData,
} from "@/lib/queue/job-types";
import { enqueueRetry, enqueueNotification } from "@/lib/queue/queues";
import { prisma }                from "@/lib/prisma";
import { dispatchPost }          from "@/lib/posting/platforms/index";
import { sendNotification, sendEmail, notifyPostPublished, notifyPostFailed, notifyTokenExpiring } from "@/lib/notifications/sender";
import type { NotificationType } from "@prisma/client";

// ─── Retry delay schedule (exponential + jitter) ──────────────────────────────

function retryDelay(attempt: number): number {
  const base = 60_000; // 1 min
  return Math.min(base * Math.pow(2, attempt - 1), 30 * 60_000) // cap at 30 min
    + Math.floor(Math.random() * 5_000); // jitter
}

// ─── 1. Post Worker ───────────────────────────────────────────────────────────

export function createPostWorker(): Worker {
  const conn = createDedicatedConnection();

  const worker = new Worker(
    POST_QUEUE_NAME,
    async (job: Job) => {
      switch (job.name) {
        case JOB_PUBLISH_POST:  return handlePublishPost(job.data as PublishPostJobData);
        case JOB_BULK_PUBLISH:  return handleBulkPublish(job.data as BulkPublishJobData);
        case JOB_CROSS_PUBLISH: return handleCrossPublish(job.data as CrossPublishJobData);
        default:
          throw new Error(`Unknown job: ${job.name}`);
      }
    },
    {
      connection:  conn,
      concurrency: 5,
    }
  );

  worker.on("completed", (job) => {
    console.log(`[PostWorker] ✅ ${job.name} #${job.id} completed`);
  });

  worker.on("failed", async (job, err) => {
    console.error(`[PostWorker] ❌ ${job?.name} #${job?.id} failed:`, err.message);

    if (!job) return;

    if (job.name === JOB_PUBLISH_POST) {
      const data = job.data as PublishPostJobData;
      // Update QueueJob status in DB
      await prisma.queueJob.updateMany({
        where: { bullmqJobId: job.id! },
        data:  { status: "FAILED", failedReason: err.message },
      }).catch(() => {});

      await notifyPostFailed({
        userId:          data.userId,
        scheduledPostId: data.scheduledPostId,
        platform:        data.platform,
        errorMessage:    err.message,
        attempt:         data.attempt,
        maxAttempts:     data.maxAttempts,
        isFinal:         job.attemptsMade >= (job.opts.attempts ?? 1),
      });
    }
  });

  worker.on("active", (job) => {
    console.log(`[PostWorker] 🔄 ${job.name} #${job.id} started`);
  });

  return worker;
}

// ─── 2. Retry Worker ──────────────────────────────────────────────────────────

export function createRetryWorker(): Worker {
  const conn = createDedicatedConnection();

  const worker = new Worker(
    RETRY_QUEUE_NAME,
    async (job: Job) => {
      if (job.name === JOB_RETRY_POST) {
        return handlePublishPost(job.data as RetryPostJobData);
      }
    },
    {
      connection:  conn,
      concurrency: 3,
    }
  );

  worker.on("failed", (job, err) => {
    console.error(`[RetryWorker] ❌ #${job?.id}:`, err.message);
  });

  return worker;
}

// ─── 3. Notification Worker ───────────────────────────────────────────────────

export function createNotificationWorker(): Worker {
  const conn = createDedicatedConnection();

  const worker = new Worker(
    NOTIFICATION_QUEUE_NAME,
    async (job: Job) => {
      switch (job.name) {
        case JOB_SEND_NOTIFICATION: return handleSendNotification(job.data as SendNotificationJobData);
        case JOB_SEND_EMAIL:        return handleSendEmail(job.data as SendEmailJobData);
        case JOB_CHECK_TOKEN_EXPIRY: return handleCheckTokenExpiry(job.data as CheckTokenExpiryJobData);
        default:
          throw new Error(`Unknown notification job: ${job.name}`);
      }
    },
    {
      connection:  conn,
      concurrency: 10,
    }
  );

  worker.on("failed", (job, err) => {
    console.error(`[NotifWorker] ❌ #${job?.id}:`, err.message);
  });

  return worker;
}

// ─── Job handlers ─────────────────────────────────────────────────────────────

async function handlePublishPost(data: PublishPostJobData): Promise<void> {
  const { scheduledPostId, userId, attempt, maxAttempts } = data;

  // Fetch the post
  const post = await prisma.scheduledPost.findUnique({
    where: { id: scheduledPostId },
  });

  if (!post) throw new Error(`ScheduledPost ${scheduledPostId} not found`);
  if (post.status === "PUBLISHED" || post.status === "CANCELLED") return; // already done

  // Mark as PUBLISHING
  await prisma.scheduledPost.update({
    where: { id: scheduledPostId },
    data:  { status: "PUBLISHING" },
  });

  // Update QueueJob to ACTIVE
  await prisma.queueJob.updateMany({
    where: { scheduledPostId, status: { in: ["WAITING", "DELAYED"] } },
    data:  { status: "ACTIVE", processedAt: new Date() },
  }).catch(() => {});

  // Create a PostingJob audit record
  const postingJob = await prisma.postingJob.create({
    data: {
      userId,
      socialAccountId: post.socialAccountId,
      scheduledPostId,
      platform:        post.platform,
      status:          "RUNNING",
      startedAt:       new Date(),
      attemptNumber:   attempt,
    },
  });

  try {
    const result = await dispatchPost(post);

    // Commit success
    await prisma.$transaction([
      prisma.scheduledPost.update({
        where: { id: scheduledPostId },
        data: {
          status:        "PUBLISHED",
          publishedAt:   new Date(),
          platformPostId: result.platformPostId,
          platformUrl:   result.platformUrl,
          errorMessage:  null,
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
      prisma.queueJob.updateMany({
        where: { scheduledPostId },
        data:  { status: "COMPLETED", finishedAt: new Date() },
      }),
    ]);

    await notifyPostPublished({
      userId,
      scheduledPostId,
      platform:       post.platform,
      platformUrl:    result.platformUrl,
      platformPostId: result.platformPostId,
      postTitle:      post.title ?? undefined,
    });

  } catch (err) {
    const errMsg     = err instanceof Error ? err.message : String(err);
    const newRetry   = post.retryCount + 1;
    const isFinal    = newRetry >= post.maxRetries;
    const nextRetryAt = isFinal ? null : new Date(Date.now() + retryDelay(newRetry));

    await prisma.$transaction([
      prisma.scheduledPost.update({
        where: { id: scheduledPostId },
        data: {
          status:       isFinal ? "FAILED" : "SCHEDULED",
          errorMessage: errMsg,
          retryCount:   newRetry,
          nextRetryAt,
          ...(isFinal ? {} : { scheduledAt: nextRetryAt }),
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

    // Schedule a retry job if not final
    if (!isFinal) {
      await enqueueRetry({
        scheduledPostId,
        userId,
        platform:       post.platform,
        attempt:        newRetry + 1,
        maxAttempts,
        previousError:  errMsg,
        retryDelayMs:   retryDelay(newRetry),
      });
    }

    await notifyPostFailed({
      userId,
      scheduledPostId,
      platform:    post.platform,
      errorMessage: errMsg,
      attempt:     newRetry,
      maxAttempts,
      isFinal,
      postTitle:   post.title ?? undefined,
    });

    // Re-throw so BullMQ marks the job as failed
    throw err;
  }
}

async function handleBulkPublish(data: BulkPublishJobData): Promise<void> {
  const { bulkScheduleId, scheduledPostIds, intervalMs } = data;

  for (let i = 0; i < scheduledPostIds.length; i++) {
    const postId = scheduledPostIds[i];
    const post   = await prisma.scheduledPost.findUnique({ where: { id: postId } });
    if (!post || post.status === "PUBLISHED" || post.status === "CANCELLED") continue;

    try {
      await handlePublishPost({
        scheduledPostId: postId,
        userId:          data.userId,
        platform:        post.platform,
        attempt:         1,
        maxAttempts:     post.maxRetries,
      });
      await prisma.bulkSchedule.update({
        where: { id: bulkScheduleId },
        data:  { publishedCount: { increment: 1 }, pendingCount: { decrement: 1 } },
      });
    } catch {
      await prisma.bulkSchedule.update({
        where: { id: bulkScheduleId },
        data:  { failedCount: { increment: 1 }, pendingCount: { decrement: 1 } },
      });
    }

    // Space out posts
    if (i < scheduledPostIds.length - 1 && intervalMs > 0) {
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }

  const bulk = await prisma.bulkSchedule.findUnique({ where: { id: bulkScheduleId } });
  if (bulk) {
    await prisma.bulkSchedule.update({
      where: { id: bulkScheduleId },
      data:  { status: bulk.failedCount > 0 ? "COMPLETED" : "COMPLETED" },
    });
  }
}

async function handleCrossPublish(data: CrossPublishJobData): Promise<void> {
  // Publish to all platforms in the cross-post group concurrently
  await Promise.allSettled(
    data.scheduledPostIds.map((postId) => {
      const idx = data.scheduledPostIds.indexOf(postId);
      return handlePublishPost({
        scheduledPostId: postId,
        userId:          data.userId,
        platform:        data.platforms[idx] ?? "UNKNOWN",
        attempt:         1,
        maxAttempts:     3,
      });
    })
  );
}

async function handleSendNotification(data: SendNotificationJobData): Promise<void> {
  await sendNotification({
    ...data,
    type: data.type as NotificationType,
  });
}

async function handleSendEmail(data: SendEmailJobData): Promise<void> {
  await sendEmail(data);
}

async function handleCheckTokenExpiry(data: CheckTokenExpiryJobData): Promise<void> {
  const warnWithinDays = 7;
  const threshold = new Date(Date.now() + warnWithinDays * 24 * 60 * 60 * 1000);

  const expiring = await prisma.socialAccount.findMany({
    where: {
      userId:        data.userId,
      isActive:      true,
      tokenExpiresAt: { lte: threshold, gte: new Date() },
    },
  });

  for (const acc of expiring) {
    await notifyTokenExpiring({
      userId:      data.userId,
      platform:    acc.platform,
      accountName: acc.accountName,
      expiresAt:   acc.tokenExpiresAt!,
    });
  }
}
