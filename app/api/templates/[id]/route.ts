import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
  type: z.enum(["CAPTION", "THUMBNAIL", "POST", "SEO", "VIDEO_SCRIPT"]).optional(),
  category: z.string().max(50).optional().nullable(),
  content: z.object({
    body: z.string().min(1),
    preview: z.string().optional(),
  }).optional(),
  variables: z.array(z.object({
    name: z.string(),
    label: z.string(),
    defaultValue: z.string(),
    type: z.enum(["text", "textarea", "select", "number"]),
    options: z.array(z.string()).optional(),
  })).optional(),
  isPublic: z.boolean().optional(),
});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const { id } = await params;
  const template = await prisma.template.findFirst({ where: { id, userId: user.id } });
  if (!template) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ template });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const { id } = await params;
  const template = await prisma.template.findFirst({ where: { id, userId: user.id } });
  if (!template) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
  }

  const updated = await prisma.template.update({
    where: { id },
    data: {
      ...(parsed.data.name && { name: parsed.data.name }),
      ...(parsed.data.description !== undefined && { description: parsed.data.description }),
      ...(parsed.data.type && { type: parsed.data.type }),
      ...(parsed.data.category !== undefined && { category: parsed.data.category }),
      ...(parsed.data.content && { content: parsed.data.content }),
      ...(parsed.data.variables && { variables: parsed.data.variables }),
      ...(parsed.data.isPublic !== undefined && { isPublic: parsed.data.isPublic }),
    },
  });

  return NextResponse.json({ template: updated });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const { id } = await params;
  const template = await prisma.template.findFirst({ where: { id, userId: user.id } });
  if (!template) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.template.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
