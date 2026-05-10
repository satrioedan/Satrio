import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createSchema = z.object({
  title: z.string().min(1).max(200).default("New Chat"),
  provider: z.enum(["OPENAI", "ANTHROPIC", "GOOGLE", "XAI", "HIGGSFIELD"]),
  model: z.string().min(1),
});

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const sessions = await prisma.chatSession.findMany({
    where: { userId: user.id, isActive: true },
    orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        take: 1,
      },
      _count: { select: { messages: true } },
    },
  });

  return NextResponse.json({ sessions });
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

  const session = await prisma.chatSession.create({
    data: {
      userId: user.id,
      title: parsed.data.title,
      provider: parsed.data.provider,
      model: parsed.data.model,
    },
    include: { messages: true },
  });

  return NextResponse.json({ session }, { status: 201 });
}
