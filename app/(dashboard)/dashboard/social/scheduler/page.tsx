import { Header }         from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { SchedulerClient } from "./scheduler-client";

export const dynamic = "force-dynamic";

export default async function SchedulerPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const posts = await prisma.scheduledPost.findMany({
    where:   { userId: user.id },
    orderBy: { scheduledAt: "asc" },
    take:    100,
    include: {
      socialAccount: {
        select: { accountName: true, avatarUrl: true, platform: true },
      },
    },
  });

  const jobs = await prisma.postingJob.findMany({
    where:   { userId: user.id },
    orderBy: { createdAt: "desc" },
    take:    30,
  });

  const stats = {
    total:      posts.length,
    scheduled:  posts.filter((p) => p.status === "SCHEDULED").length,
    published:  posts.filter((p) => p.status === "PUBLISHED").length,
    failed:     posts.filter((p) => p.status === "FAILED").length,
    draft:      posts.filter((p) => p.status === "DRAFT").length,
  };

  return (
    <div>
      <Header
        title="Auto Posting Scheduler"
        description="Manage and monitor all scheduled posts across YouTube and Facebook"
      />
      <div className="p-6">
        <SchedulerClient
          initialPosts={posts.map((p) => ({
            id:              p.id,
            socialAccountId: p.socialAccountId,
            platform:        p.platform as any,
            postType:        p.postType as any,
            status:          p.status   as any,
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
            fbPageId:        p.fbPageId,
            fbCarouselItems: p.fbCarouselItems as any,
            scheduledAt:     p.scheduledAt?.toISOString() ?? null,
            publishedAt:     p.publishedAt?.toISOString() ?? null,
            timezone:        p.timezone,
            platformPostId:  p.platformPostId,
            platformUrl:     p.platformUrl,
            errorMessage:    p.errorMessage,
            retryCount:      p.retryCount,
            aiGenerated:     p.aiGenerated,
            createdAt:       p.createdAt.toISOString(),
            accountName:     p.socialAccount.accountName,
            accountAvatar:   p.socialAccount.avatarUrl,
          }))}
          initialJobs={jobs.map((j) => ({
            id:              j.id,
            platform:        j.platform as any,
            status:          j.status   as string,
            attemptNumber:   j.attemptNumber,
            startedAt:       j.startedAt?.toISOString()   ?? null,
            completedAt:     j.completedAt?.toISOString() ?? null,
            errorMessage:    j.errorMessage,
            createdAt:       j.createdAt.toISOString(),
          }))}
          stats={stats}
        />
      </div>
    </div>
  );
}
