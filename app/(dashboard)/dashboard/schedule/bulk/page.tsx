import { Header }         from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { BulkScheduleClient } from "./bulk-client";

export const dynamic = "force-dynamic";

export default async function BulkSchedulePage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const accounts = await prisma.socialAccount.findMany({
    where:   { userId: user.id, isActive: true },
    orderBy: { createdAt: "asc" },
  });

  const bulks = await prisma.bulkSchedule.findMany({
    where:   { userId: user.id },
    orderBy: { createdAt: "desc" },
    take:    20,
    include: {
      scheduledPosts: {
        select: { id: true, status: true, platform: true, scheduledAt: true, title: true },
        take: 20,
      },
    },
  });

  return (
    <div>
      <Header
        title="Bulk Schedule"
        description="Schedule multiple posts across platforms at once with smart spacing"
      />
      <div className="p-6">
        <BulkScheduleClient
          accounts={accounts.map((a) => ({
            id:                a.id,
            platform:          a.platform as any,
            accountName:       a.accountName,
            accountHandle:     a.accountHandle,
            avatarUrl:         a.avatarUrl,
            platformAccountId: a.platformAccountId,
          }))}
          initialBulks={bulks.map((b) => ({
            id:              b.id,
            name:            b.name,
            description:     b.description,
            status:          b.status as any,
            startAt:         b.startAt?.toISOString() ?? null,
            intervalMinutes: b.intervalMinutes,
            timezone:        b.timezone,
            platforms:       b.platforms,
            crossPost:       b.crossPost,
            totalPosts:      b.totalPosts,
            publishedCount:  b.publishedCount,
            failedCount:     b.failedCount,
            pendingCount:    b.pendingCount,
            createdAt:       b.createdAt.toISOString(),
          }))}
        />
      </div>
    </div>
  );
}
