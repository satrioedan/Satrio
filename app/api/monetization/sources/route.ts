import { NextResponse } from "next/server";
import { requireUser }  from "@/lib/auth";
import { prisma }       from "@/lib/prisma";
import { z }            from "zod";

const schema = z.object({
  type:        z.enum(["YOUTUBE_ADSENSE","TIKTOK_CREATOR_FUND","TIKTOK_LIVE_GIFT","INSTAGRAM_BADGE",
    "INSTAGRAM_REEL_BONUS","FACEBOOK_INSTREAM","AFFILIATE","BRAND_DEAL","SPONSORSHIP",
    "MERCHANDISE","SUBSCRIPTION","CONSULTING","OTHER"]),
  name:        z.string().min(1).max(200),
  platform:    z.string().optional(),
  accountId:   z.string().optional(),
  currency:    z.string().default("USD"),
  trackingUrl: z.string().url().optional(),
  notes:       z.string().optional(),
});

export async function GET() {
  const user = await requireUser();
  const sources = await prisma.monetizationSource.findMany({
    where:   { userId: user.id },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { entries: true } } },
  });
  return NextResponse.json({ sources });
}

export async function POST(req: Request) {
  const user   = await requireUser();
  const body   = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const source = await prisma.monetizationSource.create({
    data: { userId: user.id, ...parsed.data },
  });
  return NextResponse.json({ source }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await requireUser();
  const { id, ...data } = await req.json();
  const source = await prisma.monetizationSource.findFirst({ where: { id, userId: user.id } });
  if (!source) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.monetizationSource.update({ where: { id }, data });
  return NextResponse.json({ source: updated });
}

export async function DELETE(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const source = await prisma.monetizationSource.findFirst({ where: { id, userId: user.id } });
  if (!source) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.monetizationSource.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
