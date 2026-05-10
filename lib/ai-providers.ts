/**
 * Unified AI Provider Client
 * Supports: OpenAI, Anthropic (Claude), Google (Gemini), xAI (Grok), Higgsfield
 */

export type ChatProvider = "OPENAI" | "ANTHROPIC" | "GOOGLE" | "XAI" | "HIGGSFIELD";

interface ChatCompletionParams {
  provider: ChatProvider;
  model: string;
  messages: { role: "user" | "assistant" | "system"; content: string }[];
  apiKey: string;
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
}

interface ChatCompletionResult {
  content: string;
  tokensUsed: number;
  model: string;
  finishReason: string;
}

// Provider-specific API endpoints
const PROVIDER_CONFIG: Record<ChatProvider, { baseUrl: string; headerKey: string }> = {
  OPENAI: {
    baseUrl: "https://api.openai.com/v1/chat/completions",
    headerKey: "Authorization",
  },
  ANTHROPIC: {
    baseUrl: "https://api.anthropic.com/v1/messages",
    headerKey: "x-api-key",
  },
  GOOGLE: {
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/models",
    headerKey: "x-goog-api-key",
  },
  XAI: {
    baseUrl: "https://api.x.ai/v1/chat/completions",
    headerKey: "Authorization",
  },
  HIGGSFIELD: {
    baseUrl: "https://api.higgsfield.ai/v1/chat/completions",
    headerKey: "Authorization",
  },
};

// Estimate cost per token (approximate)
export const TOKEN_COSTS: Record<string, { input: number; output: number }> = {
  "gpt-4o": { input: 0.0025 / 1000, output: 0.01 / 1000 },
  "gpt-4o-mini": { input: 0.00015 / 1000, output: 0.0006 / 1000 },
  "gpt-4-turbo": { input: 0.01 / 1000, output: 0.03 / 1000 },
  "o1-preview": { input: 0.015 / 1000, output: 0.06 / 1000 },
  "o1-mini": { input: 0.003 / 1000, output: 0.012 / 1000 },
  "claude-sonnet-4-20250514": { input: 0.003 / 1000, output: 0.015 / 1000 },
  "claude-3-5-sonnet-20241022": { input: 0.003 / 1000, output: 0.015 / 1000 },
  "claude-3-5-haiku-20241022": { input: 0.0008 / 1000, output: 0.004 / 1000 },
  "claude-3-opus-20240229": { input: 0.015 / 1000, output: 0.075 / 1000 },
  "gemini-2.0-flash": { input: 0.0001 / 1000, output: 0.0004 / 1000 },
  "gemini-1.5-pro": { input: 0.00125 / 1000, output: 0.005 / 1000 },
  "gemini-1.5-flash": { input: 0.000075 / 1000, output: 0.0003 / 1000 },
  "grok-2": { input: 0.002 / 1000, output: 0.01 / 1000 },
  "grok-2-mini": { input: 0.0002 / 1000, output: 0.001 / 1000 },
  "higgsfield-chat": { input: 0.001 / 1000, output: 0.003 / 1000 },
};

export function estimateCost(model: string, inputTokens: number, outputTokens: number): number {
  const costs = TOKEN_COSTS[model];
  if (!costs) return 0;
  return inputTokens * costs.input + outputTokens * costs.output;
}

export async function chatCompletion(params: ChatCompletionParams): Promise<ChatCompletionResult> {
  const { provider, model, messages, apiKey, maxTokens = 4096, temperature = 0.7 } = params;

  switch (provider) {
    case "OPENAI":
    case "XAI":
    case "HIGGSFIELD":
      return callOpenAICompatible(params);
    case "ANTHROPIC":
      return callAnthropic(params);
    case "GOOGLE":
      return callGoogle(params);
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}

async function callOpenAICompatible(params: ChatCompletionParams): Promise<ChatCompletionResult> {
  const { provider, model, messages, apiKey, maxTokens = 4096, temperature = 0.7 } = params;
  const config = PROVIDER_CONFIG[provider];

  const response = await fetch(config.baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      [config.headerKey]: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: maxTokens,
      temperature,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `${provider} API error: ${response.status}`);
  }

  const data = await response.json();
  const choice = data.choices?.[0];
  const usage = data.usage;

  return {
    content: choice?.message?.content ?? "",
    tokensUsed: (usage?.prompt_tokens ?? 0) + (usage?.completion_tokens ?? 0),
    model: data.model ?? model,
    finishReason: choice?.finish_reason ?? "stop",
  };
}

