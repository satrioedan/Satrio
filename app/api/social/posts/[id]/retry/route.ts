/**
 * POST /api/social/posts/:id/retry
 * Manually retry a failed or errored post.
 */

import { NextResponse }  from "next/server";
import { requireUser }   from "@/lib/auth";
import { prisma }        from "@/lib/prisma";
import { enqueuePost }   from "@/lib/queue/queues";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Params) {
  const user   = await requireUser();
  const { id } = await params;

  const post = await prisma.scheduledPost.findFirst({
    where: { id, userId: user.id },
  });
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  if (!["FAILED", "CANCELLED", "DRAFT", "SCHEDULED"].includes(post.status)) {
    return NextResponse.json(
      { error: `Cannot retry post with status ${post.status}` },
      { status: 409 }
    );
  }

  // Reset retry counter and re-enqueue
  await prisma.scheduledPost.update({
    where: { id },
    data: {
      status:       "QUEUED",
      retryCount:   0,
      errorMessage: null,
      scheduledAt:  new Date(),
      nextRetryAt:  null,
    },
  });

  const bullJob = await enqueuePost({
    scheduledPostId: id,
    userId:          user.id,
    platform:        post.platform,
    attempt:         1,
    maxAttempts:     post.maxRetries,
  }, 0, 5); // high priority for manual retry

  await prisma.scheduledPost.update({
    where: { id },
    data:  { bullmqJobId: bullJob.id, bullmqQueueName: "nexusai:posts" },
  });

  await prisma.queueJob.create({
    data: {
      userId:          user.id,
      bullmqJobId:     bullJob.id!,
      queueName:       "nexusai:posts",
      jobName:         "publish-post",
      payload:         { scheduledPostId: id, platform: post.platform, isManualRetry: true },
      status:          "WAITING",
      scheduledPostId: id,
    },
  });

  return NextResponse.json({ success: true, bullmqJobId: bullJob.id });
}
