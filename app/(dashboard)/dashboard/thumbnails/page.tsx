import { Header } from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ThumbnailClient } from "./thumbnail-client";

export const dynamic = "force-dynamic";

export default async function ThumbnailsPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const thumbnails = await prisma.thumbnail.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  const hasOpenAIKey = !!(await prisma.apiKey.findFirst({
    where: { userId: user.id, provider: "OPENAI", isActive: true },
  }));

  return (
    <div>
      <Header
        title="AI Thumbnail Generator"
        description="Generate 6 thumbnail variants for any topic using DALL-E 3"
      />
      <div className="p-6">
        <ThumbnailClient
          initialThumbnails={thumbnails.map((t) => ({
            ...t,
            variants: (t.variants as any[]) ?? [],
            createdAt: t.createdAt.toISOString(),
          }))}
          hasApiKey={hasOpenAIKey}
        />
      </div>
    </div>
  );
}
