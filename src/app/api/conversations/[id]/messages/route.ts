import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { serializeMessage } from "@/db/seed-data";
import { upsertMessageSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteCtx = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteCtx) {
  try {
    const { id: conversationId } = await context.params;
    const json: unknown = await request.json();
    const parsed = upsertMessageSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid message payload.", issues: parsed.error.issues.slice(0, 6) },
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
    let seq = data.seq;
    if (seq === undefined) {
      const [maxRow] = await db
        .select({ maxSeq: sql<number>`coalesce(max(${messages.seq}), 0)::int` })
        .from(messages)
        .where(eq(messages.conversationId, conversationId));
      seq = (maxRow?.maxSeq ?? 0) + 1;
    }

    const [row] = await db
      .insert(messages)
      .values({
        id: data.id,
        conversationId,
        role: data.role,
        content: data.content,
        status: data.status,
        attachments: data.attachments,
        artifactId: data.artifactId,
        runId: data.runId,
        memoryProposal: data.memoryProposal,
        feedback: data.feedback,
        seq,
      })
      .onConflictDoUpdate({
        target: messages.id,
        set: {
          content: data.content,
          status: data.status,
          attachments: data.attachments,
          artifactId: data.artifactId,
          runId: data.runId,
          memoryProposal: data.memoryProposal,
          feedback: data.feedback,
        },
      })
      .returning();

    await db
      .update(conversations)
      .set({
        preview: data.content.replace(/[*_`#>\n]+/g, " ").trim().slice(0, 140),
        updatedAt: new Date(),
      })
      .where(eq(conversations.id, conversationId));

    return NextResponse.json({ message: serializeMessage(row) }, { status: 201 });
  } catch (err) {
    console.error("POST /api/conversations/[id]/messages error:", err);
    return NextResponse.json({ error: "Failed to save message." }, { status: 500 });
  }
}
