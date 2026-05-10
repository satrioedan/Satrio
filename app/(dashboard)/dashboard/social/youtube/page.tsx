import { Header }         from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { YouTubeClient }   from "./youtube-client";
import { redirect }        from "next/navigation";

export const dynamic = "force-dynamic";

export default async function YouTubePage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const ytAccounts = await prisma.socialAccount.findMany({
    where:   { userId: user.id, platform: "YOUTUBE", isActive: true },
    orderBy: { createdAt: "asc" },
  });

  const posts = await prisma.scheduledPost.findMany({
    where:   { userId: user.id, platform: "YOUTUBE" },
    orderBy: { createdAt: "desc" },
    take:    30,
    include: { socialAccount: { select: { accountName: true, avatarUrl: true } } },
  });

  const communityPosts = await prisma.youtubeCommunityPost.findMany({
    where:   { userId: user.id },
    orderBy: { createdAt: "desc" },
    take:    20,
  });

  const hasOpenAI = !!(await prisma.apiKey.findFirst({
    where: { userId: user.id, provider: "OPENAI", isActive: true },
  }));

  return (
    <div>
      <Header
        title="YouTube Automation"
        description="Upload videos, generate smart metadata, schedule posts & community updates"
      />
      <div className="p-6">
        <YouTubeClient
          ytAccounts={ytAccounts.map((a) => ({
            id:                a.id,
            platform:          "YOUTUBE" as const,
            platformAccountId: a.platformAccountId,
            accountName:       a.accountName,
            accountHandle:     a.accountHandle,
            avatarUrl:         a.avatarUrl,
            isActive:          a.isActive,
            tokenExpiresAt:    a.tokenExpiresAt?.toISOString() ?? null,
            scopes:            a.scopes,
            metadata:          a.metadata as Record<string, unknown> | null,
            createdAt:         a.createdAt.toISOString(),
          }))}
          initialPosts={posts.map((p) => ({
            id:              p.id,
            socialAccountId: p.socialAccountId,
            platform:        "YOUTUBE" as const,
            postType:        p.postType as any,
            status:          p.status as any,
            title:           p.title,
            description:     p.description,
            tags:            p.tags,
            hashtags:        p.hashtags,
            videoUrl:        p.videoUrl,
            imageUrls:       p.imageUrls,
            thumbnailUrl:    p.thumbnailUrl,
            ytCategory:      p.ytCategory,
            ytPrivacy:       p.ytPrivacy,
            ytIsShorts:      p.ytIsShorts,
            ytChapters:      p.ytChapters as any,
            fbPageId:        null,
            fbCarouselItems: null,
            scheduledAt:     p.scheduledAt?.toISOString() ?? null,
            publishedAt:     p.publishedAt?.toISOString() ?? null,
            timezone:        p.timezone,
            platformPostId:  p.platformPostId,
            platformUrl:     p.platformUrl,
            errorMessage:    p.errorMessage,
            retryCount:      p.retryCount,
            aiGenerated:     p.aiGenerated,
            createdAt:       p.createdAt.toISOString(),
          }))}
          communityPosts={communityPosts.map((c) => ({
            ...c,
            createdAt:   c.createdAt.toISOString(),
            updatedAt:   c.updatedAt.toISOString(),
            scheduledAt: c.scheduledAt?.toISOString() ?? null,
            publishedAt: c.publishedAt?.toISOString() ?? null,
          }))}
          hasOpenAI={hasOpenAI}
        />
      </div>
    </div>
  );
}
