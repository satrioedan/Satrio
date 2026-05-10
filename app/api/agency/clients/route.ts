import { NextResponse } from "next/server";
import { getAgencyContext } from "@/lib/agency/context";
import { assertPermission } from "@/lib/agency/permissions";
import { prisma }           from "@/lib/prisma";
import { z }                from "zod";
import { nanoid }           from "nanoid";

const createSchema = z.object({
  name:            z.string().min(1).max(100),
  email:           z.string().email(),
  company:         z.string().optional(),
  logoUrl:         z.string().url().optional(),
  phone:           z.string().optional(),
  timezone:        z.string().default("UTC"),
  currency:        z.string().default("USD"),
  monthlyRetainer: z.number().min(0).optional(),
  notes:           z.string().optional(),
  tags:            z.array(z.string()).default([]),
});

export async function GET(req: Request) {
  const ctx    = await getAgencyContext();
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const q      = searchParams.get("q");
  const page   = parseInt(searchParams.get("page") ?? "1");
  const limit  = parseInt(searchParams.get("limit") ?? "20");

  const where = {
    agencyId: ctx.agencyId,
    ...(status && { status: status as any }),
    ...(q && {
      OR: [
        { name:    { contains: q, mode: "insensitive" as const } },
        { email:   { contains: q, mode: "insensitive" as const } },
        { company: { contains: q, mode: "insensitive" as const } },
      ],
    }),
  };

  const [clients, total] = await Promise.all([
    prisma.client.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip:    (page - 1) * limit,
      take:    limit,
      include: {
        _count: {
          select: { projects: true, approvals: true, invoices: true },
        },
      },
    }),
    prisma.client.count({ where }),
  ]);

  return NextResponse.json({ clients, total, page, limit });
}

export async function POST(req: Request) {
  const ctx    = await getAgencyContext();
  assertPermission(ctx.role, "client:create");
  const body   = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  // Generate portal token
  const portalToken = nanoid(32);

  const client = await prisma.client.create({
    data: {
      agencyId: ctx.agencyId,
      ...parsed.data,
      portalToken,
    },
  });

  // Increment agency client count
  await prisma.agency.update({
    where: { id: ctx.agencyId },
    data:  { totalClients: { increment: 1 }, activeClients: { increment: 1 } },
  });

  return NextResponse.json({ client }, { status: 201 });
}
