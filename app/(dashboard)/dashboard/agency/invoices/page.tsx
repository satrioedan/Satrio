import { Header }         from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { InvoicesClient }  from "./invoices-client";
import { formatCurrency }  from "@/lib/agency/invoice-generator";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  const user = await getOrCreateUser();
  if (!user) return null;
  const agency = await prisma.agency.findUnique({ where: { ownerId: user.id } });
  if (!agency) return <div className="p-6 text-muted-foreground">Create your agency first.</div>;

  const [invoices, clients] = await Promise.all([
    prisma.invoice.findMany({
      where:   { agencyId: agency.id },
      orderBy: { createdAt: "desc" },
      take:    50,
      include: {
        items:  true,
        client: { select: { id: true, name: true, email: true, company: true, logoUrl: true } },
      },
    }),
    prisma.client.findMany({
      where:  { agencyId: agency.id },
      select: { id: true, name: true, currency: true },
    }),
  ]);

  const totalPaid     = invoices.filter((i) => i.status === "PAID").reduce((s, i) => s + i.total, 0);
  const totalPending  = invoices.filter((i) => i.status === "ISSUED").reduce((s, i) => s + i.total, 0);
  const totalOverdue  = invoices.filter((i) => i.status === "OVERDUE").reduce((s, i) => s + i.total, 0);

  return (
    <div>
      <Header title="Invoices" description="Create, send and track client invoices" />
      <div className="p-6">
        <InvoicesClient
          agencyId={agency.id}
          clients={clients}
          initialInvoices={invoices.map((inv) => ({
            id:            inv.id,
            clientId:      inv.clientId,
            invoiceNumber: inv.invoiceNumber,
            status:        inv.status as any,
            issueDate:     inv.issueDate.toISOString(),
            dueDate:       inv.dueDate.toISOString(),
            paidAt:        inv.paidAt?.toISOString() ?? null,
            currency:      inv.currency,
            subtotal:      inv.subtotal,
            taxRate:       inv.taxRate,
            taxAmount:     inv.taxAmount,
            discount:      inv.discount,
            total:         inv.total,
            notes:         inv.notes,
            paymentUrl:    inv.paymentUrl,
            createdAt:     inv.createdAt.toISOString(),
            items:         inv.items,
            client:        inv.client as any,
          }))}
          summary={{ totalPaid, totalPending, totalOverdue }}
        />
      </div>
    </div>
  );
}
