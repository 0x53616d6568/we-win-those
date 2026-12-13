import { asc } from "drizzle-orm";
import { db } from "@/db";
import { auditLog } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { can } from "@/lib/perms";
import { auditWhere, readAuditFilters } from "../_filter";

export const dynamic = "force-dynamic";

/** CSV export of the (filtered) audit journal, hashes included so the chain can be re-verified offline. */
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!can(user.role, "audit.read")) return new Response("Forbidden", { status: 403 });
  const params = new URL(req.url).searchParams;
  const f = readAuditFilters((k) => params.get(k) ?? "");
  const rows = await db.select().from(auditLog).where(auditWhere(f)).orderBy(asc(auditLog.id)).limit(50_000);
  const csv = toCsv(
    ["id", "at", "actor_email", "action", "entity", "entity_id", "summary", "details", "ip_hash", "prev_hash", "hash"],
    rows.map((r) => [r.id, r.at.toISOString(), r.actorEmail, r.action, r.entity, r.entityId, r.summary, r.details == null ? "" : JSON.stringify(r.details), r.ipHash, r.prevHash, r.hash]),
  );
  await logAudit({ actor: user, action: "audit.export", summary: `تصدير سجل التدقيق (${rows.length} قيداً)`, details: { filters: f, count: rows.length } });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="athar-audit-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
