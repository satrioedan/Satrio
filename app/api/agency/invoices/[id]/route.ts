import { NextResponse }  from "next/server";
import { getAgencyContext } from "@/lib/agency/context";
import { prisma }           from "@/lib/prisma";

type P = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: P) {
  const ctx    = await getAgencyContext();
  const { id } = await params;
  const invoice = await prisma.invoice.findFirst({
    where:   { id, agencyId: ctx.agencyId },
    include: { items: true, client: true },
  });
  if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ invoice });
}

export async function PATCH(req: Request, { params }: P) {
  const ctx    = await getAgencyContext();
  const { id } = await params;
  const body   = await req.json();

  const invoice = await prisma.invoice.findFirst({ where: { id, agencyId: ctx.agencyId } });
  if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const now    = new Date();
  const update: any = {};

  // Handle status transitions
  if (body.action === "issue") {
    update.status    = "ISSUED";
    update.issueDate = now;
  } else if (body.action === "mark_paid") {
    update.status     = "PAID";
    update.paidAt     = now;
    update.paidMethod = body.paidMethod ?? "manual";
    // Update agency total revenue
    await prisma.agency.update({
      where: { id: ctx.agencyId },
      data:  { totalRevenue: { increment: invoice.total } },
    });
  } else if (body.action === "cancel") {
    update.status = "CANCELLED";
  } else {
    if (body.notes     !== undefined) update.notes     = body.notes;
    if (body.dueDate   !== undefined) update.dueDate   = new Date(body.dueDate);
    if (body.paymentUrl !== undefined) update.paymentUrl = body.paymentUrl;
  }

  const updated = await prisma.invoice.update({ where: { id }, data: update, include: { items: true } });
  return NextResponse.json({ invoice: updated });
}

export async function DELETE(_: Request, { params }: P) {
  const ctx    = await getAgencyContext();
  const { id } = await params;

  const invoice = await prisma.invoice.findFirst({ where: { id, agencyId: ctx.agencyId } });
  if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (invoice.status === "PAID") return NextResponse.json({ error: "Cannot delete a paid invoice" }, { status: 400 });

  await prisma.invoice.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
