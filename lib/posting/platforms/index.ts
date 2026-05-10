/**
 * Unified Platform Dispatcher
 *
 * Single entry-point that routes a ScheduledPost to the correct
 * platform-specific client based on post.platform and post.postType.
 *
 * Extends Phase 3 scheduler with support for Instagram, TikTok, Twitter.
 */

import type { ScheduledPost } from "@prisma/client";

// Phase 3 clients (already implemented)
import { uploadVideoFromUrl, setVideoThumbnailFromUrl, publishCommunityPost } from "@/lib/youtube/client";
import { publishFeedPost, uploadReel, publishStory, publishCarousel }          from "@/lib/facebook/client";

// Phase 5 clients
import {
  publishIgImage, publishIgReel, publishIgStory, publishIgCarousel,
  getIgUserId,
} from "@/lib/posting/platforms/instagram";
import {
  publishTikTokVideoByUrl,
} from "@/lib/posting/platforms/tiktok";
import {
  postTweet, postPoll, postThread, uploadMedia,
} from "@/lib/posting/platforms/twitter";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";

// ─── Result type ──────────────────────────────────────────────────────────────

export interface PlatformPublishResult {
  platformPostId?: string;
  platformUrl?:    string;
  extraData?:      Record<string, unknown>;
}

// ─── Main dispatcher ──────────────────────────────────────────────────────────

export async function dispatchPost(
  post: ScheduledPost
): Promise<PlatformPublishResult> {
  switch (post.platform) {
    case "YOUTUBE":  return dispatchYouTube(post);
    case "FACEBOOK": return dispatchFacebook(post);
    case "INSTAGRAM": return dispatchInstagram(post);
    case "TIKTOK":   return dispatchTikTok(post);
    case "TWITTER":  return dispatchTwitter(post);
    default:
      throw new Error(`Unsupported platform: ${post.platform}`);
  }
}

// ─── YouTube ──────────────────────────────────────────────────────────────────

async function dispatchYouTube(post: ScheduledPost): Promise<PlatformPublishResult> {
  if (post.postType === "YT_COMMUNITY") {
    const res = await publishCommunityPost(post.socialAccountId, {
      text:    post.description ?? post.title ?? "",
      imageUrl: post.imageUrls?.[0] ?? undefined,
    });
    return { platformPostId: res.activityId };
  }

  if (!post.videoUrl) throw new Error("YouTube upload requires videoUrl");

  const chapters = post.ytChapters as { title: string; startTime: number }[] | null;

  const result = await uploadVideoFromUrl(
    post.socialAccountId,
    post.videoUrl,
    "video/mp4",
    {
      title:             post.title ?? "Untitled",
      description:       post.description ?? "",
      tags:              post.tags,
      categoryId:        post.ytCategory ?? "22",
      privacyStatus:     (post.ytPrivacy ?? "public") as "public" | "private" | "unlisted",
      madeForKids:       post.ytMadeForKids,
      notifySubscribers: post.ytNotifySubscribers,
      chapters:          chapters ?? undefined,
    }
  );

  if (post.thumbnailUrl) {
    await setVideoThumbnailFromUrl(
      post.socialAccountId, result.videoId, post.thumbnailUrl
    ).catch(() => {}); // non-fatal
  }

  return { platformPostId: result.videoId, platformUrl: result.videoUrl };
}

// ─── Facebook ─────────────────────────────────────────────────────────────────

async function dispatchFacebook(post: ScheduledPost): Promise<PlatformPublishResult> {
  if (!post.fbPageId) throw new Error("fbPageId required for Facebook posts");

  switch (post.postType) {
    case "FB_FEED": {
      const r = await publishFeedPost(post.socialAccountId, post.fbPageId, {
        message:    post.description ?? "",
        imageUrls:  post.imageUrls,
        publishNow: true,
      });
      return { platformPostId: r.postId, platformUrl: r.postUrl };
    }
    case "FB_REEL": {
      if (!post.videoUrl) throw new Error("videoUrl required for FB Reel");
      const r = await uploadReel(post.socialAccountId, post.fbPageId, {
        videoUrl:    post.videoUrl,
        description: post.description ?? "",
        publishNow:  true,
      });
      return { platformPostId: r.postId, platformUrl: r.postUrl };
    }
    case "FB_STORY": {
      const mediaUrl = post.videoUrl ?? post.imageUrls?.[0];
      if (!mediaUrl) throw new Error("media required for FB Story");
      const r = await publishStory(post.socialAccountId, post.fbPageId, {
        mediaUrl,
        mediaType: post.videoUrl ? "video" : "image",
      });
      return { platformPostId: r.postId };
    }
    case "FB_CAROUSEL": {
      const items = (post.fbCarouselItems as { imageUrl: string; title?: string; description?: string; link?: string }[] | null) ?? [];
      const r = await publishCarousel(post.socialAccountId, post.fbPageId, {
        message:    post.description ?? "",
        items,
        publishNow: true,
      });
      return { platformPostId: r.postId, platformUrl: r.postUrl };
    }
    default:
      throw new Error(`Unsupported Facebook postType: ${post.postType}`);
  }
}

// ─── Instagram ────────────────────────────────────────────────────────────────

