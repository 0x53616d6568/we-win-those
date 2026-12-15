import Link from "next/link";
import type { Monument, Region } from "@/db/schema";
import { ActionForm, Field, Submit } from "./ActionForm";
import { MartyrPicker, type MartyrOption } from "./MartyrPicker";
import { saveMonument } from "@/app/admin/actions/monuments";

export function MonumentForm({ monument, regions, options, linked }: {
  monument?: Monument; regions: Region[]; options: MartyrOption[]; linked: number[];
}) {
  const mo = monument;
  const regionOptions = [{ value: "", label: "— غير محدّدة —" }, ...regions.map((r) => ({ value: String(r.id), label: `${r.nameAr} · ${r.nameFr}` }))];
  return (
    <ActionForm action={saveMonument}>
      {mo && <input type="hidden" name="id" value={mo.id} />}
      <fieldset className="a-fieldset">
        <legend>التسمية</legend>
        <div className="a-form-grid">
          <Field name="nameAr" label="اسم النصب (بالعربية)" required defaultValue={mo?.nameAr} maxLength={160} />
          <Field name="nameFr" label="الاسم بالفرنسية" ltr defaultValue={mo?.nameFr} maxLength={160} />
          <Field name="nameEn" label="الاسم بالإنجليزية" ltr defaultValue={mo?.nameEn} maxLength={160}
                 hint={mo ? "الرابط (slug) ورمز QR ثابتان ولا يتغيّران بتغيير الاسم." : "يُشتقّ منه رابط الصفحة عند الإنشاء ثم يبقى ثابتاً."} />
        </div>
      </fieldset>
      <fieldset className="a-fieldset">
        <legend>الموقع</legend>
        <div className="a-form-grid">
          <Field name="addressAr" label="العنوان (بالعربية)" defaultValue={mo?.addressAr} maxLength={240} />
          <Field name="addressFr" label="العنوان بالفرنسية" ltr defaultValue={mo?.addressFr} maxLength={240} />
          <Field name="addressEn" label="العنوان بالإنجليزية" ltr defaultValue={mo?.addressEn} maxLength={240} />
          <Field name="regionId" label="الجهة (الولاية)" options={regionOptions} defaultValue={mo?.regionId ?? ""} />
          <Field name="lat" label="خط العرض (latitude)" ltr required defaultValue={mo?.lat} placeholder="36.8065" hint="بين 30 و 38." />
          <Field name="lng" label="خط الطول (longitude)" ltr required defaultValue={mo?.lng} placeholder="10.1815" hint="بين 7 و 12." />
          <p className="a-hint a-span">
            الموقع الدقيق مهمّ: يعتمد عليه مسار «السير في الذاكرة».{" "}
            <a className="a-link" target="_blank" rel="noopener noreferrer"
               href={mo ? `https://www.openstreetmap.org/?mlat=${mo.lat}&mlon=${mo.lng}#map=17/${mo.lat}/${mo.lng}` : "https://www.openstreetmap.org/#map=7/34.5/9.6"}>
              التحقّق على خريطة OpenStreetMap ↗
            </a>
          </p>
        </div>
      </fieldset>
      <fieldset className="a-fieldset">
        <legend>قصة النصب</legend>
        <div className="grid gap-3">
          <Field name="storyAr" label="القصة بالعربية" textarea rows={6} defaultValue={mo?.storyAr} />
          <Field name="storyFr" label="القصة بالفرنسية (اختياري)" textarea rows={4} ltr defaultValue={mo?.storyFr} />
          <Field name="storyEn" label="القصة بالإنجليزية (اختياري)" textarea rows={4} ltr defaultValue={mo?.storyEn} />
        </div>
      </fieldset>
      <fieldset className="a-fieldset">
        <legend>الصورة</legend>
        <div className="flex flex-wrap items-start gap-4">
          {mo?.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mo.photo} alt={`صورة ${mo.nameAr}`} width={220} height={165} className="h-40 w-56 rounded-lg border border-[var(--a-line)] object-cover" />
          ) : <p className="a-mute">لا توجد صورة.</p>}
          <div className="grid gap-2">
            <Field name="photoFile" label={mo?.photo ? "تعويض الصورة" : "رفع صورة"} type="file" accept="image/jpeg,image/png,image/webp" hint="JPEG / PNG / WebP، 12 ميغابايت على الأقصى. تُحذف البيانات الوصفية آلياً." />
            {mo?.photo && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="removePhoto" /> حذف الصورة الحالية</label>}
          </div>
        </div>
      </fieldset>
      <fieldset className="a-fieldset">
        <legend>الشهداء المرتبطون بالنصب</legend>
        <MartyrPicker name="martyrIds" options={options} selected={linked} legend="اختر الملفات المرتبطة" />
      </fieldset>
      <fieldset className="a-fieldset">
        <legend>النشر</legend>
        <div className="a-form-grid">
          <Field name="status" label="الحالة" defaultValue={mo?.status ?? "draft"}
                 options={[{ value: "draft", label: "مسودة (غير مرئي للعموم)" }, { value: "published", label: "منشور" }]} />
        </div>
      </fieldset>
      <div className="a-actions mt-4">
        <Submit>{mo ? "حفظ التعديلات" : "إنشاء النصب"}</Submit>
        <Link className="a-btn" href="/admin/monuments">رجوع إلى القائمة</Link>
      </div>
    </ActionForm>
  );
}
