import { NextResponse }           from "next/server";
import { requireUser }            from "@/lib/auth";
import { prisma }                 from "@/lib/prisma";
import { decrypt }                from "@/lib/encryption";
import { generateSmartMetadata }  from "@/lib/youtube/client";
import { z }                      from "zod";

const schema = z.object({
  topic:      z.string().min(3).max(500),
  transcript: z.string().max(5000).optional(),
  isShorts:   z.boolean().default(false),
});

export async function POST(req: Request) {
  const user   = await requireUser();
  const body   = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const apiKeyRecord = await prisma.apiKey.findFirst({
    where: { userId: user.id, provider: "OPENAI", isActive: true },
  });
  if (!apiKeyRecord)
    return NextResponse.json(
      { error: "OpenAI API key required for Smart Metadata. Add it in Settings → API Keys." },
      { status: 400 }
    );

  const openaiApiKey = decrypt(apiKeyRecord.encryptedKey);

  try {
    const result = await generateSmartMetadata({
      ...parsed.data,
      openaiApiKey,
    });
    return NextResponse.json({ metadata: result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Metadata generation failed" },
      { status: 500 }
    );
  }
}
