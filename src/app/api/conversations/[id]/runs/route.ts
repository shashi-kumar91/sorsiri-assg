import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { agentRuns, conversations } from "@/db/schema";
import { serializeRun } from "@/db/seed-data";
import type { AgUiEventLog, RunStep } from "@/lib/types";
import { upsertRunSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteCtx = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteCtx) {
  try {
    const { id: conversationId } = await context.params;
    const json: unknown = await request.json();
    const parsed = upsertRunSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid run payload.", issues: parsed.error.issues.slice(0, 6) },
        { status: 400 },
      );
    }

    const [conv] = await db
      .select({ id: conversations.id })
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .limit(1);
    if (!conv) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const data = parsed.data;
    const [row] = await db
      .insert(agentRuns)
      .values({
        id: data.id,
        conversationId,
        prompt: data.prompt,
        status: data.status,
        engine: data.engine,
        model: data.model,
        durationMs: data.durationMs,
        steps: data.steps as RunStep[],
        toolCalls: data.toolCalls,
        events: data.events as AgUiEventLog[],
      })
      .onConflictDoUpdate({
        target: agentRuns.id,
        set: {
          status: data.status,
          engine: data.engine,
          model: data.model,
          durationMs: data.durationMs,
          steps: data.steps as RunStep[],
          toolCalls: data.toolCalls,
          events: data.events as AgUiEventLog[],
        },
      })
      .returning();

    return NextResponse.json({ run: serializeRun(row) }, { status: 201 });
  } catch (err) {
    console.error("POST /api/conversations/[id]/runs error:", err);
    return NextResponse.json({ error: "Failed to persist agent run." }, { status: 500 });
  }
}
