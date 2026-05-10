"use client";

import { useState } from "react";
import { toast }    from "sonner";
import {
  Globe, Palette, Type, Mail, Shield, Eye, Loader2,
  Check, RefreshCw, ExternalLink, Sparkles, Copy,
} from "lucide-react";
import { Button }   from "@/components/ui/button";
import { Input }    from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label }    from "@/components/ui/label";
import { Badge }    from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch }   from "@/components/ui/switch";
import { cn }       from "@/lib/utils";

interface Config {
  brandName:           string;
  logoUrl:             string | null;
  faviconUrl:          string | null;
  primaryColor:        string;
  secondaryColor:      string;
  accentColor:         string;
  bgColor:             string;
  textColor:           string;
  customDomain:        string | null;
  domainVerified:      boolean;
  domainVerifyToken:   string | null;
  tagline:             string | null;
  supportEmail:        string | null;
  supportUrl:          string | null;
  privacyUrl:          string | null;
  termsUrl:            string | null;
  hideNexusAIBranding: boolean;
  allowClientSignup:   boolean;
  enableClientPortal:  boolean;
  enableInvoicing:     boolean;
  customCss:           string | null;
  emailFromName:       string | null;
  emailFromAddress:    string | null;
}

interface Props {
  agencyId:      string;
  agencySlug:    string;
  initialConfig: Config | null;
}

const DEFAULT: Config = {
  brandName: "My Agency", logoUrl: null, faviconUrl: null,
  primaryColor: "#5a6aff", secondaryColor: "#8b5cf6", accentColor: "#06b6d4",
  bgColor: "#0a0a14", textColor: "#f1f5f9",
  customDomain: null, domainVerified: false, domainVerifyToken: null,
  tagline: null, supportEmail: null, supportUrl: null, privacyUrl: null, termsUrl: null,
  hideNexusAIBranding: false, allowClientSignup: true, enableClientPortal: true, enableInvoicing: true,
  customCss: null, emailFromName: null, emailFromAddress: null,
};

