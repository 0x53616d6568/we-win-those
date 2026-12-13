import { afterAll, describe, expect, it } from "vitest";
import { dbUp } from "./helpers/db";

describe.skipIf(!dbUp)("audit journal (database)", async () => {
  const { logAudit, verifyChain, entryHash } = await import("@/lib/audit");
  const { db, pool } = await import("@/db");
  const { auditLog } = await import("@/db/schema");
  const { desc, eq, sql } = await import("drizzle-orm");
  afterAll(() => pool.end());

  const last = (n: number) => db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(n);

  it("chains every entry to the one before it", async () => {
    await logAudit({ action: "test.one", entity: "martyr", entityId: 1, summary: "أول" });
    await logAudit({ action: "test.two", entity: "martyr", entityId: 2, summary: "ثانٍ", details: { b: 2, a: { z: 1, y: [3, 2, 1] } } });
    await logAudit({ action: "test.three", actor: { id: 7, email: "editor@example.tn" }, summary: "ثالث" });
    const [c, b, a] = await last(3);
    expect(b.prevHash).toBe(a.hash);
    expect(c.prevHash).toBe(b.hash);
    expect(new Set([a.hash, b.hash, c.hash]).size).toBe(3);
    expect(c.actorEmail).toBe("editor@example.tn");
    expect(b.entityId).toBe("2");
    for (const r of [a, b, c]) expect(r.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("verifies an intact chain", async () => {
    const res = await verifyChain();
    expect(res.ok).toBe(true);
    expect(res.count).toBeGreaterThanOrEqual(3);
    expect(res.brokenAt).toBeUndefined();
  });

  it("keeps entries written at the same moment in one consistent chain", async () => {
    await Promise.all(Array.from({ length: 12 }, (_, i) => logAudit({ action: "test.parallel", summary: `entry ${i}` })));
    expect((await verifyChain()).ok).toBe(true);
  });

  it("detects a silently edited entry, and the chain is whole again once it is restored", async () => {
    const [, target] = await last(3);
    try {
      await db.update(auditLog).set({ summary: "تمّ التلاعب" }).where(eq(auditLog.id, target.id));
      const broken = await verifyChain();
      expect(broken.ok).toBe(false);
      expect(broken.brokenAt).toBe(target.id);
    } finally {
      await db.update(auditLog).set({ summary: target.summary }).where(eq(auditLog.id, target.id));
    }
    expect((await verifyChain()).ok).toBe(true);
  });

  it("detects a changed actor and changed details", async () => {
    const [target] = (await last(20)).filter((r) => r.action === "test.two");
    for (const patch of [{ actorEmail: "intruder@example.tn" }, { details: { a: { z: 1, y: [3, 2, 1] }, b: 3 } }]) {
      try {
        await db.update(auditLog).set(patch).where(eq(auditLog.id, target.id));
        expect((await verifyChain()).ok).toBe(false);
      } finally {
        await db.update(auditLog).set({ actorEmail: target.actorEmail, details: target.details }).where(eq(auditLog.id, target.id));
      }
    }
    expect((await verifyChain()).ok).toBe(true);
  });

  it("detects a deleted entry", async () => {
    await logAudit({ action: "test.before-delete", summary: "x" });
    await logAudit({ action: "test.after-delete", summary: "y" });
    const [, victim] = await last(2);
    await db.transaction(async (tx) => {
      await tx.delete(auditLog).where(eq(auditLog.id, victim.id));
      // verifyChain reads through the pool, so check the invariant inside this transaction instead
      const rows = await tx.select().from(auditLog).orderBy(auditLog.id);
      let prev = "", brokenAt: number | undefined;
      for (const r of rows) {
        if (r.prevHash !== prev) { brokenAt = r.id; break; }
        prev = r.hash;
      }
      expect(brokenAt).toBeDefined();
      tx.rollback();
    }).catch((e) => { if (!/rollback/i.test(String(e?.message))) throw e; });
    expect((await verifyChain()).ok).toBe(true);
  });

  it("the hash depends on every field and on the previous hash", () => {
    const base = { at: "2026-01-14T10:00:00.000Z", actorEmail: "a@example.tn", action: "x", entity: "martyr", entityId: "1", summary: "s", details: null };
    const h = entryHash("prev", base);
    expect(entryHash("prev", base)).toBe(h);
    expect(entryHash("other", base)).not.toBe(h);
    for (const k of Object.keys(base) as (keyof typeof base)[]) {
      expect(entryHash("prev", { ...base, [k]: "changed" })).not.toBe(h);
    }
  });

  it("stores no raw IP address", async () => {
    const [{ n }] = (await db.execute(sql`select count(*)::int as n from audit_log where ip_hash ~ '^[0-9]{1,3}\\.[0-9]{1,3}\\.'`)).rows as { n: number }[];
    expect(n).toBe(0);
  });
});
