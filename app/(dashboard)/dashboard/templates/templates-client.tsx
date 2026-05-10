"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Plus,
  Search,
  FileText,
  Image,
  Type,
  Video,
  Hash,
  Copy,
  Check,
  Trash2,
  Edit3,
  Eye,
  LayoutTemplate,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  useTemplateStore,
  type TemplateItem,
  type TemplateType,
  type TemplateVariable,
} from "@/store/template-store";

const TYPE_CONFIG: Record<TemplateType, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  CAPTION: { label: "Caption", icon: Type, color: "text-violet-400", bg: "bg-violet-500/10" },
  THUMBNAIL: { label: "Thumbnail", icon: Image, color: "text-blue-400", bg: "bg-blue-500/10" },
  POST: { label: "Post", icon: FileText, color: "text-green-400", bg: "bg-green-500/10" },
  SEO: { label: "SEO", icon: Hash, color: "text-orange-400", bg: "bg-orange-500/10" },
  VIDEO_SCRIPT: { label: "Video Script", icon: Video, color: "text-pink-400", bg: "bg-pink-500/10" },
};

const CATEGORIES = ["travel", "tech", "food", "lifestyle", "fitness", "business", "education", "entertainment", "other"];

interface Props {
  initialTemplates: TemplateItem[];
}

