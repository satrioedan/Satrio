import { NextResponse } from "next/server";
import { requireUser }  from "@/lib/auth";
import { prisma }       from "@/lib/prisma";
import { z }            from "zod";

const createSchema = z.object({
  name:        z.string().min(2).max(100),
  slug:        z.string().min(2).max(50).regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers, hyphens only"),
  description: z.string().max(500).optional(),
  logoUrl:     z.string().url().optional(),
  websiteUrl:  z.string().url().optional(),
  industry:    z.string().optional(),
  billingEmail:z.string().email().optional(),
});

/* GET /api/agency – get own agency */
export async function GET() {
  const user = await requireUser();

  const agency = await prisma.agency.findUnique({
    where:   { ownerId: user.id },
    include: {
      whiteLabelConfig: true,
      members: { include: { user: { select: { id: true, name: true, email: true, imageUrl: true } } } },
      _count:  { select: { clients: true } },
    },
  });

  if (!agency) return NextResponse.json({ agency: null });
  return NextResponse.json({ agency });
}

/* POST /api/agency – create agency */
export async function POST(req: Request) {
  const user   = await requireUser();
  const body   = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  // Check slug uniqueness
  const slugExists = await prisma.agency.findUnique({ where: { slug: parsed.data.slug } });
  if (slugExists) return NextResponse.json({ error: "Slug already taken. Choose another." }, { status: 409 });

  // One agency per owner
  const existing = await prisma.agency.findUnique({ where: { ownerId: user.id } });
  if (existing) return NextResponse.json({ error: "You already own an agency." }, { status: 409 });

  const agency = await prisma.agency.create({
    data: {
      ownerId: user.id,
      ...parsed.data,
      whiteLabelConfig: {
        create: {
          brandName: parsed.data.name,
        },
      },
    },
    include: { whiteLabelConfig: true },
  });

  return NextResponse.json({ agency }, { status: 201 });
}

/* PATCH /api/agency – update agency */
export async function PATCH(req: Request) {
  const user   = await requireUser();
  const body   = await req.json();
  const agency = await prisma.agency.findUnique({ where: { ownerId: user.id } });
  if (!agency) return NextResponse.json({ error: "Agency not found" }, { status: 404 });

  const updated = await prisma.agency.update({
    where: { id: agency.id },
    data:  {
      name:         body.name         ?? undefined,
      description:  body.description  ?? undefined,
      logoUrl:      body.logoUrl      ?? undefined,
      websiteUrl:   body.websiteUrl   ?? undefined,
      industry:     body.industry     ?? undefined,
      billingEmail: body.billingEmail ?? undefined,
    },
  });
  return NextResponse.json({ agency: updated });
}
