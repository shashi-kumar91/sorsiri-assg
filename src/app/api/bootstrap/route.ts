import { desc, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversations, messages, outputs, workspaceMeta } from "@/db/schema";
import {
  ensureSeeded,
  getBrandsMap,
  getConversationDetail,
  getDbCounts,
  serializeConversationSummary,
  serializeOutput,
} from "@/db/seed-data";
import { resolveEngineConfig } from "@/lib/ag-ui/protocol";
import type { BootstrapPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const [{ brands, activeMode }, convRows, msgCounts, outputRows, activeMeta, counts] = await Promise.all([
      getBrandsMap(),
      db.select().from(conversations).orderBy(desc(conversations.pinned), desc(conversations.updatedAt)),
      db
        .select({ conversationId: messages.conversationId, total: sql<number>`count(*)::int` })
        .from(messages)
        .groupBy(messages.conversationId),
      db.select().from(outputs).orderBy(desc(outputs.updatedAt)),
      db.select().from(workspaceMeta).where(eq(workspaceMeta.key, "active_conversation_id")).limit(1),
      getDbCounts(),
    ]);

    const countMap = new Map(msgCounts.map((row) => [row.conversationId, row.total]));
    const summaries = convRows.map((row) => serializeConversationSummary(row, countMap.get(row.id) ?? 0));

    const storedActive = activeMeta[0]?.value || null;
    const activeId =
      storedActive && summaries.some((c) => c.id === storedActive)
        ? storedActive
        : (summaries[0]?.id ?? null);

    const activeConversation = activeId ? await getConversationDetail(activeId) : null;
    const engine = resolveEngineConfig();

    const payload: BootstrapPayload = {
      brands,
      activeMode,
      activeConversationId: activeId,
      conversations: summaries,
      activeConversation,
      outputs: outputRows.map(serializeOutput),
      health: {
        status: "ok",
        agentConfigured: engine.agentConfigured,
        engine: engine.engine,
        provider: engine.provider,
        model: engine.model,
        pydanticProxyConfigured: Boolean(engine.pydanticProxyUrl),
        dbOk: true,
        counts,
      },
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("Bootstrap error:", err);
    return NextResponse.json({ error: "Failed to load workspace data." }, { status: 500 });
  }
}
