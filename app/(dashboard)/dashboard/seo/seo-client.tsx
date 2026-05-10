"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Search,
  Sparkles,
  Loader2,
  Copy,
  Check,
  Hash,
  TrendingUp,
  AlertTriangle,
  Target,
  Lightbulb,
  Trash2,
  Youtube,
  Instagram,
  ArrowRight,
  BarChart3,
  Type,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useSEOStore, type SEOResult } from "@/store/seo-store";
import Link from "next/link";

const PLATFORMS = [
  { value: "youtube", label: "YouTube", icon: Youtube },
  { value: "instagram", label: "Instagram", icon: Instagram },
  { value: "tiktok", label: "TikTok", icon: TrendingUp },
  { value: "blog", label: "Blog/SEO", icon: FileText },
  { value: "twitter", label: "Twitter/X", icon: Hash },
];

const PROVIDERS = [
  { value: "OPENAI", label: "OpenAI (GPT-4o Mini)" },
  { value: "ANTHROPIC", label: "Claude (Haiku)" },
  { value: "GOOGLE", label: "Gemini Flash" },
  { value: "XAI", label: "Grok Mini" },
];

interface Props {
  initialAnalyses: SEOResult[];
  configuredProviders: string[];
}

export function SEOClient({ initialAnalyses, configuredProviders }: Props) {
  const { results, activeResult, isAnalyzing, setResults, addResult, removeResult, setActiveResult, setAnalyzing } = useSEOStore();

  const [inputText, setInputText] = useState("");
  const [platform, setPlatform] = useState("youtube");
  const [provider, setProvider] = useState("OPENAI");
  const [copiedText, setCopiedText] = useState<string | null>(null);

  useEffect(() => {
    setResults(initialAnalyses);
    if (initialAnalyses.length > 0) setActiveResult(initialAnalyses[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAnalyze() {
    if (!inputText.trim()) {
      toast.error("Please enter content to analyze");
      return;
    }

    setAnalyzing(true);
    try {
      const res = await fetch("/api/seo/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inputText: inputText.trim(), platform, provider }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      addResult(data.analysis);
      toast.success("SEO analysis complete!");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Analysis failed");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await fetch(`/api/seo?id=${id}`, { method: "DELETE" });
      removeResult(id);
      toast.success("Deleted");
    } catch {
      toast.error("Failed to delete");
    }
  }

  function copyText(text: string) {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedText(null), 2000);
  }

  function getScoreColor(score: number) {
    if (score >= 75) return "text-green-400";
    if (score >= 50) return "text-yellow-400";
    return "text-red-400";
  }

  function getScoreLabel(score: number) {
    if (score >= 80) return "Excellent";
    if (score >= 60) return "Good";
    if (score >= 40) return "Average";
    return "Needs Work";
  }

  const availableProviders = PROVIDERS.filter((p) => configuredProviders.includes(p.value));

  return (
    <div className="space-y-6">
      {/* No providers */}
      {availableProviders.length === 0 && (
        <div className="flex items-center justify-between p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <div>
              <p className="text-sm font-medium text-amber-300">No AI provider configured</p>
              <p className="text-xs text-amber-400/70">Add an OpenAI, Anthropic, Google, or xAI key to use SEO Suite</p>
            </div>
          </div>
          <Link href="/dashboard/settings/api-keys">
            <Button size="sm" className="bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30">
              Add Key <ArrowRight className="w-3 h-3 ml-1" />
            </Button>
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Input Panel */}
        <div className="lg:col-span-1 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Search className="w-4 h-4 text-primary" />
                Analyze Content
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Content / Topic</Label>
                <Textarea
                  placeholder="Enter your video title, post idea, or topic to optimize..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  rows={5}
                />
                <p className="text-[10px] text-muted-foreground text-right">{inputText.length}/2000</p>
              </div>

              <div className="space-y-2">
                <Label>Platform</Label>
                <Select value={platform} onValueChange={setPlatform}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PLATFORMS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>AI Provider</Label>
                <Select value={provider} onValueChange={setProvider}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {availableProviders.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button
                onClick={handleAnalyze}
                disabled={isAnalyzing || !inputText.trim() || availableProviders.length === 0}
                className="w-full bg-gradient-nexus border-0 text-white hover:opacity-90"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Analyze SEO
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* History */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-muted-foreground">Recent Analyses</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {results.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">No analyses yet</p>
              ) : (
                <div className="divide-y divide-border max-h-64 overflow-y-auto">
                  {results.slice(0, 10).map((r) => (
                    <div
                      key={r.id}
                      className={cn(
                        "flex items-center gap-2 px-4 py-3 cursor-pointer transition-colors",
                        activeResult?.id === r.id ? "bg-primary/5" : "hover:bg-muted/50"
                      )}
                      onClick={() => setActiveResult(r)}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate">{r.inputText}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {r.platform} • Score: {r.seoScore}/100
                        </p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(r.id); }}
                        className="p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-2">
          {activeResult ? (
            <div className="space-y-4">
              {/* Scores */}
              <div className="grid grid-cols-2 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">SEO Score</span>
                      <span className={cn("text-2xl font-bold", getScoreColor(activeResult.seoScore))}>
                        {activeResult.seoScore}
                      </span>
                    </div>
                    <Progress value={activeResult.seoScore} className="h-2" />
                    <p className="text-xs text-muted-foreground mt-1">{getScoreLabel(activeResult.seoScore)}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">Clickbait Score</span>
                      <span className={cn("text-2xl font-bold", getScoreColor(100 - activeResult.clickbaitScore))}>
                        {activeResult.clickbaitScore}
                      </span>
                    </div>
                    <Progress value={activeResult.clickbaitScore} className="h-2" />
                    <p className="text-xs text-muted-foreground mt-1">
                      {activeResult.clickbaitScore > 70 ? "High clickbait" : activeResult.clickbaitScore > 40 ? "Balanced" : "Low clickbait"}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Tabs */}
              <Card>
                <Tabs defaultValue="titles" className="w-full">
                  <div className="px-4 pt-4">
                    <TabsList className="w-full grid grid-cols-5">
                      <TabsTrigger value="titles" className="text-xs">
                        <Type className="w-3 h-3 mr-1" />
                        Titles
                      </TabsTrigger>
                      <TabsTrigger value="descriptions" className="text-xs">
                        <FileText className="w-3 h-3 mr-1" />
                        Desc
                      </TabsTrigger>
                      <TabsTrigger value="hashtags" className="text-xs">
                        <Hash className="w-3 h-3 mr-1" />
                        Tags
                      </TabsTrigger>
                      <TabsTrigger value="keywords" className="text-xs">
                        <Target className="w-3 h-3 mr-1" />
                        Keywords
                      </TabsTrigger>
                      <TabsTrigger value="tips" className="text-xs">
                        <Lightbulb className="w-3 h-3 mr-1" />
                        Tips
                      </TabsTrigger>
                    </TabsList>
                  </div>

                  {/* Titles */}
                  <TabsContent value="titles" className="p-4 space-y-2">
                    {activeResult.titles.map((title, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 group hover:bg-muted transition-colors"
                      >
                        <span className="text-xs text-muted-foreground w-5 shrink-0">#{i + 1}</span>
                        <p className="text-sm flex-1">{title}</p>
                        <div className="flex items-center gap-1">
                          <Badge variant="outline" className="text-[10px]">{title.length} chars</Badge>
                          <button
                            onClick={() => copyText(title)}
                            className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-background transition-all"
                          >
                            {copiedText === title ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </TabsContent>

                  {/* Descriptions */}
                  <TabsContent value="descriptions" className="p-4 space-y-3">
                    {activeResult.descriptions.map((desc, i) => (
                      <div key={i} className="p-3 rounded-lg bg-muted/50 group hover:bg-muted transition-colors">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <Badge variant="outline" className="text-[10px] shrink-0">Option {i + 1}</Badge>
                          <button
                            onClick={() => copyText(desc)}
                            className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-background transition-all"
                          >
                            {copiedText === desc ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <p className="text-sm text-muted-foreground whitespace-pre-wrap">{desc}</p>
                        <p className="text-[10px] text-muted-foreground mt-2">{desc.length} characters</p>
                      </div>
                    ))}
                  </TabsContent>

                  {/* Hashtags */}
                  <TabsContent value="hashtags" className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs text-muted-foreground">{activeResult.hashtags.length} hashtags</span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => copyText(activeResult.hashtags.map((h) => `#${h}`).join(" "))}
                      >
                        <Copy className="w-3 h-3 mr-1" />
                        Copy All
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activeResult.hashtags.map((tag, i) => (
                        <button
                          key={i}
                          onClick={() => copyText(`#${tag}`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20 transition-colors"
                        >
                          <Hash className="w-3 h-3" />
                          {tag}
                        </button>
                      ))}
                    </div>
                  </TabsContent>

                  {/* Keywords */}
                  <TabsContent value="keywords" className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs text-muted-foreground">{activeResult.keywords.length} keywords</span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => copyText(activeResult.keywords.join(", "))}
                      >
                        <Copy className="w-3 h-3 mr-1" />
                        Copy All
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activeResult.keywords.map((kw, i) => (
                        <Badge key={i} variant="secondary" className="text-xs cursor-pointer" onClick={() => copyText(kw)}>
                          {kw}
                        </Badge>
                      ))}
                    </div>
                  </TabsContent>

                  {/* Tips */}
                  <TabsContent value="tips" className="p-4 space-y-2">
                    {activeResult.suggestions.map((tip, i) => (
                      <div key={i} className="flex gap-3 p-3 rounded-lg bg-muted/50">
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <Lightbulb className="w-3 h-3 text-primary" />
                        </div>
                        <p className="text-sm text-muted-foreground">{tip}</p>
                      </div>
                    ))}
                  </TabsContent>
                </Tabs>
              </Card>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 border border-dashed border-border rounded-2xl text-center">
              <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
                <BarChart3 className="w-8 h-8 text-muted-foreground" />
              </div>
              <p className="font-medium">No analysis selected</p>
              <p className="text-sm text-muted-foreground mt-1">
                Enter content and click Analyze to get SEO recommendations
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
