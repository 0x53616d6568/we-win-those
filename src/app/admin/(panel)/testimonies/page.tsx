import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { martyrs, testimonies } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { KIND_LABEL, SCOPE_LABEL, T_STATUS_LABEL, type TStatus } from "@/lib/admin-data";
import { DemoBadge, PageHead, Pager, TestimonyStatus, fmtDateTime, one } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "الشهادات" };

const PAGE = 25;
const TABS: TStatus[] = ["proposed", "in_review", "published", "rejected"];

export default async function TestimoniesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser("review");
  const sp = await searchParams;
  const status = (TABS as string[]).includes(one(sp.status)) ? (one(sp.status) as TStatus) : "proposed";
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const [counts, rows] = await Promise.all([
    db.select({ status: testimonies.status, n: sql<number>`count(*)::int` }).from(testimonies).groupBy(testimonies.status),
    db
      .select({
        id: testimonies.id, trackingCode: testimonies.trackingCode, authorName: testimonies.authorName, relation: testimonies.relation,
        kind: testimonies.kind, title: testimonies.title, status: testimonies.status, createdAt: testimonies.createdAt,
        consentScope: testimonies.consentScope, withdrawn: testimonies.consentWithdrawnAt, isDemo: testimonies.isDemo,
        hint: testimonies.martyrNameHint, mFirst: martyrs.firstNameAr, mLast: martyrs.lastNameAr,
      })
      .from(testimonies)
      .leftJoin(martyrs, eq(martyrs.id, testimonies.martyrId))
      .where(eq(testimonies.status, status))
      .orderBy(status === "proposed" ? testimonies.createdAt : desc(testimonies.createdAt))
      .limit(PAGE)
      .offset((page - 1) * PAGE),
  ]);
  const countOf = (s: TStatus) => counts.find((c) => c.status === s)?.n ?? 0;
  const total = countOf(status);

  return (
    <>
      <PageHead title="مراجعة الشهادات" sub="مسار المراجعة: مقترحة ← قيد المراجعة ← منشورة أو مرفوضة. لا تُنشر شهادة دون موافقة صريحة من العائلة." />
      <nav className="a-tabs" aria-label="حالات الشهادات">
        {TABS.map((s) => (
          <Link key={s} href={`/admin/testimonies?status=${s}`} aria-current={s === status ? "page" : undefined}>
            {T_STATUS_LABEL[s]} <span className="a-badge a-badge-mute">{countOf(s)}</span>
          </Link>
        ))}
      </nav>
      <div className="a-table-wrap">
        <table className="a-table">
          <caption className="sr-only">الشهادات بحالة {T_STATUS_LABEL[status]}</caption>
          <thead>
            <tr>
              <th scope="col">رمز المتابعة</th><th scope="col">الشهيد</th><th scope="col">صاحب الشهادة</th><th scope="col">النوع</th>
              <th scope="col">الموافقة</th><th scope="col">تاريخ الإيداع</th><th scope="col">الحالة</th><th scope="col"><span className="sr-only">إجراءات</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id}>
                <td className="a-mono">{t.trackingCode}</td>
                <td>
                  {t.mFirst ? `${t.mFirst} ${t.mLast}` : <span className="a-badge a-badge-warn" title={t.hint}>غير مربوطة{t.hint ? `: ${t.hint}` : ""}</span>}{" "}
                  <DemoBadge show={t.isDemo} />
                </td>
                <td>{t.authorName}<span className="a-mute"> · {t.relation || "—"}</span></td>
                <td>{KIND_LABEL[t.kind] ?? t.kind}</td>
                <td>{t.withdrawn ? <span className="a-badge a-badge-err">موافقة مسحوبة</span> : SCOPE_LABEL[t.consentScope]}</td>
                <td>{fmtDateTime(t.createdAt)}</td>
                <td><TestimonyStatus status={t.status} /></td>
                <td><Link className="a-btn a-btn-sm" href={`/admin/testimonies/${t.id}`}>فتح</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="a-empty">لا توجد شهادات بهذه الحالة.</p>}
      </div>
      <Pager page={page} pages={Math.max(1, Math.ceil(total / PAGE))} total={total} hrefFor={(p) => `/admin/testimonies?status=${status}&page=${p}`} />
    </>
  );
}
