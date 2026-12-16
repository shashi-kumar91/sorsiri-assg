import "dotenv/config";
import { ensureSeeded, getDbCounts, resetWorkspaceToSeed } from "./seed-data";
import { pool } from "./index";

async function main() {
  const forceReset = process.argv.includes("--reset");
  if (forceReset) {
    await resetWorkspaceToSeed();
    console.log("Workspace reset and seeded.");
  } else {
    await ensureSeeded();
    console.log("Workspace seed verified (idempotent).");
  }
  const counts = await getDbCounts();
  console.log("Row counts:", counts);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
