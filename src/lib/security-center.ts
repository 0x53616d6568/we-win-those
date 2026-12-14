import "server-only";
import { pool } from "@/db";
import { requireUser } from "./auth";

export const events = {
  "av.infected": ["ملف مشبوه محظور", "err"],
  "av.scanner_unavailable": ["رفض رفع ملف لتعذّر الفحص", "err"],
  "security.infected": ["تنبيه بحظر ملف مشبوه", "err"],
  "security.scanner_unavailable": ["تنبيه بتعذّر الفحص", "err"],
  "login.failed": ["فشل تسجيل الدخول", "warn"],
  "login.locked": ["رفض الدخول أثناء الحظر", "err"],
  "mfa.invalid": ["تعذّر التحقق من العامل الثاني", "warn"],
  "mfa.locked": ["رفض التحقق أثناء الحظر", "err"],
  "mfa.recovered": ["استعمال رمز احتياطي", "warn"],
  "mfa.enrolled": ["تفعيل التحقق بخطوتين", "info"],
  "login.success": ["دخول ناجح", "info"],
  "access.denied": ["رفض الوصول بسبب الصلاحيات", "warn"],
  "security.mfa": ["تكرار فشل التحقق بخطوتين", "err"],
  "security.access": ["تكرار رفض الوصول", "err"],
  "security.account": ["بلوغ حدّ المحاولات لحساب واحد", "err"],
  "security.ip": ["بلوغ حدّ المحاولات من مصدر واحد", "err"],
} as const;

type EventKind = keyof typeof events;
type Entry = { id: number; at: Date; kind: EventKind; status: string | null; total: number };

export async function securityOverview(period?: string) {
  await requireUser("audit.read");
  const hours = period === "7d" ? 168 : period === "1h" ? 1 : 24;
  // Keep only the newest 30 per kind before combining. A quiet category
  // still contributes its full count even after a burst of other events.
  const { rows } = await pool.query<Entry>(`
    WITH activity AS (
      SELECT id, at, action AS kind, NULL::text AS status FROM audit_log
      WHERE at >= now() - $1 * interval '1 hour' AND action = ANY($2::text[])
      UNION ALL
      SELECT id, created_at, kind, mail_status FROM notifications
      WHERE created_at >= now() - $1 * interval '1 hour' AND role = 'admin'
        AND kind = ANY($3::text[])
    ), ranked AS (
      SELECT *, (count(*) OVER (PARTITION BY kind))::int AS total,
        row_number() OVER (PARTITION BY kind ORDER BY at DESC, id DESC) AS position
      FROM activity
    )
    SELECT id, at, kind, status, total FROM ranked WHERE position <= 30
    ORDER BY at DESC, id DESC, kind
  `, [hours, Object.keys(events).filter(k => !k.startsWith("security.")),
    Object.keys(events).filter(k => k.startsWith("security."))]);
  const totals = new Map(rows.map(r => [r.kind, r.total]));
  const count = (kind: EventKind) => totals.get(kind) ?? 0;
  return {
    hours, rows: rows.slice(0, 30),
    failed: count("login.failed"), invalid: count("mfa.invalid"),
    blocked: count("login.locked") + count("mfa.locked"),
    denied: count("access.denied"),
    infected: count("av.infected"), unavailable: count("av.scanner_unavailable"),
    alerts: [...totals].reduce((sum, [kind, n]) => kind.startsWith("security.") ? sum + n : sum, 0),
    successful: count("login.success"),
  };
}
