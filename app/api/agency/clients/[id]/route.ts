import { NextResponse }  from "next/server";
import { getAgencyContext } from "@/lib/agency/context";
import { assertPermission } from "@/lib/agency/permissions";
import { prisma }           from "@/lib/prisma";

type P = { params: Promise<{ id: string }> };

async function verifyClient(clientId: string, agencyId: string) {
  const client = await prisma.client.findFirst({ where: { id: clientId, agencyId } });
  if (!client) throw new Error("Client not found");
  return client;
}

export async function GET(_: Request, { params }: P) {
  const ctx      = await getAgencyContext();
  const { id }   = await params;
  await verifyClient(id, ctx.agencyId);

  const client = await prisma.client.findUnique({
    where:   { id },
    include: {
      projects:    { orderBy: { createdAt: "desc" }, take: 5 },
      approvals:   { orderBy: { createdAt: "desc" }, take: 5 },
      invoices:    { orderBy: { createdAt: "desc" }, take: 5 },
      contentRequests: { where: { status: "OPEN" }, take: 10 },
    },
  });

  return NextResponse.json({ client });
}

export async function PATCH(req: Request, { params }: P) {
  const ctx    = await getAgencyContext();
  assertPermission(ctx.role, "client:update");
  const { id } = await params;
  await verifyClient(id, ctx.agencyId);

  const body    = await req.json();
  const updated = await prisma.client.update({
    where: { id },
    data:  {
      name:            body.name            ?? undefined,
      email:           body.email           ?? undefined,
      company:         body.company         ?? undefined,
      logoUrl:         body.logoUrl         ?? undefined,
      phone:           body.phone           ?? undefined,
      timezone:        body.timezone        ?? undefined,
      currency:        body.currency        ?? undefined,
      monthlyRetainer: body.monthlyRetainer ?? undefined,
      notes:           body.notes           ?? undefined,
      tags:            body.tags            ?? undefined,
      status:          body.status          ?? undefined,
      portalEnabled:   body.portalEnabled   ?? undefined,
    },
  });

  return NextResponse.json({ client: updated });
}

export async function DELETE(_: Request, { params }: P) {
  const ctx    = await getAgencyContext();
  assertPermission(ctx.role, "client:delete");
  const { id } = await params;
  await verifyClient(id, ctx.agencyId);

  await prisma.client.delete({ where: { id } });
  await prisma.agency.update({
    where: { id: ctx.agencyId },
    data:  { totalClients: { decrement: 1 }, activeClients: { decrement: 1 } },
  });

  return NextResponse.json({ success: true });
}
