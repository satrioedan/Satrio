import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { autoInsertAffiliateLinks, aiSmartInsert } from "@/lib/affiliate/inserter";
import { z } from "zod";

const schema = z.object({
  text: z.string().min(10).max(10000),
  platform: z.enum(["youtube", "instagram", "blog"]).default("youtube"),
  useAI: z.boolean().default(false),
  style: z.enum(["inline", "section", "both"]).default("both"),
  maxLinks: z.number().int().min(1).max(10).default(5),
});

export async function POST(req: Request) {
  const user = await requireUser();
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const d = parsed.data;

  // Fetch user's active affiliate links
  const links = await prisma.affiliateLink.findMany({
    where: { userId: user.id, isActive: true },
  });

  if (!links.length)
    return NextResponse.json({ error: "No affiliate links configured." }, { status: 400 });

  const mappedLinks = links.map((l) => ({
    id: l.id,
    name: l.name,
    originalUrl: l.originalUrl,
    shortUrl: l.shortUrl ?? undefined,
    platform: l.platform,
    category: l.category ?? undefined,
    commission: l.commission ?? undefined,
    keywords: l.keywords,
  }));

  try {
    if (d.useAI) {
      const apiKey = await prisma.apiKey.findFirst({
        where: { userId: user.id, provider: "OPENAI", isActive: true },
      });
      if (!apiKey)
        return NextResponse.json({ error: "OpenAI key required for AI insertion" }, { status: 400 });

      const result = await aiSmartInsert(d.text, mappedLinks, decrypt(apiKey.encryptedKey), d.platform);
      return NextResponse.json({ result });
    }

    const result = autoInsertAffiliateLinks(d.text, mappedLinks, {
      maxLinks: d.maxLinks,
      style: d.style,
      platform: d.platform,
    });

    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
