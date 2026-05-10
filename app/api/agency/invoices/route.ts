import { NextResponse } from "next/server";
import { getAgencyContext }   from "@/lib/agency/context";
import { assertPermission }   from "@/lib/agency/permissions";
import { prisma }             from "@/lib/prisma";
import { generateInvoiceNumber } from "@/lib/agency/invoice-generator";
import { z } from "zod";

const itemSchema = z.object({
  description: z.string().min(1),
  quantity:    z.number().min(0.01),
  unitPrice:   z.number().min(0),
});

const createSchema = z.object({
  clientId:          z.string(),
  dueDate:           z.string().datetime(),
  currency:          z.string().default("USD"),
  items:             z.array(itemSchema).min(1),
  taxRate:           z.number().min(0).max(100).default(0),
  discount:          z.number().min(0).default(0),
  notes:             z.string().optional(),
  termsAndConditions:z.string().optional(),
});

export async function GET(req: Request) {
  const ctx    = await getAgencyContext();
  assertPermission(ctx.role, "invoice:view");

  const { searchParams } = new URL(req.url);
  const status   = searchParams.get("status");
  const clientId = searchParams.get("clientId");
  const page     = parseInt(searchParams.get("page") ?? "1");
  const limit    = parseInt(searchParams.get("limit") ?? "20");

  const where = {
    agencyId: ctx.agencyId,
    ...(status   && { status:   status   as any }),
    ...(clientId && { clientId }),
  };

  const [invoices, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip:    (page - 1) * limit,
      take:    limit,
      include: {
        client: { select: { id: true, name: true, email: true, company: true, logoUrl: true } },
        items:  true,
      },
    }),
    prisma.invoice.count({ where }),
  ]);

  // Summary stats
  const stats = await prisma.invoice.groupBy({
    by:    ["status"],
    where: { agencyId: ctx.agencyId },
    _sum:  { total: true },
    _count:true,
  });

  return NextResponse.json({ invoices, total, page, limit, stats });
}

export async function POST(req: Request) {
  const ctx    = await getAgencyContext();
  assertPermission(ctx.role, "invoice:create");
  const body   = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const d = parsed.data;

  // Verify client
  const client = await prisma.client.findFirst({ where: { id: d.clientId, agencyId: ctx.agencyId } });
  if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

  // Calculate totals
  const subtotal   = d.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  const taxAmount  = subtotal * (d.taxRate / 100);
  const total      = subtotal + taxAmount - d.discount;
  const invoiceNumber = await generateInvoiceNumber(ctx.agencyId);

  const invoice = await prisma.invoice.create({
    data: {
      agencyId:           ctx.agencyId,
      clientId:           d.clientId,
      invoiceNumber,
      status:             "DRAFT",
      dueDate:            new Date(d.dueDate),
      currency:           d.currency,
      subtotal,
      taxRate:            d.taxRate,
      taxAmount,
      discount:           d.discount,
      total,
      notes:              d.notes,
      termsAndConditions: d.termsAndConditions,
      items: {
        create: d.items.map((i) => ({
          description: i.description,
          quantity:    i.quantity,
          unitPrice:   i.unitPrice,
          total:       i.quantity * i.unitPrice,
        })),
      },
    },
    include: { items: true, client: { select: { id: true, name: true, email: true } } },
  });

  return NextResponse.json({ invoice }, { status: 201 });
}
