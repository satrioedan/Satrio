"use client";

import { useState, useEffect } from "react";
import { toast }  from "sonner";
import { format } from "date-fns";
import {
  DollarSign, Plus, FileText, CheckCircle2, Clock,
  AlertTriangle, XCircle, Send, Loader2, Trash2,
  ExternalLink, Download, Copy,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Input }    from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label }    from "@/components/ui/label";
import { Badge }    from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useAgencyStore, type Invoice } from "@/store/agency-store";
import { formatCurrency } from "@/lib/agency/invoice-generator";

const STATUS_CFG: Record<string, { label: string; variant: any; icon: React.ElementType; color: string }> = {
  DRAFT:     { label: "Draft",     variant: "outline",    icon: FileText,    color: "text-muted-foreground" },
  ISSUED:    { label: "Issued",    variant: "processing", icon: Clock,       color: "text-blue-400"         },
  PAID:      { label: "Paid",      variant: "success",    icon: CheckCircle2,color: "text-green-400"        },
  OVERDUE:   { label: "Overdue",   variant: "error",      icon: AlertTriangle,color:"text-red-400"          },
  CANCELLED: { label: "Cancelled", variant: "outline",    icon: XCircle,     color: "text-slate-400"        },
};

interface InvoiceItem { description: string; quantity: number; unitPrice: number }

interface Props {
  agencyId:        string;
  clients:         { id: string; name: string; currency: string }[];
  initialInvoices: Invoice[];
  summary:         { totalPaid: number; totalPending: number; totalOverdue: number };
}

