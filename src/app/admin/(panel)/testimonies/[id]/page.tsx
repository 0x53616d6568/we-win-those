import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { decryptContact, testimonyContext } from "@/lib/contact-crypto";
import { db } from "@/db";
import { martyrs, testimonies, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { KIND_LABEL, SCOPE_LABEL, TRANSITIONS, type TStatus } from "@/lib/admin-data";
import { ActionForm, Field, Submit } from "@/components/admin/ActionForm";
import { MartyrPicker } from "@/components/admin/MartyrPicker";
import { DemoBadge, PageHead, TestimonyStatus, fmtDateTime } from "@/components/admin/ui";
import { editTestimonyText, linkTestimonyMartyr, transitionTestimony } from "../../../actions/review";
import { pickerOptions } from "../../monuments/_options";

export const dynamic = "force-dynamic";
export const metadata = { title: "مراجعة شهادة" };

export default async function TestimonyPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("review");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [row] = await db
    .select({ t: testimonies, m: martyrs, reviewer: users.name })
    .from(testimonies)
    .leftJoin(martyrs, eq(martyrs.id, testimonies.martyrId))
    .leftJoin(users, eq(users.id, testimonies.reviewedBy))
    .where(eq(testimonies.id, id))
    .limit(1);
  if (!row) notFound();
  const { t, m } = row;
  const status = t.status as TStatus;
  const next = TRANSITIONS[status];
  const options = await pickerOptions();
  const src = t.filePath ? `/media/${t.filePath}` : "";
  const blockers = [
    !t.martyrId && "الشهادة غير مربوطة بملف شهيد.",
    t.consentWithdrawnAt && "سحبت العائلة موافقتها.",
    !t.consentAt && "لا توجد موافقة صريحة مسجَّلة.",
  ].filter(Boolean) as string[];

  return (
    <>
      <PageHead
        title={t.title || `شهادة ${t.relation || ""}`.trim()}
        sub={<><span className="a-mono">{t.trackingCode}</span> · <TestimonyStatus status={t.status} /> <DemoBadge show={t.isDemo} /></>}
      >
        <Link className="a-btn" href={`/admin/testimonies?status=${t.status}`}>رجوع إلى القائمة</Link>
      </PageHead>

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div>
          <section className="a-card" aria-labelledby="c-h">
            <h2 id="c-h" className="a-h2 mb-2">المحتوى المُودَع</h2>
            {src && t.fileMime.startsWith("image/") && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="الصورة المرفقة بالشهادة" className="mb-3 max-h-[28rem] rounded-lg border border-[var(--a-line)]" />
            )}
            {src && t.fileMime.startsWith("audio/") && <audio className="mb-3 w-full" controls preload="metadata" src={src}>متصفّحك لا يشغّل هذا الملف الصوتي.</audio>}
            {src && t.kind === "video" && t.videoStatus !== "none" && (
              <p className="a-hint mb-3" role="status">
                {t.videoStatus === "ready" ? "نسخة العرض جاهزة (MP4)" :
                  t.videoStatus === "failed" ? "تعذّرت المعالجة. تواصل مع مسؤول الخادم لإعادة المحاولة." :
                  "تجري معالجة الفيديو. حدّث الصفحة لمتابعة الحالة."}
                {" · "}<a className="a-link" href={src + "?original=1"} download>تنزيل التسجيل الأصلي</a>
              </p>
            )}
            {src && t.fileMime.startsWith("video/") && <video className="mb-3 max-h-[28rem] w-full rounded-lg bg-black" controls preload="metadata" src={src}>متصفّحك لا يشغّل هذا الفيديو.</video>}
            {src && <p className="mb-3"><a className="a-link" href={src} target="_blank" rel="noopener noreferrer">فتح الملف المرفق ↗</a> <span className="a-mono a-mute">{t.fileMime}</span></p>}
            {!src && t.kind !== "text" && <p className="a-alert a-alert-warn mb-3">نوع الشهادة «{KIND_LABEL[t.kind]}» لكن لا يوجد ملف مرفق.</p>}
            {t.body ? <div className="a-quote">{t.body}</div> : <p className="a-mute">لا يوجد نص مرافق.</p>}
            {(t.kind === "audio" || t.kind === "video") && !t.body && (
              <p className="a-alert a-alert-warn mt-3">الشهادات الصوتية والمصوّرة تُنشر مع نص مرافق (إتاحة الوصول). أضف النص أدناه قبل النشر.</p>
            )}
          </section>

          <section className="a-card" aria-labelledby="e-h">
            <h2 id="e-h" className="a-h2">تصحيح العنوان والنص المرافق</h2>
            <p className="a-hint mb-3">للأخطاء المطبعية فقط: الكلام كلام العائلة. يُحفظ النص الأصلي وكل تعديل في سجل التدقيق.</p>
            <ActionForm action={editTestimonyText} className="grid gap-3">
              <input type="hidden" name="id" value={t.id} />
              <Field name="title" label="العنوان" defaultValue={t.title} maxLength={200} />
              <Field name="body" label="النص / النص المرافق" textarea rows={8} defaultValue={t.body} />
              <div><Submit className="a-btn">حفظ التصحيح</Submit></div>
            </ActionForm>
          </section>
        </div>

        <div>
          <section className="a-card" aria-labelledby="w-h">
            <h2 id="w-h" className="a-h2 mb-2">قرار المراجعة</h2>
            {next.includes("published") && blockers.length > 0 && (
              <ul className="a-alert a-alert-warn mb-3 list-inside list-disc">
                {blockers.map((b) => <li key={b}>{b}</li>)}
              </ul>
            )}
            <div className="grid gap-3">
              {next.includes("in_review") && (
                <ActionForm action={transitionTestimony}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="to" value="in_review" />
                  <Submit className={status === "proposed" ? "a-btn a-btn-primary" : "a-btn"}>
                    {status === "proposed" ? "التكفّل بالمراجعة" : status === "published" ? "سحب النشر وإعادة المراجعة" : "إعادة فتح المراجعة"}
                  </Submit>
                </ActionForm>
              )}
              {next.includes("published") && (
                <ActionForm action={transitionTestimony}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="to" value="published" />
                  <Submit className="a-btn a-btn-ok">نشر الشهادة</Submit>
                </ActionForm>
              )}
              {next.includes("rejected") && (
                <ActionForm action={transitionTestimony} className="grid gap-2 border-t border-[var(--a-line)] pt-3">
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="to" value="rejected" />
                  <Field name="note" label="سبب الرفض" textarea rows={3} required hint="إجباري. يُبلَّغ للعائلة مع رمز المتابعة: اكتبه بلطف ووضوح." />
                  <div><Submit className="a-btn a-btn-danger">رفض الشهادة</Submit></div>
                </ActionForm>
              )}
            </div>
            <dl className="a-dl mt-4">
              <dt>آخر قرار</dt><dd>{t.reviewedAt ? `${fmtDateTime(t.reviewedAt)} · ${row.reviewer ?? "—"}` : "—"}</dd>
              {t.reviewNote && (<><dt>ملاحظة المراجعة</dt><dd>{t.reviewNote}</dd></>)}
            </dl>
          </section>

          <section className="a-card" aria-labelledby="i-h">
            <h2 id="i-h" className="a-h2 mb-2">صاحب الشهادة والموافقة</h2>
            <dl className="a-dl">
              <dt>الاسم</dt><dd>{t.authorName}</dd>
              <dt>صلة القرابة</dt><dd>{t.relation || "—"}</dd>
              <dt>وسيلة الاتصال</dt><dd className="a-ltr">{decryptContact(t.contact, testimonyContext(t.trackingCode)) || "—"} <span className="a-badge a-badge-mute">لا تُنشر أبداً</span></dd>
              <dt>النوع</dt><dd>{KIND_LABEL[t.kind] ?? t.kind}</dd>
              <dt>تاريخ الإيداع</dt><dd>{fmtDateTime(t.createdAt)}</dd>
              <dt>نطاق الموافقة</dt><dd>{SCOPE_LABEL[t.consentScope]}{t.consentScope !== "public" && <span className="a-hint"> — لا تظهر في الصفحات العمومية حتى بعد النشر.</span>}</dd>
              <dt>تاريخ الموافقة</dt><dd>{t.consentAt ? fmtDateTime(t.consentAt) : <span className="a-badge a-badge-err">غير مسجَّلة</span>} <span className="a-mono a-mute">{t.consentVersion}</span></dd>
              <dt>سحب الموافقة</dt><dd>{t.consentWithdrawnAt ? <span className="a-badge a-badge-err">سُحبت في {fmtDateTime(t.consentWithdrawnAt)}</span> : "لا"}</dd>
            </dl>
          </section>

          <section className="a-card" aria-labelledby="l-h">
            <h2 id="l-h" className="a-h2 mb-2">الربط بملف شهيد</h2>
            <p className="mb-2">
              {m ? <>مربوطة بـ <Link className="a-link font-semibold" href={`/admin/martyrs/${m.id}`}>{m.firstNameAr} {m.lastNameAr}</Link> <span className="a-mono">{m.publicId}</span></> : <span className="a-badge a-badge-warn">غير مربوطة</span>}
            </p>
            {t.martyrNameHint && <p className="a-sub mb-2">الاسم كما كتبته العائلة: «{t.martyrNameHint}»</p>}
            <ActionForm action={linkTestimonyMartyr}>
              <input type="hidden" name="id" value={t.id} />
              <MartyrPicker name="martyrId" options={options} selected={t.martyrId ? [t.martyrId] : []} multiple={false} legend="اختر الملف" />
              <div className="mt-2"><Submit className="a-btn">حفظ الربط</Submit></div>
            </ActionForm>
          </section>
        </div>
      </div>
    </>
  );
}
