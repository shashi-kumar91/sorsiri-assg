import { asc, count, desc, eq, sql } from "drizzle-orm";
import { db } from "./index";
import { agentRuns, brandProfiles, conversations, messages, outputs, workspaceMeta } from "./schema";
import { getDefaultBrand, LAUNCH_DRAFT, MARKET_DRAFT } from "@/lib/defaults";
import type {
  AgentRun,
  BrandMemory,
  BrandMode,
  ConversationDetail,
  ConversationSummary,
  Message,
  OutputArtifact,
  WorkspaceBrief,
} from "@/lib/types";

export function serializeBrand(row: typeof brandProfiles.$inferSelect): BrandMemory {
  return {
    mode: row.mode,
    name: row.name,
    role: row.role,
    description: row.description,
    positioning: row.positioning,
    audience: row.audience,
    voice: row.voice,
    personality: row.personality,
    products: row.products,
    offers: row.offers,
    markets: row.markets ?? [],
    wordsUse: row.wordsUse ?? [],
    wordsAvoid: row.wordsAvoid ?? [],
    stories: row.stories,
    proofPoints: row.proofPoints,
    updatedBy: row.updatedBy,
    lastUpdatedFields: row.lastUpdatedFields ?? [],
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function serializeConversationSummary(
  row: typeof conversations.$inferSelect,
  messageCount?: number,
): ConversationSummary {
  return {
    id: row.id,
    title: row.title,
    preview: row.preview,
    pinned: row.pinned,
    brandMode: row.brandMode,
    parentConversationId: row.parentConversationId,
    messageCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function serializeMessage(row: typeof messages.$inferSelect): Message {
  return {
    id: row.id,
    conversationId: row.conversationId,
    role: row.role,
    content: row.content,
    status: row.status,
    attachments: row.attachments ?? [],
    artifactId: row.artifactId,
    runId: row.runId,
    memoryProposal: row.memoryProposal ?? null,
    feedback: row.feedback ?? null,
    seq: row.seq,
    createdAt: row.createdAt.toISOString(),
  };
}

export function serializeOutput(row: typeof outputs.$inferSelect): OutputArtifact {
  return {
    id: row.id,
    conversationId: row.conversationId,
    title: row.title,
    body: row.body,
    hashtags: row.hashtags ?? [],
    format: row.format,
    market: row.market,
    tone: row.tone,
    audience: row.audience,
    brandName: row.brandName,
    brandMode: row.brandMode,
    status: row.status,
    version: row.version,
    parentOutputId: row.parentOutputId,
    sourceRunId: row.sourceRunId,
    favorite: row.favorite,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function serializeRun(row: typeof agentRuns.$inferSelect): AgentRun {
  return {
    id: row.id,
    conversationId: row.conversationId,
    prompt: row.prompt,
    status: row.status,
    engine: row.engine,
    model: row.model,
    durationMs: row.durationMs,
    steps: row.steps ?? [],
    toolCalls: row.toolCalls ?? [],
    events: row.events ?? [],
    createdAt: row.createdAt.toISOString(),
  };
}

async function insertSeedRows() {
  const now = Date.now();
  const tLaunch = new Date(now - 18 * 60_000);
  const tLaunchReply = new Date(now - 17 * 60_000);
  const tAudience = new Date(now - 26 * 3600_000);
  const tAudienceV1 = new Date(now - 27 * 3600_000);
  const tMarket = new Date(now - 3 * 24 * 3600_000);

  const globalBrand = getDefaultBrand("global", tLaunch.toISOString());
  const presenceBrand = getDefaultBrand("presence", tAudience.toISOString());

  await db
    .insert(brandProfiles)
    .values([
      {
        mode: "global",
        isActive: true,
        name: globalBrand.name,
        role: globalBrand.role,
        description: globalBrand.description,
        positioning: globalBrand.positioning,
        audience: globalBrand.audience,
        voice: globalBrand.voice,
        personality: globalBrand.personality,
        products: globalBrand.products,
        offers: globalBrand.offers,
        markets: globalBrand.markets,
        wordsUse: globalBrand.wordsUse,
        wordsAvoid: globalBrand.wordsAvoid,
        stories: globalBrand.stories,
        proofPoints: globalBrand.proofPoints,
        updatedBy: "user",
        lastUpdatedFields: [],
        updatedAt: tLaunch,
      },
      {
        mode: "presence",
        isActive: false,
        name: presenceBrand.name,
        role: presenceBrand.role,
        description: presenceBrand.description,
        positioning: presenceBrand.positioning,
        audience: presenceBrand.audience,
        voice: presenceBrand.voice,
        personality: presenceBrand.personality,
        products: presenceBrand.products,
        offers: presenceBrand.offers,
        markets: presenceBrand.markets,
        wordsUse: presenceBrand.wordsUse,
        wordsAvoid: presenceBrand.wordsAvoid,
        stories: presenceBrand.stories,
        proofPoints: presenceBrand.proofPoints,
        updatedBy: "user",
        lastUpdatedFields: [],
        updatedAt: tAudience,
      },
    ])
    .onConflictDoNothing();

  const launchWorkspace: WorkspaceBrief = {
    topic: "Launching Global OS for global-first founders",
    audience: "Global-first founders and lean marketing teams",
    tone: "Professional",
    platform: "LinkedIn",
    outputFormat: "linkedin",
    market: "Global",
    draft: { ...LAUNCH_DRAFT, hashtags: [...LAUNCH_DRAFT.hashtags] },
    status: "ready",
    selectedOutputId: "out-global-launch-v1",
    draftUpdatedBy: "sia",
    lastUpdatedFields: ["draft"],
  };

  const audienceDraftV1 = {
    title: "Why we chose a smaller first audience.",
    body: `Most early-stage products try to speak to everyone at once.\n\nWe decided to start with global-first founders who manage their own brand narrative across markets. Narrowing the audience made every product and writing decision clearer.`,
    hashtags: ["#Startups", "#BrandStrategy"],
  };

  const audienceDraftV2 = {
    title: "A small team can still hold a clear point of view.",
    body: `The strongest early products rarely try to say everything.\n\nThey say one true thing, clearly. They understand who they are for, respect founder context, and leave room for the people using them to shape what comes next.\n\nFor Indian founders building for the world, focus is not a constraint—it is how your brand memory compounds before you scale.`,
    hashtags: ["#IndianStartups", "#GlobalFirst", "#Sorsiri"],
  };

  const audienceWorkspace: WorkspaceBrief = {
    topic: "Choosing a narrow first audience",
    audience: "Founders and early-stage operators",
    tone: "Thoughtful",
    platform: "LinkedIn",
    outputFormat: "linkedin",
    market: "India",
    draft: audienceDraftV2,
    status: "ready",
    selectedOutputId: "out-audience-v2",
    draftUpdatedBy: "user",
    lastUpdatedFields: [],
  };

  const websiteDraft = {
    title: "Sorsiri: Your brand, remembered across every market.",
    body: `Human-fed, AI-powered brand intelligence that keeps context attached to every output.\n\nSorsiri remembers your company’s voice, positioning and offers so lean teams publish consistent, market-aware work across LinkedIn, X, web and hiring—without rewriting the brief.\n\nBuilt by a team with 15+ years in branding and experience launching products across global markets. Start with a 7-day freemium, then choose a flexible plan.\n\nCTA: Start your 7-day freemium`,
    hashtags: [],
  };

  const marketWorkspace: WorkspaceBrief = {
    topic: "Adapting one brand idea for the UK market and web hero",
    audience: "Global-first founders and lean marketing teams",
    tone: "Conversational",
    platform: "X",
    outputFormat: "x",
    market: "United Kingdom",
    draft: { ...MARKET_DRAFT, hashtags: [...MARKET_DRAFT.hashtags] },
    status: "ready",
    selectedOutputId: "out-uk-x-v1",
    draftUpdatedBy: "sia",
    lastUpdatedFields: ["draft", "market"],
  };

  await db
    .insert(conversations)
    .values([
      {
        id: "conv-global-launch",
        title: "Global OS launch post",
        preview: "Drafted a Global LinkedIn launch post grounded in Sorsiri brand memory.",
        pinned: false,
        brandMode: "global",
        parentConversationId: null,
        workspace: launchWorkspace,
        createdAt: tLaunch,
        updatedAt: tLaunchReply,
      },
      {
        id: "conv-audience-notes",
        title: "Finding our first audience",
        preview: "Refined v2 for Indian founders with a thoughtful tone.",
        pinned: true,
        brandMode: "presence",
        parentConversationId: null,
        workspace: audienceWorkspace,
        createdAt: tAudienceV1,
        updatedAt: tAudience,
      },
      {
        id: "conv-uk-adaptation",
        title: "UK & web launch variants",
        preview: "Adapted the launch thesis for UK X and a website hero section.",
        pinned: false,
        brandMode: "global",
        parentConversationId: null,
        workspace: marketWorkspace,
        createdAt: tMarket,
        updatedAt: tMarket,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(outputs)
    .values([
      {
        id: "out-global-launch-v1",
        conversationId: "conv-global-launch",
        title: LAUNCH_DRAFT.title,
        body: LAUNCH_DRAFT.body,
        hashtags: LAUNCH_DRAFT.hashtags,
        format: "linkedin",
        market: "Global",
        tone: "Professional",
        audience: "Global-first founders and lean marketing teams",
        brandName: "Sorsiri",
        brandMode: "global",
        status: "draft",
        version: 1,
        parentOutputId: null,
        sourceRunId: "run-seed-launch",
        favorite: true,
        createdAt: tLaunchReply,
        updatedAt: tLaunchReply,
      },
      {
        id: "out-audience-v2",
        conversationId: "conv-audience-notes",
        title: audienceDraftV2.title,
        body: audienceDraftV2.body,
        hashtags: audienceDraftV2.hashtags,
        format: "linkedin",
        market: "India",
        tone: "Thoughtful",
        audience: "Founders and early-stage operators",
        brandName: "Wishva Shah",
        brandMode: "presence",
        status: "approved",
        version: 2,
        parentOutputId: "out-audience-v1",
        sourceRunId: null,
        favorite: true,
        createdAt: tAudience,
        updatedAt: tAudience,
      },
      {
        id: "out-audience-v1",
        conversationId: "conv-audience-notes",
        title: audienceDraftV1.title,
        body: audienceDraftV1.body,
        hashtags: audienceDraftV1.hashtags,
        format: "linkedin",
        market: "India",
        tone: "Thoughtful",
        audience: "Founders and early-stage operators",
        brandName: "Wishva Shah",
        brandMode: "presence",
        status: "draft",
        version: 1,
        parentOutputId: null,
        sourceRunId: null,
        favorite: false,
        createdAt: tAudienceV1,
        updatedAt: tAudienceV1,
      },
      {
        id: "out-uk-x-v1",
        conversationId: "conv-uk-adaptation",
        title: MARKET_DRAFT.title,
        body: MARKET_DRAFT.body,
        hashtags: MARKET_DRAFT.hashtags,
        format: "x",
        market: "United Kingdom",
        tone: "Conversational",
        audience: "Global-first founders",
        brandName: "Sorsiri",
        brandMode: "global",
        status: "approved",
        version: 1,
        parentOutputId: null,
        sourceRunId: null,
        favorite: false,
        createdAt: tMarket,
        updatedAt: tMarket,
      },
      {
        id: "out-website-hero-v1",
        conversationId: "conv-uk-adaptation",
        title: websiteDraft.title,
        body: websiteDraft.body,
        hashtags: [],
        format: "website",
        market: "Global",
        tone: "Professional",
        audience: "Global-first founders and lean marketing teams",
        brandName: "Sorsiri",
        brandMode: "global",
        status: "draft",
        version: 1,
        parentOutputId: null,
        sourceRunId: null,
        favorite: false,
        createdAt: new Date(tMarket.getTime() - 15 * 60_000),
        updatedAt: new Date(tMarket.getTime() - 15 * 60_000),
      },
    ])
    .onConflictDoNothing();

  const seedRunIso = tLaunchReply.toISOString();
  await db
    .insert(agentRuns)
    .values([
      {
        id: "run-seed-launch",
        conversationId: "conv-global-launch",
        prompt: "Create a professional LinkedIn post about launching Global OS for global-first founders.",
        status: "complete",
        engine: "built-in",
        model: "sia-agui-engine-v1",
        durationMs: 940,
        steps: [
          {
            id: "s-1",
            label: "Loaded shared state",
            detail: "Validated Global OS brand memory and workspace brief",
            status: "complete",
            event: "STATE_SNAPSHOT",
          },
          {
            id: "s-2",
            label: "Read brand memory",
            detail: "Sorsiri · 3 target markets · 4 preferred & 4 avoided terms",
            status: "complete",
            event: "TOOL_CALL_RESULT",
          },
          {
            id: "s-3",
            label: "Published structured draft",
            detail: "Applied RFC 6902 STATE_DELTA to /workspace/draft",
            status: "complete",
            event: "STATE_DELTA",
          },
          {
            id: "s-4",
            label: "Checked brand voice",
            detail: "3 preferred terms matched · 0 avoided terms flagged",
            status: "complete",
            event: "TOOL_CALL_RESULT",
          },
        ],
        toolCalls: [
          {
            id: "tc-seed-1",
            name: "read_brand_memory",
            label: "Read brand memory",
            description: "Inspects active identity, positioning, voice, and vocabulary guardrails.",
            status: "complete",
            input: { mode: "global", brand: "Sorsiri", market: "Global", format: "linkedin" },
            output: {
              completeness: "100%",
              markets: ["India", "United Kingdom", "United States"],
              wordsUseCount: 4,
              wordsAvoidCount: 4,
            },
            eventType: "TOOL_CALL_RESULT",
          },
          {
            id: "tc-seed-2",
            name: "update_draft",
            label: "Publish DraftOutput",
            description: "Validates and writes structured title, body, and hashtags to shared state.",
            status: "complete",
            input: {
              title: LAUNCH_DRAFT.title,
              format: "linkedin",
              market: "Global",
              tone: "Professional",
            },
            output: {
              path: "/workspace/draft",
              op: "replace",
              hashtags: LAUNCH_DRAFT.hashtags,
              valid: true,
            },
            eventType: "TOOL_CALL_RESULT",
          },
          {
            id: "tc-seed-3",
            name: "validate_brand_voice",
            label: "Validate voice & limits",
            description: "Verifies draft against avoided vocabulary and platform character limits.",
            status: "complete",
            input: { format: "linkedin", charLimit: 3000 },
            output: {
              score: "aligned",
              matchedUse: ["brand memory", "market-aware", "human judgment"],
              flaggedAvoid: [],
              overLimit: false,
            },
            eventType: "TOOL_CALL_RESULT",
          },
        ],
        events: [
          {
            id: "ev-1",
            type: "RUN_STARTED",
            timestamp: seedRunIso,
            summary: "Thread conv-global-launch · run-seed-launch",
            payload: { threadId: "conv-global-launch", runId: "run-seed-launch" },
          },
          {
            id: "ev-2",
            type: "STATE_SNAPSHOT",
            timestamp: seedRunIso,
            summary: "Synced SharedState (global · linkedin · Global)",
            payload: { brandMode: "global", format: "linkedin", market: "Global", tone: "Professional" },
          },
          {
            id: "ev-3",
            type: "TOOL_CALL_START",
            timestamp: seedRunIso,
            summary: "read_brand_memory",
            payload: { toolCallId: "tc-seed-1", toolCallName: "read_brand_memory" },
          },
          {
            id: "ev-4",
            type: "TOOL_CALL_RESULT",
            timestamp: seedRunIso,
            summary: "read_brand_memory → 100% complete",
            payload: { toolCallId: "tc-seed-1", completeness: "100%" },
          },
          {
            id: "ev-5",
            type: "TOOL_CALL_START",
            timestamp: seedRunIso,
            summary: "update_draft",
            payload: { toolCallId: "tc-seed-2", toolCallName: "update_draft" },
          },
          {
            id: "ev-6",
            type: "STATE_DELTA",
            timestamp: seedRunIso,
            summary: "replace /workspace/draft",
            payload: {
              delta: [
                {
                  op: "replace",
                  path: "/workspace/draft",
                  value: { title: LAUNCH_DRAFT.title, hashtags: LAUNCH_DRAFT.hashtags, bodyChars: LAUNCH_DRAFT.body.length },
                },
              ],
            },
          },
          {
            id: "ev-7",
            type: "TOOL_CALL_RESULT",
            timestamp: seedRunIso,
            summary: "validate_brand_voice → aligned (0 flagged)",
            payload: { score: "aligned", matchedUse: ["brand memory", "market-aware", "human judgment"] },
          },
          {
            id: "ev-8",
            type: "TEXT_MESSAGE_CONTENT",
            timestamp: seedRunIso,
            summary: "Streamed assistant summary (18 chunks)",
            payload: { messageId: "msg-launch-3", chunks: 18 },
          },
          {
            id: "ev-9",
            type: "RUN_FINISHED",
            timestamp: seedRunIso,
            summary: "Completed in 940 ms",
            payload: { durationMs: 940 },
          },
        ],
        createdAt: tLaunchReply,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(messages)
    .values([
      {
        id: "msg-launch-1",
        conversationId: "conv-global-launch",
        role: "user",
        content: "Create a professional LinkedIn post about launching Global OS for global-first founders.",
        status: "complete",
        attachments: [],
        artifactId: null,
        runId: null,
        memoryProposal: null,
        feedback: null,
        seq: 1,
        createdAt: tLaunch,
      },
      {
        id: "msg-launch-2",
        conversationId: "conv-global-launch",
        role: "assistant",
        content:
          "I drafted a **Global LinkedIn post** for **Sorsiri** using your active Global OS brand memory and synced it to the workspace artifact.\n\n- **Positioning preserved:** Opens with the repeated-briefing friction and frames Global OS around one shared brand memory.\n- **Voice check passed:** Includes *brand memory*, *market-aware*, and *human judgment*, with zero avoided phrases.\n- **Next step:** Edit the draft directly on the right, adapt it for a regional market like the **UK** or **India**, or ask me to remember a new brand rule.",
        status: "complete",
        attachments: [],
        artifactId: "out-global-launch-v1",
        runId: "run-seed-launch",
        memoryProposal: null,
        feedback: null,
        seq: 2,
        createdAt: tLaunchReply,
      },
      {
        id: "msg-aud-1",
        conversationId: "conv-audience-notes",
        role: "user",
        content: "Help me write a thoughtful LinkedIn post about choosing a narrow first audience for India.",
        status: "complete",
        attachments: [],
        artifactId: null,
        runId: null,
        memoryProposal: null,
        feedback: null,
        seq: 1,
        createdAt: tAudienceV1,
      },
      {
        id: "msg-aud-2",
        conversationId: "conv-audience-notes",
        role: "assistant",
        content:
          "I shaped a **v2 LinkedIn post** in **Presence OS** voice for the **India** market—making the case for focus without making the ambition feel small. Both `v1` and the approved `v2` are stored in the Output Library so you can compare the revision.",
        status: "complete",
        attachments: [],
        artifactId: "out-audience-v2",
        runId: null,
        memoryProposal: null,
        feedback: "up",
        seq: 2,
        createdAt: tAudience,
      },
      {
        id: "msg-uk-1",
        conversationId: "conv-uk-adaptation",
        role: "user",
        content: "Adapt our Global OS launch into a concise X post for the UK, and save a website hero variant too.",
        status: "complete",
        attachments: [],
        artifactId: null,
        runId: null,
        memoryProposal: null,
        feedback: null,
        seq: 1,
        createdAt: tMarket,
      },
      {
        id: "msg-uk-2",
        conversationId: "conv-uk-adaptation",
        role: "assistant",
        content:
          "Here is the **United Kingdom X post**—kept well inside the 280-character limit with understated phrasing suited to UK readers. A companion **Website section** hero is also saved in your Output Library.",
        status: "complete",
        attachments: [],
        artifactId: "out-uk-x-v1",
        runId: null,
        memoryProposal: null,
        feedback: null,
        seq: 2,
        createdAt: tMarket,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(workspaceMeta)
    .values([
      { key: "seeded", value: "true", updatedAt: new Date() },
      { key: "active_conversation_id", value: "conv-global-launch", updatedAt: new Date() },
    ])
    .onConflictDoNothing();
}

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  const existing = await db
    .select({ value: workspaceMeta.value })
    .from(workspaceMeta)
    .where(eq(workspaceMeta.key, "seeded"))
    .limit(1);

  if (existing.length > 0) {
    // Also ensure both brand profiles exist even if partially cleared.
    const profiles = await db.select({ mode: brandProfiles.mode }).from(brandProfiles);
    if (profiles.length < 2) {
      const modes = new Set(profiles.map((p) => p.mode));
      for (const mode of ["global", "presence"] as BrandMode[]) {
        if (!modes.has(mode)) {
          const def = getDefaultBrand(mode);
          await db
            .insert(brandProfiles)
            .values({
              ...def,
              isActive: profiles.length === 0 && mode === "global",
              updatedAt: new Date(),
            })
            .onConflictDoNothing();
        }
      }
    }
    return;
  }

  if (!seedPromise) {
    seedPromise = insertSeedRows().finally(() => {
      seedPromise = null;
    });
  }
  await seedPromise;
}

export async function resetWorkspaceToSeed(): Promise<void> {
  await db.delete(messages);
  await db.delete(agentRuns);
  await db.delete(outputs);
  await db.delete(conversations);
  await db.delete(brandProfiles);
  await db.delete(workspaceMeta);
  await insertSeedRows();
}

export async function getConversationDetail(id: string): Promise<ConversationDetail | null> {
  const [conv] = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
  if (!conv) return null;
  const [msgRows, runRows] = await Promise.all([
    db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.seq), asc(messages.createdAt)),
    db
      .select()
      .from(agentRuns)
      .where(eq(agentRuns.conversationId, id))
      .orderBy(desc(agentRuns.createdAt))
      .limit(30),
  ]);
  return {
    ...serializeConversationSummary(conv, msgRows.length),
    workspace: conv.workspace,
    messages: msgRows.map(serializeMessage),
    runs: runRows.map(serializeRun),
  };
}

export async function getBrandsMap(): Promise<{ brands: Record<BrandMode, BrandMemory>; activeMode: BrandMode }> {
  await ensureSeeded();
  const rows = await db.select().from(brandProfiles);
  const globalRow = rows.find((r) => r.mode === "global");
  const presenceRow = rows.find((r) => r.mode === "presence");
  const activeRow = rows.find((r) => r.isActive);
  return {
    brands: {
      global: globalRow ? serializeBrand(globalRow) : getDefaultBrand("global"),
      presence: presenceRow ? serializeBrand(presenceRow) : getDefaultBrand("presence"),
    },
    activeMode: activeRow?.mode ?? "global",
  };
}

export async function getDbCounts() {
  const [[c], [m], [o], [r]] = await Promise.all([
    db.select({ value: count() }).from(conversations),
    db.select({ value: count() }).from(messages),
    db.select({ value: count() }).from(outputs),
    db.select({ value: count() }).from(agentRuns),
  ]);
  return {
    conversations: Number(c?.value ?? 0),
    messages: Number(m?.value ?? 0),
    outputs: Number(o?.value ?? 0),
    runs: Number(r?.value ?? 0),
  };
}

export async function setActiveConversationMeta(id: string | null) {
  await db
    .insert(workspaceMeta)
    .values({ key: "active_conversation_id", value: id ?? "", updatedAt: new Date() })
    .onConflictDoUpdate({
      target: workspaceMeta.key,
      set: { value: id ?? "", updatedAt: sql`now()` },
    });
}