export function WhiteLabelClient({ agencyId, agencySlug, initialConfig }: Props) {
  const [cfg,     setCfg]     = useState<Config>(initialConfig ?? DEFAULT);
  const [loading, setLoading] = useState(false);
  const [verifying,setVerifying]=useState(false);
  const [saved,   setSaved]   = useState(false);

  function update<K extends keyof Config>(key: K, val: Config[K]) {
    setCfg((prev) => ({ ...prev, [key]: val }));
    setSaved(false);
  }

  async function handleSave() {
    setLoading(true);
    try {
      const res  = await fetch("/api/agency/white-label", {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(cfg),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCfg((prev) => ({ ...prev, ...data.config }));
      setSaved(true);
      toast.success("White label settings saved!");
    } catch (e) { toast.error((e as Error).message); }
    finally     { setLoading(false); }
  }

  async function handleVerifyDomain() {
    setVerifying(true);
    try {
      const res  = await fetch("/api/agency/white-label", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ action: "verify_domain" }),
      });
      const data = await res.json();
      if (data.verified) {
        setCfg((prev) => ({ ...prev, domainVerified: true }));
        toast.success("Domain verified! 🎉");
      } else {
        toast.info("Verification pending. Make sure TXT record is set correctly.");
      }
    } catch (e) { toast.error((e as Error).message); }
    finally     { setVerifying(false); }
  }

  const portalPreviewUrl = `${window?.location?.origin ?? ""}/portal/[client-token]`;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Preview banner */}
      <div
        className="rounded-2xl p-6 text-white"
        style={{ background: `linear-gradient(135deg, ${cfg.primaryColor}33, ${cfg.secondaryColor}22)`, border: `1px solid ${cfg.primaryColor}44` }}
      >
        <div className="flex items-center gap-3 mb-2">
          {cfg.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cfg.logoUrl} alt={cfg.brandName} className="h-8 object-contain" />
          ) : (
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: cfg.primaryColor }}>
              <Sparkles className="w-4 h-4 text-white" />
            </div>
          )}
          <span className="font-bold text-lg" style={{ color: cfg.textColor }}>{cfg.brandName}</span>
        </div>
        {cfg.tagline && <p className="text-sm opacity-70">{cfg.tagline}</p>}
        <p className="text-xs opacity-50 mt-1">Client Portal Preview</p>
      </div>

      <Tabs defaultValue="branding">
        <TabsList>
          <TabsTrigger value="branding"><Palette className="w-3.5 h-3.5 mr-1.5" />Branding</TabsTrigger>
          <TabsTrigger value="domain"><Globe className="w-3.5 h-3.5 mr-1.5" />Domain</TabsTrigger>
          <TabsTrigger value="content"><Type className="w-3.5 h-3.5 mr-1.5" />Copy</TabsTrigger>
          <TabsTrigger value="email"><Mail className="w-3.5 h-3.5 mr-1.5" />Email</TabsTrigger>
          <TabsTrigger value="features"><Shield className="w-3.5 h-3.5 mr-1.5" />Features</TabsTrigger>
          <TabsTrigger value="css"><Type className="w-3.5 h-3.5 mr-1.5" />CSS</TabsTrigger>
        </TabsList>

        {/* Branding */}
        <TabsContent value="branding" className="mt-5">
          <Card>
            <CardContent className="p-5 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Brand Name</Label>
                  <Input value={cfg.brandName} onChange={(e) => update("brandName", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Logo URL</Label>
                  <Input placeholder="https://yoursite.com/logo.png" value={cfg.logoUrl ?? ""} onChange={(e) => update("logoUrl", e.target.value || null)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Favicon URL</Label>
                  <Input placeholder="https://yoursite.com/favicon.ico" value={cfg.faviconUrl ?? ""} onChange={(e) => update("faviconUrl", e.target.value || null)} />
                </div>
              </div>

              {/* Color swatches */}
              <div>
                <Label className="mb-3 block">Colors</Label>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {[
                    { label: "Primary",   key: "primaryColor"   as const },
                    { label: "Secondary", key: "secondaryColor" as const },
                    { label: "Accent",    key: "accentColor"    as const },
                    { label: "Background",key: "bgColor"        as const },
                    { label: "Text",      key: "textColor"      as const },
                  ].map(({ label, key }) => (
                    <div key={key} className="space-y-2">
                      <Label className="text-xs text-muted-foreground">{label}</Label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={cfg[key]}
                          onChange={(e) => update(key, e.target.value)}
                          className="w-8 h-8 rounded-lg border border-border cursor-pointer"
                        />
                        <Input
                          value={cfg[key]}
                          onChange={(e) => update(key, e.target.value)}
                          className="h-8 text-xs font-mono"
                          maxLength={7}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Domain */}
        <TabsContent value="domain" className="mt-5">
          <Card>
            <CardContent className="p-5 space-y-5">
              <div className="space-y-1.5">
                <Label>Custom Domain</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="portal.youragency.com"
                    value={cfg.customDomain ?? ""}
                    onChange={(e) => update("customDomain", e.target.value || null)}
                  />
                  {cfg.domainVerified ? (
                    <Badge variant="success" className="shrink-0 flex items-center gap-1">
                      <Check className="w-3 h-3" />Verified
                    </Badge>
                  ) : (
                    <Button variant="outline" size="sm" className="shrink-0" onClick={handleVerifyDomain} disabled={verifying || !cfg.customDomain}>
                      {verifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      {verifying ? "Checking…" : "Verify"}
                    </Button>
                  )}
                </div>
              </div>

              {cfg.customDomain && !cfg.domainVerified && cfg.domainVerifyToken && (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                  <p className="text-sm font-medium text-amber-300">DNS Verification Required</p>
                  <p className="text-xs text-amber-400/70">Add this TXT record to your DNS provider:</p>
                  <div className="space-y-1 text-xs font-mono">
                    <div className="flex justify-between"><span className="text-muted-foreground">Type:</span><span>TXT</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Host:</span><span>@ or {cfg.customDomain}</span></div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Value:</span>
                      <code className="bg-black/30 px-2 py-0.5 rounded text-amber-300 truncate">{cfg.domainVerifyToken}</code>
                      <button onClick={() => { navigator.clipboard.writeText(cfg.domainVerifyToken!); toast.success("Copied!"); }}>
                        <Copy className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Default Portal URL</p>
                <div className="flex items-center gap-2">
                  <code className="text-xs text-primary">{`${process.env.NEXT_PUBLIC_APP_URL ?? "https://nexusai.app"}/portal/[token]`}</code>
                  <a href={`/agency/${agencySlug}`} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" />
                  </a>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Copy */}
        <TabsContent value="content" className="mt-5">
          <Card>
            <CardContent className="p-5 space-y-4">
              {[
                { label: "Tagline", key: "tagline" as const, placeholder: "AI-Powered Content for Your Brand" },
                { label: "Support Email", key: "supportEmail" as const, placeholder: "support@youragency.com" },
                { label: "Support URL", key: "supportUrl" as const, placeholder: "https://youragency.com/support" },
                { label: "Privacy Policy URL", key: "privacyUrl" as const, placeholder: "https://youragency.com/privacy" },
                { label: "Terms URL", key: "termsUrl" as const, placeholder: "https://youragency.com/terms" },
              ].map(({ label, key, placeholder }) => (
                <div key={key} className="space-y-1.5">
                  <Label>{label}</Label>
                  <Input placeholder={placeholder} value={(cfg[key] as string) ?? ""} onChange={(e) => update(key, e.target.value || null as any)} />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Email */}
        <TabsContent value="email" className="mt-5">
          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="space-y-1.5">
                <Label>From Name</Label>
                <Input placeholder="Acme Digital" value={cfg.emailFromName ?? ""} onChange={(e) => update("emailFromName", e.target.value || null)} />
              </div>
              <div className="space-y-1.5">
                <Label>From Email Address</Label>
                <Input placeholder="hello@acmedigital.com" value={cfg.emailFromAddress ?? ""} onChange={(e) => update("emailFromAddress", e.target.value || null)} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Features */}
        <TabsContent value="features" className="mt-5">
          <Card>
            <CardContent className="p-5 space-y-4">
              {[
                { key: "hideNexusAIBranding" as const, label: "Hide NexusAI Branding",   desc: "Remove 'Powered by NexusAI' from client portal"       },
                { key: "enableClientPortal"  as const, label: "Enable Client Portal",     desc: "Allow clients to access their portal via magic link"  },
                { key: "allowClientSignup"   as const, label: "Allow Client Self-Signup", desc: "Clients can sign up themselves instead of invite-only" },
                { key: "enableInvoicing"     as const, label: "Enable Invoicing",         desc: "Show invoices in client portal"                        },
              ].map(({ key, label, desc }) => (
                <div key={key} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                  <Switch checked={cfg[key] as boolean} onCheckedChange={(v) => update(key, v as any)} />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* CSS */}
        <TabsContent value="css" className="mt-5">
          <Card>
            <CardContent className="p-5">
              <Label className="mb-2 block">Custom CSS (injected into client portal)</Label>
              <Textarea
                className="font-mono text-xs min-h-[200px]"
                placeholder={`.portal-header {\n  background: #1a1a2e;\n}`}
                value={cfg.customCss ?? ""}
                onChange={(e) => update("customCss", e.target.value || null)}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Button
        size="lg"
        className="w-full bg-gradient-nexus border-0 text-white hover:opacity-90"
        onClick={handleSave}
        disabled={loading}
      >
        {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : saved ? <Check className="w-4 h-4 mr-2" /> : null}
        {saved ? "Saved!" : "Save White Label Settings"}
      </Button>
    </div>
  );
}
