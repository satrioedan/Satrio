import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = parseInt(searchParams.get("limit") ?? "20");

  const [thumbnails, total] = await Promise.all([
    prisma.thumbnail.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.thumbnail.count({ where: { userId: user.id } }),
  ]);

  return NextResponse.json({ thumbnails, total, page, limit });
}

export async function DELETE(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  const thumbnail = await prisma.thumbnail.findFirst({ where: { id, userId: user.id } });
  if (!thumbnail) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.thumbnail.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

export async function PATCH(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const body = await req.json();
  const { id, selectedUrl, editedUrl } = body;

  const thumbnail = await prisma.thumbnail.findFirst({ where: { id, userId: user.id } });
  if (!thumbnail) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.thumbnail.update({
    where: { id },
    data: {
      ...(selectedUrl !== undefined && { selectedUrl }),
      ...(editedUrl !== undefined && { editedUrl }),
    },
  });

  return NextResponse.json({ thumbnail: updated });
}
