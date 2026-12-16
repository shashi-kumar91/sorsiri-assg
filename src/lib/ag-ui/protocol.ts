import type { AgUiEventType, EngineKind, JsonPatchOp, MemoryChangeRecord, SharedState } from "@/lib/types";

export interface AgUiWireEvent {
  type: AgUiEventType;
  threadId?: string;
  runId?: string;
  stepName?: string;
  messageId?: string;
  role?: "assistant" | "user" | "tool";
  delta?: string | JsonPatchOp[];
  snapshot?: SharedState;
  toolCallId?: string;
  toolCallName?: string;
  parentMessageId?: string;
  content?: string;
  message?: string;
  code?: string;
  name?: string;
  value?: unknown;
  timestamp?: number;
}

export interface CustomMemoryProposalPayload {
  proposal: MemoryChangeRecord;
}

export interface CustomEngineMetaPayload {
  engine: EngineKind;
  model: string;
}

export const TOOL_CATALOG: Record<string, { label: string; description: string }> = {
  google_search: {
    label: "Google Search",
    description: "Searches current web sources through Gemini grounding and returns the actual queries and citations.",
  },
  openrouter_web_search: {
    label: "Web search",
    description: "Searches current web sources through OpenRouter's web plugin and returns citations.",
  },
  read_brand_memory: {
    label: "Read brand memory",
    description: "Loads active identity, positioning, voice, offers, and vocabulary guardrails.",
  },
  update_workspace_brief: {
    label: "Update workspace brief",
    description: "Synchronizes topic, audience, format, market, or tone into shared state.",
  },
  update_brand_memory: {
    label: "Update brand memory",
    description: "Applies a narrow, validated RFC 6902 patch to one brand memory field.",
  },
  propose_brand_memory_change: {
    label: "Request memory approval",
    description: "Pauses a core-identity edit for explicit human approval before mutating memory.",
  },
  update_draft: {
    label: "Publish DraftOutput",
    description: "Validates and writes structured title, body, and hashtags into /workspace/draft.",
  },
  validate_brand_voice: {
    label: "Validate voice & limits",
    description: "Checks the draft against preferred/avoided words and platform character budgets.",
  },
};

export function encodeSseEvent(event: AgUiWireEvent): string {
  const withTs: AgUiWireEvent = {
    ...event,
    timestamp: event.timestamp ?? Date.now(),
  };
  return `data: ${JSON.stringify(withTs)}\n\n`;
}

export interface ResolvedEngineConfig {
  agentConfigured: boolean;
  engine: EngineKind;
  provider: string;
  model: string;
  pydanticProxyUrl: string | null;
  apiKey: string | null;
}

/**
 * Resolves server-side agent backend configuration purely from process.env.
 * Never returns or logs raw secrets to clients.
 */
