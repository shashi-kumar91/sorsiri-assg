CREATE TABLE "agent_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" text NOT NULL,
	"prompt" text NOT NULL,
	"status" text DEFAULT 'complete' NOT NULL,
	"engine" text DEFAULT 'built-in' NOT NULL,
	"model" text DEFAULT 'sia-agui-engine-v1' NOT NULL,
	"duration_ms" integer,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"tool_calls" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"events" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "brand_profiles" (
	"mode" text PRIMARY KEY NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"name" text NOT NULL,
	"role" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"positioning" text DEFAULT '' NOT NULL,
	"audience" text DEFAULT '' NOT NULL,
	"voice" text DEFAULT '' NOT NULL,
	"personality" text DEFAULT 'Professional' NOT NULL,
	"products" text DEFAULT '' NOT NULL,
	"offers" text DEFAULT '' NOT NULL,
	"markets" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"words_use" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"words_avoid" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"stories" text DEFAULT '' NOT NULL,
	"proof_points" text DEFAULT '' NOT NULL,
	"updated_by" text DEFAULT 'user' NOT NULL,
	"last_updated_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"preview" text DEFAULT '' NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"brand_mode" text DEFAULT 'global' NOT NULL,
	"parent_conversation_id" text,
	"workspace" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" text NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"status" text DEFAULT 'complete' NOT NULL,
	"attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"artifact_id" text,
	"run_id" text,
	"memory_proposal" jsonb,
	"feedback" text,
	"seq" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outputs" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" text,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"hashtags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"format" text DEFAULT 'linkedin' NOT NULL,
	"market" text DEFAULT 'Global' NOT NULL,
	"tone" text DEFAULT 'Professional' NOT NULL,
	"audience" text DEFAULT '' NOT NULL,
	"brand_name" text DEFAULT 'Sorsiri' NOT NULL,
	"brand_mode" text DEFAULT 'global' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"parent_output_id" text,
	"source_run_id" text,
	"favorite" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspace_meta" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outputs" ADD CONSTRAINT "outputs_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agent_runs_conversation_idx" ON "agent_runs" USING btree ("conversation_id","created_at");--> statement-breakpoint
CREATE INDEX "conversations_updated_idx" ON "conversations" USING btree ("pinned","updated_at");--> statement-breakpoint
CREATE INDEX "messages_conversation_seq_idx" ON "messages" USING btree ("conversation_id","seq","created_at");--> statement-breakpoint
CREATE INDEX "outputs_updated_idx" ON "outputs" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "outputs_conversation_idx" ON "outputs" USING btree ("conversation_id");