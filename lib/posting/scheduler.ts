/**
 * Auto Posting Service – Scheduler & Job Runner
 *
 * Architecture:
 *   - /api/cron/process-queue  (called by Vercel Cron or external cron every minute)
 *   - Picks ScheduledPosts where scheduledAt <= now AND status = SCHEDULED
 *   - Enqueues them → QUEUED, then dispatches publishPost()
 *   - publishPost() delegates to YouTube or Facebook client
 *   - Writes PostingJob record for audit trail
 *   - On success → ScheduledPost.status = PUBLISHED
 *   - On failure → retry up to maxRetries, then FAILED
 */

import { prisma }              from "@/lib/prisma";
import { uploadVideoFromUrl,
         setVideoThumbnailFromUrl,
         publishCommunityPost }   from "@/lib/youtube/client";
import { publishFeedPost,
         uploadReel,
         publishStory,
         publishCarousel }        from "@/lib/facebook/client";
import type { ScheduledPost, PostingJob } from "@prisma/client";

// ─── Process queue (called by cron) ──────────────────────────────────────────

export async function processQueue(): Promise<{
  processed: number;
  succeeded: number;
  failed:    number;
}> {
  // Pick posts that are due
  const due = await prisma.scheduledPost.findMany({
    where: {
      status:      "SCHEDULED",
      scheduledAt: { lte: new Date() },
    },
    include: { socialAccount: true },
    take: 20, // batch size per cron tick
  });

  if (!due.length) return { processed: 0, succeeded: 0, failed: 0 };

  // Mark as QUEUED atomically
  await prisma.scheduledPost.updateMany({
    where: { id: { in: due.map((p) => p.id) } },
    data:  { status: "QUEUED" },
  });

  let succeeded = 0;
  let failed    = 0;

  // Process in parallel (max 5 concurrent)
  const chunks = chunk(due, 5);
  for (const batch of chunks) {
    await Promise.all(batch.map(async (post) => {
      try {
        await publishPost(post);
        succeeded++;
      } catch {
        failed++;
      }
    }));
  }

  return { processed: due.length, succeeded, failed };
}

// ─── Publish a single post ────────────────────────────────────────────────────

export async function publishPost(post: ScheduledPost): Promise<void> {
  const job = await prisma.postingJob.create({
    data: {
      userId:          post.userId,
      socialAccountId: post.socialAccountId,
      scheduledPostId: post.id,
      platform:        post.platform,
      status:          "RUNNING",
      startedAt:       new Date(),
      attemptNumber:   post.retryCount + 1,
    },
  });

  // Mark post as PUBLISHING
  await prisma.scheduledPost.update({
    where: { id: post.id },
    data:  { status: "PUBLISHING" },
  });

  try {
    let platformPostId: string | undefined;
    let platformUrl:    string | undefined;

    // ── YouTube ──────────────────────────────────────────────────────────────
    if (post.platform === "YOUTUBE") {
      if (post.postType === "YT_COMMUNITY") {
        const res = await publishCommunityPost(post.socialAccountId, {
          text:      post.description ?? post.title ?? "",
          imageUrl:  post.imageUrls[0] ?? undefined,
        });
        platformPostId = res.activityId;
      } else {
        // YT_VIDEO or YT_SHORT
        if (!post.videoUrl) throw new Error("No videoUrl for YouTube upload");

        const metadata = {
          title:             post.title ?? "Untitled",
          description:       post.description ?? "",
          tags:              post.tags,
          categoryId:        post.ytCategory ?? "22",
          privacyStatus:     (post.ytPrivacy ?? "public") as "public" | "private" | "unlisted",
          madeForKids:       post.ytMadeForKids,
          notifySubscribers: post.ytNotifySubscribers,
          chapters:          post.ytChapters
            ? (post.ytChapters as { title: string; startTime: number }[])
            : undefined,
        };

        const result = await uploadVideoFromUrl(
          post.socialAccountId,
          post.videoUrl,
          "video/mp4",
          metadata
        );
        platformPostId = result.videoId;
        platformUrl    = result.videoUrl;

        // Set thumbnail if provided
        if (post.thumbnailUrl) {
          await setVideoThumbnailFromUrl(
            post.socialAccountId,
            result.videoId,
            post.thumbnailUrl
          ).catch(() => {}); // non-fatal
        }
      }
    }

    // ── Facebook ─────────────────────────────────────────────────────────────
    if (post.platform === "FACEBOOK") {
      if (!post.fbPageId) throw new Error("No Facebook page ID on post");

      if (post.postType === "FB_FEED") {
        const res = await publishFeedPost(post.socialAccountId, post.fbPageId, {
          message:    post.description ?? "",
          imageUrls:  post.imageUrls,
          publishNow: true,
        });
        platformPostId = res.postId;
        platformUrl    = res.postUrl;

      } else if (post.postType === "FB_REEL") {
        if (!post.videoUrl) throw new Error("No videoUrl for FB Reel");
        const res = await uploadReel(post.socialAccountId, post.fbPageId, {
          videoUrl:    post.videoUrl,
          description: post.description ?? "",
          publishNow:  true,
        });
        platformPostId = res.postId;
        platformUrl    = res.postUrl;

      } else if (post.postType === "FB_STORY") {
        const mediaUrl = post.videoUrl ?? post.imageUrls[0];
        if (!mediaUrl) throw new Error("No media for FB Story");
        const res = await publishStory(post.socialAccountId, post.fbPageId, {
          mediaUrl,
          mediaType: post.videoUrl ? "video" : "image",
        });
        platformPostId = res.postId;

      } else if (post.postType === "FB_CAROUSEL") {
        const items = (post.fbCarouselItems as CarouselItemRaw[] | null) ?? [];
        const res = await publishCarousel(post.socialAccountId, post.fbPageId, {
          message:    post.description ?? "",
          items,
          publishNow: true,
        });
        platformPostId = res.postId;
        platformUrl    = res.postUrl;
      }
    }

    // ── Mark success ─────────────────────────────────────────────────────────
    await prisma.$transaction([
      prisma.scheduledPost.update({
        where: { id: post.id },
        data:  {
          status:        "PUBLISHED",
          publishedAt:   new Date(),
          platformPostId,
          platformUrl,
        },
      }),
      prisma.postingJob.update({
        where: { id: job.id },
        data:  {
          status:      "SUCCESS",
          completedAt: new Date(),
          responsePayload: { platformPostId, platformUrl },
        },
      }),
    ]);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    const newRetry = post.retryCount + 1;
    const isFinal  = newRetry >= post.maxRetries;

    await prisma.$transaction([
      prisma.scheduledPost.update({
        where: { id: post.id },
        data:  {
          status:       isFinal ? "FAILED" : "SCHEDULED", // re-queue if retries remain
          errorMessage: errMsg,
          retryCount:   newRetry,
          // push back by 5 min per retry
          scheduledAt:  isFinal ? post.scheduledAt : new Date(Date.now() + 5 * 60_000),
        },
      }),
      prisma.postingJob.update({
        where: { id: job.id },
        data:  {
          status:       isFinal ? "FAILED" : "RETRYING",
          completedAt:  new Date(),
          errorMessage: errMsg,
        },
      }),
    ]);
  }
}

// ─── Utility ──────────────────────────────────────────────────────────────────

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

interface CarouselItemRaw {
  imageUrl:     string;
  title?:       string;
  description?: string;
  link?:        string;
}
