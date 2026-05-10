/**
 * BullMQ Queue singletons.
 *
 * Three queues:
 *  • postQueue         – publish scheduled posts (high priority)
 *  • notificationQueue – send in-app & email notifications
 *  • retryQueue        – delayed retries for failed posts
 *
 * All queues share the same Redis connection but workers use
 * dedicated connections as required by BullMQ.
 */

import { Queue } from "bullmq";
import { redis }  from "@/lib/queue/redis";
import {
  POST_QUEUE_NAME,
  NOTIFICATION_QUEUE_NAME,
  RETRY_QUEUE_NAME,
  type PublishPostJobData,
  type BulkPublishJobData,
  type CrossPublishJobData,
  type RetryPostJobData,
  type SendNotificationJobData,
  type SendEmailJobData,
  type CheckTokenExpiryJobData,
  POST_JOB_DEFAULTS,
  NOTIFICATION_JOB_DEFAULTS,
  RETRY_JOB_DEFAULTS,
  JOB_PUBLISH_POST,
  JOB_BULK_PUBLISH,
  JOB_CROSS_PUBLISH,
  JOB_RETRY_POST,
  JOB_SEND_NOTIFICATION,
  JOB_SEND_EMAIL,
  JOB_CHECK_TOKEN_EXPIRY,
} from "@/lib/queue/job-types";

// ─── Singleton pattern (survives hot-reloads in dev) ──────────────────────────

declare global {
  // eslint-disable-next-line no-var
  var __postQueue:         Queue | undefined;
  // eslint-disable-next-line no-var
  var __notificationQueue: Queue | undefined;
  // eslint-disable-next-line no-var
  var __retryQueue:        Queue | undefined;
}

function makeQueue(name: string): Queue {
  return new Queue(name, {
    connection: redis,
    defaultJobOptions: {
      removeOnComplete: { count: 500 },
      removeOnFail:     { count: 1000 },
    },
  });
}

export const postQueue: Queue =
  globalThis.__postQueue ?? (globalThis.__postQueue = makeQueue(POST_QUEUE_NAME));

export const notificationQueue: Queue =
  globalThis.__notificationQueue ??
  (globalThis.__notificationQueue = makeQueue(NOTIFICATION_QUEUE_NAME));

export const retryQueue: Queue =
  globalThis.__retryQueue ?? (globalThis.__retryQueue = makeQueue(RETRY_QUEUE_NAME));

// ─── Typed helper functions ────────────────────────────────────────────────────

/**
 * Enqueue a scheduled post for immediate or delayed publishing.
 *
 * @param data      Job payload
 * @param delayMs   Optional delay in milliseconds (0 = process immediately)
 * @param priority  Lower number = higher priority (default 0)
 */
export async function enqueuePost(
  data:     PublishPostJobData,
  delayMs = 0,
  priority = 0
) {
  return postQueue.add(JOB_PUBLISH_POST, data, {
    ...POST_JOB_DEFAULTS,
    delay:    delayMs,
    priority,
    jobId:    `post:${data.scheduledPostId}:${data.attempt}`,
  });
}

export async function enqueueBulkPublish(data: BulkPublishJobData) {
  return postQueue.add(JOB_BULK_PUBLISH, data, {
    ...POST_JOB_DEFAULTS,
    jobId: `bulk:${data.bulkScheduleId}`,
  });
}

export async function enqueueCrossPublish(data: CrossPublishJobData) {
  return postQueue.add(JOB_CROSS_PUBLISH, data, {
    ...POST_JOB_DEFAULTS,
    jobId: `cross:${data.crossPostGroupId}`,
  });
}

export async function enqueueRetry(data: RetryPostJobData) {
  return retryQueue.add(JOB_RETRY_POST, data, {
    ...RETRY_JOB_DEFAULTS,
    delay:  data.retryDelayMs,
    jobId:  `retry:${data.scheduledPostId}:${data.attempt}`,
  });
}

export async function enqueueNotification(data: SendNotificationJobData) {
  return notificationQueue.add(JOB_SEND_NOTIFICATION, data, {
    ...NOTIFICATION_JOB_DEFAULTS,
  });
}

export async function enqueueEmail(data: SendEmailJobData) {
  return notificationQueue.add(JOB_SEND_EMAIL, data, {
    ...NOTIFICATION_JOB_DEFAULTS,
    priority: 10,  // lower priority than in-app notifications
  });
}

export async function enqueueTokenCheck(data: CheckTokenExpiryJobData) {
  return notificationQueue.add(JOB_CHECK_TOKEN_EXPIRY, data, {
    attempts: 1,
    removeOnComplete: true,
    removeOnFail: true,
  });
}

// ─── Queue health helpers ──────────────────────────────────────────────────────

export async function getQueueStats() {
  const [postCounts, notifCounts, retryCounts] = await Promise.all([
    postQueue.getJobCounts("waiting", "active", "completed", "failed", "delayed"),
    notificationQueue.getJobCounts("waiting", "active", "completed", "failed"),
    retryQueue.getJobCounts("waiting", "active", "delayed", "failed"),
  ]);

  return {
    posts:         postCounts,
    notifications: notifCounts,
    retries:       retryCounts,
  };
}

export async function pausePostQueue()   { return postQueue.pause(); }
export async function resumePostQueue()  { return postQueue.resume(); }
export async function drainPostQueue()   { return postQueue.drain(); }

export async function cancelJob(queueName: string, jobId: string): Promise<boolean> {
  const q = queueName === POST_QUEUE_NAME         ? postQueue
          : queueName === NOTIFICATION_QUEUE_NAME ? notificationQueue
          : retryQueue;

  const job = await q.getJob(jobId);
  if (!job) return false;

  await job.remove();
  return true;
}