export function resolveEngineConfig(): ResolvedEngineConfig {
  const pydanticUrl = (process.env.PYDANTIC_AGUI_URL ?? "").trim();
  const configuredModel = (process.env.AI_MODEL ?? "").trim();

  if (pydanticUrl) {
    return {
      agentConfigured: true,
      engine: "pydantic-ai",
      provider: "Pydantic AI (FastAPI)",
      model: configuredModel || "pydantic-ai-remote",
      pydanticProxyUrl: pydanticUrl,
      apiKey: null,
    };
  }

  const geminiKey = (process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "").trim();
  const openaiKey = (process.env.OPENAI_API_KEY ?? "").trim();
  const openrouterKey = (process.env.OPENROUTER_API_KEY ?? "").trim();
  const anthropicKey = (process.env.ANTHROPIC_API_KEY ?? "").trim();
  const groqKey = (process.env.GROQ_API_KEY ?? "").trim();

  const prefix = configuredModel.includes(":") ? configuredModel.split(":")[0].toLowerCase() : "";
  const bareModel = configuredModel.includes(":") ? configuredModel.split(":").slice(1).join(":") : configuredModel;

  const openrouterDefault = (process.env.OPENROUTER_MODEL ?? "").trim().replace(/^openrouter:/i, "") || "nvidia/nemotron-3.5-lightning:free";

  if ((prefix === "google" || prefix === "google-gla" || prefix === "gemini") && geminiKey) {
    return {
      agentConfigured: true,
      engine: "gemini",
      provider: "Google Gemini",
      model: bareModel || "gemini-3.5-flash-lite",
      pydanticProxyUrl: null,
      apiKey: geminiKey,
    };
  }
  if (prefix === "openai" && openaiKey) {
    return {
      agentConfigured: true,
      engine: "openai",
      provider: "OpenAI",
      model: bareModel || "gpt-4o-mini",
      pydanticProxyUrl: null,
      apiKey: openaiKey,
    };
  }
  if (prefix === "openrouter" && openrouterKey) {
    return {
      agentConfigured: true,
      engine: "openrouter",
      provider: "OpenRouter",
      model: bareModel || openrouterDefault,
      pydanticProxyUrl: null,
      apiKey: openrouterKey,
    };
  }
  if (prefix === "anthropic" && anthropicKey) {
    return {
      agentConfigured: true,
      engine: "anthropic",
      provider: "Anthropic",
      model: bareModel || "claude-sonnet-4-5",
      pydanticProxyUrl: null,
      apiKey: anthropicKey,
    };
  }
  if (prefix === "groq" && groqKey) {
    return {
      agentConfigured: true,
      engine: "groq",
      provider: "Groq",
      model: bareModel || "llama-3.3-70b-versatile",
      pydanticProxyUrl: null,
      apiKey: groqKey,
    };
  }

  // Fallback to whichever provider key is present in the server environment.
  if (geminiKey) {
    return {
      agentConfigured: true,
      engine: "gemini",
      provider: "Google Gemini",
      model: prefix === "google" || prefix === "google-gla" || prefix === "gemini" ? bareModel || "gemini-3.5-flash-lite" : "gemini-3.5-flash-lite",
      pydanticProxyUrl: null,
      apiKey: geminiKey,
    };
  }
  if (openaiKey) {
    return {
      agentConfigured: true,
      engine: "openai",
      provider: "OpenAI",
      model: prefix === "openai" ? bareModel || "gpt-4o-mini" : "gpt-4o-mini",
      pydanticProxyUrl: null,
      apiKey: openaiKey,
    };
  }
  if (openrouterKey) {
    return {
      agentConfigured: true,
      engine: "openrouter",
      provider: "OpenRouter",
      model: prefix === "openrouter" ? bareModel || openrouterDefault : openrouterDefault,
      pydanticProxyUrl: null,
      apiKey: openrouterKey,
    };
  }
  if (anthropicKey) {
    return {
      agentConfigured: true,
      engine: "anthropic",
      provider: "Anthropic",
      model: prefix === "anthropic" ? bareModel || "claude-sonnet-4-5" : "claude-sonnet-4-5",
      pydanticProxyUrl: null,
      apiKey: anthropicKey,
    };
  }
  if (groqKey) {
    return {
      agentConfigured: true,
      engine: "groq",
      provider: "Groq",
      model: prefix === "groq" ? bareModel || "llama-3.3-70b-versatile" : "llama-3.3-70b-versatile",
      pydanticProxyUrl: null,
      apiKey: groqKey,
    };
  }

  return {
    agentConfigured: false,
    engine: "built-in",
    provider: "Built-in AG-UI Engine",
    model: "sia-agui-engine-v1",
    pydanticProxyUrl: null,
    apiKey: null,
  };
}

/**
 * Resolves an automatic fallback provider (OpenRouter) when the primary provider fails.
 */
export function resolveFallbackEngineConfig(primary: ResolvedEngineConfig): ResolvedEngineConfig | null {
  if (primary.engine === "openrouter") return null;
  const openrouterKey = (process.env.OPENROUTER_API_KEY ?? "").trim();
  if (!openrouterKey) return null;
  const fallbackRaw = (process.env.OPENROUTER_MODEL ?? process.env.FALLBACK_AI_MODEL ?? "").trim();
  const model = fallbackRaw.replace(/^openrouter:/i, "") || "nvidia/nemotron-3.5-lightning:free";
  return {
    agentConfigured: true,
    engine: "openrouter",
    provider: "OpenRouter",
    model,
    pydanticProxyUrl: null,
    apiKey: openrouterKey,
  };
}
