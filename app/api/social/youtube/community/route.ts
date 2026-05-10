import { NextResponse }        from "next/server";
import { requireUser }         from "@/lib/auth";
import { prisma }              from "@/lib/prisma";
import { publishCommunityPost } from "@/lib/youtube/client";
import { z }                   from "zod";

const schema = z.object({
  socialAccountId: z.string(),
  content:         z.string().min(1).max(5000),
  imageUrl:        z.string().url().optional(),
  pollOptions:     z.array(z.string()).max(5).optional(),
  scheduledAt:     z.string().datetime().optional(),
});

export async function GET(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const page  = parseInt(searchParams.get("page") ?? "1");
  const limit = parseInt(searchParams.get("limit") ?? "20");

  const [posts, total] = await Promise.all([
    prisma.youtubeCommunityPost.findMany({
      where:   { userId: user.id },
      orderBy: { createdAt: "desc" },
      skip:    (page - 1) * limit,
      take:    limit,
    }),
    prisma.youtubeCommunityPost.count({ where: { userId: user.id } }),
  ]);
  return NextResponse.json({ posts, total });
}

export async function POST(req: Request) {
  const user   = await requireUser();
  const body   = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const { socialAccountId, content, imageUrl, pollOptions, scheduledAt } = parsed.data;

  const acc = await prisma.socialAccount.findFirst({
    where: { id: socialAccountId, userId: user.id, platform: "YOUTUBE" },
  });
  if (!acc) return NextResponse.json({ error: "YouTube account not found" }, { status: 404 });

  // Save to DB
  const post = await prisma.youtubeCommunityPost.create({
    data: {
      userId:          user.id,
      socialAccountId,
      content,
      imageUrl:        imageUrl ?? null,
      pollOptions:     pollOptions ?? [],
      isPoll:          !!(pollOptions?.length),
      status:          scheduledAt ? "SCHEDULED" : "DRAFT",
      scheduledAt:     scheduledAt ? new Date(scheduledAt) : null,
    },
  });

  // Publish immediately if no schedule
  if (!scheduledAt) {
    try {
      const result = await publishCommunityPost(socialAccountId, {
        text:        content,
        imageUrl,
        pollOptions,
      });
      await prisma.youtubeCommunityPost.update({
        where: { id: post.id },
        data:  { status: "PUBLISHED", publishedAt: new Date(), platformPostId: result.activityId },
      });
    } catch (err) {
      await prisma.youtubeCommunityPost.update({
        where: { id: post.id },
        data:  { status: "FAILED", errorMessage: (err as Error).message },
      });
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Community post failed" },
        { status: 500 }
      );
    }
  }

  const updated = await prisma.youtubeCommunityPost.findUnique({ where: { id: post.id } });
  return NextResponse.json({ post: updated }, { status: 201 });
}
