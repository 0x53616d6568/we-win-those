import Link from "next/link";
import type { Martyr, Region } from "@/db/schema";
import { ActionForm, Field, Submit } from "./ActionForm";
import { saveMartyr } from "@/app/admin/actions/martyrs";
import { MARITAL_LABEL } from "@/lib/admin-data";

/** Create / edit form of a documentary record. Every column of the martyrs table that staff may edit. */
export function MartyrForm({ martyr, regions }: { martyr?: Martyr; regions: Region[] }) {
  const m = martyr;
  const regionOptions = [{ value: "", label: "— غير محدّدة —" }, ...regions.map((r) => ({ value: String(r.id), label: `${r.nameAr} · ${r.nameFr}` }))];
  return (
    <ActionForm action={saveMartyr}>
      {m && <input type="hidden" name="id" value={m.id} />}
      <fieldset className="a-fieldset">
        <legend>الهويّة</legend>
        <div className="a-form-grid">
          <Field name="firstNameAr" label="الاسم (بالعربية)" required defaultValue={m?.firstNameAr} maxLength={80} />
          <Field name="lastNameAr" label="اللقب (بالعربية)" required defaultValue={m?.lastNameAr} maxLength={80} />
          <Field name="firstNameFr" label="الاسم (بالحروف اللاتينية)" ltr defaultValue={m?.firstNameFr} maxLength={80} />
          <Field name="lastNameFr" label="اللقب (بالحروف اللاتينية)" ltr defaultValue={m?.lastNameFr} maxLength={80} hint="يُستعمل في الواجهتين الفرنسية والإنجليزية وفي البحث." />
          <Field name="fatherNameAr" label="اسم الأب (بالعربية)" defaultValue={m?.fatherNameAr} maxLength={80} hint="دون «بن»: المثالي. لا يُنقش على الجدار." />
          <Field name="fatherNameFr" label="اسم الأب (بالحروف اللاتينية)" ltr defaultValue={m?.fatherNameFr} maxLength={80} />
          <Field name="officialNumber" label="الترتيب بالقائمة الرسمية" type="number" ltr defaultValue={m?.officialNumber} />
          <Field
            name="maritalStatus" label="الحالة الاجتماعية" defaultValue={m?.maritalStatus} hint="للإدارة فقط: لا تظهر للعموم."
            options={[{ value: "", label: "— غير محدّدة —" }, ...Object.entries(MARITAL_LABEL).map(([value, label]) => ({ value, label }))]}
          />
        </div>
      </fieldset>
      <fieldset className="a-fieldset">
        <legend>الميلاد</legend>
        <div className="a-form-grid">
          <Field name="birthDate" label="تاريخ الميلاد" type="date" ltr defaultValue={m?.birthDate} />
          <Field name="birthPlaceAr" label="مكان الميلاد (بالعربية)" defaultValue={m?.birthPlaceAr} maxLength={120} />
          <Field name="birthPlaceFr" label="مكان الميلاد (بالحروف اللاتينية)" ltr defaultValue={m?.birthPlaceFr} maxLength={120} />
        </div>
      </fieldset>
      <fieldset className="a-fieldset">
        <legend>الاستشهاد</legend>
        <div className="a-form-grid">
          <Field name="deathDate" label="تاريخ الاستشهاد" type="date" ltr defaultValue={m?.deathDate} />
          <Field name="deathPlaceAr" label="مكان الاستشهاد (بالعربية)" defaultValue={m?.deathPlaceAr} maxLength={120} />
          <Field name="deathPlaceFr" label="مكان الاستشهاد (بالحروف اللاتينية)" ltr defaultValue={m?.deathPlaceFr} maxLength={120} />
          <Field name="regionId" label="الجهة (الولاية)" options={regionOptions} defaultValue={m?.regionId ?? ""} />
          <Field name="deathLat" label="خط العرض (latitude)" ltr defaultValue={m?.deathLat} placeholder="35.1676" hint="بين 30 و 38. موقع تقريبي يكفي." />
          <Field name="deathLng" label="خط الطول (longitude)" ltr defaultValue={m?.deathLng} placeholder="8.8365" hint="بين 7 و 12." />
          <p className="a-hint a-span">
            لمعرفة الإحداثيات: افتح{" "}
            <a className="a-link" target="_blank" rel="noopener noreferrer"
               href={m?.deathLat != null && m?.deathLng != null ? `https://www.openstreetmap.org/?mlat=${m.deathLat}&mlon=${m.deathLng}#map=15/${m.deathLat}/${m.deathLng}` : "https://www.openstreetmap.org/#map=7/34.5/9.6"}>
              خريطة OpenStreetMap
            </a>
            ، انقر بالزرّ الأيمن على المكان ثم «Show address»، وانسخ الرقمين.
          </p>
        </div>
      </fieldset>
      <fieldset className="a-fieldset">
        <legend>السيرة الوجيزة</legend>
        <p className="a-hint mb-2">النص العربي هو المرجع. لا تُنشر إلا نصوص صادرة عن المؤسسة أو العائلة: لا ترجمة آلية ولا محتوى مولَّد.</p>
        <div className="grid gap-3">
          <Field name="bioAr" label="السيرة بالعربية" textarea rows={7} defaultValue={m?.bioAr} />
          <Field name="bioFr" label="السيرة بالفرنسية (اختياري)" textarea rows={5} ltr defaultValue={m?.bioFr} />
          <Field name="bioEn" label="السيرة بالإنجليزية (اختياري)" textarea rows={5} ltr defaultValue={m?.bioEn} />
        </div>
      </fieldset>
      <fieldset className="a-fieldset">
        <legend>النشر</legend>
        <div className="a-form-grid">
          <Field
            name="status" label="الحالة" defaultValue={m?.status ?? "draft"}
            options={[{ value: "draft", label: "مسودة (غير مرئي للعموم)" }, { value: "published", label: "منشور" }]}
          />
        </div>
      </fieldset>
      <div className="a-actions mt-4">
        <Submit>{m ? "حفظ التعديلات" : "إنشاء الملف"}</Submit>
        <Link className="a-btn" href="/admin/martyrs">رجوع إلى القائمة</Link>
      </div>
    </ActionForm>
  );
}
