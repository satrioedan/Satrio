"use client";

import { useState, useEffect } from "react";
import { toast }  from "sonner";
import { format } from "date-fns";
import {
  Building2, Users, FileCheck, DollarSign, MessageSquare,
  FolderOpen, Plus, Settings, ArrowRight, Crown, Loader2,
  CheckCircle2, Clock, AlertTriangle, Sparkles, Globe,
  TrendingUp, UserPlus,
} from "lucide-react";
import { Button }     from "@/components/ui/button";
import { Input }      from "@/components/ui/input";
import { Textarea }   from "@/components/ui/textarea";
import { Label }      from "@/components/ui/label";
import { Badge }      from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useAgencyStore, type Agency } from "@/store/agency-store";
import Link from "next/link";

interface Member {
  id:          string;
  userId:      string;
  agencyId:    string;
  role:        string;
  inviteStatus:string;
  joinedAt:    string | null;
  user:        { id: string; name: string | null; email: string; imageUrl: string | null };
}

interface Stats {
  totalClients:     number;
  activeClients:    number;
  pendingApprovals: number;
  totalRevenuePaid: number;
  openRequests:     number;
  activeProjects:   number;
}

interface Props {
  initialAgency: Agency | null;
  stats:         Stats;
  members:       Member[];
}

const PLAN_COLORS: Record<string, string> = {
  STARTER:      "text-blue-400 bg-blue-500/10 border-blue-500/30",
  PROFESSIONAL: "text-violet-400 bg-violet-500/10 border-violet-500/30",
  ENTERPRISE:   "text-amber-400 bg-amber-500/10 border-amber-500/30",
};

const ROLE_COLORS: Record<string, string> = {
  OWNER:   "text-amber-400",
  ADMIN:   "text-violet-400",
  MANAGER: "text-blue-400",
  CREATOR: "text-green-400",
  VIEWER:  "text-slate-400",
};

