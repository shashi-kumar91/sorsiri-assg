import { boolean, index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type {
  AgUiEventLog,
  BrandMode,
  ChatAttachment,
  EngineKind,
  Market,
  MemoryChangeRecord,
  OutputFormat,
  OutputStatus,
  RunStatus,
  RunStep,
  Tone,
  ToolCall,
  WorkspaceBrief,
} from "@/lib/types";

export const brandProfiles = pgTable("brand_profiles", {
  mode: text("mode").$type<BrandMode>().primaryKey(),
  isActive: boolean("is_active").notNull().default(false),
  name: text("name").notNull(),
  role: text("role").notNull().default(""),
  description: text("description").notNull().default(""),
  positioning: text("positioning").notNull().default(""),
  audience: text("audience").notNull().default(""),
  voice: text("voice").notNull().default(""),
  personality: text("personality").$type<Tone>().notNull().default("Professional"),
  products: text("products").notNull().default(""),
  offers: text("offers").notNull().default(""),
  markets: jsonb("markets").$type<Market[]>().notNull().default([]),
  wordsUse: jsonb("words_use").$type<string[]>().notNull().default([]),
  wordsAvoid: jsonb("words_avoid").$type<string[]>().notNull().default([]),
  stories: text("stories").notNull().default(""),
  proofPoints: text("proof_points").notNull().default(""),
  updatedBy: text("updated_by").$type<"user" | "sia">().notNull().default("user"),
  lastUpdatedFields: jsonb("last_updated_fields").$type<string[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const conversations = pgTable(
  "conversations",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    preview: text("preview").notNull().default(""),
    pinned: boolean("pinned").notNull().default(false),
    brandMode: text("brand_mode").$type<BrandMode>().notNull().default("global"),
    parentConversationId: text("parent_conversation_id"),
    workspace: jsonb("workspace").$type<WorkspaceBrief>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("conversations_updated_idx").on(table.pinned, table.updatedAt)],
);

export const messages = pgTable(
  "messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role").$type<"user" | "assistant">().notNull(),
    content: text("content").notNull(),
    status: text("status").$type<"complete" | "streaming" | "error" | "stopped">().notNull().default("complete"),
    attachments: jsonb("attachments").$type<ChatAttachment[]>().notNull().default([]),
    artifactId: text("artifact_id"),
    runId: text("run_id"),
    memoryProposal: jsonb("memory_proposal").$type<MemoryChangeRecord | null>(),
    feedback: text("feedback").$type<"up" | "down" | null>(),
    seq: integer("seq").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("messages_conversation_seq_idx").on(table.conversationId, table.seq, table.createdAt)],
);

export const outputs = pgTable(
  "outputs",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id").references(() => conversations.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    hashtags: jsonb("hashtags").$type<string[]>().notNull().default([]),
    format: text("format").$type<OutputFormat>().notNull().default("linkedin"),
    market: text("market").$type<Market>().notNull().default("Global"),
    tone: text("tone").$type<Tone>().notNull().default("Professional"),
    audience: text("audience").notNull().default(""),
    brandName: text("brand_name").notNull().default("Sorsiri"),
    brandMode: text("brand_mode").$type<BrandMode>().notNull().default("global"),
    status: text("status").$type<OutputStatus>().notNull().default("draft"),
    version: integer("version").notNull().default(1),
    parentOutputId: text("parent_output_id"),
    sourceRunId: text("source_run_id"),
    favorite: boolean("favorite").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("outputs_updated_idx").on(table.updatedAt),
    index("outputs_conversation_idx").on(table.conversationId),
  ],
);

export const agentRuns = pgTable(
  "agent_runs",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    prompt: text("prompt").notNull(),
    status: text("status").$type<RunStatus>().notNull().default("complete"),
    engine: text("engine").$type<EngineKind>().notNull().default("built-in"),
    model: text("model").notNull().default("sia-agui-engine-v1"),
    durationMs: integer("duration_ms"),
    steps: jsonb("steps").$type<RunStep[]>().notNull().default([]),
    toolCalls: jsonb("tool_calls").$type<ToolCall[]>().notNull().default([]),
    events: jsonb("events").$type<AgUiEventLog[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("agent_runs_conversation_idx").on(table.conversationId, table.createdAt)],
);

export const workspaceMeta = pgTable("workspace_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
