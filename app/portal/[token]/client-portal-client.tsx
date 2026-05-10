"use client";

import { useState } from "react";
import { toast }   from "sonner";
import { format }  from "date-fns";
import {
  Building2, CheckCircle2, XCircle, RotateCcw, Send,
  FileText, DollarSign, FolderOpen, MessageSquare,
  Clock, Eye, Video, Image, AlertTriangle, Plus,
  Loader2, ExternalLink, Star,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input }    from "@/components/ui/input";
import { Label }    from "@/components/ui/label";
import { Badge }    from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn }       from "@/lib/utils";
import { formatCurrency } from "@/lib/agency/invoice-generator";

const STATUS_CFG: Record<string, { label: string; variant: any; icon: React.ElementType; color: string }> = {
  DRAFT:              { label: "Draft",           variant: "outline",    icon: Clock,        color: "text-muted-foreground" },
  PENDING_REVIEW:     { label: "Awaiting Review", variant: "warning",    icon: Clock,        color: "text-yellow-400"       },
  IN_REVIEW:          { label: "Under Review",    variant: "processing", icon: Eye,          color: "text-blue-400"         },
  REVISION_REQUESTED: { label: "Revision Needed", variant: "warning",    icon: RotateCcw,    color: "text-orange-400"       },
  APPROVED:           { label: "Approved",        variant: "success",    icon: CheckCircle2, color: "text-green-400"        },
  REJECTED:           { label: "Rejected",        variant: "error",      icon: XCircle,      color: "text-red-400"          },
  PUBLISHED:          { label: "Published",       variant: "success",    icon: CheckCircle2, color: "text-emerald-400"      },
};

const INVOICE_STATUS_CFG: Record<string, { label: string; variant: any; color: string }> = {
  DRAFT:     { label: "Draft",     variant: "outline",    color: "text-muted-foreground" },
  ISSUED:    { label: "Unpaid",    variant: "warning",    color: "text-yellow-400"       },
  PAID:      { label: "Paid",      variant: "success",    color: "text-green-400"        },
  OVERDUE:   { label: "Overdue",   variant: "error",      color: "text-red-400"          },
  CANCELLED: { label: "Cancelled", variant: "outline",    color: "text-slate-400"        },
};

interface Props {
  client: any;
  token:  string;
}

