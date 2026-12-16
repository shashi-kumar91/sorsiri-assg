import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { messages } from "@/db/schema";
import { serializeMessage } from "@/db/seed-data";
import { patchMessageSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteCtx = { params: Promise<{ id: string; messageId: string }> };

export async function PATCH(request: Request, context: RouteCtx) {
  try {
    const { id: conversationId, messageId } = await context.params;
    const json: unknown = await request.json();
    const parsed = patchMessageSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid message update.", issues: parsed.error.issues.slice(0, 6) },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const [updated] = await db
      .update(messages)
      .set({
        ...(data.content !== undefined ? { content: data.content } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.artifactId !== undefined ? { artifactId: data.artifactId } : {}),
        ...(data.runId !== undefined ? { runId: data.runId } : {}),
        ...(data.memoryProposal !== undefined ? { memoryProposal: data.memoryProposal } : {}),
        ...(data.feedback !== undefined ? { feedback: data.feedback } : {}),
      })
      .where(and(eq(messages.id, messageId), eq(messages.conversationId, conversationId)))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }
    return NextResponse.json({ message: serializeMessage(updated) });
  } catch (err) {
    console.error("PATCH /api/conversations/[id]/messages/[messageId] error:", err);
    return NextResponse.json({ error: "Failed to update message." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteCtx) {
  try {
    const { id: conversationId, messageId } = await context.params;
    await db.delete(messages).where(and(eq(messages.id, messageId), eq(messages.conversationId, conversationId)));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/conversations/[id]/messages/[messageId] error:", err);
    return NextResponse.json({ error: "Failed to delete message." }, { status: 500 });
  }
}
