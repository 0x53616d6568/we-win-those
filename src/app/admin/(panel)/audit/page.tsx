import Link from "next/link";
import { desc, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, loginAttempts } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { verifyChain } from "@/lib/audit";
import { PageHead, Pager, fmtDateTime, one, qs } from "@/components/admin/ui";
import { auditWhere, readAuditFilters } from "./_filter";

export const dynamic = "force-dynamic";
export const metadata = { title: "سجل التدقيق" };

const PAGE = 50;
const ENTITIES: [string, string][] = [
  ["", "الكل"], ["martyr", "ملف شهيد"], ["monument", "نصب"], ["testimony", "شهادة"], ["candle", "شمعة"],
  ["event", "حدث"], ["user", "مستخدم"],
];
const short = (h: string) => (h ? `${h.slice(0, 10)}…` : "∅");

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser("audit.read");
  const sp = await searchParams;
  const f = readAuditFilters((k) => one(sp[k]));
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const where = auditWhere(f);
  const [rows, [{ total }], chain, attempts] = await Promise.all([
    db.select().from(auditLog).where(where).orderBy(desc(auditLog.id)).limit(PAGE).offset((page - 1) * PAGE),
    db.select({ total: sql<number>`count(*)::int` }).from(auditLog).where(where),
    verifyChain(),
    db.select().from(loginAttempts).orderBy(desc(loginAttempts.at)).limit(15),
  ]);
  const filtered = Object.values(f).some(Boolean);

  return (
    <>
      <PageHead title="سجل التدقيق" sub="كل عمليات الدخول والتعديل. السجل للإضافة فقط، وكل قيد يوقّع القيد الذي قبله (سلسلة SHA-256).">
        <a className="a-btn" href={`/admin/audit/export${qs(f)}`} download>تصدير CSV{filtered ? " (النتائج المصفّاة)" : ""}</a>
      </PageHead>

      <p className={`a-seal mb-4 ${chain.ok ? "" : "a-seal-broken"}`} role="status">
        {chain.ok
          ? <>◆ سلامة سجل التدقيق: سليم ✓ <span className="a-mute">({chain.count} قيداً تمّ التحقّق من تسلسلها)</span></>
          : <>⚠ خلل في سلسلة سجل التدقيق عند القيد رقم <span className="a-mono">{chain.brokenAt}</span>: قيد عُدِّل أو حُذف خارج المنظومة.</>}
      </p>

      <form className="a-filters" method="get" role="search" aria-label="تصفية سجل التدقيق">
        <div className="a-field">
          <label className="a-label" htmlFor="a-action">العملية (بادئة)</label>
          <input id="a-action" className="a-input a-ltr" dir="ltr" name="action" defaultValue={f.action} placeholder="login. / testimony. / martyr.update" />
        </div>
        <div className="a-field">
          <label className="a-label" htmlFor="a-actor">المستخدم</label>
          <input id="a-actor" className="a-input a-ltr" dir="ltr" name="actor" defaultValue={f.actor} placeholder="email" />
        </div>
        <div className="a-field">
          <label className="a-label" htmlFor="a-entity">العنصر</label>
          <select id="a-entity" className="a-input" name="entity" defaultValue={f.entity}>
            {ENTITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="a-field">
          <label className="a-label" htmlFor="a-q">المعرّف أو نص</label>
          <input id="a-q" className="a-input" name="q" defaultValue={f.q} placeholder="ATH-0001" />
        </div>
        <div className="a-field">
          <label className="a-label" htmlFor="a-from">من</label>
          <input id="a-from" className="a-input a-ltr" type="date" name="from" defaultValue={f.from} />
        </div>
        <div className="a-field">
          <label className="a-label" htmlFor="a-to">إلى</label>
          <input id="a-to" className="a-input a-ltr" type="date" name="to" defaultValue={f.to} />
        </div>
        <button className="a-btn" type="submit">تصفية</button>
        {filtered && <Link className="a-btn" href="/admin/audit">إلغاء التصفية</Link>}
      </form>

      <div className="a-table-wrap">
        <table className="a-table">
          <caption className="sr-only">قيود سجل التدقيق</caption>
          <thead>
            <tr>
              <th scope="col">#</th><th scope="col">التاريخ</th><th scope="col">المستخدم</th><th scope="col">العملية</th>
              <th scope="col">العنصر</th><th scope="col">الملخّص والتفاصيل</th><th scope="col">السلسلة (السابق ← القيد)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="a-mono">{r.id}</td>
                <td style={{ whiteSpace: "nowrap" }}>{fmtDateTime(r.at)}</td>
                <td className="a-mono">{r.actorEmail || "—"}</td>
                <td><span className="a-badge a-badge-mute a-mono">{r.action}</span></td>
                <td className="a-mono">{r.entity}{r.entityId ? ` ${r.entityId}` : ""}</td>
                <td style={{ maxWidth: "26rem" }}>
                  {r.summary}
                  {r.details != null && (
                    <details className="a-details">
                      <summary>التفاصيل</summary>
                      <pre className="a-pre">{JSON.stringify(r.details, null, 2)}</pre>
                    </details>
                  )}
                </td>
                <td className="a-mono" title={`${r.prevHash}\n${r.hash}`}>{short(r.prevHash)} ← {short(r.hash)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="a-empty">لا توجد قيود مطابقة.</p>}
      </div>
      <Pager page={page} pages={Math.max(1, Math.ceil(total / PAGE))} total={total} hrefFor={(p) => `/admin/audit${qs(f, { page: p })}`} />

      <section className="mt-8" aria-labelledby="la-h">
        <h2 id="la-h" className="a-h2 mb-2">آخر محاولات الدخول</h2>
        <div className="a-table-wrap">
          <table className="a-table">
            <caption className="sr-only">آخر محاولات الدخول</caption>
            <thead><tr><th scope="col">التاريخ</th><th scope="col">البريد المُدخَل</th><th scope="col">النتيجة</th><th scope="col">بصمة العنوان (IP)</th></tr></thead>
            <tbody>
              {attempts.map((a) => (
                <tr key={a.id}>
                  <td>{fmtDateTime(a.at)}</td>
                  <td className="a-mono">{a.email}</td>
                  <td>{a.success ? <span className="a-badge a-badge-ok">نجاح</span> : <span className="a-badge a-badge-err">فشل</span>}</td>
                  <td className="a-mono a-mute" title="لا يُخزَّن عنوان IP نفسه، بل بصمة مشفَّرة منه">{a.ipHash.slice(0, 12)}…</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!attempts.length && <p className="a-empty">لا توجد محاولات مسجَّلة.</p>}
        </div>
      </section>
    </>
  );
}
