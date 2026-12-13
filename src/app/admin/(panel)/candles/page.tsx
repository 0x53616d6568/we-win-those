import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { candles, martyrs } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { PageHead, fmtDateTime, one } from "@/components/admin/ui";
import { approveAllCandles, moderateCandle } from "../../actions/review";

export const dynamic = "force-dynamic";
export const metadata = { title: "شموع الذكرى" };

const TABS = [["pending", "في الانتظار"], ["approved", "مقبولة"], ["rejected", "مرفوضة"]] as const;

export default async function CandlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser("review");
  const s = one((await searchParams).status);
  const status = TABS.some(([k]) => k === s) ? (s as "pending" | "approved" | "rejected") : "pending";
  const [counts, rows] = await Promise.all([
    db.select({ status: candles.status, n: sql<number>`count(*)::int` }).from(candles).where(sql`${candles.message} <> ''`).groupBy(candles.status),
    db
      .select({ c: candles, mId: martyrs.id, mFirst: martyrs.firstNameAr, mLast: martyrs.lastNameAr })
      .from(candles)
      .leftJoin(martyrs, eq(martyrs.id, candles.martyrId))
      .where(sql`${candles.status} = ${status} and ${candles.message} <> ''`)
      .orderBy(desc(candles.createdAt))
      .limit(100),
  ]);
  return (
    <>
      <PageHead title="شموع الذكرى" sub="الشموع تُحتسب فوراً، أمّا الرسائل المرافقة فلا تظهر للعموم إلا بعد قبولها هنا." />
      <nav className="a-tabs" aria-label="حالات الرسائل">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/admin/candles?status=${k}`} aria-current={k === status ? "page" : undefined}>
            {label} <span className="a-badge a-badge-mute">{counts.find((c) => c.status === k)?.n ?? 0}</span>
          </Link>
        ))}
      </nav>
      {status === "pending" && rows.length > 1 && (
        <form action={approveAllCandles} className="mb-3">
          {rows.map(({ c }) => <input key={c.id} type="hidden" name="ids" value={c.id} />)}
          <button className="a-btn a-btn-ok" type="submit">قبول الرسائل المعروضة ({rows.length})</button>
          <span className="a-hint ms-2">اقرأها كلّها قبل القبول الجماعي.</span>
        </form>
      )}
      <div className="a-table-wrap">
        <table className="a-table">
          <caption className="sr-only">رسائل الشموع</caption>
          <thead><tr><th scope="col">الرسالة</th><th scope="col">الاسم</th><th scope="col">الشهيد</th><th scope="col">التاريخ</th><th scope="col">القرار</th></tr></thead>
          <tbody>
            {rows.map(({ c, mId, mFirst, mLast }) => (
              <tr key={c.id}>
                <td style={{ maxWidth: "28rem", overflowWrap: "anywhere" }}>{c.message}</td>
                <td>{c.name || "—"}</td>
                <td>{mId ? <Link className="a-link" href={`/admin/martyrs/${mId}`}>{mFirst} {mLast}</Link> : "عامّة"}</td>
                <td>{fmtDateTime(c.createdAt)}</td>
                <td>
                  <span className="a-actions">
                    {c.status !== "approved" && (
                      <form action={moderateCandle}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="to" value="approved" /><button className="a-btn a-btn-sm a-btn-ok" type="submit">قبول</button></form>
                    )}
                    {c.status !== "rejected" && (
                      <form action={moderateCandle}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="to" value="rejected" /><button className="a-btn a-btn-sm" type="submit">رفض</button></form>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="a-empty">لا توجد رسائل بهذه الحالة.</p>}
      </div>
    </>
  );
}
