/**
 * Invoice number generator + PDF-ready data builder
 */

import { prisma } from "@/lib/prisma";

export async function generateInvoiceNumber(agencyId: string): Promise<string> {
  const year = new Date().getFullYear();
  const month = String(new Date().getMonth() + 1).padStart(2, "0");

  // Count invoices this month for sequential numbering
  const count = await prisma.invoice.count({
    where: {
      agencyId,
      createdAt: {
        gte: new Date(`${year}-${month}-01`),
      },
    },
  });

  const seq = String(count + 1).padStart(3, "0");
  return `INV-${year}${month}-${seq}`;
}

export interface InvoicePdfData {
  invoiceNumber: string;
  issueDate:     string;
  dueDate:       string;
  agencyName:    string;
  agencyLogo?:   string;
  agencyEmail?:  string;
  clientName:    string;
  clientEmail:   string;
  clientCompany?: string;
  items:         { description: string; quantity: number; unitPrice: number; total: number }[];
  subtotal:      number;
  taxRate:       number;
  taxAmount:     number;
  discount:      number;
  total:         number;
  currency:      string;
  notes?:        string;
  terms?:        string;
}

export function buildInvoicePdfData(
  invoice: any,
  agency: any,
  client: any
): InvoicePdfData {
  return {
    invoiceNumber: invoice.invoiceNumber,
    issueDate:     new Date(invoice.issueDate).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
    dueDate:       new Date(invoice.dueDate).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
    agencyName:    agency.name,
    agencyLogo:    agency.logoUrl ?? undefined,
    agencyEmail:   agency.billingEmail ?? undefined,
    clientName:    client.name,
    clientEmail:   client.email,
    clientCompany: client.company ?? undefined,
    items:         invoice.items.map((item: any) => ({
      description: item.description,
      quantity:    item.quantity,
      unitPrice:   item.unitPrice,
      total:       item.total,
    })),
    subtotal:  invoice.subtotal,
    taxRate:   invoice.taxRate,
    taxAmount: invoice.taxAmount,
    discount:  invoice.discount,
    total:     invoice.total,
    currency:  invoice.currency,
    notes:     invoice.notes ?? undefined,
    terms:     invoice.termsAndConditions ?? undefined,
  };
}

export function formatCurrency(amount: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style:    "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}
