/**
 * GET /api/schedule/calendar
 * Returns scheduled posts formatted as FullCalendar events.
 */

import { NextResponse } from "next/server";
import { requireUser }  from "@/lib/auth";
import { prisma }       from "@/lib/prisma";

const PLATFORM_COLORS: Record<string, string> = {
  YOUTUBE:   "#ef4444",
  FACEBOOK:  "#3b82f6",
  INSTAGRAM: "#ec4899",
  TIKTOK:    "#06b6d4",
  TWITTER:   "#64748b",
};

const STATUS_BORDER: Record<string, string> = {
  DRAFT:      "#6b7280",
  SCHEDULED:  "#eab308",
  QUEUED:     "#3b82f6",
  PUBLISHING: "#8b5cf6",
  PUBLISHED:  "#22c55e",
  FAILED:     "#ef4444",
  CANCELLED:  "#374151",
  PAUSED:     "#f97316",
};

export async function GET(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);

  // FullCalendar sends start/end in query params
  const start    = searchParams.get("start");
  const end      = searchParams.get("end");
  const platform = searchParams.get("platform");
  const status   = searchParams.get("status");

  const where = {
    userId: user.id,
    status: { not: "CANCELLED" as any },
    ...(platform && platform !== "ALL" && { platform: platform as any }),
    ...(status   && status   !== "ALL" && { status:   status   as any }),
    ...(start || end ? {
      scheduledAt: {
        ...(start ? { gte: new Date(start) } : {}),
        ...(end   ? { lte: new Date(end)   } : {}),
      },
    } : {}),
  };

  const posts = await prisma.scheduledPost.findMany({
    where,
    orderBy: { scheduledAt: "asc" },
    take: 500,
    include: {
      socialAccount: {
        select: { accountName: true, avatarUrl: true, platform: true },
      },
    },
  });

  // Convert to FullCalendar event format
  const events = posts.map((post) => {
    const bgColor     = PLATFORM_COLORS[post.platform] ?? "#6b7280";
    const borderColor = STATUS_BORDER[post.status]     ?? "#6b7280";
    const title       = post.title ?? post.description?.substring(0, 60) ?? "Untitled";

    return {
      id:    post.id,
      title: `${post.platform.charAt(0)}  ${title}`,
      start: post.scheduledAt?.toISOString() ?? post.createdAt.toISOString(),
      end:   post.scheduledAt
        ? new Date(post.scheduledAt.getTime() + 30 * 60 * 1000).toISOString()
        : undefined,
      backgroundColor: bgColor + "33",     // semi-transparent
      borderColor,
      textColor: "#f1f5f9",
      extendedProps: {
        postId:        post.id,
        platform:      post.platform,
        postType:      post.postType,
        status:        post.status,
        accountName:   post.socialAccount.accountName,
        avatarUrl:     post.socialAccount.avatarUrl,
        thumbnailUrl:  post.thumbnailUrl,
        platformUrl:   post.platformUrl,
        errorMessage:  post.errorMessage,
        retryCount:    post.retryCount,
        scheduledAt:   post.scheduledAt?.toISOString(),
        publishedAt:   post.publishedAt?.toISOString(),
        bulkScheduleId: post.bulkScheduleId,
        crossPostGroupId: post.crossPostGroupId,
        description:   post.description,
        videoUrl:      post.videoUrl,
        imageUrls:     post.imageUrls,
        hashtags:      post.hashtags,
      },
    };
  });

  return NextResponse.json(events);
}
