import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { martyrs, media, regions } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ActionForm, ConfirmField, Field, Submit } from "@/components/admin/ActionForm";
import { MartyrForm } from "@/components/admin/MartyrForm";
import { DemoBadge, PageHead, RecordStatus, fmtDateTime, one } from "@/components/admin/ui";
import { addMedia, deleteMartyr, deleteMedia, setMartyrStatus, updateMedia } from "../../../actions/martyrs";

export const dynamic = "force-dynamic";
export const metadata = { title: "تعديل ملف" };

export default async function EditMartyrPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser("records.write");
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isInteger(id)) notFound();
  const [m] = await db.select().from(martyrs).where(eq(martyrs.id, id)).limit(1);
  if (!m) notFound();
  const [regionRows, gallery] = await Promise.all([
    db.select().from(regions).orderBy(asc(regions.nameAr)),
    db.select().from(media).where(eq(media.martyrId, id)).orderBy(asc(media.sort), asc(media.id)),
  ]);
  const saved = one((await searchParams).saved);

  return (
    <>
      <PageHead
        title={`${m.firstNameAr} ${m.lastNameAr}`}
        sub={<><span className="a-mono">{m.publicId}</span> · <RecordStatus status={m.status} /> <DemoBadge show={m.isDemo} /> · آخر تعديل: {fmtDateTime(m.updatedAt)}</>}
      >
        {m.status === "published" && (
          <a className="a-btn" href={`/ar/m/${m.publicId}`} target="_blank" rel="noopener noreferrer">عرض الصفحة العمومية ↗</a>
        )}
        <form action={setMartyrStatus}>
          <input type="hidden" name="id" value={m.id} />
          <input type="hidden" name="status" value={m.status === "published" ? "draft" : "published"} />
          <button type="submit" className={m.status === "published" ? "a-btn" : "a-btn a-btn-ok"}>
            {m.status === "published" ? "سحب النشر" : "نشر الملف"}
          </button>
        </form>
      </PageHead>
      {saved && <p role="status" className="a-alert a-alert-ok mb-3">تمّ إنشاء الملف بالمعرّف الدائم <span className="a-mono">{m.publicId}</span>.</p>}

      <MartyrForm martyr={m} regions={regionRows} />

      <section className="a-card mt-6" aria-labelledby="gal-h">
        <h2 id="gal-h" className="a-h2">معرض الصور والوثائق</h2>
        <p className="a-hint mb-3">تُعاد معالجة الصور عند الرفع: تُحذف منها كل البيانات الوصفية (ومنها الموقع الجغرافي GPS). الأنواع المقبولة: JPEG، PNG، WebP، PDF.</p>
        {gallery.length ? (
          <ul className="grid gap-3">
            {gallery.map((g) => (
              <li key={g.id} className="flex flex-wrap items-end gap-3 border-b border-[var(--a-line)] pb-3">
                {g.kind !== "document" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/media/${g.path}`} alt={g.captionAr || "صورة من المعرض"} width={96} height={96} className="h-24 w-24 rounded-lg border border-[var(--a-line)] object-cover" />
                ) : (
                  <a className="a-btn h-24 w-24" href={`/media/${g.path}`} target="_blank" rel="noopener noreferrer">PDF ↗</a>
                )}
                <form action={updateMedia} className="flex flex-1 flex-wrap items-end gap-2">
                  <input type="hidden" name="id" value={g.id} />
                  <div className="a-field min-w-56 flex-1">
                    <label className="a-label" htmlFor={`cap-${g.id}`}>{g.kind === "portrait" ? "التعليق (الصورة الشخصية)" : "التعليق"}</label>
                    <input id={`cap-${g.id}`} className="a-input" name="captionAr" defaultValue={g.captionAr} maxLength={300} />
                  </div>
                  {([["captionFr", "التعليق بالفرنسية", g.captionFr], ["captionEn", "التعليق بالإنجليزية", g.captionEn]] as const).map(([field, label, value]) => (
                    <div key={field} className="a-field min-w-56 flex-1">
                      <label className="a-label" htmlFor={`${field}-${g.id}`}>{label}</label>
                      <input id={`${field}-${g.id}`} className="a-input a-ltr" name={field} defaultValue={value} maxLength={300} />
                    </div>
                  ))}
                  <div className="a-field w-24">
                    <label className="a-label" htmlFor={`sort-${g.id}`}>الترتيب</label>
                    <input id={`sort-${g.id}`} className="a-input a-ltr" name="sort" type="number" defaultValue={g.sort} />
                  </div>
                  <button className="a-btn a-btn-sm" type="submit">حفظ</button>
                </form>
                <form action={deleteMedia} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={g.id} />
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="sure" required /> أؤكّد الحذف</label>
                  <button className="a-btn a-btn-sm a-btn-danger" type="submit">حذف</button>
                </form>
              </li>
            ))}
          </ul>
        ) : <p className="a-mute">لا توجد صور أو وثائق بعد. يظهر الختم الهندسي للملف في الصفحة العمومية عند غياب الصورة.</p>}
        <ActionForm action={addMedia} className="mt-4">
          <input type="hidden" name="martyrId" value={m.id} />
          <div className="a-form-grid">
            <Field name="file" label="ملف جديد (صورة أو PDF)" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required />
            <Field
              name="portrait" label="الاستعمال" hint="الصورة الشخصية تظهر في أعلى الملف وتعوّض السابقة."
              options={[{ value: "", label: "صورة أو وثيقة في المعرض" }, { value: "yes", label: "الصورة الشخصية للشهيد" }]}
            />
            <Field name="captionAr" label="التعليق (بالعربية)" maxLength={300} />
            <Field name="captionFr" label="التعليق بالفرنسية" ltr maxLength={300} />
            <Field name="captionEn" label="التعليق بالإنجليزية" ltr maxLength={300} />
            <Field name="sort" label="الترتيب" type="number" ltr defaultValue={gallery.length} />
          </div>
          <div className="mt-3"><Submit>رفع إلى المعرض</Submit></div>
        </ActionForm>
      </section>

      <section className="a-card mt-6" aria-labelledby="meta-h">
        <h2 id="meta-h" className="a-h2">بيانات تقنية</h2>
        <dl className="a-dl mt-2">
          <dt>الرابط الدائم</dt><dd className="a-mono">/m/{m.publicId}</dd>
          <dt>بصمة المحتوى (SHA-256)</dt><dd className="a-mono">{m.recordHash || "—"}</dd>
          <dt>تاريخ الإنشاء</dt><dd>{fmtDateTime(m.createdAt)}</dd>
          <dt>سجل التعديلات</dt><dd><Link className="a-link" href={`/admin/audit?entity=martyr&q=${m.publicId}`}>عرض في سجل التدقيق</Link></dd>
        </dl>
      </section>

      <section className="a-card mt-6" aria-labelledby="del-h">
        <h2 id="del-h" className="a-h2">حذف الملف</h2>
        <p className="a-sub mb-3">
          الحذف نهائي: يُحذف الملف ومعرضه وروابطه بالنصب التذكارية وشموعه. تبقى الشهادات المرتبطة به دون ربط. المعرّف <span className="a-mono">{m.publicId}</span> لا يُعاد استعماله أبداً.
          إن كان الهدف إخفاء الملف مؤقتاً، استعمل «سحب النشر».
        </p>
        <ActionForm action={deleteMartyr}>
          <input type="hidden" name="id" value={m.id} />
          <ConfirmField expected={m.publicId} />
        </ActionForm>
      </section>
    </>
  );
}
