/** Applies SQL migrations from ./drizzle. Run: npm run db:migrate */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

import { contactKey } from "../src/lib/contact-crypto";
import { migrateContacts } from "./encrypt-contacts";

async function main() {
  contactKey();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL ?? "postgres://athar:athar@localhost:5439/athar" });
  for (let i = 0; ; i++) {
    try { await pool.query("select 1"); break; } catch (e) {
      if (i > 30) throw e;
      console.log("waiting for database…"); await new Promise((r) => setTimeout(r, 1000));
    }
  }
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  const client = await pool.connect();
  try {
    console.log("Contacts encrypted:", await migrateContacts(client));
  } catch {
    throw Error("Contact migration rolled back. Verify CONTACT_ENCRYPTION_KEY and existing encrypted rows.");
  } finally {
    client.release();
  }
  console.log("migrations applied");
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
