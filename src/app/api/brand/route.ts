import { eq, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { brandProfiles } from "@/db/schema";
import { ensureSeeded, getBrandsMap, serializeBrand } from "@/db/seed-data";
import { brandPatchSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getBrandsMap();
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/brand error:", err);
    return NextResponse.json({ error: "Failed to load brand memory." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureSeeded();
    const json: unknown = await request.json();
    const parsed = brandPatchSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid brand memory payload.", issues: parsed.error.issues.slice(0, 6) },
        { status: 400 },
      );
    }

    const { mode, setActive, patch } = parsed.data;
    const now = new Date();

    if (setActive) {
      await db.update(brandProfiles).set({ isActive: false }).where(ne(brandProfiles.mode, mode));
      await db.update(brandProfiles).set({ isActive: true }).where(eq(brandProfiles.mode, mode));
    }

    if (patch && Object.keys(patch).length > 0) {
      await db
        .update(brandProfiles)
        .set({
          ...(patch.name !== undefined ? { name: patch.name } : {}),
          ...(patch.role !== undefined ? { role: patch.role } : {}),
          ...(patch.description !== undefined ? { description: patch.description } : {}),
          ...(patch.positioning !== undefined ? { positioning: patch.positioning } : {}),
          ...(patch.audience !== undefined ? { audience: patch.audience } : {}),
          ...(patch.voice !== undefined ? { voice: patch.voice } : {}),
          ...(patch.personality !== undefined ? { personality: patch.personality } : {}),
          ...(patch.products !== undefined ? { products: patch.products } : {}),
          ...(patch.offers !== undefined ? { offers: patch.offers } : {}),
          ...(patch.markets !== undefined ? { markets: patch.markets } : {}),
          ...(patch.wordsUse !== undefined ? { wordsUse: patch.wordsUse } : {}),
          ...(patch.wordsAvoid !== undefined ? { wordsAvoid: patch.wordsAvoid } : {}),
          ...(patch.stories !== undefined ? { stories: patch.stories } : {}),
          ...(patch.proofPoints !== undefined ? { proofPoints: patch.proofPoints } : {}),
          ...(patch.updatedBy !== undefined ? { updatedBy: patch.updatedBy } : { updatedBy: "user" }),
          ...(patch.lastUpdatedFields !== undefined ? { lastUpdatedFields: patch.lastUpdatedFields } : {}),
          updatedAt: now,
        })
        .where(eq(brandProfiles.mode, mode));
    }

    const [updated] = await db.select().from(brandProfiles).where(eq(brandProfiles.mode, mode)).limit(1);
    if (!updated) {
      return NextResponse.json({ error: "Brand profile not found." }, { status: 404 });
    }
    return NextResponse.json({ brand: serializeBrand(updated), activeMode: setActive ? mode : undefined });
  } catch (err) {
    console.error("PATCH /api/brand error:", err);
    return NextResponse.json({ error: "Failed to update brand memory." }, { status: 500 });
  }
}
