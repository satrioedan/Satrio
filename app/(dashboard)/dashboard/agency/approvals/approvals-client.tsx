"use client";

import { useState, useEffect } from "react";
import { toast }  from "sonner";
import { format } from "date-fns";
import {
  FileCheck, Plus, Search, CheckCircle2, XCircle, Clock,
  RotateCcw, Send, Eye, MessageSquare, Video, Image,
  FileText, Loader2, Filter, ExternalLink, ChevronRight,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Input }    from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label }    from "@/components/ui/label";
import { Badge }    from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useAgencyStore, type ContentApproval } from "@/store/agency-store";

const STATUS_CFG: Record<string, { label: string; variant: any; icon: React.ElementType; color: string }> = {
  DRAFT:              { label: "Draft",            variant: "outline",    icon: Clock,        color: "text-muted-foreground" },
  PENDING_REVIEW:     { label: "Pending Review",   variant: "warning",    icon: Clock,        color: "text-yellow-400"       },
  IN_REVIEW:          { label: "In Review",        variant: "processing", icon: Eye,          color: "text-blue-400"         },
  REVISION_REQUESTED: { label: "Revision Needed",  variant: "warning",    icon: RotateCcw,    color: "text-orange-400"       },
  APPROVED:           { label: "Approved",         variant: "success",    icon: CheckCircle2, color: "text-green-400"        },
  REJECTED:           { label: "Rejected",         variant: "error",      icon: XCircle,      color: "text-red-400"          },
  PUBLISHED:          { label: "Published",        variant: "success",    icon: CheckCircle2, color: "text-emerald-400"      },
};

const TYPE_ICONS: Record<string, React.ElementType> = {
  VIDEO: Video, SHORT: Video, REEL: Video, POST: Image, STORY: Image,
  CAROUSEL: Image, THUMBNAIL: Image, COPY: FileText, GRAPHIC: Image,
};

const PRIORITY_COLORS: Record<string, string> = {
  LOW: "text-slate-400", NORMAL: "text-blue-400", HIGH: "text-yellow-400", URGENT: "text-red-400",
};

interface Props {
  agencyId:         string;
  initialApprovals: ContentApproval[];
  clients:          { id: string; name: string }[];
}