async function dispatchInstagram(post: ScheduledPost): Promise<PlatformPublishResult> {
  // Fetch IG user ID from account metadata
  const acc = await prisma.socialAccount.findUniqueOrThrow({
    where: { id: post.socialAccountId },
  });
  const igUserId = getIgUserId(acc.metadata as Record<string, unknown> | null);

  const caption  = post.description ?? "";
  const hashtags = post.hashtags;

  switch (post.postType) {
    case "IG_IMAGE": {
      const url = post.imageUrls?.[0];
      if (!url) throw new Error("imageUrls[0] required for IG image post");
      const r = await publishIgImage(post.socialAccountId, igUserId, {
        imageUrl: url, caption, hashtags,
      });
      return { platformPostId: r.postId, platformUrl: r.postUrl };
    }
    case "IG_REEL":
    case "IG_VIDEO": {
      if (!post.videoUrl) throw new Error("videoUrl required for IG video/reel");
      const r = await publishIgReel(post.socialAccountId, igUserId, {
        videoUrl: post.videoUrl, caption, hashtags,
      });
      return { platformPostId: r.postId, platformUrl: r.postUrl };
    }
    case "IG_STORY": {
      const mediaUrl = post.videoUrl ?? post.imageUrls?.[0];
      if (!mediaUrl) throw new Error("media required for IG story");
      const r = await publishIgStory(post.socialAccountId, igUserId, {
        mediaUrl,
        isVideo: !!post.videoUrl,
      });
      return { platformPostId: r.postId };
    }
    case "IG_CAROUSEL": {
      const items = post.imageUrls.map((url) => ({ imageUrl: url }));
      if (!items.length) throw new Error("imageUrls required for IG carousel");
      const r = await publishIgCarousel(post.socialAccountId, igUserId, {
        mediaItems: items, caption, hashtags,
      });
      return { platformPostId: r.postId, platformUrl: r.postUrl };
    }
    default:
      throw new Error(`Unsupported Instagram postType: ${post.postType}`);
  }
}

// ─── TikTok ───────────────────────────────────────────────────────────────────

async function dispatchTikTok(post: ScheduledPost): Promise<PlatformPublishResult> {
  if (!post.videoUrl) throw new Error("videoUrl required for TikTok post");

  const caption = [
    post.title ?? post.description ?? "",
    ...(post.hashtags ?? []).map((h) => `#${h}`),
  ].join(" ");

  const r = await publishTikTokVideoByUrl(post.socialAccountId, {
    videoUrl:        post.videoUrl,
    title:           caption.substring(0, 2200),
    privacyLevel:    (post.ttPrivacyLevel as any) ?? "PUBLIC_TO_EVERYONE",
    duetDisabled:    post.ttDuetDisabled ?? false,
    stitchDisabled:  post.ttStitchDisabled ?? false,
    commentDisabled: post.ttCommentDisabled ?? false,
  });

  return {
    platformPostId: r.publishId,
    platformUrl:    r.shareUrl,
  };
}

// ─── Twitter / X ──────────────────────────────────────────────────────────────

async function dispatchTwitter(post: ScheduledPost): Promise<PlatformPublishResult> {
  switch (post.postType) {
    case "TW_POLL": {
      const pollOpts = (post.twPollOptions as string[] | null) ?? [];
      if (pollOpts.length < 2) throw new Error("Twitter poll requires at least 2 options");
      const r = await postPoll(post.socialAccountId, {
        text:            post.description ?? post.title ?? "",
        pollOptions:     pollOpts,
        pollDurationMin: post.twPollDuration ?? 1440,
        replySettings:   (post.twReplySettings as any) ?? "everyone",
      });
      return { platformPostId: r.tweetId, platformUrl: r.tweetUrl };
    }
    case "TW_THREAD": {
      // Split description on "\n\n---\n\n" for thread segments
      const segments = (post.description ?? post.title ?? "")
        .split(/\n\n---\n\n/)
        .filter(Boolean)
        .map((text) => ({ text: text.trim() }));
      const results = await postThread(post.socialAccountId, {
        tweets:        segments.length ? segments : [{ text: post.description ?? "" }],
        replySettings: (post.twReplySettings as any) ?? "everyone",
      });
      const first = results[0];
      return { platformPostId: first?.tweetId, platformUrl: first?.tweetUrl };
    }
    case "TW_TWEET":
    default: {
      // Upload media if any images
      const mediaIds: string[] = [];
      for (const imgUrl of (post.imageUrls ?? []).slice(0, 4)) {
        const imgRes = await fetch(imgUrl);
        if (!imgRes.ok) continue;
        const buf = Buffer.from(await imgRes.arrayBuffer());
        const { mediaId } = await uploadMedia(post.socialAccountId, buf, "image/jpeg");
        mediaIds.push(mediaId);
      }

      const r = await postTweet(post.socialAccountId, {
        text:          (post.description ?? post.title ?? "").substring(0, 280),
        replySettings: (post.twReplySettings as any) ?? "everyone",
        mediaIds:      mediaIds.length ? mediaIds : undefined,
      });
      return { platformPostId: r.tweetId, platformUrl: r.tweetUrl };
    }
  }
}
