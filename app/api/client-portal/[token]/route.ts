/**
 * Client Portal magic-link access
 * GET /api/client-portal/:token  – returns client data from portal token
 */
import { NextResponse } from "next/server";
import { prisma }       from "@/lib/prisma";

type P = { params: Promise<{ token: string }> };

export async function GET(_: Request, { params }: P) {
  const { token } = await params;

  const client = await prisma.client.findUnique({
    where:   { portalToken: token },
    include: {
      agency: {
        select: { id: true, name: true, logoUrl: true },
        include: { whiteLabelConfig: true } as any,
      },
      projects: {
        where:   { status: { in: ["ACTIVE","ON_HOLD"] } },
        orderBy: { createdAt: "desc" },
        take:    10,
      },
      approvals: {
        where:   { status: { notIn: ["PUBLISHED"] } },
        orderBy: { createdAt: "desc" },
        take:    20,
        include: { comments: { orderBy: { createdAt: "asc" } } },
      },
      invoices: {
        where:   { status: { notIn: ["CANCELLED"] } },
        orderBy: { createdAt: "desc" },
        take:    10,
        include: { items: true },
      },
      contentRequests: {
        orderBy: { createdAt: "desc" },
        take:    10,
      },
    },
  });

  if (!client || !client.portalEnabled) {
    return NextResponse.json({ error: "Invalid or expired portal link" }, { status: 404 });
  }

  // Update last login
  await prisma.client.update({
    where: { id: client.id },
    data:  { lastPortalLogin: new Date() },
  });

  // Strip sensitive data
  const { portalToken: _, ...safe } = client;
  return NextResponse.json({ client: safe });
}