export function ClientPortalClient({ client, token }: Props) {
  const [approvals,   setApprovals]   = useState<any[]>(client.approvals ?? []);
  const [requests,    setRequests]    = useState<any[]>(client.contentRequests ?? []);
  const [reqOpen,     setReqOpen]     = useState(false);
  const [fbOpen,      setFbOpen]      = useState(false);
  const [fbTarget,    setFbTarget]    = useState<any>(null);
  const [actionLoading,setAL]         = useState<string | null>(null);
  const [loading,     setLoading]     = useState(false);
  const [feedback,    setFeedback]    = useState("");

  // Request form
  const [reqTitle, setReqTitle]   = useState("");
  const [reqDesc,  setReqDesc]    = useState("");
  const [reqType,  setReqType]    = useState("VIDEO");
  const [reqPri,   setReqPri]     = useState("NORMAL");
  const [reqDue,   setReqDue]     = useState("");
  const [reqNotes, setReqNotes]   = useState("");

  const agency = client.agency;
  const wl     = agency?.whiteLabelConfig;
  const brandName = wl?.brandName ?? agency?.name ?? "Agency";

  async function handleApprovalAction(approvalId: string, action: "approve" | "reject" | "request_revision") {
    setAL(approvalId + action);
    try {
      const res = await fetch(`/api/client-portal/${token}/approve`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ approvalId, action, feedback: feedback || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setApprovals((prev) => prev.map((a) => a.id === approvalId ? { ...a, ...data.approval } : a));
      setFbOpen(false);
      setFeedback("");
      toast.success(action === "approve" ? "✅ Content approved!" : action === "reject" ? "Content rejected" : "Revision requested");
    } catch (e) { toast.error((e as Error).message); }
    finally { setAL(null); }
  }

  async function handleRequest() {
    if (!reqTitle.trim() || !reqDesc.trim()) { toast.error("Title and description required"); return; }
    setLoading(true);
    try {
      const res  = await fetch(`/api/client-portal/${token}/request`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ title: reqTitle, description: reqDesc, contentType: reqType, priority: reqPri, dueDate: reqDue || undefined, notes: reqNotes || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRequests((prev) => [data.request, ...prev]);
      setReqOpen(false);
      setReqTitle(""); setReqDesc(""); setReqNotes(""); setReqDue("");
      toast.success("Content request submitted!");
    } catch (e) { toast.error((e as Error).message); }
    finally { setLoading(false); }
  }

  const pendingApprovals = approvals.filter((a) => ["PENDING_REVIEW","IN_REVIEW","REVISION_REQUESTED"].includes(a.status)).length;
  const paidInvoices     = (client.invoices ?? []).filter((i: any) => i.status === "PAID").reduce((s: number, i: any) => s + i.total, 0);

  return (
    <div className="min-h-screen bg-[#0a0a14]">
      {/* Header */}
      <header className="border-b border-white/10 bg-black/20 backdrop-blur-md px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            {wl?.logoUrl || agency?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={wl?.logoUrl ?? agency.logoUrl} alt={brandName} className="h-8 object-contain" />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-gradient-nexus flex items-center justify-center">
                <Building2 className="w-4 h-4 text-white" />
              </div>
            )}
            <span className="font-bold text-white text-lg">{brandName}</span>
          </div>
          <div className="text-right">
            <p className="text-white font-medium text-sm">{client.name}</p>
            <p className="text-white/50 text-xs">{client.company ?? client.email}</p>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Welcome */}
        <div className="text-white">
          <h1 className="text-2xl font-bold">Welcome, {client.name.split(" ")[0]}! 👋</h1>
          <p className="text-white/50 mt-1">Your client portal – review content, track projects and invoices.</p>
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Active Projects", value: client.projects?.length ?? 0,  icon: FolderOpen,  color: "text-blue-400",   bg: "bg-blue-500/10"   },
            { label: "Pending Reviews", value: pendingApprovals,               icon: Clock,       color: "text-yellow-400", bg: "bg-yellow-500/10" },
            { label: "Open Requests",   value: requests.filter((r: any) => r.status === "OPEN").length, icon: MessageSquare, color: "text-pink-400", bg: "bg-pink-500/10" },
            { label: "Total Paid",      value: formatCurrency(paidInvoices, client.currency),   icon: DollarSign, color: "text-green-400", bg: "bg-green-500/10"  },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <Card key={s.label} className="bg-white/5 border-white/10">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", s.bg)}>
                    <Icon className={cn("w-4 h-4", s.color)} />
                  </div>
                  <div>
                    <p className="text-lg font-bold text-white">{s.value}</p>
                    <p className="text-[11px] text-white/40">{s.label}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Main Tabs */}
        <Tabs defaultValue="approvals">
          <TabsList className="bg-white/5 border border-white/10">
            <TabsTrigger value="approvals">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
              Content Approvals
              {pendingApprovals > 0 && (
                <span className="ml-1.5 w-4 h-4 rounded-full bg-yellow-500 text-[9px] font-bold text-white flex items-center justify-center">
                  {pendingApprovals}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="projects"><FolderOpen className="w-3.5 h-3.5 mr-1.5" />Projects</TabsTrigger>
            <TabsTrigger value="invoices"><DollarSign className="w-3.5 h-3.5 mr-1.5" />Invoices</TabsTrigger>
            <TabsTrigger value="requests"><MessageSquare className="w-3.5 h-3.5 mr-1.5" />Requests</TabsTrigger>
          </TabsList>

          {/* Approvals tab */}
          <TabsContent value="approvals" className="mt-5 space-y-4">
            {approvals.length === 0 ? (
              <div className="text-center py-12 text-white/40">No content pending review</div>
            ) : approvals.map((a: any) => {
              const cfg  = STATUS_CFG[a.status] ?? STATUS_CFG.DRAFT;
              const Icon = cfg.icon;
              const canAct = ["PENDING_REVIEW","IN_REVIEW","REVISION_REQUESTED"].includes(a.status);
              return (
                <Card key={a.id} className="bg-white/5 border-white/10">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-white">{a.title}</h3>
                        <p className="text-xs text-white/50 mt-0.5">
                          {a.contentType} · {a.platform ?? "Multiple platforms"}
                          {a.dueDate && ` · Due ${format(new Date(a.dueDate), "MMM d")}`}
                        </p>
                      </div>
                      <Badge variant={cfg.variant} className="flex items-center gap-1 shrink-0">
                        <Icon className="w-3 h-3" />
                        {cfg.label}
                      </Badge>
                    </div>

                    {a.description && <p className="text-sm text-white/60">{a.description}</p>}

                    {/* Media preview */}
                    {(a.thumbnailUrl || a.videoUrl || a.imageUrls?.[0]) && (
                      <div className="rounded-xl overflow-hidden border border-white/10 aspect-video bg-white/5 flex items-center justify-center">
                        {a.thumbnailUrl || a.imageUrls?.[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={a.thumbnailUrl ?? a.imageUrls[0]} alt="Preview" className="w-full h-full object-cover" />
                        ) : a.videoUrl ? (
                          <video src={a.videoUrl} controls className="w-full" />
                        ) : null}
                      </div>
                    )}

                    {a.caption && (
                      <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-sm text-white/70">
                        <p>{a.caption}</p>
                        {a.hashtags?.length > 0 && (
                          <p className="text-primary mt-1 text-xs">{a.hashtags.map((h: string) => `#${h}`).join(" ")}</p>
                        )}
                      </div>
                    )}

                    {/* Revision feedback from agency */}
                    {a.status === "REVISION_REQUESTED" && (
                      <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/20 text-sm text-orange-300">
                        <p className="font-medium text-xs mb-1">Revision requested by agency</p>
                        <p>{a.agencyNotes ?? "Please review and revise."}</p>
                      </div>
                    )}

                    {/* Action buttons */}
                    {canAct && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          className="bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30"
                          disabled={!!actionLoading}
                          onClick={() => { setFbTarget(a); setFbOpen(true); }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />Approve
                        </Button>
                        <Button
                          size="sm"
                          className="bg-orange-500/20 text-orange-400 border border-orange-500/30 hover:bg-orange-500/30"
                          disabled={!!actionLoading}
                          onClick={async () => {
                            const fb = prompt("What revisions are needed?");
                            if (fb) { setFeedback(fb); await handleApprovalAction(a.id, "request_revision"); }
                          }}
                        >
                          <RotateCcw className="w-3.5 h-3.5 mr-1.5" />Request Changes
                        </Button>
                        <Button
                          size="sm"
                          className="bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30"
                          disabled={!!actionLoading}
                          onClick={async () => {
                            const fb = prompt("Why are you rejecting this?");
                            setFeedback(fb ?? "");
                            await handleApprovalAction(a.id, "reject");
                          }}
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1.5" />Reject
                        </Button>
                        {a.videoUrl && (
                          <a href={a.videoUrl} target="_blank" rel="noopener noreferrer">
                            <Button size="sm" variant="outline" className="border-white/20 text-white/70 hover:bg-white/10">
                              <ExternalLink className="w-3.5 h-3.5 mr-1.5" />View Full
                            </Button>
                          </a>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          {/* Projects tab */}
          <TabsContent value="projects" className="mt-5 space-y-3">
            {(client.projects ?? []).length === 0 ? (
              <div className="text-center py-12 text-white/40">No active projects</div>
            ) : (client.projects ?? []).map((p: any) => (
              <Card key={p.id} className="bg-white/5 border-white/10">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
                    <FolderOpen className="w-5 h-5 text-blue-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white">{p.name}</p>
                    <p className="text-xs text-white/40">{p.type?.replace(/_/g," ")} · {p.status}</p>
                    {p.endDate && <p className="text-xs text-white/30 mt-0.5">Due: {format(new Date(p.endDate), "MMM d, yyyy")}</p>}
                  </div>
                  <Badge variant={p.status === "ACTIVE" ? "success" : "outline"} className="text-[10px]">{p.status}</Badge>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* Invoices tab */}
          <TabsContent value="invoices" className="mt-5 space-y-3">
            {(client.invoices ?? []).length === 0 ? (
              <div className="text-center py-12 text-white/40">No invoices</div>
            ) : (client.invoices ?? []).map((inv: any) => {
              const cfg = INVOICE_STATUS_CFG[inv.status] ?? INVOICE_STATUS_CFG.DRAFT;
              return (
                <Card key={inv.id} className="bg-white/5 border-white/10">
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-white">{inv.invoiceNumber}</p>
                        <Badge variant={cfg.variant} className="text-[10px]">{cfg.label}</Badge>
                      </div>
                      <p className="text-xs text-white/40 mt-0.5">
                        Due: {format(new Date(inv.dueDate), "MMM d, yyyy")}
                        {inv.paidAt && ` · Paid: ${format(new Date(inv.paidAt), "MMM d, yyyy")}`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-bold text-white">{formatCurrency(inv.total, inv.currency)}</p>
                      {inv.paymentUrl && inv.status === "ISSUED" && (
                        <a href={inv.paymentUrl} target="_blank" rel="noopener noreferrer">
                          <Button size="sm" className="mt-1 h-7 text-xs bg-green-500/20 text-green-400 border border-green-500/30">Pay Now</Button>
                        </a>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          {/* Requests tab */}
          <TabsContent value="requests" className="mt-5 space-y-4">
            <div className="flex justify-end">
              <Button className="bg-gradient-nexus border-0 text-white hover:opacity-90" onClick={() => setReqOpen(true)}>
                <Plus className="w-4 h-4 mr-1.5" />New Request
              </Button>
            </div>
            {requests.length === 0 ? (
              <div className="text-center py-8 text-white/40">No content requests yet</div>
            ) : requests.map((r: any) => (
              <Card key={r.id} className="bg-white/5 border-white/10">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-white">{r.title}</p>
                      <Badge variant={r.status === "OPEN" ? "warning" : r.status === "COMPLETED" ? "success" : "outline"} className="text-[10px]">{r.status}</Badge>
                    </div>
                    <p className="text-xs text-white/40 mt-0.5">{r.contentType} · {r.priority}</p>
                    {r.dueDate && <p className="text-xs text-white/30 mt-0.5">Due: {format(new Date(r.dueDate), "MMM d")}</p>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </main>

      {/* Approve feedback dialog */}
      <Dialog open={fbOpen} onOpenChange={setFbOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Approve Content</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <Label>Optional feedback or notes</Label>
            <Textarea placeholder="Looks great! Ready to publish." value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={3} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFbOpen(false)}>Cancel</Button>
            <Button className="bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30"
              disabled={actionLoading === fbTarget?.id + "approve"}
              onClick={() => fbTarget && handleApprovalAction(fbTarget.id, "approve")}>
              <CheckCircle2 className="w-4 h-4 mr-2" />Confirm Approval
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Request dialog */}
      <Dialog open={reqOpen} onOpenChange={setReqOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Request New Content</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Title *</Label><Input placeholder="New product video" value={reqTitle} onChange={(e) => setReqTitle(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Description *</Label><Textarea placeholder="Describe what you need…" value={reqDesc} onChange={(e) => setReqDesc(e.target.value)} rows={4} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Type</Label>
                <Select value={reqType} onValueChange={setReqType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["VIDEO","SHORT","REEL","POST","STORY","CAROUSEL","THUMBNAIL","COPY"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Priority</Label>
                <Select value={reqPri} onValueChange={setReqPri}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["LOW","NORMAL","HIGH","URGENT"].map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5"><Label>Desired Date</Label><Input type="datetime-local" value={reqDue} onChange={(e) => setReqDue(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Additional Notes</Label><Textarea value={reqNotes} onChange={(e) => setReqNotes(e.target.value)} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReqOpen(false)}>Cancel</Button>
            <Button onClick={handleRequest} disabled={loading} className="bg-gradient-nexus border-0 text-white hover:opacity-90">
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
              Submit Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
