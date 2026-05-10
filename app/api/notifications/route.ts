/**
 * GET    /api/notifications  – list notifications
 * PATCH  /api/notifications  – mark as read (bulk or single)
 * DELETE /api/notifications  – delete notification(s)
 */

import { NextResponse } from "next/server";
import { requireUser }  from "@/lib/auth";
import { prisma }       from "@/lib/prisma";

export async function GET(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const unreadOnly = searchParams.get("unread") === "true";
  const page       = parseInt(searchParams.get("page") ?? "1");
  const limit      = parseInt(searchParams.get("limit") ?? "30");
  const type       = searchParams.get("type");

  const where = {
    userId: user.id,
    ...(unreadOnly && { isRead: false }),
    ...(type       && { type: type as any }),
  };

  const [notifications, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip:    (page - 1) * limit,
      take:    limit,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: user.id, isRead: false } }),
  ]);

  return NextResponse.json({ notifications, total, page, limit, unreadCount });
}

export async function PATCH(req: Request) {
  const user = await requireUser();
  const body = await req.json();
  const { ids, markAllRead } = body as {
    ids?: string[];
    markAllRead?: boolean;
  };

  if (markAllRead) {
    await prisma.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data:  { isRead: true },
    });
    return NextResponse.json({ success: true, updated: "all" });
  }

  if (ids?.length) {
    await prisma.notification.updateMany({
      where: { id: { in: ids }, userId: user.id },
      data:  { isRead: true },
    });
    return NextResponse.json({ success: true, updated: ids.length });
  }

  return NextResponse.json({ error: "Provide ids or markAllRead" }, { status: 400 });
}

export async function DELETE(req: Request) {
  const user = await requireUser();
  const { searchParams } = new URL(req.url);
  const id      = searchParams.get("id");
  const clearAll = searchParams.get("all") === "true";

  if (clearAll) {
    const { count } = await prisma.notification.deleteMany({
      where: { userId: user.id, isRead: true },
    });
    return NextResponse.json({ success: true, deleted: count });
  }

  if (id) {
    const notif = await prisma.notification.findFirst({ where: { id, userId: user.id } });
    if (!notif) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await prisma.notification.delete({ where: { id } });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Provide id or ?all=true" }, { status: 400 });
}
