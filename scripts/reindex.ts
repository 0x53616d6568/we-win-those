/**
 * Recomputes the search columns (search_key, search_key_compact, search_text) of every record.
 * Run it after changing the name normaliser in src/lib/names.ts:   npm run db:reindex
 */
import { eq } from "drizzle-orm";
import { db, pool } from "@/db";
import { martyrs } from "@/db/schema";
import { buildSearchColumns } from "@/lib/names";

async function main() {
  const rows = await db
    .select({
      id: martyrs.id, firstNameAr: martyrs.firstNameAr, lastNameAr: martyrs.lastNameAr,
      firstNameFr: martyrs.firstNameFr, lastNameFr: martyrs.lastNameFr, fatherNameAr: martyrs.fatherNameAr,
      searchKey: martyrs.searchKey, searchKeyCompact: martyrs.searchKeyCompact, searchText: martyrs.searchText,
    })
    .from(martyrs);
  let changed = 0;
  for (const r of rows) {
    const next = buildSearchColumns(r);
    if (next.searchKey === r.searchKey && next.searchKeyCompact === r.searchKeyCompact && next.searchText === r.searchText) continue;
    await db.update(martyrs).set(next).where(eq(martyrs.id, r.id));
    changed++;
  }
  console.log(`search columns checked for ${rows.length} records, ${changed} updated`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => pool.end());
