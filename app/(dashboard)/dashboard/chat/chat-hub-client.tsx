"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Plus,
  Send,
  Trash2,
  Pin,
  PinOff,
  MessageSquare,
  Bot,
  User,
  Loader2,
  Settings,
  Sparkles,
  Copy,
  Check,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  useChatStore,
  PROVIDER_MODELS,
  type ChatProvider,
  type ChatSession,
  type ChatMessage,
} from "@/store/chat-store";

const PROVIDER_LABELS: Record<ChatProvider, { label: string; color: string; bg: string }> = {
  OPENAI: { label: "OpenAI", color: "text-green-400", bg: "bg-green-500/10" },
  ANTHROPIC: { label: "Claude", color: "text-violet-400", bg: "bg-violet-500/10" },
  GOOGLE: { label: "Gemini", color: "text-blue-400", bg: "bg-blue-500/10" },
  XAI: { label: "Grok", color: "text-orange-400", bg: "bg-orange-500/10" },
  HIGGSFIELD: { label: "Higgsfield", color: "text-pink-400", bg: "bg-pink-500/10" },
};

interface Props {
  initialSessions: ChatSession[];
  configuredProviders: string[];
}

export function ChatHubClient({ initialSessions, configuredProviders }: Props) {
  const {
    sessions,
    activeSessionId,
    isStreaming,
    setSessions,
    addSession,
    removeSession,
    setActiveSession,
    addMessage,
    setStreaming,
    togglePin,
    updateSession,
  } = useChatStore();

  const [input, setInput] = useState("");
  const [newProvider, setNewProvider] = useState<ChatProvider>("OPENAI");
  const [newModel, setNewModel] = useState("gpt-4o");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setSessions(initialSessions);
    if (initialSessions.length > 0 && !activeSessionId) {
      setActiveSession(initialSessions[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeSession = sessions.find((s) => s.id === activeSessionId);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession?.messages.length]);

  async function createSession() {
    try {
      const res = await fetch("/api/chat/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "New Chat", provider: newProvider, model: newModel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      addSession({
        ...data.session,
        createdAt: data.session.createdAt,
        updatedAt: data.session.updatedAt,
        messages: [],
      });
      toast.success("New chat created");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to create chat");
    }
  }

  async function deleteSession(id: string) {
    try {
      await fetch(`/api/chat/sessions/${id}`, { method: "DELETE" });
      removeSession(id);
      toast.success("Chat deleted");
    } catch {
      toast.error("Failed to delete");
    }
  }

  async function handlePinToggle(id: string, currentPinned: boolean) {
    try {
      await fetch(`/api/chat/sessions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPinned: !currentPinned }),
      });
      togglePin(id);
    } catch {
      toast.error("Failed to update");
    }
  }

  const sendMessage = useCallback(async () => {
    if (!input.trim() || !activeSession || isStreaming) return;

    const content = input.trim();
    setInput("");
    setStreaming(true);

    // Optimistic user message
    const tempUserMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      sessionId: activeSession.id,
      role: "USER",
      content,
      provider: activeSession.provider,
      model: activeSession.model,
      createdAt: new Date().toISOString(),
    };
    addMessage(activeSession.id, tempUserMsg);

    try {
      const res = await fetch("/api/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: activeSession.id, content }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // Replace temp message + add assistant response
      const assistantMsg: ChatMessage = {
        id: data.assistantMessage.id,
        sessionId: activeSession.id,
        role: "ASSISTANT",
        content: data.assistantMessage.content,
        provider: data.assistantMessage.provider,
        model: data.assistantMessage.model,
        tokensUsed: data.assistantMessage.tokensUsed,
        costUsd: data.assistantMessage.costUsd,
        createdAt: data.assistantMessage.createdAt,
      };
      addMessage(activeSession.id, assistantMsg);

      // Update session title if first message
      if (activeSession.messages.length <= 1) {
        const title = content.length > 50 ? content.substring(0, 50) + "..." : content;
        updateSession(activeSession.id, { title });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to send message");
    } finally {
      setStreaming(false);
    }
  }, [input, activeSession, isStreaming, setStreaming, addMessage, updateSession]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  function copyToClipboard(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  const availableModels = PROVIDER_MODELS[newProvider] ?? [];

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden">
      {/* Sessions Sidebar */}
      <div className="w-72 border-r border-border flex flex-col bg-card/50">
        {/* New Chat Controls */}
        <div className="p-3 border-b border-border space-y-2">
          <div className="flex gap-2">
            <Select value={newProvider} onValueChange={(v: ChatProvider) => {
              setNewProvider(v);
              const models = PROVIDER_MODELS[v];
              if (models?.[0]) setNewModel(models[0].value);
            }}>
              <SelectTrigger className="h-8 text-xs flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(PROVIDER_LABELS) as ChatProvider[]).map((p) => (
                  <SelectItem key={p} value={p} disabled={!configuredProviders.includes(p)}>
                    <span className={cn("font-medium", PROVIDER_LABELS[p].color)}>
                      {PROVIDER_LABELS[p].label}
                    </span>
                    {!configuredProviders.includes(p) && (
                      <span className="text-muted-foreground ml-1">(no key)</span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" className="h-8 px-2" onClick={createSession}>
              <Plus className="w-3.5 h-3.5" />
            </Button>
          </div>
          <Select value={newModel} onValueChange={setNewModel}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {availableModels.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Session List */}
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {sessions.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground text-xs">
                No chats yet. Create one above.
              </div>
            ) : (
              sessions.map((session) => {
                const provCfg = PROVIDER_LABELS[session.provider];
                return (
                  <div
                    key={session.id}
                    className={cn(
                      "group flex items-center gap-2 rounded-lg px-3 py-2 cursor-pointer transition-all text-sm",
                      activeSessionId === session.id
                        ? "bg-primary/10 text-foreground"
                        : "hover:bg-muted text-muted-foreground"
                    )}
                    onClick={() => setActiveSession(session.id)}
                  >
                    <div className={cn("w-2 h-2 rounded-full shrink-0", provCfg.bg, provCfg.color.replace("text-", "bg-"))} />
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-xs font-medium">{session.title}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {provCfg.label} • {session.messages.length} msgs
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => { e.stopPropagation(); handlePinToggle(session.id, session.isPinned); }}
                        className="p-1 rounded hover:bg-muted"
                      >
                        {session.isPinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteSession(session.id); }}
                        className="p-1 rounded hover:bg-destructive/20 hover:text-destructive"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    {session.isPinned && (
                      <Pin className="w-3 h-3 text-primary shrink-0" />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {activeSession ? (
          <>
            {/* Chat Header */}
            <div className="h-12 border-b border-border px-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Badge className={cn("text-[10px]", PROVIDER_LABELS[activeSession.provider].bg, PROVIDER_LABELS[activeSession.provider].color)}>
                  {PROVIDER_LABELS[activeSession.provider].label}
                </Badge>
                <span className="text-xs text-muted-foreground">{activeSession.model}</span>
              </div>
              <span className="text-xs text-muted-foreground">
                {activeSession.messages.length} messages
              </span>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4">
              <div className="max-w-3xl mx-auto space-y-4">
                {activeSession.messages.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                      <Sparkles className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="font-semibold text-lg mb-1">Start a conversation</h3>
                    <p className="text-sm text-muted-foreground max-w-sm">
                      You&apos;re chatting with {PROVIDER_LABELS[activeSession.provider].label} ({activeSession.model}).
                      Type a message below to begin.
                    </p>
                  </div>
                )}

                {activeSession.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex gap-3",
                      msg.role === "USER" ? "justify-end" : "justify-start"
                    )}
                  >
                    {msg.role === "ASSISTANT" && (
                      <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", PROVIDER_LABELS[activeSession.provider].bg)}>
                        <Bot className={cn("w-4 h-4", PROVIDER_LABELS[activeSession.provider].color)} />
                      </div>
                    )}
                    <div
                      className={cn(
                        "rounded-2xl px-4 py-3 max-w-[80%] relative group",
                        msg.role === "USER"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      )}
                    >
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      {msg.role === "ASSISTANT" && (
                        <div className="flex items-center gap-2 mt-2 text-[10px] text-muted-foreground">
                          {msg.tokensUsed && <span>{msg.tokensUsed} tokens</span>}
                          {msg.costUsd && <span>• ${msg.costUsd.toFixed(6)}</span>}
                          <button
                            onClick={() => copyToClipboard(msg.content, msg.id)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded hover:bg-background"
                          >
                            {copiedId === msg.id ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      )}
                    </div>
                    {msg.role === "USER" && (
                      <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center shrink-0">
                        <User className="w-4 h-4 text-primary" />
                      </div>
                    )}
                  </div>
                ))}

                {isStreaming && (
                  <div className="flex gap-3">
                    <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", PROVIDER_LABELS[activeSession.provider].bg)}>
                      <Loader2 className={cn("w-4 h-4 animate-spin", PROVIDER_LABELS[activeSession.provider].color)} />
                    </div>
                    <div className="bg-muted rounded-2xl px-4 py-3">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:0ms]" />
                        <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:150ms]" />
                        <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:300ms]" />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            {/* Input */}
            <div className="border-t border-border p-4 shrink-0">
              <div className="max-w-3xl mx-auto flex gap-2">
                <Textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Message ${PROVIDER_LABELS[activeSession.provider].label}...`}
                  className="min-h-[44px] max-h-32 resize-none"
                  rows={1}
                  disabled={isStreaming}
                />
                <Button
                  onClick={sendMessage}
                  disabled={!input.trim() || isStreaming}
                  size="icon"
                  className="h-11 w-11 shrink-0 bg-gradient-nexus border-0 text-white hover:opacity-90"
                >
                  {isStreaming ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground text-center mt-2">
                Press Enter to send, Shift+Enter for new line
              </p>
            </div>
          </>
        ) : (
          /* No session selected */
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center mb-4">
              <MessageSquare className="w-10 h-10 text-primary" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Welcome to Chat Hub</h2>
            <p className="text-muted-foreground max-w-sm mb-6">
              Chat with OpenAI, Claude, Gemini, Grok, and Higgsfield — all in one place.
              Select a chat or create a new one.
            </p>
            {configuredProviders.length === 0 && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-sm">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <span className="text-amber-300">No API keys configured. Add them in Settings.</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
