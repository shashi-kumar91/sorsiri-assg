import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversations, outputs } from "@/db/schema";
import { ensureSeeded, serializeOutput } from "@/db/seed-data";
import { makeId } from "@/lib/utils";
import { createOutputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId");
    const rows = conversationId
      ? await db.select().from(outputs).where(eq(outputs.conversationId, conversationId)).orderBy(desc(outputs.updatedAt))
      : await db.select().from(outputs).orderBy(desc(outputs.updatedAt));
    return NextResponse.json({ outputs: rows.map(serializeOutput) });
  } catch (err) {
    console.error("GET /api/outputs error:", err);
    return NextResponse.json({ error: "Failed to load outputs." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const json: unknown = await request.json();
    const parsed = createOutputSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid output payload.", issues: parsed.error.issues.slice(0, 6) },
        { status: 400 },
      );
    }

    const data = parsed.data;
    let validConversationId: string | null = data.conversationId ?? null;
    if (validConversationId) {
      const [conv] = await db
        .select({ id: conversations.id })
        .from(conversations)
        .where(eq(conversations.id, validConversationId))
        .limit(1);
      if (!conv) validConversationId = null;
    }

    const id = data.id ?? makeId("out");
    const now = new Date();
    const [row] = await db
      .insert(outputs)
      .values({
        id,
        conversationId: validConversationId,
        title: data.title,
        body: data.body,
        hashtags: data.hashtags,
        format: data.format,
        market: data.market,
        tone: data.tone,
        audience: data.audience,
        brandName: data.brandName,
        brandMode: data.brandMode,
        status: data.status,
        version: data.version,
        parentOutputId: data.parentOutputId,
        sourceRunId: data.sourceRunId,
        favorite: data.favorite,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: outputs.id,
        set: {
          title: data.title,
          body: data.body,
          hashtags: data.hashtags,
          format: data.format,
          market: data.market,
          tone: data.tone,
          audience: data.audience,
          status: data.status,
          version: data.version,
          favorite: data.favorite,
          updatedAt: now,
        },
      })
      .returning();

    return NextResponse.json({ output: serializeOutput(row) }, { status: 201 });
  } catch (err) {
    console.error("POST /api/outputs error:", err);
    return NextResponse.json({ error: "Failed to save output." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId");
    const deleted = conversationId
      ? await db.delete(outputs).where(eq(outputs.conversationId, conversationId)).returning()
      : await db.delete(outputs).returning();
    return NextResponse.json({ ok: true, deleted: deleted.map(serializeOutput) });
  } catch (err) {
    console.error("DELETE /api/outputs error:", err);
    return NextResponse.json({ error: "Failed to clear outputs." }, { status: 500 });
  }
}
