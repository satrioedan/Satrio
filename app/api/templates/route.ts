import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  type: z.enum(["CAPTION", "THUMBNAIL", "POST", "SEO", "VIDEO_SCRIPT"]),
  category: z.string().max(50).optional(),
  content: z.object({
    body: z.string().min(1),
    preview: z.string().optional(),
  }),
  variables: z.array(z.object({
    name: z.string(),
    label: z.string(),
    defaultValue: z.string(),
    type: z.enum(["text", "textarea", "select", "number"]),
    options: z.array(z.string()).optional(),
  })).optional().default([]),
  isPublic: z.boolean().default(false),
});

export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const category = searchParams.get("category");
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = parseInt(searchParams.get("limit") ?? "50");

  const where = {
    userId: user.id,
    ...(type && type !== "ALL" && { type: type as any }),
    ...(category && { category }),
  };

  const [templates, total] = await Promise.all([
    prisma.template.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.template.count({ where }),
  ]);

  return NextResponse.json({ templates, total, page, limit });
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
  }

  const template = await prisma.template.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      type: parsed.data.type,
      category: parsed.data.category ?? null,
      content: parsed.data.content,
      variables: parsed.data.variables,
      isPublic: parsed.data.isPublic,
    },
  });

  return NextResponse.json({ template }, { status: 201 });
}
