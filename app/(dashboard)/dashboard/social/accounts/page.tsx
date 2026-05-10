import { Header }        from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }         from "@/lib/prisma";
import { SocialAccountsClient } from "./social-accounts-client";

export const dynamic = "force-dynamic";

export default async function SocialAccountsPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const accounts = await prisma.socialAccount.findMany({
    where:   { userId: user.id },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div>
      <Header
        title="Social Accounts"
        description="Connect your YouTube channels and Facebook pages"
      />
      <div className="p-6">
        <SocialAccountsClient
          initialAccounts={accounts.map((a) => ({
            ...a,
            metadata:       a.metadata as Record<string, unknown> | null,
            tokenExpiresAt: a.tokenExpiresAt?.toISOString() ?? null,
            createdAt:      a.createdAt.toISOString(),
            updatedAt:      undefined,
          }))}
        />
      </div>
    </div>
  );
}