export function TemplatesClient({ initialTemplates }: Props) {
  const {
    templates,
    activeTemplate,
    filterType,
    searchQuery,
    setTemplates,
    addTemplate,
    updateTemplate,
    removeTemplate,
    setActiveTemplate,
    setFilterType,
    setSearchQuery,
  } = useTemplateStore();

  const [createOpen, setCreateOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Form state
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formType, setFormType] = useState<TemplateType>("CAPTION");
  const [formCategory, setFormCategory] = useState("");
  const [formBody, setFormBody] = useState("");
  const [formVariables, setFormVariables] = useState<TemplateVariable[]>([]);
  const [formIsPublic, setFormIsPublic] = useState(false);

  // Use template state
  const [useVariables, setUseVariables] = useState<Record<string, string>>({});
  const [useResult, setUseResult] = useState("");

  useEffect(() => {
    setTemplates(initialTemplates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    setFormName("");
    setFormDescription("");
    setFormType("CAPTION");
    setFormCategory("");
    setFormBody("");
    setFormVariables([]);
    setFormIsPublic(false);
    setEditMode(false);
  }

  function openCreate() {
    resetForm();
    setCreateOpen(true);
  }

  function openEdit(template: TemplateItem) {
    setFormName(template.name);
    setFormDescription(template.description ?? "");
    setFormType(template.type);
    setFormCategory(template.category ?? "");
    setFormBody(template.content.body);
    setFormVariables(template.variables);
    setFormIsPublic(template.isPublic);
    setEditMode(true);
    setActiveTemplate(template);
    setCreateOpen(true);
  }

  function openPreview(template: TemplateItem) {
    setActiveTemplate(template);
    // Initialize use variables with defaults
    const vars: Record<string, string> = {};
    template.variables.forEach((v) => { vars[v.name] = v.defaultValue; });
    setUseVariables(vars);
    setUseResult("");
    setPreviewOpen(true);
  }

  function addVariable() {
    setFormVariables([
      ...formVariables,
      { name: `var_${formVariables.length + 1}`, label: "New Variable", defaultValue: "", type: "text" },
    ]);
  }

  function updateVariable(index: number, updates: Partial<TemplateVariable>) {
    setFormVariables(formVariables.map((v, i) => (i === index ? { ...v, ...updates } : v)));
  }

  function removeVariable(index: number) {
    setFormVariables(formVariables.filter((_, i) => i !== index));
  }

  async function handleSave() {
    if (!formName.trim() || !formBody.trim()) {
      toast.error("Name and body are required");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name: formName.trim(),
        description: formDescription.trim() || null,
        type: formType,
        category: formCategory || null,
        content: { body: formBody },
        variables: formVariables,
        isPublic: formIsPublic,
      };

      if (editMode && activeTemplate) {
        const res = await fetch(`/api/templates/${activeTemplate.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        updateTemplate(activeTemplate.id, {
          ...payload,
          content: payload.content,
          variables: payload.variables,
          updatedAt: new Date().toISOString(),
        });
        toast.success("Template updated!");
      } else {
        const res = await fetch("/api/templates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        addTemplate({
          ...data.template,
          content: data.template.content,
          variables: data.template.variables ?? [],
          createdAt: data.template.createdAt,
          updatedAt: data.template.updatedAt,
        });
        toast.success("Template created!");
      }

      setCreateOpen(false);
      resetForm();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await fetch(`/api/templates/${id}`, { method: "DELETE" });
      removeTemplate(id);
      toast.success("Template deleted");
    } catch {
      toast.error("Failed to delete");
    }
  }

  async function handleUseTemplate() {
    if (!activeTemplate) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/templates/${activeTemplate.id}/use`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variables: useVariables }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUseResult(data.result);
      toast.success("Template applied!");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to use template");
    } finally {
      setLoading(false);
    }
  }

  function copyText(text: string) {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    toast.success("Copied!");
    setTimeout(() => setCopiedText(null), 2000);
  }

  // Filter templates
  const filtered = templates.filter((t) => {
    if (filterType !== "ALL" && t.type !== filterType) return false;
    if (searchQuery && !t.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search templates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-sm"
            />
          </div>
          <Select value={filterType} onValueChange={(v) => setFilterType(v as any)}>
            <SelectTrigger className="w-40 h-9">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Types</SelectItem>
              {(Object.keys(TYPE_CONFIG) as TemplateType[]).map((t) => (
                <SelectItem key={t} value={t}>{TYPE_CONFIG[t].label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={openCreate} className="bg-gradient-nexus border-0 text-white hover:opacity-90">
          <Plus className="w-4 h-4 mr-2" />
          New Template
        </Button>
      </div>

      {/* Templates Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-2xl text-center">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
            <LayoutTemplate className="w-8 h-8 text-muted-foreground" />
          </div>
          <p className="font-medium">No templates yet</p>
          <p className="text-sm text-muted-foreground mt-1 mb-4">
            Create reusable templates for captions, posts, and more
          </p>
          <Button onClick={openCreate} variant="outline" size="sm">
            <Plus className="w-3.5 h-3.5 mr-1" />
            Create Your First Template
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((template) => {
            const cfg = TYPE_CONFIG[template.type];
            const Icon = cfg.icon;
            return (
              <Card key={template.id} className="card-hover group">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", cfg.bg)}>
                      <Icon className={cn("w-5 h-5", cfg.color)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold truncate">{template.name}</h3>
                        <Badge variant="outline" className="text-[10px] shrink-0">{cfg.label}</Badge>
                      </div>
                      {template.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {template.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-2 text-[10px] text-muted-foreground">
                        {template.category && <Badge variant="secondary" className="text-[10px]">{template.category}</Badge>}
                        <span>{template.variables.length} vars</span>
                        <span>•</span>
                        <span>Used {template.usageCount}x</span>
                      </div>
                    </div>
                  </div>

                  {/* Preview snippet */}
                  <div className="mt-3 p-2 rounded-lg bg-muted/50 border border-border">
                    <p className="text-[11px] text-muted-foreground line-clamp-3 font-mono">
                      {template.content.body}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 h-7 text-xs"
                      onClick={() => openPreview(template)}
                    >
                      <Eye className="w-3 h-3 mr-1" />
                      Use
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => openEdit(template)}
                    >
                      <Edit3 className="w-3 h-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() => handleDelete(template.id)}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editMode ? "Edit Template" : "Create New Template"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input
                  placeholder="e.g., YouTube Hook Caption"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={formType} onValueChange={(v: TemplateType) => setFormType(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(TYPE_CONFIG) as TemplateType[]).map((t) => (
                      <SelectItem key={t} value={t}>{TYPE_CONFIG[t].label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={formCategory} onValueChange={setFormCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Input
                  placeholder="Brief description..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Template Body *</Label>
              <Textarea
                placeholder={`Use {{variable_name}} for dynamic content.\n\nExample:\n🎬 {{hook}}\n\n{{main_content}}\n\n#{{hashtag1}} #{{hashtag2}}`}
                value={formBody}
                onChange={(e) => setFormBody(e.target.value)}
                rows={8}
                className="font-mono text-sm"
              />
              <p className="text-[10px] text-muted-foreground">
                Use {"{{variable_name}}"} syntax for dynamic placeholders
              </p>
            </div>

            {/* Variables */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Variables</Label>
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={addVariable}>
                  <Plus className="w-3 h-3 mr-1" />
                  Add Variable
                </Button>
              </div>
              {formVariables.map((v, i) => (
                <div key={i} className="flex gap-2 items-start p-3 rounded-lg bg-muted/50 border border-border">
                  <div className="flex-1 grid grid-cols-3 gap-2">
                    <Input
                      placeholder="name"
                      value={v.name}
                      onChange={(e) => updateVariable(i, { name: e.target.value })}
                      className="text-xs h-8"
                    />
                    <Input
                      placeholder="Label"
                      value={v.label}
                      onChange={(e) => updateVariable(i, { label: e.target.value })}
                      className="text-xs h-8"
                    />
                    <Input
                      placeholder="Default value"
                      value={v.defaultValue}
                      onChange={(e) => updateVariable(i, { defaultValue: e.target.value })}
                      className="text-xs h-8"
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-destructive"
                    onClick={() => removeVariable(i)}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCreateOpen(false); resetForm(); }}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={loading || !formName.trim() || !formBody.trim()}
              className="bg-gradient-nexus border-0 text-white hover:opacity-90"
            >
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              {editMode ? "Update Template" : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Use/Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Use Template: {activeTemplate?.name}</DialogTitle>
          </DialogHeader>
          {activeTemplate && (
            <div className="space-y-4 py-2">
              {/* Variables inputs */}
              {activeTemplate.variables.length > 0 && (
                <div className="space-y-3">
                  <Label className="text-xs text-muted-foreground">Fill in variables:</Label>
                  {activeTemplate.variables.map((v) => (
                    <div key={v.name} className="space-y-1">
                      <Label className="text-xs">{v.label}</Label>
                      {v.type === "textarea" ? (
                        <Textarea
                          value={useVariables[v.name] ?? v.defaultValue}
                          onChange={(e) => setUseVariables({ ...useVariables, [v.name]: e.target.value })}
                          rows={2}
                          className="text-sm"
                        />
                      ) : (
                        <Input
                          value={useVariables[v.name] ?? v.defaultValue}
                          onChange={(e) => setUseVariables({ ...useVariables, [v.name]: e.target.value })}
                          placeholder={v.defaultValue}
                          className="text-sm"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Generate */}
              <Button onClick={handleUseTemplate} disabled={loading} className="w-full">
                {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                Apply Template
              </Button>

              {/* Result */}
              {useResult && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">Result:</Label>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => copyText(useResult)}
                    >
                      {copiedText === useResult ? <Check className="w-3 h-3 mr-1 text-green-400" /> : <Copy className="w-3 h-3 mr-1" />}
                      Copy
                    </Button>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50 border border-border">
                    <p className="text-sm whitespace-pre-wrap">{useResult}</p>
                  </div>
                </div>
              )}

              {/* Raw template preview */}
              {!useResult && (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Template preview:</Label>
                  <div className="p-3 rounded-lg bg-muted/50 border border-border">
                    <p className="text-xs font-mono whitespace-pre-wrap text-muted-foreground">
                      {activeTemplate.content.body}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
