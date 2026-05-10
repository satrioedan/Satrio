import { NextResponse } from "next/server";
import { requireUser }  from "@/lib/auth";
import { prisma }       from "@/lib/prisma";
import { publishPost }  from "@/lib/posting/scheduler";

type Params = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Params) {
  const user   = await requireUser();
  const { id } = await params;
  const post   = await prisma.scheduledPost.findFirst({
    where:   { id, userId: user.id },
    include: { postingJobs: { orderBy: { createdAt: "desc" }, take: 10 } },
  });
  if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ post });
}

export async function PATCH(req: Request, { params }: Params) {
  const user   = await requireUser();
  const { id } = await params;
  const post   = await prisma.scheduledPost.findFirst({ where: { id, userId: user.id } });
  if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const updated = await prisma.scheduledPost.update({
    where: { id },
    data:  {
      ...(body.title       !== undefined && { title:       body.title }),
      ...(body.description !== undefined && { description: body.description }),
      ...(body.tags        !== undefined && { tags:        body.tags }),
      ...(body.hashtags    !== undefined && { hashtags:    body.hashtags }),
      ...(body.thumbnailUrl !== undefined && { thumbnailUrl: body.thumbnailUrl }),
      ...(body.scheduledAt !== undefined && {
        scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
        status:      body.scheduledAt ? "SCHEDULED" : "DRAFT",
      }),
      ...(body.ytPrivacy   !== undefined && { ytPrivacy:   body.ytPrivacy }),
      ...(body.ytChapters  !== undefined && { ytChapters:  body.ytChapters }),
      ...(body.status      !== undefined && { status:      body.status }),
    },
  });
  return NextResponse.json({ post: updated });
}

export async function DELETE(_: Request, { params }: Params) {
  const user   = await requireUser();
  const { id } = await params;
  const post   = await prisma.scheduledPost.findFirst({ where: { id, userId: user.id } });
  if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.scheduledPost.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

/** POST /api/social/posts/:id  → publish immediately */
export async function POST(_: Request, { params }: Params) {
  const user   = await requireUser();
  const { id } = await params;
  const post   = await prisma.scheduledPost.findFirst({ where: { id, userId: user.id } });
  if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    await publishPost(post);
    const updated = await prisma.scheduledPost.findUnique({ where: { id } });
    return NextResponse.json({ post: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Publish failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
