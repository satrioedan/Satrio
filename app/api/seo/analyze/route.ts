import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { chatCompletion, estimateCost } from "@/lib/ai-providers";
import { z } from "zod";

const schema = z.object({
  inputText: z.string().min(3).max(2000),
  platform: z.enum(["youtube", "instagram", "tiktok", "blog", "twitter"]).default("youtube"),
  provider: z.enum(["OPENAI", "ANTHROPIC", "GOOGLE", "XAI"]).default("OPENAI"),
});

const PLATFORM_CONTEXT: Record<string, string> = {
  youtube: "YouTube video (titles should be under 70 chars, use power words, emotional triggers)",
  instagram: "Instagram post (captions up to 2200 chars, hashtags are crucial, use emojis sparingly)",
  tiktok: "TikTok video (short punchy titles, trending hashtags, Gen-Z appeal)",
  blog: "Blog article (SEO-optimized for Google, 50-60 char titles, meta descriptions 150-160 chars)",
  twitter: "Twitter/X post (280 char limit, concise, engaging hooks)",
};

const MODEL_MAP: Record<string, string> = {
  OPENAI: "gpt-4o-mini",
  ANTHROPIC: "claude-3-5-haiku-20241022",
  GOOGLE: "gemini-2.0-flash",
  XAI: "grok-2-mini",
};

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

  const { inputText, platform, provider } = parsed.data;

  // Get API key
  const apiKeyRecord = await prisma.apiKey.findFirst({
    where: { userId: user.id, provider, isActive: true },
  });
  if (!apiKeyRecord) {
    return NextResponse.json(
      { error: `No ${provider} API key configured. Add it in Settings > API Keys.` },
      { status: 400 }
    );
  }

  const decryptedKey = decrypt(apiKeyRecord.encryptedKey);
  const model = MODEL_MAP[provider] ?? "gpt-4o-mini";
  const platformContext = PLATFORM_CONTEXT[platform] ?? PLATFORM_CONTEXT.youtube;

  const systemPrompt = `You are an expert SEO and content optimization specialist. You analyze content and provide actionable recommendations for maximum engagement on social media and search platforms.

You MUST respond in valid JSON format only. No markdown, no code blocks, just pure JSON.`;

  const userPrompt = `Analyze the following content/topic for ${platformContext}:

"${inputText}"

Provide a comprehensive SEO analysis in this exact JSON format:
{
  "titles": ["5 optimized title variations ranked by engagement potential"],
  "descriptions": ["3 optimized descriptions/captions for the platform"],
  "hashtags": ["15-20 relevant hashtags without the # symbol"],
  "keywords": ["10-15 target keywords for SEO"],
  "clickbaitScore": <number 0-100 rating how clickbaity the original content is>,
  "seoScore": <number 0-100 rating overall SEO quality>,
  "suggestions": ["5-7 specific actionable improvement tips"]
}

Rules:
- Titles should be platform-appropriate length
- Descriptions should match ${platform} best practices
- Include a mix of high-volume and niche hashtags
- Clickbait score: 0=boring, 50=balanced, 100=extreme clickbait
- SEO score: 0=terrible, 100=perfectly optimized
- Suggestions should be specific and actionable`;

  try {
    const result = await chatCompletion({
      provider: provider as any,
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      apiKey: decryptedKey,
      temperature: 0.7,
      maxTokens: 2000,
    });

    // Parse the JSON response
    let seoData;
    try {
      // Try to extract JSON from the response (handle potential markdown wrapping)
      const jsonMatch = result.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        seoData = JSON.parse(jsonMatch[0]);
      } else {
        seoData = JSON.parse(result.content);
      }
    } catch {
      throw new Error("Failed to parse AI response. Please try again.");
    }

    // Validate parsed data
    const titles = Array.isArray(seoData.titles) ? seoData.titles : [];
    const descriptions = Array.isArray(seoData.descriptions) ? seoData.descriptions : [];
    const hashtags = Array.isArray(seoData.hashtags) ? seoData.hashtags : [];
    const keywords = Array.isArray(seoData.keywords) ? seoData.keywords : [];
    const clickbaitScore = typeof seoData.clickbaitScore === "number" ? Math.min(100, Math.max(0, seoData.clickbaitScore)) : 50;
    const seoScore = typeof seoData.seoScore === "number" ? Math.min(100, Math.max(0, seoData.seoScore)) : 50;
    const suggestions = Array.isArray(seoData.suggestions) ? seoData.suggestions : [];

    // Estimate cost
    const costUsd = estimateCost(model, 0, result.tokensUsed);

    // Save to DB
    const analysis = await prisma.sEOAnalysis.create({
      data: {
        userId: user.id,
        inputText,
        platform,
        titles,
        descriptions,
        hashtags,
        keywords,
        clickbaitScore,
        seoScore,
        suggestions,
        costUsd,
      },
    });

    // Track cost
    if (costUsd > 0) {
      await prisma.costEntry.create({
        data: {
          userId: user.id,
          provider: provider as any,
          service: "seo",
          model,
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
      analysis: {
        id: analysis.id,
        inputText,
        platform,
        titles,
        descriptions,
        hashtags,
        keywords,
        clickbaitScore,
        seoScore,
        suggestions,
        costUsd,
        createdAt: analysis.createdAt.toISOString(),
      },
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "SEO analysis failed" },
      { status: 500 }
    );
  }
}
