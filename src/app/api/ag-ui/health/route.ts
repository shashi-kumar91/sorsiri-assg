import { NextResponse } from "next/server";
import { ensureSeeded, getDbCounts } from "@/db/seed-data";
import { resolveEngineConfig } from "@/lib/ag-ui/protocol";
import type { AgentHealth } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = resolveEngineConfig();
  let dbOk = false;
  let counts: AgentHealth["counts"];
  try {
    await ensureSeeded();
    counts = await getDbCounts();
    dbOk = true;
  } catch {
    dbOk = false;
  }

  const payload: AgentHealth = {
    status: "ok",
    agentConfigured: config.agentConfigured,
    engine: config.engine,
    provider: config.provider,
    model: config.model,
    pydanticProxyConfigured: Boolean(config.pydanticProxyUrl),
    dbOk,
    counts,
  };

  return NextResponse.json(payload);
}
