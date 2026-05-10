import { Header } from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TemplatesClient } from "./templates-client";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const templates = await prisma.template.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  return (
    <div>
      <Header
        title="Template System"
        description="Create and manage reusable templates for captions, thumbnails, and posts"
      />
      <div className="p-6">
        <TemplatesClient
          initialTemplates={templates.map((t) => ({
            id: t.id,
            name: t.name,
            description: t.description,
            type: t.type as any,
            category: t.category,
            content: t.content as any,
            variables: (t.variables as any[]) ?? [],
            isPublic: t.isPublic,
            usageCount: t.usageCount,
            createdAt: t.createdAt.toISOString(),
            updatedAt: t.updatedAt.toISOString(),
          }))}
        />
      </div>
    </div>
  );
}
