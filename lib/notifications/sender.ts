/**
 * Notification Sender
 *
 * Handles both:
 *  1. In-app notifications (stored in Postgres `notifications` table)
 *  2. Email notifications via Nodemailer (SMTP)
 *
 * Usage:
 *   await sendNotification({ userId, type, title, message, ...opts })
 *   await sendEmail({ to, subject, html })
 */

import { prisma } from "@/lib/prisma";
import type { NotificationType } from "@prisma/client";

// ─── In-app notification ──────────────────────────────────────────────────────

export interface NotificationPayload {
  userId:          string;
  type:            NotificationType;
  title:           string;
  message:         string;
  scheduledPostId?: string;
  platformPostId?:  string;
  platformUrl?:     string;
  platform?:        string;
  sendEmail?:       boolean;
  metadata?:        Record<string, unknown>;
}

export async function sendNotification(payload: NotificationPayload): Promise<void> {
  try {
    // Create in-app notification
    await prisma.notification.create({
      data: {
        userId:          payload.userId,
        type:            payload.type,
        title:           payload.title,
        message:         payload.message,
        scheduledPostId: payload.scheduledPostId,
        platformPostId:  payload.platformPostId,
        platformUrl:     payload.platformUrl,
        platform:        payload.platform,
        metadata:        payload.metadata,
      },
    });

    // Optionally fire email
    if (payload.sendEmail) {
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: { email: true, name: true, userSettings: { select: { emailNotify: true } } },
      });

      if (user?.userSettings?.emailNotify && user.email) {
        await sendEmail({
          to:      user.email,
          subject: `NexusAI: ${payload.title}`,
          html:    buildEmailHtml({
            title:       payload.title,
            message:     payload.message,
            platformUrl: payload.platformUrl,
            type:        payload.type,
          }),
        });
      }
    }
  } catch (err) {
    console.error("[sendNotification] error:", err);
  }
}

// ─── Email via Nodemailer ─────────────────────────────────────────────────────

export interface EmailPayload {
  to:       string;
  subject:  string;
  html:     string;
  text?:    string;
}

export async function sendEmail(payload: EmailPayload): Promise<void> {
  try {
    // Dynamic import so Nodemailer is only loaded when needed
    const nodemailer = await import("nodemailer");

    const transporter = nodemailer.default.createTransport({
      host:   process.env.SMTP_HOST   ?? "smtp.gmail.com",
      port:   parseInt(process.env.SMTP_PORT ?? "587"),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from:    process.env.EMAIL_FROM ?? `NexusAI <noreply@nexusai.app>`,
      to:      payload.to,
      subject: payload.subject,
      html:    payload.html,
      text:    payload.text ?? stripHtml(payload.html),
    });
  } catch (err) {
    console.error("[sendEmail] failed:", err);
    // Non-fatal – we don't want email failures to block the queue
  }
}

// ─── Batch notification helpers ───────────────────────────────────────────────

export async function notifyPostPublished(params: {
  userId:          string;
  scheduledPostId: string;
  platform:        string;
  platformUrl?:    string;
  platformPostId?: string;
  postTitle?:      string;
}): Promise<void> {
  await sendNotification({
    userId:          params.userId,
    type:            "POST_PUBLISHED",
    title:           "✅ Post Published Successfully",
    message:         `Your ${params.platform} post "${params.postTitle ?? "Untitled"}" has been published.`,
    scheduledPostId: params.scheduledPostId,
    platformPostId:  params.platformPostId,
    platformUrl:     params.platformUrl,
    platform:        params.platform,
    sendEmail:       true,
  });
}

export async function notifyPostFailed(params: {
  userId:          string;
  scheduledPostId: string;
  platform:        string;
  errorMessage:    string;
  attempt:         number;
  maxAttempts:     number;
  isFinal:         boolean;
  postTitle?:      string;
}): Promise<void> {
  const isFinalStr = params.isFinal
    ? `All ${params.maxAttempts} attempts failed.`
    : `Retry ${params.attempt}/${params.maxAttempts} scheduled.`;

  await sendNotification({
    userId:          params.userId,
    type:            params.isFinal ? "POST_FAILED" : "POST_RETRY",
    title:           params.isFinal ? "❌ Post Failed" : "⚠️ Post Retry",
    message:         `"${params.postTitle ?? "Untitled"}" on ${params.platform} failed: ${params.errorMessage}. ${isFinalStr}`,
    scheduledPostId: params.scheduledPostId,
    platform:        params.platform,
    sendEmail:       params.isFinal,
  });
}

export async function notifyTokenExpiring(params: {
  userId:      string;
  platform:    string;
  accountName: string;
  expiresAt:   Date;
}): Promise<void> {
  const days = Math.ceil(
    (params.expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );

  await sendNotification({
    userId:    params.userId,
    type:      "TOKEN_EXPIRING",
    title:     `⚠️ ${params.platform} Token Expiring`,
    message:   `Your ${params.platform} access token for "${params.accountName}" will expire in ${days} day${days !== 1 ? "s" : ""}. Please reconnect.`,
    platform:  params.platform,
    sendEmail: true,
  });
}

export async function notifyBulkCompleted(params: {
  userId:        string;
  bulkScheduleId: string;
  name:          string;
  published:     number;
  failed:        number;
  total:         number;
}): Promise<void> {
  const isSuccess = params.failed === 0;
  await sendNotification({
    userId:    params.userId,
    type:      isSuccess ? "BULK_COMPLETED" : "BULK_FAILED",
    title:     isSuccess ? "✅ Bulk Schedule Complete" : "⚠️ Bulk Schedule Finished with Errors",
    message:   `"${params.name}": ${params.published}/${params.total} posts published${params.failed ? `, ${params.failed} failed` : ""}.`,
    sendEmail: true,
    metadata:  { bulkScheduleId: params.bulkScheduleId },
  });
}

// ─── Email HTML template ──────────────────────────────────────────────────────

function buildEmailHtml(params: {
  title:       string;
  message:     string;
  platformUrl?: string;
  type:        string;
}): string {
  const color = params.type.includes("FAIL") ? "#ef4444"
              : params.type.includes("RETRY") ? "#f59e0b"
              : "#22c55e";

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#0a0a14;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:600px;margin:40px auto;background:#1a1a2e;border-radius:16px;overflow:hidden;">
    <div style="padding:24px;background:linear-gradient(135deg,#5a6aff,#8b5cf6);text-align:center;">
      <h1 style="color:#fff;margin:0;font-size:24px;">NexusAI</h1>
      <p style="color:rgba(255,255,255,0.7);margin:8px 0 0;">AI Content Factory</p>
    </div>
    <div style="padding:32px;">
      <div style="display:inline-block;background:${color}22;border:1px solid ${color}44;border-radius:8px;padding:8px 16px;margin-bottom:16px;">
        <span style="color:${color};font-weight:600;font-size:14px;">${params.title}</span>
      </div>
      <p style="color:#e2e8f0;font-size:16px;line-height:1.6;margin:0 0 24px;">${params.message}</p>
      ${params.platformUrl
        ? `<a href="${params.platformUrl}" style="display:inline-block;background:linear-gradient(135deg,#5a6aff,#8b5cf6);color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;">View Post →</a>`
        : ""
      }
    </div>
    <div style="padding:16px 32px;border-top:1px solid rgba(255,255,255,0.05);">
      <p style="color:rgba(255,255,255,0.3);font-size:12px;margin:0;">
        NexusAI – AI Content Factory. Manage your notification preferences in Settings.
      </p>
    </div>
  </div>
</body>
</html>`;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
