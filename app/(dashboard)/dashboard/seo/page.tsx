import { Header } from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SEOClient } from "./seo-client";

export const dynamic = "force-dynamic";

export default async function SEOPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const analyses = await prisma.sEOAnalysis.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const apiKeys = await prisma.apiKey.findMany({
    where: { userId: user.id, isActive: true },
    select: { provider: true },
  });
  const configuredProviders = apiKeys.map((k) => k.provider);

  return (
    <div>
      <Header
        title="AI SEO Suite"
        description="Generate optimized titles, descriptions, hashtags, and get clickbait scores"
      />
      <div className="p-6">
        <SEOClient
          initialAnalyses={analyses.map((a) => ({
            id: a.id,
            inputText: a.inputText,
            platform: a.platform,
            titles: (a.titles as string[]) ?? [],
            descriptions: (a.descriptions as string[]) ?? [],
            hashtags: (a.hashtags as string[]) ?? [],
            keywords: (a.keywords as string[]) ?? [],
            clickbaitScore: a.clickbaitScore ?? 0,
            seoScore: a.seoScore ?? 0,
            suggestions: (a.suggestions as string[]) ?? [],
            costUsd: a.costUsd,
            createdAt: a.createdAt.toISOString(),
          }))}
          configuredProviders={configuredProviders}
        />
      </div>
    </div>
  );
}
