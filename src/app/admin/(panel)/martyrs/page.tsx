import Link from "next/link";
import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { martyrs, regions } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { nameKey, normalizeArabic, normalizeLatin } from "@/lib/names";
import { DemoBadge, PageHead, Pager, RecordStatus, one, qs } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "الشهداء" };

const PAGE = 25;

export default async function MartyrsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser("records.write");
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80);
  const status = one(sp.status);
  const region = one(sp.region);
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const where: SQL[] = [];
  if (status === "draft" || status === "published") where.push(eq(martyrs.status, status));
  if (/^\d+$/.test(region)) where.push(eq(martyrs.regionId, Number(region)));
  if (q) {
    // same search columns as the public engine: Arabic or Latin spelling, or the permanent id
    const key = nameKey(q);
    const norm = /[؀-ۿ]/.test(q) ? normalizeArabic(q) : normalizeLatin(q);
    const esc = (s: string) => `%${s.replace(/[%_\\]/g, "")}%`;
    where.push(sql`(
      ${martyrs.publicId} ilike ${esc(q)}
      or (${norm} <> '' and ${martyrs.searchText} like ${esc(norm)})
      or (${key} <> '' and (${martyrs.searchKey} like ${esc(key)} or similarity(${martyrs.searchKey}, ${key}) > 0.4
          or similarity(${martyrs.searchKeyCompact}, ${key.replace(/\s+/g, "")}) > 0.4))
    )`);
  }
  const cond = where.length ? and(...where) : undefined;

  const [rows, [{ total }], regionRows] = await Promise.all([
    db
      .select({
        id: martyrs.id, publicId: martyrs.publicId, firstNameAr: martyrs.firstNameAr, lastNameAr: martyrs.lastNameAr,
        firstNameFr: martyrs.firstNameFr, lastNameFr: martyrs.lastNameFr, deathDate: martyrs.deathDate,
        deathPlaceAr: martyrs.deathPlaceAr, status: martyrs.status, isDemo: martyrs.isDemo, regionAr: regions.nameAr,
      })
      .from(martyrs)
      .leftJoin(regions, eq(regions.id, martyrs.regionId))
      .where(cond)
      .orderBy(desc(martyrs.updatedAt), asc(martyrs.id))
      .limit(PAGE)
      .offset((page - 1) * PAGE),
    db.select({ total: sql<number>`count(*)::int` }).from(martyrs).where(cond),
    db.select().from(regions).orderBy(asc(regions.nameAr)),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const base = { q, status, region };

  return (
    <>
      <PageHead title="الشهداء" sub="الملفات التوثيقية: إنشاء، تعديل، نشر.">
        <Link className="a-btn a-btn-primary" href="/admin/martyrs/new">+ ملف جديد</Link>
      </PageHead>
      {one(sp.deleted) && <p role="status" className="a-alert a-alert-ok mb-3">تمّ حذف الملف.</p>}
      <form className="a-filters" method="get" role="search" aria-label="تصفية الملفات">
        <div className="a-field">
          <label className="a-label" htmlFor="f-q">بحث</label>
          <input id="f-q" className="a-input" type="search" name="q" defaultValue={q} placeholder="الاسم بالعربية أو اللاتينية، أو ATH-0001" />
        </div>
        <div className="a-field">
          <label className="a-label" htmlFor="f-status">الحالة</label>
          <select id="f-status" className="a-input" name="status" defaultValue={status}>
            <option value="">الكل</option>
            <option value="published">منشور</option>
            <option value="draft">مسودة</option>
          </select>
        </div>
        <div className="a-field">
          <label className="a-label" htmlFor="f-region">الجهة</label>
          <select id="f-region" className="a-input" name="region" defaultValue={region}>
            <option value="">كل الجهات</option>
            {regionRows.map((r) => <option key={r.id} value={r.id}>{r.nameAr}</option>)}
          </select>
        </div>
        <button className="a-btn" type="submit">تصفية</button>
        {(q || status || region) && <Link className="a-btn" href="/admin/martyrs">إلغاء التصفية</Link>}
      </form>
      <div className="a-table-wrap">
        <table className="a-table">
          <caption className="sr-only">قائمة الملفات التوثيقية</caption>
          <thead>
            <tr>
              <th scope="col">المعرّف</th><th scope="col">الاسم</th><th scope="col">بالحروف اللاتينية</th>
              <th scope="col">الجهة</th><th scope="col">تاريخ الاستشهاد</th><th scope="col">الحالة</th><th scope="col"><span className="sr-only">إجراءات</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="a-mono">{m.publicId}</td>
                <td>
                  <Link className="a-link font-semibold" href={`/admin/martyrs/${m.id}`}>{m.firstNameAr} {m.lastNameAr}</Link>{" "}
                  <DemoBadge show={m.isDemo} />
                </td>
                <td className="a-ltr">{m.firstNameFr} {m.lastNameFr}</td>
                <td>{m.regionAr ?? "—"}<span className="a-mute"> · {m.deathPlaceAr}</span></td>
                <td className="a-mono">{m.deathDate ?? "—"}</td>
                <td><RecordStatus status={m.status} /></td>
                <td><Link className="a-btn a-btn-sm" href={`/admin/martyrs/${m.id}`}>تعديل</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="a-empty">لا يوجد ملف مطابق.</p>}
      </div>
      <Pager page={page} pages={pages} total={total} hrefFor={(p) => `/admin/martyrs${qs(base, { page: p })}`} />
    </>
  );
}
