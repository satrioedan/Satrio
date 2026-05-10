/**
 * POST /api/schedule/cross-post
 * Simultaneously post the same content to multiple platforms.
 * Adapts content per platform (optional AI adaptation).
 */

import { NextResponse }       from "next/server";
import { requireUser }        from "@/lib/auth";
import { prisma }             from "@/lib/prisma";
import { enqueueCrossPublish } from "@/lib/queue/queues";
import { decrypt }             from "@/lib/encryption";
import { z }                   from "zod";
import { nanoid }              from "nanoid"; // small id for cross-post group

const platformPostSchema = z.object({
  socialAccountId: z.string(),
  platform:        z.enum(["YOUTUBE","FACEBOOK","INSTAGRAM","TIKTOK","TWITTER"]),
  postType:        z.string(),
  // Platform-specific overrides (optional)
  description:     z.string().optional(),
  hashtags:        z.array(z.string()).optional(),
  ytPrivacy:       z.string().optional(),
  fbPageId:        z.string().optional(),
  ttPrivacyLevel:  z.string().optional(),
  twReplySettings: z.string().optional(),
});

const schema = z.object({
  // Base content (shared across platforms)
  title:           z.string().optional(),
  description:     z.string().optional(),
  hashtags:        z.array(z.string()).default([]),
  videoUrl:        z.string().url().optional(),
  imageUrls:       z.array(z.string()).default([]),
  thumbnailUrl:    z.string().url().optional(),
  tags:            z.array(z.string()).default([]),

  // Per-platform config
  platforms:       z.array(platformPostSchema).min(1).max(5),

  // Scheduling
  scheduledAt:     z.string().datetime().optional(),
  timezone:        z.string().default("UTC"),
  publishNow:      z.boolean().default(false),

  // AI content adaptation
  adaptContent:    z.boolean().default(false),
});

// Simple platform-specific caption adapters (without AI)
function adaptCaption(
  base:     string | undefined,
  platform: string,
  hashtags: string[]
): string {
  const base_  = base ?? "";
  const tagStr = hashtags.map((h) => `#${h}`).join(" ");

  switch (platform) {
    case "TWITTER":
      // Twitter: 280 char limit, no hashtag spam
      return `${base_.substring(0, 250)} ${hashtags.slice(0, 3).map((h) => `#${h}`).join(" ")}`.trim();

    case "INSTAGRAM":
      // Instagram: full caption + hashtags below
      return `${base_}\n\n${tagStr}`.trim();

    case "TIKTOK":
      // TikTok: short, punchy + top hashtags
      return `${base_.substring(0, 150)} ${hashtags.slice(0, 5).map((h) => `#${h}`).join(" ")}`.trim();

    case "LINKEDIN":
    case "FACEBOOK":
      return `${base_}\n\n${tagStr}`.trim();

    default:
      return `${base_} ${tagStr}`.trim();
  }
}

export async function POST(req: Request) {
  const user   = await requireUser();
  const body   = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const d = parsed.data;

  // Verify accounts
  const accountIds = d.platforms.map((p) => p.socialAccountId);
  const accounts   = await prisma.socialAccount.findMany({
    where: { id: { in: accountIds }, userId: user.id },
  });
  if (accounts.length !== accountIds.length)
    return NextResponse.json({ error: "One or more social accounts not found" }, { status: 404 });

  // Generate shared cross-post group ID
  const crossPostGroupId = `cp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const scheduledAt  = d.scheduledAt ? new Date(d.scheduledAt) : new Date();
  const status       = d.publishNow ? "QUEUED" : (d.scheduledAt ? "SCHEDULED" : "DRAFT");

  // Create one ScheduledPost per platform
  const createdPosts: { id: string; platform: string }[] = [];

  for (const p of d.platforms) {
    // Adapt description for each platform
    const adaptedDescription = d.adaptContent
      ? adaptCaption(p.description ?? d.description, p.platform, p.hashtags ?? d.hashtags)
      : (p.description ?? d.description);

    const post = await prisma.scheduledPost.create({
      data: {
        userId:           user.id,
        socialAccountId:  p.socialAccountId,
        platform:         p.platform,
        postType:         p.postType as any,
        status,
        title:            d.title,
        description:      adaptedDescription,
        hashtags:         p.hashtags ?? d.hashtags,
        tags:             d.tags,
        videoUrl:         d.videoUrl,
        imageUrls:        d.imageUrls,
        thumbnailUrl:     d.thumbnailUrl,
        ytPrivacy:        p.ytPrivacy ?? "public",
        fbPageId:         p.fbPageId,
        ttPrivacyLevel:   p.ttPrivacyLevel,
        twReplySettings:  p.twReplySettings,
        scheduledAt,
        timezone:         d.timezone,
        crossPostGroupId,
        aiGenerated:      d.adaptContent,
      },
    });

    createdPosts.push({ id: post.id, platform: post.platform });
  }

  // Enqueue cross-publish job
  let bullmqJobId: string | undefined;
  if (d.publishNow || d.scheduledAt) {
    const delayMs = d.publishNow ? 0 : Math.max(0, scheduledAt.getTime() - Date.now());

    const bullJob = await enqueueCrossPublish({
      crossPostGroupId,
      userId:           user.id,
      scheduledPostIds: createdPosts.map((p) => p.id),
      platforms:        createdPosts.map((p) => p.platform),
    });
    bullmqJobId = bullJob.id ?? undefined;

    await prisma.queueJob.create({
      data: {
        userId:      user.id,
        bullmqJobId: bullJob.id!,
        queueName:   "nexusai:posts",
        jobName:     "cross-publish",
        payload:     { crossPostGroupId, platforms: createdPosts.map((p) => p.platform) },
        status:      delayMs > 0 ? "DELAYED" : "WAITING",
        delay:       delayMs,
      },
    });
  }

  return NextResponse.json({
    crossPostGroupId,
    posts: createdPosts,
    bullmqJobId,
    scheduledAt: scheduledAt.toISOString(),
  }, { status: 201 });
}
