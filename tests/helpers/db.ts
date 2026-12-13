import { Client } from "pg";

/** True when the test database is reachable and migrated. Database suites use describe.skipIf(!dbUp). */
async function check(): Promise<boolean> {
  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 2500 });
  try {
    await client.connect();
    await client.query("select 1 from martyrs limit 1");
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

export const dbUp = await check();
if (!dbUp) console.warn("! test database unreachable: database-backed suites are skipped");

/** Fixture identifiers created by tests/global-setup.ts (all fictional). */
export const FX = {
  wassim: "ATH-T001",
  ghassen: "ATH-T002",
  slaheddine: "ATH-T003",
  abdelkader: "ATH-T004",
  manel: "ATH-T005",
  draft: "ATH-T900",
  monument: "test-memorial",
  draftMonument: "draft-memorial",
  total: 20, // published martyrs
} as const;

/** Strings that must never appear in any public response. */
export const SECRETS = ["SECRET-CONTACT-1", "AUTHOR-PRIVATE", "RESEARCHERS-ONLY", "NOT-REVIEWED", "WITHDRAWN-TEXT", "DRAFT-BIO"];
