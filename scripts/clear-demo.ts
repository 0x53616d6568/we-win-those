/**
 * Removes every fictional demonstration row (is_demo = true) before the real data is imported.
 *
 *   npm run db:clear-demo            shows what would be removed, changes nothing
 *   npm run db:clear-demo -- --yes   removes it
 *
 * Removed: demo martyrs (with their gallery entries, candles and memorial links), demo memorials,
 * demo testimonies and demo timeline events. Staff accounts, governorates, real records and the
 * audit journal are kept; the operation itself is written to the journal.
 * Uploaded files of demo records are not deleted from disk (the demo seed creates none).
 */
import { eq, inArray, sql } from "drizzle-orm";
import { db, pool } from "@/db";
import { candles, events, media, monumentMartyrs, monuments, martyrs, testimonies } from "@/db/schema";
import { logAudit } from "@/lib/audit";

const YES = process.argv.includes("--yes");

async function main() {
  const count = async (q: Promise<{ n: number }[]>) => (await q)[0].n;
  const n = sql<number>`count(*)::int`;
  const demoMartyrs = db.select({ id: martyrs.id }).from(martyrs).where(eq(martyrs.isDemo, true));
  const demoMonuments = db.select({ id: monuments.id }).from(monuments).where(eq(monuments.isDemo, true));

  const counts = {
    martyrs: await count(db.select({ n }).from(martyrs).where(eq(martyrs.isDemo, true))),
    monuments: await count(db.select({ n }).from(monuments).where(eq(monuments.isDemo, true))),
    testimonies: await count(db.select({ n }).from(testimonies).where(eq(testimonies.isDemo, true))),
    events: await count(db.select({ n }).from(events).where(eq(events.isDemo, true))),
    candles: await count(db.select({ n }).from(candles).where(inArray(candles.martyrId, demoMartyrs))),
    gallery: await count(db.select({ n }).from(media).where(inArray(media.martyrId, demoMartyrs))),
    memorialLinks: await count(
      db.select({ n }).from(monumentMartyrs)
        .where(sql`${monumentMartyrs.martyrId} in ${demoMartyrs} or ${monumentMartyrs.monumentId} in ${demoMonuments}`),
    ),
  };
  console.table(counts);

  if (!YES) {
    console.log("Nothing was removed. Run again with --yes to remove these fictional rows:  npm run db:clear-demo -- --yes");
    return;
  }

  await db.transaction(async (tx) => {
    // testimonies first: their link to a martyr is "set null", so they would otherwise survive as orphans
    await tx.delete(testimonies).where(eq(testimonies.isDemo, true));
    await tx.delete(events).where(eq(events.isDemo, true));
    await tx.delete(monuments).where(eq(monuments.isDemo, true)); // memorial links cascade
    await tx.delete(martyrs).where(eq(martyrs.isDemo, true)); // gallery, candles and links cascade
  });
  await logAudit({ action: "demo.clear", summary: "حذف البيانات التجريبية الوهمية", details: counts });
  console.log("Fictional demonstration data removed. Set DEMO_MODE=false in .env to hide the demonstration banner.");
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => pool.end());
