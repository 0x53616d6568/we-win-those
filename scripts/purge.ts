/**
 * Applies the retention periods of docs/data-protection.md (section 5).
 *
 *   npm run db:purge            shows what would be erased, changes nothing
 *   npm run db:purge -- --yes   erases it and writes one entry in the audit journal
 *
 * - family contact: erased 6 months after a refusal or a withdrawal. The contact of a testimony that is
 *   still kept is NOT erased: the family needs it, with the tracking code, to withdraw its consent;
 * - messages to families (outbox) and login attempts: deleted after 6 months.
 * Testimony texts and files are never touched here: erasing them stays a human decision.
 * It needs the database owner's rights, so run it in the setup service:
 *   docker compose run --rm --entrypoint npm setup run db:purge -- --yes
 */
import { and, eq, lt, ne, or, sql } from "drizzle-orm";
import { db, pool } from "@/db";
import { loginAttempts, notifications, testimonies } from "@/db/schema";
import { logAudit } from "@/lib/audit";

const YES = process.argv.includes("--yes");
const limit = sql`now() - interval '6 months'`;

const oldContacts = and(
  ne(testimonies.contact, ""),
  or(
    and(eq(testimonies.status, "rejected"), lt(sql`coalesce(${testimonies.reviewedAt}, ${testimonies.createdAt})`, limit)),
    lt(testimonies.consentWithdrawnAt, limit),
  ),
);
const oldMessages = and(eq(notifications.role, ""), lt(notifications.createdAt, limit));
const oldLogins = lt(loginAttempts.at, limit);

async function main() {
  const n = sql<number>`count(*)::int`;
  const [[contacts], [messages], [logins]] = await Promise.all([
    db.select({ n }).from(testimonies).where(oldContacts),
    db.select({ n }).from(notifications).where(oldMessages),
    db.select({ n }).from(loginAttempts).where(oldLogins),
  ]);
  const counts = { contacts: contacts.n, messages: messages.n, loginAttempts: logins.n };
  console.table(counts);
  if (!YES) {
    console.log("Nothing was erased. Run again with --yes to erase:  npm run db:purge -- --yes");
    return;
  }
  await db.transaction(async (tx) => {
    await tx.update(testimonies).set({ contact: "" }).where(oldContacts);
    await tx.delete(notifications).where(oldMessages);
    await tx.delete(loginAttempts).where(oldLogins);
  });
  await logAudit({ action: "retention.purge", summary: "حذف المعطيات التي انتهت مدّة حفظها", details: counts });
  console.log("Done.");
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => pool.end());
