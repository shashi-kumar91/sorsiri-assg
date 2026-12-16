import { NextResponse } from "next/server";
import { resetWorkspaceToSeed } from "@/db/seed-data";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await resetWorkspaceToSeed();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/workspace/reset error:", err);
    return NextResponse.json({ error: "Failed to reset workspace." }, { status: 500 });
  }
}
