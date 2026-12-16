import { z } from "zod";

export const toneSchema = z.enum(["Professional", "Conversational", "Thoughtful", "Bold"]);
export const platformSchema = z.enum(["LinkedIn", "X"]);
export const outputFormatSchema = z.enum(["linkedin", "x", "website", "hiring"]);
export const marketSchema = z.enum(["Global", "India", "United Kingdom", "United States", "UAE"]);
export const brandModeSchema = z.enum(["presence", "global"]);
export const draftStatusSchema = z.enum(["idle", "generating", "ready", "error"]);
export const outputStatusSchema = z.enum(["draft", "approved"]);
export const runStatusSchema = z.enum(["idle", "running", "complete", "error", "stopped"]);
export const toolStatusSchema = z.enum(["pending", "running", "complete", "error"]);

export const draftSchema = z.object({
  title: z.string().max(240).default(""),
  body: z.string().max(20_000).default(""),
  hashtags: z.array(z.string().max(60)).max(20).default([]),
});

export const nonEmptyDraftSchema = z.object({
  title: z.string().trim().min(1).max(240),
  body: z.string().trim().min(1).max(20_000),
  hashtags: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
});

export const brandMemorySchema = z.object({
  mode: brandModeSchema.default("global"),
  name: z.string().max(160).default(""),
  role: z.string().max(240).default(""),
  description: z.string().max(2000).default(""),
  positioning: z.string().max(1500).default(""),
  audience: z.string().max(1000).default(""),
  voice: z.string().max(1000).default(""),
  personality: toneSchema.default("Professional"),
  products: z.string().max(1500).default(""),
  offers: z.string().max(1500).default(""),
  markets: z.array(marketSchema).max(10).default([]),
  wordsUse: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
  wordsAvoid: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
  stories: z.string().max(3000).default(""),
  proofPoints: z.string().max(3000).default(""),
  updatedBy: z.enum(["user", "sia"]).default("user"),
  lastUpdatedFields: z.array(z.string().max(60)).max(30).default([]),
  updatedAt: z.string().max(100).default(""),
});

export const brandPatchFieldsSchema = z.object({
  name: z.string().max(160).optional(),
  role: z.string().max(240).optional(),
  description: z.string().max(2000).optional(),
  positioning: z.string().max(1500).optional(),
  audience: z.string().max(1000).optional(),
  voice: z.string().max(1000).optional(),
  personality: toneSchema.optional(),
  products: z.string().max(1500).optional(),
  offers: z.string().max(1500).optional(),
  markets: z.array(marketSchema).max(10).optional(),
  wordsUse: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  wordsAvoid: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  stories: z.string().max(3000).optional(),
  proofPoints: z.string().max(3000).optional(),
  updatedBy: z.enum(["user", "sia"]).optional(),
  lastUpdatedFields: z.array(z.string().max(60)).max(30).optional(),
});

export const brandPatchSchema = z.object({
  mode: brandModeSchema,
  setActive: z.boolean().optional(),
  patch: brandPatchFieldsSchema.optional(),
});

export const workspaceBriefSchema = z.object({
  topic: z.string().max(500).default(""),
  audience: z.string().max(500).default(""),
  tone: toneSchema.default("Professional"),
  platform: platformSchema.default("LinkedIn"),
  outputFormat: outputFormatSchema.default("linkedin"),
  market: marketSchema.default("Global"),
  draft: draftSchema.default({ title: "", body: "", hashtags: [] }),
  status: draftStatusSchema.default("idle"),
  selectedOutputId: z.string().max(120).nullable().default(null),
  draftUpdatedBy: z.enum(["user", "sia"]).optional(),
  lastUpdatedFields: z.array(z.string().max(60)).max(20).optional(),
});

