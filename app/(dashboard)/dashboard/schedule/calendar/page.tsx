import { Header }         from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { CalendarViewClient } from "./calendar-client";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const accounts = await prisma.socialAccount.findMany({
    where:   { userId: user.id, isActive: true },
    orderBy: { createdAt: "asc" },
    select: {
      id:                true,
      platform:          true,
      accountName:       true,
      accountHandle:     true,
      avatarUrl:         true,
      platformAccountId: true,
    },
  });

  const stats = {
    scheduled: await prisma.scheduledPost.count({ where: { userId: user.id, status: "SCHEDULED" } }),
    published:  await prisma.scheduledPost.count({ where: { userId: user.id, status: "PUBLISHED" } }),
    failed:     await prisma.scheduledPost.count({ where: { userId: user.id, status: "FAILED" } }),
    total:      await prisma.scheduledPost.count({ where: { userId: user.id } }),
  };

  return (
    <div className="flex flex-col h-full">
      <Header
        title="Content Calendar"
        description="Visual scheduling across YouTube, Facebook, Instagram, TikTok & Twitter"
      />
      <div className="flex-1 p-6 overflow-hidden">
        <CalendarViewClient
          accounts={accounts.map((a) => ({
            ...a,
            platform: a.platform as any,
            accountHandle: a.accountHandle,
            avatarUrl: a.avatarUrl,
          }))}
          stats={stats}
        />
      </div>
    </div>
  );
}
