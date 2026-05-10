/**
 * POST /api/schedule/bulk  – create a BulkSchedule with multiple posts
 * GET  /api/schedule/bulk  – list bulk schedules
 */

import { NextResponse }      from "next/server";
import { requireUser }       from "@/lib/auth";
import { prisma }            from "@/lib/prisma";
import { enqueueBulkPublish } from "@/lib/queue/queues";
import { z }                  from "zod";

const postItemSchema = z.object({
  socialAccountId: z.string(),
  platform:        z.enum(["YOUTUBE","FACEBOOK","INSTAGRAM","TIKTOK","TWITTER"]),
  postType:        z.string(),
  title:           z.string().optional(),
  description:     z.string().optional(),
  tags:            z.array(z.string()).default([]),
  hashtags:        z.array(z.string()).default([]),
  videoUrl:        z.string().url().optional(),
  imageUrls:       z.array(z.string()).default([]),
  thumbnailUrl:    z.string().url().optional(),
  ytPrivacy:       z.string().optional(),
  ytIsShorts:      z.boolean().default(false),
  ytCategory:      z.string().optional(),
  fbPageId:        z.string().optional(),
  igMediaType:     z.string().optional(),
  ttPrivacyLevel:  z.string().optional(),
  twReplySettings: z.string().optional(),
  twPollOptions:   z.array(z.string()).optional(),
  twPollDuration:  z.number().optional(),
  aiGenerated:     z.boolean().default(false),
});

const bulkSchema = z.object({
  name:            z.string().min(1).max(200),
  description:     z.string().optional(),
  startAt:         z.string().datetime(),
  intervalMinutes: z.number().int().min(1).max(1440).default(60),
  timezone:        z.string().default("UTC"),
  publishNow:      z.boolean().default(false),
  posts:           z.array(postItemSchema).min(1).max(100),
});

export async function POST(req: Request) {
  const user   = await requireUser();
  const body   = await req.json();
  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const d = parsed.data;

  // Verify all social accounts belong to this user
  const accountIds = [...new Set(d.posts.map((p) => p.socialAccountId))];
  const accounts   = await prisma.socialAccount.findMany({
    where: { id: { in: accountIds }, userId: user.id },
  });
  if (accounts.length !== accountIds.length)
    return NextResponse.json({ error: "One or more social accounts not found" }, { status: 404 });

  // Create BulkSchedule
  const bulk = await prisma.bulkSchedule.create({
    data: {
      userId:          user.id,
      name:            d.name,
      description:     d.description,
      startAt:         new Date(d.startAt),
      intervalMinutes: d.intervalMinutes,
      timezone:        d.timezone,
      status:          "ACTIVE",
      totalPosts:      d.posts.length,
      pendingCount:    d.posts.length,
      platforms:       [...new Set(d.posts.map((p) => p.platform))],
      crossPost:       false,
    },
  });

  // Create ScheduledPost records with staggered times
  const scheduledPostIds: string[] = [];
  const startTime = new Date(d.startAt);

  for (let i = 0; i < d.posts.length; i++) {
    const p           = d.posts[i];
    const scheduledAt = new Date(startTime.getTime() + i * d.intervalMinutes * 60_000);
    const status      = d.publishNow ? "QUEUED" : "SCHEDULED";

    const post = await prisma.scheduledPost.create({
      data: {
        userId:          user.id,
        socialAccountId: p.socialAccountId,
        platform:        p.platform,
        postType:        p.postType as any,
        status,
        title:           p.title,
        description:     p.description,
        tags:            p.tags,
        hashtags:        p.hashtags,
        videoUrl:        p.videoUrl,
        imageUrls:       p.imageUrls,
        thumbnailUrl:    p.thumbnailUrl,
        ytPrivacy:       p.ytPrivacy,
        ytIsShorts:      p.ytIsShorts,
        ytCategory:      p.ytCategory,
        fbPageId:        p.fbPageId,
        igMediaType:     p.igMediaType,
        ttPrivacyLevel:  p.ttPrivacyLevel,
        twReplySettings: p.twReplySettings,
        twPollOptions:   p.twPollOptions,
        twPollDuration:  p.twPollDuration,
        aiGenerated:     p.aiGenerated,
        scheduledAt,
        timezone:        d.timezone,
        bulkScheduleId:  bulk.id,
      },
    });
    scheduledPostIds.push(post.id);
  }

  // Enqueue as a single BulkPublish job if publishNow
  let bullmqJobId: string | undefined;
  if (d.publishNow) {
    const bullJob = await enqueueBulkPublish({
      bulkScheduleId:   bulk.id,
      userId:           user.id,
      scheduledPostIds,
      intervalMs:       d.intervalMinutes * 60_000,
    });
    bullmqJobId = bullJob.id ?? undefined;

    await prisma.queueJob.create({
      data: {
        userId:      user.id,
        bullmqJobId: bullJob.id!,
        queueName:   "nexusai:posts",
        jobName:     "bulk-publish",
        payload:     { bulkScheduleId: bulk.id, total: scheduledPostIds.length },
        status:      "WAITING",
      },
    });
  }

  const updatedBulk = await prisma.bulkSchedule.findUnique({ where: { id: bulk.id } });

  return NextResponse.json({
    bulk: updatedBulk,
    scheduledPostIds,
    bullmqJobId,
  }, { status: 201 });
}

export async function GET(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const page  = parseInt(searchParams.get("page") ?? "1");
  const limit = parseInt(searchParams.get("limit") ?? "20");

  const [bulks, total] = await Promise.all([
    prisma.bulkSchedule.findMany({
      where:   { userId: user.id },
      orderBy: { createdAt: "desc" },
      skip:    (page - 1) * limit,
      take:    limit,
      include: {
        scheduledPosts: {
          select: { id: true, status: true, platform: true, scheduledAt: true },
          take: 10,
        },
      },
    }),
    prisma.bulkSchedule.count({ where: { userId: user.id } }),
  ]);

  return NextResponse.json({ bulks, total, page, limit });
}
