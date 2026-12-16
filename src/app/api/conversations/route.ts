import { desc, ilike, inArray, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import {
  ensureSeeded,
  getBrandsMap,
  getConversationDetail,
  serializeConversationSummary,
  setActiveConversationMeta,
} from "@/db/seed-data";
import { createBlankWorkspace } from "@/lib/defaults";
import { makeId } from "@/lib/utils";
import { createConversationSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim();

    let rows;
    if (q) {
      const pattern = `%${q}%`;
      const matchedMsgs = await db
        .selectDistinct({ conversationId: messages.conversationId })
        .from(messages)
        .where(ilike(messages.content, pattern));
      const matchedIds = matchedMsgs.map((m) => m.conversationId);

      rows = await db
        .select()
        .from(conversations)
        .where(
          matchedIds.length > 0
            ? or(ilike(conversations.title, pattern), ilike(conversations.preview, pattern), inArray(conversations.id, matchedIds))
            : or(ilike(conversations.title, pattern), ilike(conversations.preview, pattern)),
        )
        .orderBy(desc(conversations.pinned), desc(conversations.updatedAt));
    } else {
      rows = await db.select().from(conversations).orderBy(desc(conversations.pinned), desc(conversations.updatedAt));
    }

    const msgCounts = await db
      .select({ conversationId: messages.conversationId, total: sql<number>`count(*)::int` })
      .from(messages)
      .groupBy(messages.conversationId);
    const countMap = new Map(msgCounts.map((r) => [r.conversationId, r.total]));

    return NextResponse.json({
      conversations: rows.map((row) => serializeConversationSummary(row, countMap.get(row.id) ?? 0)),
    });
  } catch (err) {
    console.error("GET /api/conversations error:", err);
    return NextResponse.json({ error: "Failed to load conversations." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const json: unknown = await request.json().catch(() => ({}));
    const parsed = createConversationSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid conversation payload.", issues: parsed.error.issues.slice(0, 6) },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const { brands } = await getBrandsMap();
    const id = data.id ?? makeId("conv");
    const workspace = data.workspace ?? createBlankWorkspace(brands[data.brandMode]);
    const now = new Date();

    await db
      .insert(conversations)
      .values({
        id,
        title: data.title,
        preview: data.preview,
        pinned: data.pinned,
        brandMode: data.brandMode,
        parentConversationId: data.parentConversationId,
        workspace,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: conversations.id,
        set: {
          title: data.title,
          preview: data.preview,
          pinned: data.pinned,
          brandMode: data.brandMode,
          workspace,
          updatedAt: now,
        },
      });

    if (data.initialMessages && data.initialMessages.length > 0) {
      await db
        .insert(messages)
        .values(
          data.initialMessages.map((m, index) => ({
            id: m.id,
            conversationId: id,
            role: m.role,
            content: m.content,
            status: m.status,
            attachments: m.attachments,
            artifactId: m.artifactId,
            runId: m.runId,
            memoryProposal: m.memoryProposal,
            feedback: m.feedback,
            seq: m.seq ?? index + 1,
            createdAt: new Date(now.getTime() + index),
          })),
        )
        .onConflictDoNothing();
    }

    if (data.setActive) {
      await setActiveConversationMeta(id);
    }

    const detail = await getConversationDetail(id);
    return NextResponse.json({ conversation: detail }, { status: 201 });
  } catch (err) {
    console.error("POST /api/conversations error:", err);
    return NextResponse.json({ error: "Failed to create conversation." }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await db.delete(conversations);
    await setActiveConversationMeta(null);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/conversations error:", err);
    return NextResponse.json({ error: "Failed to clear conversations." }, { status: 500 });
  }
}
