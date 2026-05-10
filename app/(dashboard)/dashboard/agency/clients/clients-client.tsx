"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Users, Plus, Search, MoreHorizontal, ExternalLink,
  Trash2, Edit3, CheckCircle2, Clock, AlertTriangle,
  DollarSign, FileCheck, FolderOpen, Link2, Loader2, Copy,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Input }    from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label }    from "@/components/ui/label";
import { Badge }    from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useAgencyStore, type Client } from "@/store/agency-store";

const STATUS_CFG: Record<string, { label: string; color: string; variant: any }> = {
  ACTIVE:   { label: "Active",   color: "text-green-400",  variant: "success"  },
  INACTIVE: { label: "Inactive", color: "text-slate-400",  variant: "outline"  },
  PROSPECT: { label: "Prospect", color: "text-blue-400",   variant: "secondary"},
  CHURNED:  { label: "Churned",  color: "text-red-400",    variant: "error"    },
};

interface Props { agencyId: string; initialClients: Client[] }

export function ClientsClient({ agencyId, initialClients }: Props) {
  const { clients, setClients, addClient, updateClient, removeClient } = useAgencyStore();
  const [search,     setSearch]     = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen,   setEditOpen]   = useState(false);
  const [editTarget, setEditTarget] = useState<Client | null>(null);
  const [loading,    setLoading]    = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Create form
  const [name,     setName]     = useState("");
  const [email,    setEmail]    = useState("");
  const [company,  setCompany]  = useState("");
  const [phone,    setPhone]    = useState("");
  const [retainer, setRetainer] = useState("");
  const [notes,    setNotes]    = useState("");
  const [currency, setCurrency] = useState("USD");

  useEffect(() => { setClients(initialClients); }, []); // eslint-disable-line

  const filtered = clients.filter((c) =>
    !search || c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.email.toLowerCase().includes(search.toLowerCase()) ||
    (c.company ?? "").toLowerCase().includes(search.toLowerCase())
  );

  function openCreate() {
    setName(""); setEmail(""); setCompany(""); setPhone("");
    setRetainer(""); setNotes(""); setCurrency("USD");
    setCreateOpen(true);
  }

  function openEdit(client: Client) {
    setEditTarget(client);
    setName(client.name); setEmail(client.email); setCompany(client.company ?? "");
    setPhone(client.phone ?? ""); setRetainer(client.monthlyRetainer?.toString() ?? "");
    setNotes(client.notes ?? ""); setCurrency(client.currency);
    setEditOpen(true);
  }

  async function handleCreate() {
    if (!name.trim() || !email.trim()) { toast.error("Name and email required"); return; }
    setLoading(true);
    try {
      const res  = await fetch("/api/agency/clients", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ name, email, company: company || undefined, phone: phone || undefined,
          monthlyRetainer: retainer ? parseFloat(retainer) : undefined, notes: notes || undefined, currency }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      addClient(data.client);
      setCreateOpen(false);
      toast.success("Client created!");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  async function handleEdit() {
    if (!editTarget) return;
    setLoading(true);
    try {
      const res  = await fetch(`/api/agency/clients/${editTarget.id}`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ name, email, company: company || undefined, phone: phone || undefined,
          monthlyRetainer: retainer ? parseFloat(retainer) : null, notes: notes || undefined, currency }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      updateClient(editTarget.id, data.client);
      setEditOpen(false);
      toast.success("Client updated!");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this client? All their data will be removed.")) return;
    setDeletingId(id);
    try {
      await fetch(`/api/agency/clients/${id}`, { method: "DELETE" });
      removeClient(id);
      toast.success("Client removed");
    } catch { toast.error("Failed to delete"); }
    finally { setDeletingId(null); }
  }

  function copyPortalLink(clientId: string) {
    const client = clients.find((c) => c.id === clientId);
    const url = `${window.location.origin}/portal/${clientId}`;
    navigator.clipboard.writeText(url);
    toast.success("Portal link copied!");
  }

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Toolbar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input placeholder="Search clients…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-9" />
        </div>
        <span className="text-xs text-muted-foreground">{clients.length} clients</span>
        <Button className="ml-auto bg-gradient-nexus border-0 text-white hover:opacity-90" onClick={openCreate}>
          <Plus className="w-4 h-4 mr-1.5" /> Add Client
        </Button>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <Users className="w-10 h-10 text-muted-foreground/40 mb-3" />
            <p className="font-medium">No clients yet</p>
            <p className="text-sm text-muted-foreground mt-1 mb-4">Add your first client to get started</p>
            <Button variant="outline" size="sm" onClick={openCreate}><Plus className="w-3.5 h-3.5 mr-1" />Add Client</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-xl border border-border overflow-hidden">
          <div className="divide-y divide-border">
            {filtered.map((c) => {
              const sCfg = STATUS_CFG[c.status] ?? STATUS_CFG.ACTIVE;
              return (
                <div key={c.id} className="flex items-center gap-4 px-5 py-4 hover:bg-muted/20 transition-colors group">
                  {/* Avatar */}
                  {c.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.logoUrl} alt={c.name} className="w-10 h-10 rounded-xl object-cover shrink-0" />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-blue-500/20 flex items-center justify-center shrink-0">
                      <span className="text-sm font-bold text-primary">{c.name.charAt(0).toUpperCase()}</span>
                    </div>
                  )}

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm">{c.name}</p>
                      <Badge variant={sCfg.variant} className="text-[10px]">{sCfg.label}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {c.email}
                      {c.company && ` · ${c.company}`}
                      {c.monthlyRetainer && ` · $${c.monthlyRetainer.toLocaleString()}/mo`}
                    </p>
                  </div>

                  {/* Counts */}
                  <div className="hidden md:flex items-center gap-4 text-xs text-muted-foreground">
                    {[
                      { icon: FolderOpen, val: c._count?.projects ?? 0,  label: "projects"  },
                      { icon: FileCheck,  val: c._count?.approvals ?? 0, label: "approvals" },
                      { icon: DollarSign, val: c._count?.invoices ?? 0,  label: "invoices"  },
                    ].map(({ icon: Icon, val, label }) => (
                      <span key={label} className="flex items-center gap-1">
                        <Icon className="w-3 h-3" />{val}
                      </span>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copyPortalLink(c.id)} title="Copy portal link">
                      <Link2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(c)}>
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" disabled={deletingId === c.id} onClick={() => handleDelete(c.id)}>
                      {deletingId === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add New Client</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="space-y-1.5 col-span-2">
              <Label>Full Name *</Label>
              <Input placeholder="John Smith" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label>Email *</Label>
              <Input type="email" placeholder="john@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Company</Label>
              <Input placeholder="ACME Corp" value={company} onChange={(e) => setCompany(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input placeholder="+1 555 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Monthly Retainer ($)</Label>
              <Input type="number" placeholder="2500" value={retainer} onChange={(e) => setRetainer(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["USD","EUR","GBP","IDR","SGD","AUD","JPY"].map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label>Notes</Label>
              <Textarea placeholder="Client notes…" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={loading} className="bg-gradient-nexus border-0 text-white hover:opacity-90">
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Create Client
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Edit Client – {editTarget?.name}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="space-y-1.5"><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Company</Label><Input value={company} onChange={(e) => setCompany(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Monthly Retainer</Label><Input type="number" value={retainer} onChange={(e) => setRetainer(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["USD","EUR","GBP","IDR","SGD"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 col-span-2"><Label>Notes</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={handleEdit} disabled={loading} className="bg-gradient-nexus border-0 text-white hover:opacity-90">
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
