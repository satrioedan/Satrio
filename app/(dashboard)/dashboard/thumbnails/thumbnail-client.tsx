"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Image,
  Plus,
  Loader2,
  Download,
  Trash2,
  Sparkles,
  Check,
  Palette,
  Monitor,
  Smartphone,
  Square,
  RotateCcw,
  Crop,
  Type,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  useThumbnailStore,
  type ThumbnailItem,
  type ThumbnailStyle,
  type ThumbnailVariant,
} from "@/store/thumbnail-store";
import Link from "next/link";

const STYLE_OPTIONS: { value: ThumbnailStyle; label: string; icon: React.ElementType; dimensions: string }[] = [
  { value: "YOUTUBE", label: "YouTube", icon: Monitor, dimensions: "1280×720" },
  { value: "INSTAGRAM", label: "Instagram", icon: Square, dimensions: "1080×1080" },
  { value: "TIKTOK", label: "TikTok", icon: Smartphone, dimensions: "1080×1920" },
  { value: "TWITTER", label: "Twitter/X", icon: Monitor, dimensions: "1200×675" },
  { value: "BLOG", label: "Blog", icon: Monitor, dimensions: "1200×630" },
  { value: "CUSTOM", label: "Custom", icon: Crop, dimensions: "1280×720" },
];

interface Props {
  initialThumbnails: ThumbnailItem[];
  hasApiKey: boolean;
}

