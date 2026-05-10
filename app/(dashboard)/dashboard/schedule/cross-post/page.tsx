import { Header }         from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { CrossPostClient } from "./cross-post-client";

export const dynamic = "force-dynamic";

export default async function CrossPostPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const accounts = await prisma.socialAccount.findMany({
    where:   { userId: user.id, isActive: true },
    orderBy: { platform: "asc" },
  });

  return (
    <div>
      <Header
        title="Cross Post"
        description="Post the same content to multiple platforms simultaneously"
      />
      <div className="p-6">
        <CrossPostClient
          accounts={accounts.map((a) => ({
            id:                a.id,
            platform:          a.platform as any,
            accountName:       a.accountName,
            accountHandle:     a.accountHandle,
            avatarUrl:         a.avatarUrl,
            platformAccountId: a.platformAccountId,
          }))}
        />
      </div>
    </div>
  );
}
