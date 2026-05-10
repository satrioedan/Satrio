import { NextResponse } from "next/server";
import { requireUser }  from "@/lib/auth";
import { prisma }       from "@/lib/prisma";

export async function GET() {
  const user     = await requireUser();
  const accounts = await prisma.socialAccount.findMany({
    where:   { userId: user.id },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ accounts });
}

export async function DELETE(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const id   = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const acc = await prisma.socialAccount.findFirst({ where: { id, userId: user.id } });
  if (!acc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.socialAccount.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

export async function PATCH(req: Request) {
  const user = await requireUser();
  const body = await req.json();
  const { id, isActive } = body;

  const acc = await prisma.socialAccount.findFirst({ where: { id, userId: user.id } });
  if (!acc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.socialAccount.update({
    where: { id },
    data:  { isActive },
  });
  return NextResponse.json({ account: updated });
}