export const sharedStateSchema = z.object({
  brand: brandMemorySchema.default({
    mode: "global",
    name: "",
    role: "",
    description: "",
    positioning: "",
    audience: "",
    voice: "",
    personality: "Professional",
    products: "",
    offers: "",
    markets: [],
    wordsUse: [],
    wordsAvoid: [],
    stories: "",
    proofPoints: "",
    updatedBy: "user",
    lastUpdatedFields: [],
    updatedAt: "",
  }),
  workspace: z.object({
    topic: z.string().max(500).default(""),
    audience: z.string().max(500).default(""),
    tone: toneSchema.default("Professional"),
    platform: platformSchema.default("LinkedIn"),
    outputFormat: outputFormatSchema.default("linkedin"),
    market: marketSchema.default("Global"),
    draft: draftSchema.nullable().default(null),
  }),
});

export const attachmentSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(260),
  mimeType: z.string().max(160).default("application/octet-stream"),
  size: z.number().int().min(0).max(25 * 1024 * 1024),
  kind: z.enum(["image", "audio", "document", "file"]),
  textExcerpt: z.string().max(16_000).optional(),
  previewDataUrl: z
    .string()
    .max(80_000)
    .regex(/^data:image\/(?:jpeg|png|webp);base64,/)
    .optional(),
});

export const memoryProposalSchema = z.object({
  id: z.string().min(1).max(120),
  mode: brandModeSchema,
  field: z.enum([
    "name",
    "role",
    "description",
    "positioning",
    "audience",
    "voice",
    "personality",
    "products",
    "offers",
    "stories",
    "proofPoints",
    "wordsUse",
    "wordsAvoid",
    "markets",
  ]),
  label: z.string().min(1).max(120),
  previousValue: z.union([z.string(), z.array(z.string())]),
  nextValue: z.union([z.string(), z.array(z.string())]),
  reason: z.string().max(400).optional(),
  status: z.enum(["pending", "applied", "rejected", "reverted"]),
});

const contentPartSchema = z.union([
  z.object({
    type: z.literal("text"),
    text: z.string().max(40_000),
  }),
  z.object({
    type: z.enum(["image", "audio", "document", "binary", "file"]),
    source: z
      .object({
        type: z.string(),
        value: z.string().optional(),
        mimeType: z.string().optional(),
      })
      .optional(),
    mimeType: z.string().optional(),
    data: z.string().optional(),
    metadata: z
      .object({
        name: z.string().optional(),
        size: z.number().optional(),
        textExcerpt: z.string().max(16_000).optional(),
      })
      .optional(),
  }),
]);

export const agUiMessageSchema = z.object({
  id: z.string().min(1).max(120),
  role: z.enum(["user", "assistant", "system", "tool", "developer"]),
  content: z.union([z.string().max(40_000), z.array(contentPartSchema)]).optional().default(""),
});

export const runAgentInputSchema = z.object({
  threadId: z.string().min(1).max(120),
  runId: z.string().min(1).max(120),
  messages: z.array(agUiMessageSchema).min(1).max(120),
  state: sharedStateSchema,
  tools: z.array(z.unknown()).optional().default([]),
  context: z.array(z.unknown()).optional().default([]),
  forwardedProps: z
    .object({
      enginePreference: z.enum(["auto", "built-in"]).optional(),
      regenerate: z.boolean().optional(),
      allowSimulatedError: z.boolean().optional(),
    })
    .passthrough()
    .optional(),
});

export const createConversationSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  title: z.string().trim().min(1).max(180).default("New conversation"),
  preview: z.string().max(300).default(""),
  pinned: z.boolean().optional().default(false),
  brandMode: brandModeSchema.optional().default("global"),
  parentConversationId: z.string().max(120).nullable().optional().default(null),
  workspace: workspaceBriefSchema.optional(),
  setActive: z.boolean().optional().default(true),
  initialMessages: z
    .array(
      z.object({
        id: z.string().min(1).max(120),
        role: z.enum(["user", "assistant"]),
        content: z.string().max(40_000),
        status: z.enum(["complete", "streaming", "error", "stopped"]).default("complete"),
        attachments: z.array(attachmentSchema).default([]),
        artifactId: z.string().max(120).nullable().default(null),
        runId: z.string().max(120).nullable().default(null),
        memoryProposal: memoryProposalSchema.nullable().default(null),
        feedback: z.enum(["up", "down"]).nullable().default(null),
        seq: z.number().int().min(0).optional(),
      }),
    )
    .optional(),
});