export function AgencyDashboardClient({ initialAgency, stats, members }: Props) {
  const { agency, setAgency } = useAgencyStore();
  const [createOpen, setCreateOpen]   = useState(false);
  const [loading,    setLoading]      = useState(false);

  // Create form
  const [name,    setName]    = useState("");
  const [slug,    setSlug]    = useState("");
  const [desc,    setDesc]    = useState("");
  const [website, setWebsite] = useState("");

  useEffect(() => {
    if (initialAgency) setAgency(initialAgency);
  }, []); // eslint-disable-line

  const ag = agency ?? initialAgency;

  // Auto-slug from name
  const handleNameChange = (v: string) => {
    setName(v);
    setSlug(v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
  };

  async function handleCreate() {
    if (!name.trim() || !slug.trim()) { toast.error("Name and slug required"); return; }
    setLoading(true);
    try {
      const res  = await fetch("/api/agency", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ name, slug, description: desc || undefined, websiteUrl: website || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAgency(data.agency);
      setCreateOpen(false);
      toast.success("Agency created! 🎉");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  // ── No agency yet ──────────────────────────────────────────

  if (!ag) {
    return (
      <div className="max-w-2xl mx-auto text-center py-16 space-y-6">
        <div className="w-20 h-20 rounded-3xl bg-gradient-nexus mx-auto flex items-center justify-center">
          <Building2 className="w-10 h-10 text-white" />
        </div>
        <div>
          <h2 className="text-2xl font-bold">Create Your Agency</h2>
          <p className="text-muted-foreground mt-2 max-w-md mx-auto">
            Turn NexusAI into a full agency platform. Manage clients, approve content,
            issue invoices and apply your own white-label branding.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-4 text-left">
          {[
            { icon: Users,        label: "Client Management", desc: "Unlimited client workspaces" },
            { icon: FileCheck,    label: "Content Approvals",  desc: "Streamlined review workflow"  },
            { icon: DollarSign,   label: "Invoicing",          desc: "Professional invoice builder"  },
          ].map((f) => (
            <Card key={f.label} className="p-4">
              <f.icon className="w-6 h-6 text-primary mb-2" />
              <p className="text-sm font-semibold">{f.label}</p>
              <p className="text-xs text-muted-foreground mt-1">{f.desc}</p>
            </Card>
          ))}
        </div>
        <Button
          size="lg"
          className="bg-gradient-nexus border-0 text-white hover:opacity-90 px-10"
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="w-4 h-4 mr-2" />
          Create Agency
        </Button>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Create Your Agency</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label>Agency Name *</Label>
                <Input placeholder="Acme Digital Agency" value={name} onChange={(e) => handleNameChange(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Slug *</Label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground shrink-0">nexusai.app/agency/</span>
                  <Input placeholder="acme-digital" value={slug} onChange={(e) => setSlug(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Textarea placeholder="What does your agency do?" value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} />
              </div>
              <div className="space-y-1.5">
                <Label>Website URL</Label>
                <Input placeholder="https://youragency.com" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button onClick={handleCreate} disabled={loading} className="bg-gradient-nexus border-0 text-white hover:opacity-90">
                {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Building2 className="w-4 h-4 mr-2" />}
                Create Agency
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ── Agency exists: show dashboard ─────────────────────────

  const statCards = [
    { label: "Total Clients",   value: stats.totalClients,     icon: Users,        color: "text-blue-400",   bg: "bg-blue-500/10"   },
    { label: "Active Projects", value: stats.activeProjects,   icon: FolderOpen,   color: "text-green-400",  bg: "bg-green-500/10"  },
    { label: "Pending Reviews", value: stats.pendingApprovals, icon: FileCheck,    color: "text-yellow-400", bg: "bg-yellow-500/10" },
    { label: "Open Requests",   value: stats.openRequests,     icon: MessageSquare,color: "text-pink-400",   bg: "bg-pink-500/10"   },
    { label: "Revenue (Paid)",  value: `$${stats.totalRevenuePaid.toLocaleString()}`, icon: DollarSign, color: "text-emerald-400", bg: "bg-emerald-500/10" },
    { label: "Active Clients",  value: stats.activeClients,    icon: TrendingUp,   color: "text-violet-400", bg: "bg-violet-500/10" },
  ];

  const quickActions = [
    { label: "Clients",    href: "/dashboard/agency/clients",   icon: Users,      color: "bg-blue-500/10 text-blue-400"    },
    { label: "Approvals",  href: "/dashboard/agency/approvals", icon: FileCheck,  color: "bg-yellow-500/10 text-yellow-400" },
    { label: "Invoices",   href: "/dashboard/agency/invoices",  icon: DollarSign, color: "bg-green-500/10 text-green-400"  },
    { label: "Analytics",  href: "/dashboard/agency/analytics", icon: TrendingUp, color: "bg-violet-500/10 text-violet-400" },
    { label: "White Label",href: "/dashboard/agency/white-label",icon: Globe,     color: "bg-cyan-500/10 text-cyan-400"    },
    { label: "Settings",   href: "/dashboard/agency/settings",  icon: Settings,   color: "bg-slate-500/10 text-slate-400"  },
  ];

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Agency header */}
      <div className="flex items-start gap-4">
        {ag.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ag.logoUrl} alt={ag.name} className="w-16 h-16 rounded-2xl object-cover shrink-0" />
        ) : (
          <div className="w-16 h-16 rounded-2xl bg-gradient-nexus flex items-center justify-center shrink-0">
            <Building2 className="w-8 h-8 text-white" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-2xl font-bold">{ag.name}</h2>
            <Badge className={cn("border", PLAN_COLORS[ag.plan])}>
              <Crown className="w-3 h-3 mr-1" />
              {ag.plan}
            </Badge>
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            nexusai.app/agency/{ag.slug}
            {ag.websiteUrl && (
              <> · <a href={ag.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{ag.websiteUrl}</a></>
            )}
          </p>
          {ag.description && <p className="text-sm text-muted-foreground mt-1.5">{ag.description}</p>}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="p-4">
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center mb-2", s.bg)}>
                  <Icon className={cn("w-4 h-4", s.color)} />
                </div>
                <p className="text-xl font-bold">{s.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{s.label}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {quickActions.map((a) => {
          const Icon = a.icon;
          return (
            <Link key={a.href} href={a.href}>
              <Card className="card-hover cursor-pointer h-full">
                <CardContent className="p-4 flex flex-col items-center justify-center text-center gap-2 h-full">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", a.color.split(" ")[0])}>
                    <Icon className={cn("w-5 h-5", a.color.split(" ")[1])} />
                  </div>
                  <span className="text-sm font-medium">{a.label}</span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Team Members */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Team Members</CardTitle>
            <Button variant="outline" size="sm">
              <UserPlus className="w-3.5 h-3.5 mr-1.5" />
              Invite Member
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {members.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No team members yet</p>
          ) : (
            <div className="divide-y divide-border">
              {members.map((m) => (
                <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                  {m.user.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.user.imageUrl} alt={m.user.name ?? ""} className="w-8 h-8 rounded-full" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                      <Users className="w-4 h-4 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{m.user.name ?? m.user.email}</p>
                    <p className="text-xs text-muted-foreground">{m.user.email}</p>
                  </div>
                  <Badge variant="outline" className={cn("text-[10px]", ROLE_COLORS[m.role])}>
                    {m.role}
                  </Badge>
                  {m.joinedAt && (
                    <span className="text-[10px] text-muted-foreground">
                      Joined {format(new Date(m.joinedAt), "MMM d, yyyy")}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
