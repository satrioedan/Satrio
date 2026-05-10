import { NextResponse } from "next/server";
import { requireUser }  from "@/lib/auth";
import { prisma }       from "@/lib/prisma";
import { z }            from "zod";

const createSchema = z.object({
  socialAccountId: z.string(),
  platform:        z.enum(["YOUTUBE", "FACEBOOK", "INSTAGRAM", "TIKTOK"]),
  postType:        z.enum([
    "YT_VIDEO","YT_SHORT","YT_COMMUNITY",
    "FB_FEED","FB_REEL","FB_STORY","FB_CAROUSEL",
    "GENERIC_VIDEO","GENERIC_IMAGE","GENERIC_TEXT",
  ]),
  title:           z.string().optional(),
  description:     z.string().optional(),
  tags:            z.array(z.string()).default([]),
  hashtags:        z.array(z.string()).default([]),
  videoUrl:        z.string().url().optional(),
  imageUrls:       z.array(z.string()).default([]),
  thumbnailUrl:    z.string().url().optional(),
  ytCategory:      z.string().optional(),
  ytPrivacy:       z.string().default("public"),
  ytIsShorts:      z.boolean().default(false),
  ytChapters:      z.array(z.object({ title: z.string(), startTime: z.number() })).optional(),
  ytMadeForKids:   z.boolean().default(false),
  ytNotifySubscribers: z.boolean().default(true),
  fbPageId:        z.string().optional(),
  fbCarouselItems: z.array(z.unknown()).optional(),
  scheduledAt:     z.string().datetime().optional(),
  timezone:        z.string().default("UTC"),
  aiGenerated:     z.boolean().default(false),
  aiPrompt:        z.string().optional(),
});

export async function GET(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const platform = searchParams.get("platform");
  const status   = searchParams.get("status");
  const page     = parseInt(searchParams.get("page") ?? "1");
  const limit    = parseInt(searchParams.get("limit") ?? "20");

  const where = {
    userId: user.id,
    ...(platform && { platform: platform as any }),
    ...(status   && { status:   status   as any }),
  };

  const [posts, total] = await Promise.all([
    prisma.scheduledPost.findMany({
      where,
      orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
      skip:    (page - 1) * limit,
      take:    limit,
      include: { socialAccount: { select: { accountName: true, avatarUrl: true, platform: true } } },
    }),
    prisma.scheduledPost.count({ where }),
  ]);

  return NextResponse.json({ posts, total, page, limit });
}

export async function POST(req: Request) {
  const user   = await requireUser();
  const body   = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const d = parsed.data;

  // Verify account belongs to user
  const acc = await prisma.socialAccount.findFirst({
    where: { id: d.socialAccountId, userId: user.id },
  });
  if (!acc) return NextResponse.json({ error: "Social account not found" }, { status: 404 });

  const post = await prisma.scheduledPost.create({
    data: {
      userId:          user.id,
      socialAccountId: d.socialAccountId,
      platform:        d.platform,
      postType:        d.postType,
      status:          d.scheduledAt ? "SCHEDULED" : "DRAFT",
      title:           d.title,
      description:     d.description,
      tags:            d.tags,
      hashtags:        d.hashtags,
      videoUrl:        d.videoUrl,
      imageUrls:       d.imageUrls,
      thumbnailUrl:    d.thumbnailUrl,
      ytCategory:      d.ytCategory,
      ytPrivacy:       d.ytPrivacy,
      ytIsShorts:      d.ytIsShorts,
      ytChapters:      d.ytChapters as any,
      ytMadeForKids:   d.ytMadeForKids,
      ytNotifySubscribers: d.ytNotifySubscribers,
      fbPageId:        d.fbPageId,
      fbCarouselItems: d.fbCarouselItems as any,
      scheduledAt:     d.scheduledAt ? new Date(d.scheduledAt) : null,
      timezone:        d.timezone,
      aiGenerated:     d.aiGenerated,
      aiPrompt:        d.aiPrompt,
    },
  });

  return NextResponse.json({ post }, { status: 201 });
}
