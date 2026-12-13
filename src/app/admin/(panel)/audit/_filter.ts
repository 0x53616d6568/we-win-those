import { and, eq, gte, lt, sql, type SQL } from "drizzle-orm";
import { auditLog } from "@/db/schema";

export type AuditFilters = { action: string; actor: string; entity: string; q: string; from: string; to: string };

const isoDate = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "");
const esc = (s: string) => s.replace(/[%_\\]/g, "");

export function readAuditFilters(get: (k: string) => string): AuditFilters {
  return {
    action: get("action").trim().slice(0, 60),
    actor: get("actor").trim().slice(0, 120),
    entity: get("entity").trim().slice(0, 40),
    q: get("q").trim().slice(0, 80),
    from: isoDate(get("from")),
    to: isoDate(get("to")),
  };
}

export function auditWhere(f: AuditFilters): SQL | undefined {
  const w: SQL[] = [];
  if (f.action) w.push(sql`${auditLog.action} like ${esc(f.action) + "%"}`); // prefix: "testimony." matches every testimony action
  if (f.actor) w.push(sql`${auditLog.actorEmail} ilike ${"%" + esc(f.actor) + "%"}`);
  if (f.entity) w.push(eq(auditLog.entity, f.entity));
  if (f.q) w.push(sql`(${auditLog.entityId} = ${f.q} or ${auditLog.summary} ilike ${"%" + esc(f.q) + "%"})`);
  if (f.from) w.push(gte(auditLog.at, new Date(`${f.from}T00:00:00+01:00`)));
  if (f.to) w.push(lt(auditLog.at, new Date(new Date(`${f.to}T00:00:00+01:00`).getTime() + 86_400_000)));
  return w.length ? and(...w) : undefined;
}
