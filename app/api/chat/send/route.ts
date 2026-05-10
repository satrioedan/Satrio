import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { chatCompletion, estimateCost } from "@/lib/ai-providers";
import { z } from "zod";

const schema = z.object({
  sessionId: z.string(),
  content: z.string().min(1).max(32000),
});

// Map our DB provider to the API key provider
function mapProviderToApiKey(provider: string) {
  const map: Record<string, string> = {
    OPENAI: "OPENAI",
    ANTHROPIC: "ANTHROPIC",
    GOOGLE: "GOOGLE",
    XAI: "XAI",
    HIGGSFIELD: "HIGGSFIELD",
  };
  return map[provider] ?? provider;
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
  }

  const { sessionId, content } = parsed.data;

  // Get session
  const session = await prisma.chatSession.findFirst({
    where: { id: sessionId, userId: user.id },
    include: { messages: { orderBy: { createdAt: "asc" }, take: 50 } },
  });
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  // Get API key for provider
  const apiKeyProvider = mapProviderToApiKey(session.provider);
  const apiKeyRecord = await prisma.apiKey.findFirst({
    where: { userId: user.id, provider: apiKeyProvider as any, isActive: true },
  });
  if (!apiKeyRecord) {
    return NextResponse.json(
      { error: `No API key configured for ${session.provider}. Add it in Settings > API Keys.` },
      { status: 400 }
    );
  }

  const decryptedKey = decrypt(apiKeyRecord.encryptedKey);

  // Save user message
  const userMessage = await prisma.chatMessage.create({
    data: {
      sessionId,
      role: "USER",
      content,
      provider: session.provider,
      model: session.model,
    },
  });

  // Build message history for context
  const history = session.messages.map((m) => ({
    role: m.role.toLowerCase() as "user" | "assistant" | "system",
    content: m.content,
  }));
  history.push({ role: "user", content });

  try {
    // Call AI provider
    const result = await chatCompletion({
      provider: session.provider as any,
      model: session.model,
      messages: history,
      apiKey: decryptedKey,
    });

    // Estimate cost
    const costUsd = estimateCost(session.model, 0, result.tokensUsed);

    // Save assistant message
    const assistantMessage = await prisma.chatMessage.create({
      data: {
        sessionId,
        role: "ASSISTANT",
        content: result.content,
        provider: session.provider,
        model: result.model,
        tokensUsed: result.tokensUsed,
        costUsd,
      },
    });

    // Update session title if first message
    if (session.messages.length === 0) {
      const title = content.length > 50 ? content.substring(0, 50) + "..." : content;
      await prisma.chatSession.update({
        where: { id: sessionId },
        data: { title },
      });
    } else {
      await prisma.chatSession.update({
        where: { id: sessionId },
        data: { updatedAt: new Date() },
      });
    }

    // Track cost
    if (costUsd > 0) {
      await prisma.costEntry.create({
        data: {
          userId: user.id,
          provider: session.provider,
          service: "chat",
          model: session.model,
          tokens: result.tokensUsed,
          costUsd,
        },
      });
    }

    // Update API key last used
    await prisma.apiKey.update({
      where: { id: apiKeyRecord.id },
      data: { lastUsedAt: new Date() },
    });

    return NextResponse.json({
      userMessage,
      assistantMessage,
      tokensUsed: result.tokensUsed,
      costUsd,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Chat completion failed" },
      { status: 500 }
    );
  }
}
