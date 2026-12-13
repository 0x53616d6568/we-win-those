/**
 * Imports the foundation's data from a CSV or JSON file.
 *
 *   npm run import -- --kind martyrs   --file data/martyrs.csv --dry-run
 *   npm run import -- --kind martyrs   --file data/martyrs.csv
 *   npm run import -- --kind monuments --file data/monuments.json
 *
 * --dry-run validates and prints the report without writing anything.
 * Without it, the file is written in one transaction: if a single row is invalid, nothing is imported.
 * Formats: docs/data-import.md
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pool } from "@/db";
import { applyImport, blockingErrors, formatReport, parseImportFile, planImport, type ImportKind } from "@/lib/importer";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main(): Promise<number> {
  const kind = arg("kind");
  const file = arg("file");
  const dryRun = process.argv.includes("--dry-run");
  if ((kind !== "martyrs" && kind !== "monuments") || !file) {
    console.error("usage: npm run import -- --kind martyrs|monuments --file <path.csv|path.json> [--dry-run]");
    return 2;
  }
  const content = await readFile(file, "utf8");
  const { headers, rows } = parseImportFile(file, content);
  const plan = await planImport(kind as ImportKind, rows, headers);
  console.log(formatReport(plan));
  if (blockingErrors(plan).length) {
    console.error("\nThe file contains errors: nothing was imported.");
    return 1;
  }
  if (dryRun) {
    console.log("\nDry run: nothing was written.");
    return 0;
  }
  const res = await applyImport(plan, null, path.basename(file));
  console.log(`\nImported: ${res.created} created, ${res.updated} updated.`);
  return 0;
}

main()
  .then(async (code) => { await pool.end(); process.exit(code); })
  .catch(async (e) => { console.error(e); await pool.end(); process.exit(1); });
