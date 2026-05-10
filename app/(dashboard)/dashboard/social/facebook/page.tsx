import { Header }         from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { FacebookClient }  from "./facebook-client";

export const dynamic = "force-dynamic";

export default async function FacebookPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const fbAccounts = await prisma.socialAccount.findMany({
    where:   { userId: user.id, platform: "FACEBOOK", isActive: true },
    orderBy: { createdAt: "asc" },
  });

  const posts = await prisma.scheduledPost.findMany({
    where:   { userId: user.id, platform: "FACEBOOK" },
    orderBy: { createdAt: "desc" },
    take:    30,
  });

  return (
    <div>
      <Header
        title="Facebook Automation"
        description="Post Feed, Reels, Stories, and Carousels to your Facebook pages"
      />
      <div className="p-6">
        <FacebookClient
          fbAccounts={fbAccounts.map((a) => ({
            id:                a.id,
            platform:          "FACEBOOK" as const,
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
            platform:        "FACEBOOK" as const,
            postType:        p.postType   as any,
            status:          p.status     as any,
            title:           p.title,
            description:     p.description,
            tags:            p.tags,
            hashtags:        p.hashtags,
            videoUrl:        p.videoUrl,
            imageUrls:       p.imageUrls,
            thumbnailUrl:    p.thumbnailUrl,
            ytCategory:      null,
            ytPrivacy:       null,
            ytIsShorts:      false,
            ytChapters:      null,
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
          }))}
        />
      </div>
    </div>
  );
}
