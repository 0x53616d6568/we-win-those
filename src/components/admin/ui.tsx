import Link from "next/link";
import type { ReactNode } from "react";
import { T_STATUS_LABEL, type TStatus } from "@/lib/admin-data";

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="a-head">
      <div>
        <h1 className="a-h1">{title}</h1>
        {sub && <p className="a-sub">{sub}</p>}
      </div>
      {children && <div className="a-actions a-no-print">{children}</div>}
    </div>
  );
}

export function RecordStatus({ status }: { status: string }) {
  return status === "published"
    ? <span className="a-badge a-badge-ok">منشور</span>
    : <span className="a-badge a-badge-mute">مسودة</span>;
}

const T_CLASS: Record<TStatus, string> = { proposed: "a-badge-warn", in_review: "a-badge-info", published: "a-badge-ok", rejected: "a-badge-err" };
export function TestimonyStatus({ status }: { status: string }) {
  const s = status as TStatus;
  return <span className={`a-badge ${T_CLASS[s] ?? "a-badge-mute"}`}>{T_STATUS_LABEL[s] ?? status}</span>;
}

export function DemoBadge({ show }: { show: boolean }) {
  return show ? <span className="a-badge a-badge-demo" title="بيانات تجريبية وهميّة">وهمي</span> : null;
}

/** Horizontal bars with the exact value written next to each one (no colour-only information). */
export function Bars({ rows, empty = "لا توجد بيانات" }: { rows: { label: string; n: number }[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length) return <p className="a-mute">{empty}</p>;
  return (
    <div className="a-bars" role="list">
      {rows.map((r) => (
        <div className="a-bar-row" role="listitem" key={r.label}>
          <span className="truncate">{r.label}</span>
          <span className="a-bar-track" aria-hidden><span className="a-bar-fill block" style={{ width: `${(r.n / max) * 100}%` }} /></span>
          <span className="a-bar-n">{r.n}</span>
        </div>
      ))}
    </div>
  );
}

export function Pager({ page, pages, total, hrefFor }: { page: number; pages: number; total: number; hrefFor: (p: number) => string }) {
  return (
    <nav className="a-pager" aria-label="ترقيم الصفحات">
      <span>{total} نتيجة · صفحة {page} من {pages}</span>
      <span className="a-actions">
        {page > 1 ? <Link className="a-btn a-btn-sm" href={hrefFor(page - 1)} rel="prev">السابق</Link> : <span className="a-btn a-btn-sm" aria-disabled="true" style={{ opacity: 0.5 }}>السابق</span>}
        {page < pages ? <Link className="a-btn a-btn-sm" href={hrefFor(page + 1)} rel="next">التالي</Link> : <span className="a-btn a-btn-sm" aria-disabled="true" style={{ opacity: 0.5 }}>التالي</span>}
      </span>
    </nav>
  );
}

const DT = new Intl.DateTimeFormat("ar-TN", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Tunis" });
export const fmtDateTime = (d: Date | null | undefined) => (d ? DT.format(d) : "—");

/** Query-string builder that keeps the current filters. */
export function qs(base: Record<string, string | undefined>, patch: Record<string, string | number | undefined> = {}): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, ...patch })) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] : v) ?? "";
