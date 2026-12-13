import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { monuments, regions } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { DemoBadge, PageHead, RecordStatus, one } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "النصب التذكارية" };

export default async function MonumentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser("records.write");
  const sp = await searchParams;
  const rows = await db
    .select({
      id: monuments.id, slug: monuments.slug, qrCode: monuments.qrCode, nameAr: monuments.nameAr, nameFr: monuments.nameFr,
      status: monuments.status, isDemo: monuments.isDemo, regionAr: regions.nameAr,
      n: sql<number>`(select count(*)::int from monument_martyrs mm where mm.monument_id = ${monuments.id})`,
    })
    .from(monuments)
    .leftJoin(regions, eq(regions.id, monuments.regionId))
    .orderBy(asc(monuments.nameAr));
  return (
    <>
      <PageHead title="النصب التذكارية" sub="صفحة لكل نصب، ورمز QR يُلصق قربه ويقود الزائر الميداني إليها.">
        <Link className="a-btn a-btn-primary" href="/admin/monuments/new">+ نصب جديد</Link>
      </PageHead>
      {one(sp.deleted) && <p role="status" className="a-alert a-alert-ok mb-3">تمّ حذف النصب.</p>}
      <section className="a-card mb-4" aria-labelledby="qr-h">
        <h2 id="qr-h" className="a-h2">رموز QR دفعة واحدة</h2>
        <p className="a-sub mb-3">ملف مضغوط (ZIP) يضمّ رمز كل نصب منشور، باسم رابطه. مستوى تصحيح الأخطاء H: يبقى الرمز مقروءاً حتى مع تلف جزئي.</p>
        <div className="a-actions">
          <a className="a-btn" href="/admin/monuments/qr-all?format=png" download>تحميل الكل PNG</a>
          <a className="a-btn" href="/admin/monuments/qr-all?format=svg" download>تحميل الكل SVG</a>
          <a className="a-btn" href="/admin/monuments/qr-all?format=pdf" download>تحميل الكل PDF</a>
          <Link className="a-btn a-btn-primary" href="/admin/monuments/print">ورقة اللوحات للطباعة (بالاسم العربي)</Link>
        </div>
      </section>
      <div className="a-table-wrap">
        <table className="a-table">
          <caption className="sr-only">قائمة النصب التذكارية</caption>
          <thead>
            <tr>
              <th scope="col">الاسم</th><th scope="col">الجهة</th><th scope="col">الشهداء</th><th scope="col">الحالة</th>
              <th scope="col">رمز QR</th><th scope="col"><span className="sr-only">إجراءات</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((mo) => (
              <tr key={mo.id}>
                <td>
                  <Link className="a-link font-semibold" href={`/admin/monuments/${mo.id}`}>{mo.nameAr}</Link> <DemoBadge show={mo.isDemo} />
                  <div className="a-mute a-ltr text-xs">{mo.nameFr}</div>
                </td>
                <td>{mo.regionAr ?? "—"}</td>
                <td>{mo.n}</td>
                <td><RecordStatus status={mo.status} /></td>
                <td>
                  <span className="a-mono">{mo.qrCode}</span>
                  <span className="a-actions mt-1">
                    {(["png", "svg", "pdf"] as const).map((f) => (
                      <a key={f} className="a-btn a-btn-sm" href={`/admin/monuments/${mo.id}/qr?format=${f}`} download aria-label={`رمز ${mo.nameAr} بصيغة ${f.toUpperCase()}`}>{f.toUpperCase()}</a>
                    ))}
                  </span>
                </td>
                <td><Link className="a-btn a-btn-sm" href={`/admin/monuments/${mo.id}`}>تعديل</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="a-empty">لا يوجد نصب بعد.</p>}
      </div>
    </>
  );
}
