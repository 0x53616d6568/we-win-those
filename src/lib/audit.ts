import "server-only";
import { asc, desc, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, type User } from "@/db/schema";
import { detectSignal } from "./security-signals";
import { sha256 } from "./crypto";

type Entry = {
  actor?: Pick<User, "id" | "email"> | null;
  action: string;
  entity?: string;
  entityId?: string | number;
  summary?: string;
  details?: unknown;
  ipHash?: string;
};

export function entryHash(
  prevHash: string,
  e: { at: string; actorEmail: string; action: string; entity: string; entityId: string; summary: string; details: unknown },
): string {
  return sha256(
    JSON.stringify([prevHash, e.at, e.actorEmail, e.action, e.entity, e.entityId, e.summary, e.details ?? null]),
  );
}

/**
 * Append-only, hash-chained journal: each entry signs the previous one,
 * so a silent edit or deletion breaks the chain and is detected by verifyChain().
 */
export async function logAudit(e: Entry): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(424242)`);
    const [last] = await tx.select({ hash: auditLog.hash }).from(auditLog).orderBy(desc(auditLog.id)).limit(1);
    const prevHash = last?.hash ?? "";
    // millisecond precision, so the stored timestamp round-trips to the exact hashed string
    const at = new Date(Math.floor(Date.now()));
    const details = e.details == null ? null : JSON.parse(JSON.stringify(e.details));
    const row = {
      at,
      actorId: e.actor?.id ?? null,
      actorEmail: e.actor?.email ?? "",
      action: e.action,
      entity: e.entity ?? "",
      entityId: e.entityId != null ? String(e.entityId) : "",
      summary: e.summary ?? "",
      details,
      ipHash: e.ipHash ?? "",
      prevHash,
    };
    const hash = entryHash(prevHash, { ...row, at: at.toISOString(), details: canonical(details) });
    await tx.insert(auditLog).values({ ...row, hash });
    await detectSignal(tx, row.action, row.actorId, at);
  });
}

/** jsonb does not preserve key order: hash a key-sorted form so verification is stable. */
function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === "object") {
    return Object.fromEntries(
      Object.keys(v as object)
        .sort()
        .map((k) => [k, canonical((v as Record<string, unknown>)[k])]),
    );
  }
  return v;
}

export async function verifyChain(): Promise<{ ok: boolean; count: number; brokenAt?: number }> {
  const rows = await db.select().from(auditLog).orderBy(asc(auditLog.id));
  let prev = "";
  for (const r of rows) {
    const expected = entryHash(prev, {
      at: r.at.toISOString(),
      actorEmail: r.actorEmail,
      action: r.action,
      entity: r.entity,
      entityId: r.entityId,
      summary: r.summary,
      details: canonical(r.details),
    });
    if (r.prevHash !== prev || r.hash !== expected) return { ok: false, count: rows.length, brokenAt: r.id };
    prev = r.hash;
  }
  return { ok: true, count: rows.length };
}
