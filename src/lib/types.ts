export type ViewMode = "split" | "focus" | "canvas";
export type Tone = "Professional" | "Conversational" | "Thoughtful" | "Bold";
export type Platform = "LinkedIn" | "X";
export type OutputFormat = "linkedin" | "x" | "website" | "hiring";
export type Market = "Global" | "India" | "United Kingdom" | "United States" | "UAE";
export type BrandMode = "presence" | "global";
export type DraftStatus = "idle" | "generating" | "ready" | "error";
export type ToolStatus = "pending" | "running" | "complete" | "error";
export type RunStatus = "idle" | "running" | "complete" | "error" | "stopped";
export type OutputStatus = "draft" | "approved";
export type EnginePreference = "auto" | "built-in";
export type EngineKind = "built-in" | "gemini" | "openai" | "openrouter" | "anthropic" | "groq" | "pydantic-ai";

export interface Draft {
  title: string;
  body: string;
  hashtags: string[];
}

export interface BrandMemory {
  mode: BrandMode;
  name: string;
  role: string;
  description: string;
  positioning: string;
  audience: string;
  voice: string;
  personality: Tone;
  products: string;
  offers: string;
  markets: Market[];
  wordsUse: string[];
  wordsAvoid: string[];
  stories: string;
  proofPoints: string;
  updatedBy: "user" | "sia";
  lastUpdatedFields: string[];
  updatedAt: string;
}

export interface WorkspaceBrief {
  topic: string;
  audience: string;
  tone: Tone;
  platform: Platform;
  outputFormat: OutputFormat;
  market: Market;
  draft: Draft;
  status: DraftStatus;
  selectedOutputId: string | null;
  draftUpdatedBy?: "user" | "sia";
  lastUpdatedFields?: string[];
}

export interface SharedState {
  brand: BrandMemory;
  workspace: {
    topic: string;
    audience: string;
    tone: Tone;
    platform: Platform;
    outputFormat: OutputFormat;
    market: Market;
    draft: Draft | null;
  };
}

export interface OutputArtifact {
  id: string;
  conversationId: string | null;
  title: string;
  body: string;
  hashtags: string[];
  format: OutputFormat;
  market: Market;
  tone: Tone;
  audience: string;
  brandName: string;
  brandMode: BrandMode;
  status: OutputStatus;
  version: number;
  parentOutputId: string | null;
  sourceRunId: string | null;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: "image" | "audio" | "document" | "file";
  textExcerpt?: string;
  previewDataUrl?: string;
}

export type MemoryFieldKey =
  | "name"
  | "role"
  | "description"
  | "positioning"
  | "audience"
  | "voice"
  | "personality"
  | "products"
  | "offers"
  | "stories"
  | "proofPoints"
  | "wordsUse"
  | "wordsAvoid"
  | "markets";

export interface MemoryChangeRecord {
  id: string;
  mode: BrandMode;
  field: MemoryFieldKey;
  label: string;
  previousValue: string | string[];
  nextValue: string | string[];
  reason?: string;
  status: "pending" | "applied" | "rejected" | "reverted";
}

export interface Message {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  status: "complete" | "streaming" | "error" | "stopped";
  attachments: ChatAttachment[];
  artifactId: string | null;
  runId: string | null;
  memoryProposal: MemoryChangeRecord | null;
  feedback: "up" | "down" | null;
  seq: number;
  createdAt: string;
}

export type AgUiEventType =
  | "RUN_STARTED"
  | "RUN_FINISHED"
  | "RUN_ERROR"
  | "STEP_STARTED"
  | "STEP_FINISHED"
  | "TEXT_MESSAGE_START"
  | "TEXT_MESSAGE_CONTENT"
  | "TEXT_MESSAGE_END"
  | "TOOL_CALL_START"
  | "TOOL_CALL_ARGS"
  | "TOOL_CALL_END"
  | "TOOL_CALL_RESULT"
  | "STATE_SNAPSHOT"
  | "STATE_DELTA"
  | "CUSTOM";

export interface JsonPatchOp {
  op: "add" | "remove" | "replace";
  path: string;
  value?: unknown;
}

export interface AgUiEventLog {
  id: string;
  type: AgUiEventType;
  timestamp: string;
  summary: string;
  payload?: Record<string, unknown>;
}

export interface ToolCall {
  id: string;
  name: string;
  label: string;
  description: string;
  status: ToolStatus;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  eventType: "TOOL_CALL_START" | "TOOL_CALL_ARGS" | "TOOL_CALL_END" | "TOOL_CALL_RESULT";
}

export interface RunStep {
  id: string;
  label: string;
  detail: string;
  status: ToolStatus;
  event: AgUiEventType;
}

export interface AgentRun {
  id: string;
  conversationId: string;
  prompt: string;
  status: RunStatus;
  engine: EngineKind;
  model: string;
  durationMs: number | null;
  steps: RunStep[];
  toolCalls: ToolCall[];
  events: AgUiEventLog[];
  createdAt: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  preview: string;
  pinned: boolean;
  brandMode: BrandMode;
  parentConversationId: string | null;
  messageCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationDetail extends ConversationSummary {
  workspace: WorkspaceBrief;
  messages: Message[];
  runs: AgentRun[];
}

export interface WorkflowTemplate {
  id: "founder-pov" | "global-launch" | "market-adaptation" | "hiring-note";
  name: string;
  shortName: string;
  category: string;
  description: string;
  outcome: string;
  prompt: string;
  mode: BrandMode;
  workspace: Pick<WorkspaceBrief, "topic" | "audience" | "tone" | "platform" | "outputFormat" | "market" | "draft">;
}

export interface AgentHealth {
  status: "ok";
  agentConfigured: boolean;
  engine: EngineKind;
  provider: string;
  model: string;
  pydanticProxyConfigured: boolean;
  dbOk: boolean;
  counts?: {
    conversations: number;
    messages: number;
    outputs: number;
    runs: number;
  };
}

export interface BootstrapPayload {
  brands: Record<BrandMode, BrandMemory>;
  activeMode: BrandMode;
  activeConversationId: string | null;
  conversations: ConversationSummary[];
  activeConversation: ConversationDetail | null;
  outputs: OutputArtifact[];
  health: AgentHealth;
}

export interface ToastItem {
  id: string;
  message: string;
  tone?: "default" | "success" | "error";
  actionLabel?: string;
  action?: () => void;
}

export interface VoiceCheckResult {
  matchedUse: string[];
  flaggedAvoid: string[];
  charCount: number;
  wordCount: number;
  charLimit: number | null;
  overLimit: boolean;
  score: "aligned" | "review" | "empty";
}
