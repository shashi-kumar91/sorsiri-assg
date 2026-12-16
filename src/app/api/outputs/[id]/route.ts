import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { outputs } from "@/db/schema";
import { serializeOutput } from "@/db/seed-data";
import { patchOutputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteCtx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteCtx) {
  try {
    const { id } = await context.params;
    const json: unknown = await request.json();
    const parsed = patchOutputSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid output update.", issues: parsed.error.issues.slice(0, 6) },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const [updated] = await db
      .update(outputs)
      .set({
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.body !== undefined ? { body: data.body } : {}),
        ...(data.hashtags !== undefined ? { hashtags: data.hashtags } : {}),
        ...(data.format !== undefined ? { format: data.format } : {}),
        ...(data.market !== undefined ? { market: data.market } : {}),
        ...(data.tone !== undefined ? { tone: data.tone } : {}),
        ...(data.audience !== undefined ? { audience: data.audience } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.favorite !== undefined ? { favorite: data.favorite } : {}),
        ...(data.version !== undefined ? { version: data.version } : {}),
        updatedAt: new Date(),
      })
      .where(eq(outputs.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Output not found." }, { status: 404 });
    }
    return NextResponse.json({ output: serializeOutput(updated) });
  } catch (err) {
    console.error("PATCH /api/outputs/[id] error:", err);
    return NextResponse.json({ error: "Failed to update output." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteCtx) {
  try {
    const { id } = await context.params;
    const [deleted] = await db.delete(outputs).where(eq(outputs.id, id)).returning();
    if (!deleted) {
      return NextResponse.json({ error: "Output not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, deleted: serializeOutput(deleted) });
  } catch (err) {
    console.error("DELETE /api/outputs/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete output." }, { status: 500 });
  }
}