export function ApprovalsClient({ agencyId, initialApprovals, clients }: Props) {
  const { approvals, setApprovals, addApproval, updateApproval, removeApproval } = useAgencyStore();
  const [search,       setSearch]       = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [selected,     setSelected]     = useState<ContentApproval | null>(null);
  const [createOpen,   setCreateOpen]   = useState(false);
  const [comment,      setComment]      = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [loading,      setLoading]      = useState(false);

  // Create form
  const [cTitle,       setCTitle]       = useState("");
  const [cClientId,    setCClientId]    = useState(clients[0]?.id ?? "");
  const [cType,        setCType]        = useState("VIDEO");
  const [cPriority,    setCPriority]    = useState("NORMAL");
  const [cDescription, setCDescription] = useState("");
  const [cVideoUrl,    setCVideoUrl]    = useState("");
  const [cCaption,     setCCaption]     = useState("");
  const [cDueDate,     setCDueDate]     = useState("");
  const [cNotes,       setCNotes]       = useState("");

  useEffect(() => { setApprovals(initialApprovals); }, []); // eslint-disable-line

  const filtered = approvals.filter((a) => {
    if (filterStatus !== "ALL" && a.status !== filterStatus) return false;
    if (search && !a.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const counts: Record<string, number> = {};
  for (const a of approvals) counts[a.status] = (counts[a.status] ?? 0) + 1;

  async function handleCreate() {
    if (!cTitle.trim()) { toast.error("Title required"); return; }
    setLoading(true);
    try {
      const res  = await fetch("/api/agency/approvals", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          clientId: cClientId, title: cTitle, description: cDescription || undefined,
          contentType: cType, priority: cPriority, videoUrl: cVideoUrl || undefined,
          caption: cCaption || undefined, agencyNotes: cNotes || undefined,
          dueDate: cDueDate || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      addApproval(data.approval);
      setCreateOpen(false);
      toast.success("Approval created!");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  async function handleAction(approvalId: string, action: string, extra?: Record<string,string>) {
    setActionLoading(action);
    try {
      const res  = await fetch(`/api/agency/approvals/${approvalId}`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      updateApproval(approvalId, data.approval);
      setSelected((prev) => prev?.id === approvalId ? { ...prev, ...data.approval } : prev);
      toast.success(`Status updated: ${data.approval.status}`);
    } catch (e) { toast.error((e as Error).message); }
    finally     { setActionLoading(null); }
  }

  async function handleSendComment() {
    if (!selected || !comment.trim()) return;
    setActionLoading("comment");
    try {
      await handleAction(selected.id, "comment_only" as any);
      // We'll add comment via a separate API – simplified here
      toast.success("Comment sent");
      setComment("");
    } catch (e) { /* handled */ }
    finally { setActionLoading(null); }
  }

  const sel = selected ? (approvals.find((a) => a.id === selected.id) ?? selected) : null;

  return (
    <div className="flex gap-6 h-[calc(100vh-10rem)] max-w-7xl">
      {/* Left: list */}
      <div className="w-80 flex flex-col shrink-0">
        <div className="flex items-center gap-2 mb-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
          </div>
          <Button size="sm" className="h-8 bg-gradient-nexus border-0 text-white hover:opacity-90 shrink-0" onClick={() => setCreateOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
          </Button>
        </div>

        {/* Status filter pills */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {["ALL","PENDING_REVIEW","REVISION_REQUESTED","APPROVED","REJECTED"].map((s) => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={cn(
                "text-[10px] font-medium px-2.5 py-1 rounded-full border transition-all",
                filterStatus === s ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:text-foreground"
              )}
            >
              {s === "ALL" ? "All" : STATUS_CFG[s]?.label ?? s}
              {s !== "ALL" && counts[s] ? ` (${counts[s]})` : ""}
            </button>
          ))}
        </div>

        <ScrollArea className="flex-1">
          <div className="space-y-1.5">
            {filtered.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">No approvals</p>
            ) : filtered.map((a) => {
              const cfg  = STATUS_CFG[a.status] ?? STATUS_CFG.DRAFT;
              const Icon = TYPE_ICONS[a.contentType] ?? FileCheck;
              const isSelected = sel?.id === a.id;
              return (
                <button
                  key={a.id}
                  onClick={() => setSelected(a)}
                  className={cn(
                    "w-full text-left p-3 rounded-xl border transition-all",
                    isSelected ? "border-primary bg-primary/5" : "border-border hover:border-border/80 hover:bg-muted/30"
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate">{a.title}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{a.client?.name}</p>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <Badge variant={cfg.variant} className="text-[9px] px-1.5 py-0">{cfg.label}</Badge>
                        <span className={cn("text-[9px] font-medium", PRIORITY_COLORS[a.priority])}>{a.priority}</span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </div>

      {/* Right: detail */}
      <div className="flex-1 overflow-y-auto">
        {!sel ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <FileCheck className="w-12 h-12 text-muted-foreground/30 mb-3" />
            <p className="font-medium text-muted-foreground">Select an approval to view details</p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold">{sel.title}</h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {sel.client?.name} · {sel.contentType} ·{" "}
                  {sel.dueDate && `Due ${format(new Date(sel.dueDate), "MMM d")}`}
                </p>
              </div>
              <Badge variant={(STATUS_CFG[sel.status] ?? STATUS_CFG.DRAFT).variant} className="shrink-0">
                {STATUS_CFG[sel.status]?.label ?? sel.status}
              </Badge>
            </div>

            {/* Media preview */}
            {(sel.videoUrl || sel.thumbnailUrl || sel.imageUrls[0]) && (
              <div className="rounded-xl overflow-hidden border border-border aspect-video bg-muted flex items-center justify-center">
                {sel.thumbnailUrl || sel.imageUrls[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={sel.thumbnailUrl ?? sel.imageUrls[0]}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                ) : sel.videoUrl ? (
                  <video src={sel.videoUrl} controls className="w-full h-full" />
                ) : null}
              </div>
            )}

            {/* Content */}
            {sel.caption && (
              <div className="p-3 rounded-xl bg-muted/50 border border-border">
                <p className="text-xs font-medium text-muted-foreground mb-1">Caption</p>
                <p className="text-sm whitespace-pre-wrap">{sel.caption}</p>
                {sel.hashtags.length > 0 && (
                  <p className="text-xs text-primary mt-2">{sel.hashtags.map((h) => `#${h}`).join(" ")}</p>
                )}
              </div>
            )}

            {/* Client feedback */}
            {sel.clientFeedback && (
              <div className="p-3 rounded-xl bg-yellow-500/10 border border-yellow-500/20">
                <p className="text-xs font-semibold text-yellow-400 mb-1">Client Feedback</p>
                <p className="text-sm text-yellow-300/80">{sel.clientFeedback}</p>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex flex-wrap gap-2">
              {sel.status === "DRAFT" && (
                <Button size="sm" className="bg-blue-500/20 text-blue-400 border border-blue-500/30 hover:bg-blue-500/30"
                  disabled={actionLoading === "submit"} onClick={() => handleAction(sel.id, "submit")}>
                  <Send className="w-3.5 h-3.5 mr-1.5" />Submit for Review
                </Button>
              )}
              {["PENDING_REVIEW","IN_REVIEW","REVISION_REQUESTED"].includes(sel.status) && (
                <>
                  <Button size="sm" className="bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30"
                    disabled={!!actionLoading} onClick={() => handleAction(sel.id, "approve")}>
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />Approve
                  </Button>
                  <Button size="sm" className="bg-orange-500/20 text-orange-400 border border-orange-500/30 hover:bg-orange-500/30"
                    disabled={!!actionLoading} onClick={() => handleAction(sel.id, "request_revision")}>
                    <RotateCcw className="w-3.5 h-3.5 mr-1.5" />Request Revision
                  </Button>
                  <Button size="sm" className="bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30"
                    disabled={!!actionLoading} onClick={() => handleAction(sel.id, "reject")}>
                    <XCircle className="w-3.5 h-3.5 mr-1.5" />Reject
                  </Button>
                </>
              )}
              {sel.status === "APPROVED" && (
                <Button size="sm" className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30"
                  disabled={!!actionLoading} onClick={() => handleAction(sel.id, "publish")}>
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />Mark Published
                </Button>
              )}
              {sel.videoUrl && (
                <a href={sel.videoUrl} target="_blank" rel="noopener noreferrer">
                  <Button size="sm" variant="outline"><ExternalLink className="w-3.5 h-3.5 mr-1.5" />Open Media</Button>
                </a>
              )}
            </div>

            {/* Comments */}
            {sel.comments && sel.comments.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground">Comments</p>
                {sel.comments.map((c) => (
                  <div key={c.id} className={cn("p-3 rounded-xl text-sm", c.authorRole === "client" ? "bg-blue-500/10 border border-blue-500/20" : "bg-muted/50 border border-border")}>
                    <p className="text-[10px] font-semibold text-muted-foreground mb-1">{c.authorName} · {c.authorRole}</p>
                    <p>{c.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Create Approval</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5"><Label>Title *</Label><Input value={cTitle} onChange={(e) => setCTitle(e.target.value)} placeholder="Weekly YouTube video – Tech review" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Client *</Label>
                <Select value={cClientId} onValueChange={setCClientId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Type</Label>
                <Select value={cType} onValueChange={setCType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["VIDEO","SHORT","REEL","POST","STORY","CAROUSEL","THUMBNAIL","COPY","GRAPHIC"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Priority</Label>
                <Select value={cPriority} onValueChange={setCPriority}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["LOW","NORMAL","HIGH","URGENT"].map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Due Date</Label><Input type="datetime-local" value={cDueDate} onChange={(e) => setCDueDate(e.target.value)} /></div>
            </div>
            <div className="space-y-1.5"><Label>Description</Label><Textarea value={cDescription} onChange={(e) => setCDescription(e.target.value)} rows={2} /></div>
            <div className="space-y-1.5"><Label>Video / Media URL</Label><Input placeholder="https://cdn.example.com/video.mp4" value={cVideoUrl} onChange={(e) => setCVideoUrl(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Caption</Label><Textarea value={cCaption} onChange={(e) => setCCaption(e.target.value)} rows={3} /></div>
            <div className="space-y-1.5"><Label>Agency Notes (internal)</Label><Textarea value={cNotes} onChange={(e) => setCNotes(e.target.value)} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={loading} className="bg-gradient-nexus border-0 text-white hover:opacity-90">
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
