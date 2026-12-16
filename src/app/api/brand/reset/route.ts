import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { brandProfiles } from "@/db/schema";
import { ensureSeeded, serializeBrand } from "@/db/seed-data";
import { getDefaultBrand } from "@/lib/defaults";
import { brandModeSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  mode: brandModeSchema.default("global"),
});

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const json: unknown = await request.json().catch(() => ({}));
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid brand mode." }, { status: 400 });
    }
    const def = getDefaultBrand(parsed.data.mode);
    const now = new Date();
    const [row] = await db
      .update(brandProfiles)
      .set({
        name: def.name,
        role: def.role,
        description: def.description,
        positioning: def.positioning,
        audience: def.audience,
        voice: def.voice,
        personality: def.personality,
        products: def.products,
        offers: def.offers,
        markets: def.markets,
        wordsUse: def.wordsUse,
        wordsAvoid: def.wordsAvoid,
        stories: def.stories,
        proofPoints: def.proofPoints,
        updatedBy: "user",
        lastUpdatedFields: [],
        updatedAt: now,
      })
      .where(eq(brandProfiles.mode, parsed.data.mode))
      .returning();

    return NextResponse.json({ brand: row ? serializeBrand(row) : def });
  } catch (err) {
    console.error("POST /api/brand/reset error:", err);
    return NextResponse.json({ error: "Failed to reset brand memory." }, { status: 500 });
  }
}