export function ThumbnailClient({ initialThumbnails, hasApiKey }: Props) {
  const {
    thumbnails,
    isGenerating,
    editingId,
    setThumbnails,
    addThumbnail,
    updateThumbnail,
    removeThumbnail,
    setGenerating,
    setEditingId,
    selectVariant,
  } = useThumbnailStore();

  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<ThumbnailStyle>("YOUTUBE");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editOverlay, setEditOverlay] = useState("");

  useEffect(() => {
    setThumbnails(initialThumbnails);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleGenerate() {
    if (!title.trim() || !prompt.trim()) {
      toast.error("Title and prompt are required");
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/thumbnails/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), prompt: prompt.trim(), style, count: 6 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      addThumbnail({
        ...data.thumbnail,
        variants: data.thumbnail.variants ?? [],
        createdAt: data.thumbnail.createdAt,
      });
      toast.success("Thumbnails generated!");
      setTitle("");
      setPrompt("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await fetch(`/api/thumbnails?id=${id}`, { method: "DELETE" });
      removeThumbnail(id);
      toast.success("Deleted");
    } catch {
      toast.error("Failed to delete");
    }
  }

  async function handleSelect(thumbnailId: string, variantIndex: number) {
    selectVariant(thumbnailId, variantIndex);
    const thumbnail = thumbnails.find((t) => t.id === thumbnailId);
    const selectedUrl = thumbnail?.variants[variantIndex]?.url;
    if (selectedUrl) {
      try {
        await fetch("/api/thumbnails", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: thumbnailId, selectedUrl }),
        });
      } catch {}
    }
  }

  function openEditor(id: string) {
    setEditingId(id);
    setEditorOpen(true);
    setEditOverlay("");
  }

  const editingThumbnail = thumbnails.find((t) => t.id === editingId);

  return (
    <div className="space-y-6">
      {/* No API Key Warning */}
      {!hasApiKey && (
        <div className="flex items-center justify-between p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-400" />
            <div>
              <p className="text-sm font-medium text-amber-300">OpenAI API Key Required</p>
              <p className="text-xs text-amber-400/70">Thumbnail generation uses DALL-E 3</p>
            </div>
          </div>
          <Link href="/dashboard/settings/api-keys">
            <Button size="sm" className="bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30">
              Add Key <ArrowRight className="w-3 h-3 ml-1" />
            </Button>
          </Link>
        </div>
      )}

      {/* Generation Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="w-4 h-4 text-primary" />
            Generate Thumbnails
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Title / Topic</Label>
              <Input
                placeholder="e.g., 10 Tips for Better Productivity"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Style</Label>
              <Select value={style} onValueChange={(v: ThumbnailStyle) => setStyle(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STYLE_OPTIONS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label} ({s.dimensions})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Visual Description</Label>
            <Textarea
              placeholder="Describe the thumbnail you want: a person at a desk with charts in the background, bright colors, professional look..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
            />
          </div>
          <Button
            onClick={handleGenerate}
            disabled={isGenerating || !hasApiKey || !title.trim() || !prompt.trim()}
            className="w-full bg-gradient-nexus border-0 text-white hover:opacity-90 h-11"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Generating 6 Variants...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Generate 6 Thumbnail Variants
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Thumbnails Grid */}
      {thumbnails.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-2xl text-center">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
            <Image className="w-8 h-8 text-muted-foreground" />
          </div>
          <p className="font-medium">No thumbnails yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            Generate your first thumbnail above
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {thumbnails.map((thumbnail) => (
            <Card key={thumbnail.id} className="overflow-hidden">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">{thumbnail.title}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">
                      {format(new Date(thumbnail.createdAt), "MMM d, yyyy HH:mm")} •{" "}
                      {thumbnail.style} •{" "}
                      {thumbnail.variants.filter((v: ThumbnailVariant) => v.url).length} variants
                      {thumbnail.costUsd && ` • $${thumbnail.costUsd.toFixed(3)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        thumbnail.status === "COMPLETED" ? "success" :
                        thumbnail.status === "PROCESSING" ? "processing" :
                        thumbnail.status === "FAILED" ? "error" : "warning"
                      }
                    >
                      {thumbnail.status === "PROCESSING" && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                      {thumbnail.status}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEditor(thumbnail.id)}
                    >
                      <Palette className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => handleDelete(thumbnail.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {thumbnail.status === "COMPLETED" && thumbnail.variants.length > 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {thumbnail.variants
                      .filter((v: ThumbnailVariant) => v.url)
                      .map((variant: ThumbnailVariant, i: number) => (
                        <div
                          key={i}
                          className={cn(
                            "relative rounded-xl overflow-hidden border-2 cursor-pointer transition-all group",
                            variant.selected
                              ? "border-primary ring-2 ring-primary/30"
                              : "border-transparent hover:border-primary/50"
                          )}
                          onClick={() => handleSelect(thumbnail.id, i)}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={variant.url}
                            alt={variant.label}
                            className="w-full aspect-video object-cover"
                          />
                          {/* Overlay */}
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all flex items-center justify-center opacity-0 group-hover:opacity-100">
                            <div className="flex gap-2">
                              <a href={variant.url} download target="_blank" rel="noopener noreferrer">
                                <Button size="sm" variant="secondary" className="h-7 text-xs">
                                  <Download className="w-3 h-3 mr-1" />
                                  Download
                                </Button>
                              </a>
                            </div>
                          </div>
                          {/* Label */}
                          <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/70 to-transparent">
                            <p className="text-[10px] text-white font-medium">{variant.label}</p>
                          </div>
                          {/* Selected indicator */}
                          {variant.selected && (
                            <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                              <Check className="w-3.5 h-3.5 text-white" />
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                ) : thumbnail.status === "PROCESSING" ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="aspect-video rounded-xl bg-muted animate-pulse flex items-center justify-center">
                        <Loader2 className="w-6 h-6 text-muted-foreground/40 animate-spin" />
                      </div>
                    ))}
                  </div>
                ) : thumbnail.status === "FAILED" ? (
                  <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400">
                    {thumbnail.errorMsg ?? "Generation failed"}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Simple Editor Dialog */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Thumbnail Editor</DialogTitle>
          </DialogHeader>
          {editingThumbnail && editingThumbnail.selectedUrl && (
            <div className="space-y-4">
              {/* Preview */}
              <div className="relative rounded-xl overflow-hidden border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={editingThumbnail.selectedUrl}
                  alt="Selected thumbnail"
                  className="w-full"
                />
                {/* Text overlay preview */}
                {editOverlay && (
                  <div className="absolute inset-0 flex items-center justify-center p-4">
                    <div className="bg-black/60 backdrop-blur-sm rounded-xl px-6 py-4 max-w-[80%]">
                      <p className="text-white text-2xl font-bold text-center">
                        {editOverlay}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Editor Controls */}
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Type className="w-4 h-4" />
                    Text Overlay
                  </Label>
                  <Input
                    placeholder="Add title text overlay..."
                    value={editOverlay}
                    onChange={(e) => setEditOverlay(e.target.value)}
                  />
                </div>

                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" size="sm" className="text-xs">
                    <RotateCcw className="w-3 h-3 mr-1" />
                    Reset
                  </Button>
                  <Button variant="outline" size="sm" className="text-xs">
                    <Crop className="w-3 h-3 mr-1" />
                    Crop
                  </Button>
                  <Button variant="outline" size="sm" className="text-xs">
                    Brightness
                  </Button>
                  <Button variant="outline" size="sm" className="text-xs">
                    Contrast
                  </Button>
                  <Button variant="outline" size="sm" className="text-xs">
                    Saturation
                  </Button>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button className="bg-gradient-nexus border-0 text-white hover:opacity-90">
              <Download className="w-4 h-4 mr-2" />
              Export Thumbnail
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