export function InvoicesClient({ agencyId, clients, initialInvoices, summary }: Props) {
  const { invoices, setInvoices, addInvoice, updateInvoice, removeInvoice } = useAgencyStore();
  const [createOpen, setCreateOpen] = useState(false);
  const [detailInv,  setDetailInv]  = useState<Invoice | null>(null);
  const [loading,    setLoading]    = useState(false);
  const [actioning,  setActioning]  = useState<string | null>(null);

  // Create form
  const [clientId,  setClientId]   = useState(clients[0]?.id ?? "");
  const [dueDate,   setDueDate]    = useState("");
  const [currency,  setCurrency]   = useState("USD");
  const [taxRate,   setTaxRate]    = useState("0");
  const [discount,  setDiscount]   = useState("0");
  const [notes,     setNotes]      = useState("");
  const [items,     setItems]      = useState<InvoiceItem[]>([{ description: "", quantity: 1, unitPrice: 0 }]);

  useEffect(() => { setInvoices(initialInvoices); }, []); // eslint-disable-line

  const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const tax      = subtotal * (parseFloat(taxRate) / 100);
  const total    = subtotal + tax - parseFloat(discount || "0");

  function addItem() { setItems([...items, { description: "", quantity: 1, unitPrice: 0 }]); }
  function removeItem(i: number) { setItems(items.filter((_, idx) => idx !== i)); }
  function updateItem(i: number, key: keyof InvoiceItem, val: string) {
    setItems(items.map((it, idx) => idx === i ? { ...it, [key]: key === "description" ? val : parseFloat(val) || 0 } : it));
  }

  async function handleCreate() {
    if (!dueDate) { toast.error("Due date required"); return; }
    if (!items.every((i) => i.description.trim())) { toast.error("All items need a description"); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/agency/invoices", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ clientId, dueDate, currency, taxRate: parseFloat(taxRate), discount: parseFloat(discount || "0"), notes: notes || undefined, items }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      addInvoice(data.invoice);
      setCreateOpen(false);
      toast.success(`Invoice ${data.invoice.invoiceNumber} created!`);
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  async function handleAction(id: string, action: string, extra?: Record<string,string>) {
    setActioning(id + action);
    try {
      const res  = await fetch(`/api/agency/invoices/${id}`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      updateInvoice(id, data.invoice);
      setDetailInv((prev) => prev?.id === id ? { ...prev, ...data.invoice } : prev);
      toast.success(action === "issue" ? "Invoice issued!" : action === "mark_paid" ? "Marked as paid!" : "Updated");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setActioning(null); }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this invoice?")) return;
    try {
      await fetch(`/api/agency/invoices/${id}`, { method: "DELETE" });
      removeInvoice(id);
      if (detailInv?.id === id) setDetailInv(null);
      toast.success("Deleted");
    } catch { toast.error("Failed to delete"); }
  }

  const summaryCards = [
    { label: "Total Paid",    value: formatCurrency(summary.totalPaid),    icon: CheckCircle2, color: "text-green-400",  bg: "bg-green-500/10"  },
    { label: "Pending",       value: formatCurrency(summary.totalPending), icon: Clock,        color: "text-blue-400",   bg: "bg-blue-500/10"   },
    { label: "Overdue",       value: formatCurrency(summary.totalOverdue), icon: AlertTriangle,color: "text-red-400",    bg: "bg-red-500/10"    },
    { label: "Total Invoices",value: invoices.length,                      icon: FileText,     color: "text-violet-400", bg: "bg-violet-500/10" },
  ];

  const sel = detailInv ? (invoices.find((i) => i.id === detailInv.id) ?? detailInv) : null;

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center", s.bg)}>
                  <Icon className={cn("w-4 h-4", s.color)} />
                </div>
                <div>
                  <p className="text-lg font-bold">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Button className="bg-gradient-nexus border-0 text-white hover:opacity-90" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4 mr-1.5" />Create Invoice
        </Button>
      </div>

      {/* Invoice list */}
      <div className="rounded-xl border border-border overflow-hidden">
        {invoices.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-12">No invoices yet</p>
        ) : (
          <div className="divide-y divide-border">
            {invoices.map((inv) => {
              const cfg    = STATUS_CFG[inv.status] ?? STATUS_CFG.DRAFT;
              const Icon   = cfg.icon;
              const isSelected = sel?.id === inv.id;
              return (
                <div
                  key={inv.id}
                  onClick={() => setDetailInv(inv)}
                  className={cn(
                    "flex items-center gap-4 px-5 py-3.5 cursor-pointer transition-colors",
                    isSelected ? "bg-primary/5" : "hover:bg-muted/20"
                  )}
                >
                  <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    <Icon className={cn("w-4 h-4", cfg.color)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold">{inv.invoiceNumber}</p>
                      <Badge variant={cfg.variant} className="text-[10px]">{cfg.label}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {inv.client?.name} · Due {format(new Date(inv.dueDate), "MMM d, yyyy")}
                    </p>
                  </div>
                  <p className="text-base font-bold shrink-0">{formatCurrency(inv.total, inv.currency)}</p>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {inv.status === "DRAFT" && (
                      <Button variant="ghost" size="sm" className="h-7 text-xs" disabled={actioning === inv.id+"issue"} onClick={() => handleAction(inv.id,"issue")}>
                        <Send className="w-3 h-3 mr-1" />Issue
                      </Button>
                    )}
                    {inv.status === "ISSUED" && (
                      <Button variant="ghost" size="sm" className="h-7 text-xs text-green-400" disabled={actioning === inv.id+"mark_paid"} onClick={() => handleAction(inv.id,"mark_paid")}>
                        <CheckCircle2 className="w-3 h-3 mr-1" />Mark Paid
                      </Button>
                    )}
                    {inv.status === "DRAFT" && (
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(inv.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Detail drawer */}
      {sel && (
        <Dialog open={!!detailInv} onOpenChange={() => setDetailInv(null)}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle>Invoice {sel.invoiceNumber}</DialogTitle>
                <Badge variant={(STATUS_CFG[sel.status] ?? STATUS_CFG.DRAFT).variant}>{STATUS_CFG[sel.status]?.label ?? sel.status}</Badge>
              </div>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><p className="text-muted-foreground text-xs">Client</p><p className="font-semibold">{sel.client?.name}</p></div>
                <div><p className="text-muted-foreground text-xs">Company</p><p>{sel.client?.company ?? "—"}</p></div>
                <div><p className="text-muted-foreground text-xs">Issue Date</p><p>{format(new Date(sel.issueDate), "MMM d, yyyy")}</p></div>
                <div><p className="text-muted-foreground text-xs">Due Date</p><p className={sel.status === "OVERDUE" ? "text-red-400 font-semibold" : ""}>{format(new Date(sel.dueDate), "MMM d, yyyy")}</p></div>
              </div>

              {/* Line items */}
              <div className="rounded-xl border border-border overflow-hidden">
                <div className="grid grid-cols-12 text-[10px] font-semibold text-muted-foreground uppercase px-4 py-2 bg-muted/30">
                  <span className="col-span-6">Description</span>
                  <span className="col-span-2 text-right">Qty</span>
                  <span className="col-span-2 text-right">Unit Price</span>
                  <span className="col-span-2 text-right">Total</span>
                </div>
                {(sel.items ?? []).map((item, i) => (
                  <div key={i} className="grid grid-cols-12 text-sm px-4 py-3 border-t border-border">
                    <span className="col-span-6">{item.description}</span>
                    <span className="col-span-2 text-right text-muted-foreground">{item.quantity}</span>
                    <span className="col-span-2 text-right text-muted-foreground">{formatCurrency(item.unitPrice, sel.currency)}</span>
                    <span className="col-span-2 text-right font-medium">{formatCurrency(item.total, sel.currency)}</span>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{formatCurrency(sel.subtotal, sel.currency)}</span></div>
                {sel.taxRate > 0 && <div className="flex justify-between text-muted-foreground"><span>Tax ({sel.taxRate}%)</span><span>{formatCurrency(sel.taxAmount, sel.currency)}</span></div>}
                {sel.discount > 0 && <div className="flex justify-between text-muted-foreground"><span>Discount</span><span>-{formatCurrency(sel.discount, sel.currency)}</span></div>}
                <div className="flex justify-between font-bold text-base border-t border-border pt-2">
                  <span>Total</span><span>{formatCurrency(sel.total, sel.currency)}</span>
                </div>
              </div>

              {sel.notes && <div className="p-3 rounded-xl bg-muted/50 text-sm"><p className="text-xs text-muted-foreground mb-1">Notes</p>{sel.notes}</div>}

              {/* Payment URL */}
              {sel.paymentUrl && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-green-500/10 border border-green-500/20">
                  <ExternalLink className="w-4 h-4 text-green-400" />
                  <a href={sel.paymentUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-green-400 hover:underline truncate">{sel.paymentUrl}</a>
                  <Button variant="ghost" size="icon" className="h-6 w-6 ml-auto" onClick={() => { navigator.clipboard.writeText(sel.paymentUrl!); toast.success("Copied!"); }}>
                    <Copy className="w-3 h-3" />
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Create Invoice</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 col-span-2"><Label>Client *</Label>
                <Select value={clientId} onValueChange={(v) => { setClientId(v); const c = clients.find((cl) => cl.id === v); if (c) setCurrency(c.currency); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Due Date *</Label><Input type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Currency</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["USD","EUR","GBP","IDR","SGD"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            {/* Line items */}
            <div className="space-y-2">
              <Label>Line Items</Label>
              {items.map((item, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-start">
                  <div className="col-span-6"><Input placeholder="Description" value={item.description} onChange={(e) => updateItem(i,"description",e.target.value)} className="text-sm h-8" /></div>
                  <div className="col-span-2"><Input type="number" placeholder="Qty" min="0.01" step="0.01" value={item.quantity} onChange={(e) => updateItem(i,"quantity",e.target.value)} className="text-sm h-8" /></div>
                  <div className="col-span-3"><Input type="number" placeholder="Price" min="0" value={item.unitPrice} onChange={(e) => updateItem(i,"unitPrice",e.target.value)} className="text-sm h-8" /></div>
                  <Button variant="ghost" size="icon" className="col-span-1 h-8 w-8 text-destructive" onClick={() => removeItem(i)} disabled={items.length === 1}><Trash2 className="w-3 h-3" /></Button>
                </div>
              ))}
              <Button variant="outline" size="sm" className="w-full" onClick={addItem}><Plus className="w-3.5 h-3.5 mr-1" />Add Item</Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Tax Rate (%)</Label><Input type="number" min="0" max="100" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Discount ({currency})</Label><Input type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} /></div>
            </div>

            <div className="p-3 rounded-xl bg-muted/50 space-y-1 text-sm">
              <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{formatCurrency(subtotal, currency)}</span></div>
              <div className="flex justify-between font-bold"><span>Total</span><span>{formatCurrency(total, currency)}</span></div>
            </div>

            <div className="space-y-1.5"><Label>Notes</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={loading} className="bg-gradient-nexus border-0 text-white hover:opacity-90">
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Create Invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