async function callAnthropic(params: ChatCompletionParams): Promise<ChatCompletionResult> {
  const { model, messages, apiKey, maxTokens = 4096, temperature = 0.7 } = params;

  // Anthropic uses a different format — separate system from messages
  const systemMsg = messages.find((m) => m.role === "system");
  const userMessages = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  const body: Record<string, unknown> = {
    model,
    max_tokens: maxTokens,
    temperature,
    messages: userMessages,
  };
  if (systemMsg) body.system = systemMsg.content;

  const response = await fetch(PROVIDER_CONFIG.ANTHROPIC.baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `Anthropic API error: ${response.status}`);
  }

  const data = await response.json();
  const content = data.content?.[0]?.text ?? "";
  const inputTokens = data.usage?.input_tokens ?? 0;
  const outputTokens = data.usage?.output_tokens ?? 0;

  return {
    content,
    tokensUsed: inputTokens + outputTokens,
    model: data.model ?? model,
    finishReason: data.stop_reason ?? "end_turn",
  };
}

async function callGoogle(params: ChatCompletionParams): Promise<ChatCompletionResult> {
  const { model, messages, apiKey, maxTokens = 4096, temperature = 0.7 } = params;

  // Gemini format
  const systemInstruction = messages.find((m) => m.role === "system")?.content;
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const url = `${PROVIDER_CONFIG.GOOGLE.baseUrl}/${model}:generateContent?key=${apiKey}`;

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      maxOutputTokens: maxTokens,
      temperature,
    },
  };
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `Google API error: ${response.status}`);
  }

  const data = await response.json();
  const candidate = data.candidates?.[0];
  const content = candidate?.content?.parts?.[0]?.text ?? "";
  const usageMeta = data.usageMetadata;
  const tokensUsed = (usageMeta?.promptTokenCount ?? 0) + (usageMeta?.candidatesTokenCount ?? 0);

  return {
    content,
    tokensUsed,
    model,
    finishReason: candidate?.finishReason ?? "STOP",
  };
}

// Streaming support for OpenAI-compatible providers
export async function* streamChatCompletion(params: ChatCompletionParams): AsyncGenerator<string> {
  const { provider, model, messages, apiKey, maxTokens = 4096, temperature = 0.7 } = params;

  if (provider === "GOOGLE") {
    // Gemini doesn't support standard SSE streaming the same way — fall back to non-stream
    const result = await callGoogle(params);
    yield result.content;
    return;
  }

  if (provider === "ANTHROPIC") {
    // Anthropic streaming
    yield* streamAnthropic(params);
    return;
  }

  // OpenAI-compatible streaming (OpenAI, xAI, Higgsfield)
  const config = PROVIDER_CONFIG[provider];
  const response = await fetch(config.baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      [config.headerKey]: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: maxTokens,
      temperature,
      stream: true,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `${provider} API error: ${response.status}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data: ")) continue;
      const data = trimmed.slice(6);
      if (data === "[DONE]") return;

      try {
        const parsed = JSON.parse(data);
        const content = parsed.choices?.[0]?.delta?.content;
        if (content) yield content;
      } catch {
        // skip malformed JSON
      }
    }
  }
}

async function* streamAnthropic(params: ChatCompletionParams): AsyncGenerator<string> {
  const { model, messages, apiKey, maxTokens = 4096, temperature = 0.7 } = params;

  const systemMsg = messages.find((m) => m.role === "system");
  const userMessages = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  const body: Record<string, unknown> = {
    model,
    max_tokens: maxTokens,
    temperature,
    messages: userMessages,
    stream: true,
  };
  if (systemMsg) body.system = systemMsg.content;

  const response = await fetch(PROVIDER_CONFIG.ANTHROPIC.baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message ?? `Anthropic API error: ${response.status}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data: ")) continue;
      const data = trimmed.slice(6);

      try {
        const parsed = JSON.parse(data);
        if (parsed.type === "content_block_delta") {
          const text = parsed.delta?.text;
          if (text) yield text;
        }
      } catch {
        // skip
      }
    }
  }
}
