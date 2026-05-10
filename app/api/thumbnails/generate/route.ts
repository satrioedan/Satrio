import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { estimateCost } from "@/lib/ai-providers";
import { z } from "zod";

const schema = z.object({
  title: z.string().min(1).max(200),
  prompt: z.string().min(5).max(1000),
  style: z.enum(["YOUTUBE", "INSTAGRAM", "TIKTOK", "TWITTER", "BLOG", "CUSTOM"]).default("YOUTUBE"),
  width: z.number().int().default(1280),
  height: z.number().int().default(720),
  count: z.number().int().min(1).max(6).default(6),
});

// Style-specific dimensions
const STYLE_DIMENSIONS: Record<string, { width: number; height: number }> = {
  YOUTUBE: { width: 1280, height: 720 },
  INSTAGRAM: { width: 1080, height: 1080 },
  TIKTOK: { width: 1080, height: 1920 },
  TWITTER: { width: 1200, height: 675 },
  BLOG: { width: 1200, height: 630 },
  CUSTOM: { width: 1280, height: 720 },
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

  const { title, prompt, style, count } = parsed.data;
  const dimensions = STYLE_DIMENSIONS[style] ?? STYLE_DIMENSIONS.YOUTUBE;

  // Get OpenAI API key (DALL-E for thumbnails)
  const apiKeyRecord = await prisma.apiKey.findFirst({
    where: { userId: user.id, provider: "OPENAI", isActive: true },
  });
  if (!apiKeyRecord) {
    return NextResponse.json(
      { error: "OpenAI API key required for thumbnail generation. Add it in Settings > API Keys." },
      { status: 400 }
    );
  }

  const decryptedKey = decrypt(apiKeyRecord.encryptedKey);

  // Create pending thumbnail record
  const thumbnail = await prisma.thumbnail.create({
    data: {
      userId: user.id,
      title,
      prompt,
      style,
      status: "PROCESSING",
      width: dimensions.width,
      height: dimensions.height,
    },
  });

  try {
    // Generate 6 variants using DALL-E 3
    // DALL-E 3 generates 1 image per call, so we make multiple calls
    // For cost efficiency, we use DALL-E 3 for 2 high-quality + DALL-E 2 for 4 variations
    const variants = [];
    const variantLabels = [
      "Bold & Colorful",
      "Minimal & Clean",
      "Dark & Dramatic",
      "Bright & Energetic",
      "Professional",
      "Eye-Catching",
    ];

    const stylePrompts = [
      `${prompt}, bold colors, high contrast, eye-catching thumbnail design, text-friendly layout`,
      `${prompt}, minimalist design, clean layout, modern aesthetic, plenty of negative space`,
      `${prompt}, dark moody atmosphere, dramatic lighting, cinematic feel`,
      `${prompt}, bright vibrant colors, energetic composition, dynamic angles`,
      `${prompt}, professional look, corporate style, polished and refined`,
      `${prompt}, maximum visual impact, attention-grabbing, viral thumbnail style`,
    ];

    const generateCount = Math.min(count, 6);
    let totalCost = 0;

    for (let i = 0; i < generateCount; i++) {
      try {
        const sizeParam = dimensions.width > dimensions.height
          ? "1792x1024"
          : dimensions.width === dimensions.height
            ? "1024x1024"
            : "1024x1792";

        const response = await fetch("https://api.openai.com/v1/images/generations", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${decryptedKey}`,
          },
          body: JSON.stringify({
            model: "dall-e-3",
            prompt: `Create a ${style.toLowerCase()} thumbnail: ${stylePrompts[i]}. Size: ${dimensions.width}x${dimensions.height}. No text overlay.`,
            n: 1,
            size: sizeParam,
            quality: i < 2 ? "hd" : "standard",
            response_format: "url",
          }),
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          throw new Error(err.error?.message ?? `DALL-E API error: ${response.status}`);
        }

        const data = await response.json();
        const imageUrl = data.data?.[0]?.url;

        if (imageUrl) {
          variants.push({
            url: imageUrl,
            selected: i === 0,
            label: variantLabels[i],
          });
          // DALL-E 3 costs: HD = $0.080, Standard = $0.040 (1024x1024)
          totalCost += i < 2 ? 0.08 : 0.04;
        }
      } catch (variantError) {
        // Skip failed variant, continue with others
        variants.push({
          url: "",
          selected: false,
          label: `${variantLabels[i]} (failed)`,
        });
      }
    }

    const successfulVariants = variants.filter((v) => v.url);

    if (successfulVariants.length === 0) {
      await prisma.thumbnail.update({
        where: { id: thumbnail.id },
        data: { status: "FAILED", errorMsg: "All variant generations failed" },
      });
      return NextResponse.json({ error: "Failed to generate any thumbnails" }, { status: 500 });
    }

    // Update thumbnail with variants
    const updated = await prisma.thumbnail.update({
      where: { id: thumbnail.id },
      data: {
        status: "COMPLETED",
        variants: successfulVariants,
        selectedUrl: successfulVariants[0]?.url ?? null,
        costUsd: totalCost,
      },
    });

    // Track cost
    await prisma.costEntry.create({
      data: {
        userId: user.id,
        provider: "OPENAI",
        service: "thumbnail",
        model: "dall-e-3",
        costUsd: totalCost,
      },
    });

    // Update last used
    await prisma.apiKey.update({
      where: { id: apiKeyRecord.id },
      data: { lastUsedAt: new Date() },
    });

    return NextResponse.json({ thumbnail: updated }, { status: 201 });
  } catch (error) {
    await prisma.thumbnail.update({
      where: { id: thumbnail.id },
      data: { status: "FAILED", errorMsg: error instanceof Error ? error.message : "Generation failed" },
    });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Thumbnail generation failed" },
      { status: 500 }
    );
  }
}
