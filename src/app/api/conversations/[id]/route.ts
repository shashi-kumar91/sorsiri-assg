import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversations } from "@/db/schema";
import { ensureSeeded, getConversationDetail, setActiveConversationMeta } from "@/db/seed-data";
import { patchConversationSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteCtx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteCtx) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const detail = await getConversationDetail(id);
    if (!detail) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
    return NextResponse.json({ conversation: detail });
  } catch (err) {
    console.error("GET /api/conversations/[id] error:", err);
    return NextResponse.json({ error: "Failed to load conversation." }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: RouteCtx) {
  try {
    await ensureSeeded();
    const { id } = await context.params;
    const json: unknown = await request.json();
    const parsed = patchConversationSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid conversation update.", issues: parsed.error.issues.slice(0, 6) },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const [existing] = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }

    const hasMutation =
      data.title !== undefined ||
      data.preview !== undefined ||
      data.pinned !== undefined ||
      data.brandMode !== undefined ||
      data.workspace !== undefined;

    if (hasMutation) {
      await db
        .update(conversations)
        .set({
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.preview !== undefined ? { preview: data.preview } : {}),
          ...(data.pinned !== undefined ? { pinned: data.pinned } : {}),
          ...(data.brandMode !== undefined ? { brandMode: data.brandMode } : {}),
          ...(data.workspace !== undefined ? { workspace: data.workspace } : {}),
          updatedAt: new Date(),
        })
        .where(eq(conversations.id, id));
    }

    if (data.setActive) {
      await setActiveConversationMeta(id);
    }

    const detail = await getConversationDetail(id);
    return NextResponse.json({ conversation: detail });
  } catch (err) {
    console.error("PATCH /api/conversations/[id] error:", err);
    return NextResponse.json({ error: "Failed to update conversation." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteCtx) {
  try {
    const { id } = await context.params;
    const snapshot = await getConversationDetail(id);
    if (!snapshot) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
    await db.delete(conversations).where(eq(conversations.id, id));
    return NextResponse.json({ ok: true, deleted: snapshot });
  } catch (err) {
    console.error("DELETE /api/conversations/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete conversation." }, { status: 500 });
  }
}
