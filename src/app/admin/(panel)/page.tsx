import Link from "next/link";
import { and, desc, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { martyrs, notifications, testimonies } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { verifyChain } from "@/lib/audit";
import { can, ROLE_LABEL, type Role } from "@/lib/perms";
import { adminStats, dashboardCounts, KIND_LABEL } from "@/lib/admin-data";
import { Bars, PageHead, fmtDateTime, one } from "@/components/admin/ui";
import { markNotificationsRead } from "../actions/review";

export const dynamic = "force-dynamic";
export const metadata = { title: "لوحة القيادة" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const role = user.role as Role;
  const denied = one((await searchParams).denied);
  const canReview = can(role, "review");
  const canStats = can(role, "stats.read");

  const [c, chain, queue, notes, stats] = await Promise.all([
    dashboardCounts(),
    verifyChain(),
    canReview
      ? db
          .select({ id: testimonies.id, code: testimonies.trackingCode, author: testimonies.authorName, relation: testimonies.relation, kind: testimonies.kind, at: testimonies.createdAt, mFirst: martyrs.firstNameAr, mLast: martyrs.lastNameAr, hint: testimonies.martyrNameHint })
          .from(testimonies).leftJoin(martyrs, eq(martyrs.id, testimonies.martyrId))
          .where(eq(testimonies.status, "proposed")).orderBy(desc(testimonies.createdAt)).limit(5)
      : Promise.resolve([]),
    db.select().from(notifications)
      .where(and(isNull(notifications.readAt), role === "admin" ? ne(notifications.role, "") : eq(notifications.role, role)))
      .orderBy(desc(notifications.createdAt)).limit(10),
    canStats ? adminStats() : Promise.resolve(null),
  ]);
  const totalNotes = notes.length;

  return (
    <>
      <PageHead title="لوحة القيادة" sub={`مرحباً ${user.name} — ${ROLE_LABEL[role] ?? user.role}`} />
      {denied && <p role="alert" className="a-alert a-alert-err mb-4">صلاحياتك لا تسمح بالوصول إلى تلك الصفحة. إن كنت تحتاجها، اطلبها من مدير المنظومة.</p>}

      <p className={`a-seal mb-4 ${chain.ok ? "" : "a-seal-broken"}`} role="status">
        {chain.ok
          ? <>◆ سلامة سجل التدقيق: سليم ✓ <span className="a-mute">({chain.count} قيداً)</span></>
          : <>⚠ سلامة سجل التدقيق: خلل عند القيد رقم <span className="a-mono">{chain.brokenAt}</span></>}
        {can(role, "audit.read") && <Link className="a-link ms-2" href="/admin/audit">فتح السجل</Link>}
      </p>

      {c.demo_martyrs > 0 && (
        <p className="a-alert a-alert-warn mb-4">
          القاعدة تحتوي على {c.demo_martyrs} ملفاً تجريبياً وهميّاً. تُحذف دفعة واحدة من صفحة «استيراد المعطيات» قبل إدماج المعطيات الحقيقية.
        </p>
      )}

      <section aria-label="المؤشّرات" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="a-stat"><b>{c.martyrs_published}</b><span>ملفات شهداء منشورة</span><small>{c.martyrs_draft} مسودة</small></div>
        <div className="a-stat"><b>{c.monuments_published}</b><span>نصب تذكارية منشورة</span><small>{c.monuments_draft} مسودة</small></div>
        <div className="a-stat"><b>{c.t_proposed}</b><span>شهادات في انتظار المراجعة</span><small>{c.t_in_review} قيد المراجعة · {c.t_published} منشورة · {c.t_rejected} مرفوضة</small></div>
        <div className="a-stat"><b>{c.candles_pending}</b><span>رسائل شموع في الانتظار</span><small>{c.candles_total} شمعة في المجموع</small></div>
      </section>

      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        {canReview && (
          <section className="a-card" aria-labelledby="q-h">
            <div className="a-head" style={{ marginBottom: "0.5rem" }}>
              <h2 id="q-h" className="a-h2">آخر الشهادات المقترحة</h2>
              <Link className="a-btn a-btn-sm" href="/admin/testimonies">كل الشهادات</Link>
            </div>
            {queue.length ? (
              <ul className="grid gap-2">
                {queue.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--a-line)] pb-2">
                    <span>
                      <Link className="a-link font-semibold" href={`/admin/testimonies/${t.id}`}>{t.mFirst ? `${t.mFirst} ${t.mLast}` : t.hint || "غير مربوطة"}</Link>
                      <span className="a-mute"> · {t.author} ({t.relation || "—"}) · {KIND_LABEL[t.kind] ?? t.kind}</span>
                    </span>
                    <span className="a-mute text-xs">{fmtDateTime(t.at)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="a-mute">لا توجد شهادات في الانتظار.</p>}
          </section>
        )}

        <section className="a-card" aria-labelledby="n-h" style={{ marginTop: 0 }}>
          <div className="a-head" style={{ marginBottom: "0.5rem" }}>
            <h2 id="n-h" className="a-h2">إشعارات غير مقروءة {totalNotes > 0 && <span className="a-count">{totalNotes}</span>}</h2>
            {totalNotes > 0 && (
              <form action={markNotificationsRead}><button className="a-btn a-btn-sm" type="submit">تعليم الكل كمقروء</button></form>
            )}
          </div>
          {notes.length ? (
            <ul className="grid gap-2">
              {notes.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--a-line)] pb-2">
                  <span>
                    {n.link ? <Link className="a-link" href={n.link}>{n.message}</Link> : n.message}
                    <span className="a-mute text-xs"> · {fmtDateTime(n.createdAt)}</span>
                  </span>
                  <form action={markNotificationsRead}>
                    <input type="hidden" name="id" value={n.id} />
                    <button className="a-btn a-btn-sm" type="submit" aria-label={`تعليم كمقروء: ${n.message}`}>مقروء</button>
                  </form>
                </li>
              ))}
            </ul>
          ) : <p className="a-mute">لا توجد إشعارات جديدة.</p>}
        </section>
      </div>

      {stats && (
        <section className="mt-6" aria-labelledby="s-h">
          <h2 id="s-h" className="a-h2 mb-1">إحصائيات داخلية</h2>
          <p className="a-hint mb-3">أرقام دقيقة تشمل المسودات، للإدارة فقط. الصفحة العمومية تحجب الفئات الصغيرة حمايةً للمعطيات الشخصية.</p>
          <div className="grid gap-4 xl:grid-cols-3">
            <div className="a-card" style={{ marginTop: 0 }}><h3 className="a-label mb-2">التوزيع حسب الجهة</h3><Bars rows={stats.byRegion.filter((r) => r.n > 0)} /></div>
            <div className="a-card" style={{ marginTop: 0 }}><h3 className="a-label mb-2">التوزيع حسب السنّ</h3><Bars rows={stats.byAge} /></div>
            <div className="a-card" style={{ marginTop: 0 }}><h3 className="a-label mb-2">التوزيع حسب تاريخ الاستشهاد</h3><Bars rows={stats.byDay} /></div>
          </div>
        </section>
      )}
    </>
  );
}