export const patchConversationSchema = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  preview: z.string().max(300).optional(),
  pinned: z.boolean().optional(),
  brandMode: brandModeSchema.optional(),
  workspace: workspaceBriefSchema.optional(),
  setActive: z.boolean().optional(),
});

export const upsertMessageSchema = z.object({
  id: z.string().min(1).max(120),
  role: z.enum(["user", "assistant"]),
  content: z.string().max(40_000),
  status: z.enum(["complete", "streaming", "error", "stopped"]).default("complete"),
  attachments: z.array(attachmentSchema).default([]),
  artifactId: z.string().max(120).nullable().default(null),
  runId: z.string().max(120).nullable().default(null),
  memoryProposal: memoryProposalSchema.nullable().default(null),
  feedback: z.enum(["up", "down"]).nullable().default(null),
  seq: z.number().int().min(0).optional(),
});

export const patchMessageSchema = z.object({
  content: z.string().max(40_000).optional(),
  status: z.enum(["complete", "streaming", "error", "stopped"]).optional(),
  artifactId: z.string().max(120).nullable().optional(),
  runId: z.string().max(120).nullable().optional(),
  memoryProposal: memoryProposalSchema.nullable().optional(),
  feedback: z.enum(["up", "down"]).nullable().optional(),
});

export const createOutputSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  conversationId: z.string().max(120).nullable().optional().default(null),
  title: z.string().trim().min(1).max(240),
  body: z.string().trim().min(1).max(20_000),
  hashtags: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  format: outputFormatSchema.default("linkedin"),
  market: marketSchema.default("Global"),
  tone: toneSchema.default("Professional"),
  audience: z.string().max(500).default(""),
  brandName: z.string().max(160).default("Sorsiri"),
  brandMode: brandModeSchema.default("global"),
  status: outputStatusSchema.default("draft"),
  version: z.number().int().min(1).max(999).default(1),
  parentOutputId: z.string().max(120).nullable().optional().default(null),
  sourceRunId: z.string().max(120).nullable().optional().default(null),
  favorite: z.boolean().default(false),
});

export const patchOutputSchema = z.object({
  title: z.string().trim().min(1).max(240).optional(),
  body: z.string().trim().min(1).max(20_000).optional(),
  hashtags: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  format: outputFormatSchema.optional(),
  market: marketSchema.optional(),
  tone: toneSchema.optional(),
  audience: z.string().max(500).optional(),
  status: outputStatusSchema.optional(),
  favorite: z.boolean().optional(),
  version: z.number().int().min(1).max(999).optional(),
});

export const upsertRunSchema = z.object({
  id: z.string().min(1).max(120),
  prompt: z.string().max(10_000),
  status: runStatusSchema,
  engine: z.enum(["built-in", "gemini", "openai", "anthropic", "groq", "pydantic-ai"]).default("built-in"),
  model: z.string().max(160).default("sia-agui-engine-v1"),
  durationMs: z.number().int().min(0).max(600_000).nullable().optional().default(null),
  steps: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        detail: z.string(),
        status: toolStatusSchema,
        event: z.string(),
      }),
    )
    .max(60)
    .default([]),
  toolCalls: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        label: z.string(),
        description: z.string(),
        status: toolStatusSchema,
        input: z.record(z.string(), z.unknown()).default({}),
        output: z.record(z.string(), z.unknown()).optional(),
        eventType: z.enum(["TOOL_CALL_START", "TOOL_CALL_ARGS", "TOOL_CALL_END", "TOOL_CALL_RESULT"]),
      }),
    )
    .max(40)
    .default([]),
  events: z
    .array(
      z.object({
        id: z.string(),
        type: z.string(),
        timestamp: z.string(),
        summary: z.string(),
        payload: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .max(200)
    .default([]),
});
