import { Header } from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ChatHubClient } from "./chat-hub-client";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const sessions = await prisma.chatSession.findMany({
    where: { userId: user.id, isActive: true },
    orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
    take: 30,
  });

  // Check which providers have API keys
  const apiKeys = await prisma.apiKey.findMany({
    where: { userId: user.id, isActive: true },
    select: { provider: true },
  });
  const configuredProviders = apiKeys.map((k) => k.provider);

  return (
    <div className="h-full flex flex-col">
      <Header
        title="Chat Hub"
        description="Unified AI chat — OpenAI, Claude, Gemini, Grok, Higgsfield"
      />
      <div className="flex-1 overflow-hidden">
        <ChatHubClient
          initialSessions={sessions.map((s) => ({
            ...s,
            createdAt: s.createdAt.toISOString(),
            updatedAt: s.updatedAt.toISOString(),
            messages: s.messages.map((m) => ({
              ...m,
              createdAt: m.createdAt.toISOString(),
              metadata: m.metadata as any,
            })),
          }))}
          configuredProviders={configuredProviders}
        />
      </div>
    </div>
  );
}
