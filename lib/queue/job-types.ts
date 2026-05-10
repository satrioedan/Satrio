/**
 * BullMQ job payload type definitions for all queues.
 */

// ─── Post Queue ────────────────────────────────────────────────────────────────

export const POST_QUEUE_NAME         = "nexusai:posts";
export const NOTIFICATION_QUEUE_NAME = "nexusai:notifications";
export const RETRY_QUEUE_NAME        = "nexusai:retries";

// Job name constants for postQueue
export const JOB_PUBLISH_POST  = "publish-post";
export const JOB_RETRY_POST    = "retry-post";
export const JOB_BULK_PUBLISH  = "bulk-publish";
export const JOB_CROSS_PUBLISH = "cross-publish";

// Job name constants for notificationQueue
export const JOB_SEND_NOTIFICATION  = "send-notification";
export const JOB_SEND_EMAIL         = "send-email";
export const JOB_CHECK_TOKEN_EXPIRY = "check-token-expiry";

// ─── Payload types ─────────────────────────────────────────────────────────────

export interface PublishPostJobData {
  scheduledPostId: string;
  userId:          string;
  platform:        string;
  attempt:         number;     // current attempt (1-based)
  maxAttempts:     number;
  queueJobDbId?:   string;     // QueueJob.id in Postgres for status tracking
}

export interface RetryPostJobData extends PublishPostJobData {
  previousError: string;
  retryDelayMs:  number;
}

export interface BulkPublishJobData {
  bulkScheduleId:   string;
  userId:           string;
  scheduledPostIds: string[];
  intervalMs:       number;   // spacing between each post in ms
}

export interface CrossPublishJobData {
  crossPostGroupId:  string;
  userId:            string;
  scheduledPostIds:  string[];   // one per platform
  platforms:         string[];
}

export interface SendNotificationJobData {
  userId:          string;
  type:            string;   // NotificationType
  title:           string;
  message:         string;
  scheduledPostId?: string;
  platformPostId?:  string;
  platformUrl?:     string;
  platform?:        string;
  sendEmail:        boolean;
  metadata?:        Record<string, unknown>;
}

export interface SendEmailJobData {
  to:      string;
  subject: string;
  html:    string;
  text?:   string;
}

export interface CheckTokenExpiryJobData {
  userId: string;
}

// ─── BullMQ Job Options presets ────────────────────────────────────────────────

export const POST_JOB_DEFAULTS = {
  attempts:          3,
  backoff: {
    type:  "exponential" as const,
    delay: 60_000,   // 1 min, then 2 min, 4 min
  },
  removeOnComplete: { count: 500 },
  removeOnFail:     { count: 1000 },
};

export const NOTIFICATION_JOB_DEFAULTS = {
  attempts:          2,
  backoff: { type: "fixed" as const, delay: 10_000 },
  removeOnComplete: { count: 200 },
  removeOnFail:     { count: 200 },
};

export const RETRY_JOB_DEFAULTS = {
  attempts:          5,
  backoff: {
    type:  "exponential" as const,
    delay: 120_000,   // 2 min initial
  },
  removeOnComplete: { count: 200 },
  removeOnFail:     { count: 500 },
};
