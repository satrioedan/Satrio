import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1).max(200),
  originalUrl: z.string().url(),
  shortUrl: z.string().url().optional(),
  platform: z.string().default("amazon"),
  category: z.string().optional(),
  commission: z.number().min(0).max(100).optional(),
  keywords: z.array(z.string()).default([]),
});

export async function GET(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = parseInt(searchParams.get("limit") ?? "50");

  const [links, total] = await Promise.all([
    prisma.affiliateLink.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.affiliateLink.count({ where: { userId: user.id } }),
  ]);

  return NextResponse.json({ links, total });
}

export async function POST(req: Request) {
  const user = await requireUser();
  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const link = await prisma.affiliateLink.create({
    data: { userId: user.id, ...parsed.data },
  });

  return NextResponse.json({ link }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await requireUser();
  const body = await req.json();
  const { id, ...updates } = body;
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const link = await prisma.affiliateLink.findFirst({ where: { id, userId: user.id } });
  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.affiliateLink.update({ where: { id }, data: updates });
  return NextResponse.json({ link: updated });
}

export async function DELETE(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const link = await prisma.affiliateLink.findFirst({ where: { id, userId: user.id } });
  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.affiliateLink.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
