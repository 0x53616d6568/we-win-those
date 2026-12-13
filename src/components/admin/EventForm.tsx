import Link from "next/link";
import type { EventRow, Region } from "@/db/schema";
import { ActionForm, Field, Submit } from "./ActionForm";
import { saveEvent } from "@/app/admin/actions/system";

export function EventForm({ event, regions }: { event?: EventRow; regions: Region[] }) {
  const e = event;
  const regionOptions = [{ value: "", label: "— وطني / غير محدّدة —" }, ...regions.map((r) => ({ value: String(r.id), label: r.nameAr }))];
  return (
    <ActionForm action={saveEvent}>
      {e && <input type="hidden" name="id" value={e.id} />}
      <div className="a-form-grid">
        <Field name="date" label="التاريخ" type="date" ltr required defaultValue={e?.date} />
        <Field name="regionId" label="الجهة" options={regionOptions} defaultValue={e?.regionId ?? ""} />
        <Field name="titleAr" label="العنوان بالعربية" required span defaultValue={e?.titleAr} maxLength={240} />
        <Field name="titleFr" label="العنوان بالفرنسية" ltr defaultValue={e?.titleFr} maxLength={240} />
        <Field name="titleEn" label="العنوان بالإنجليزية" ltr defaultValue={e?.titleEn} maxLength={240} />
        <Field name="bodyAr" label="النص بالعربية (اختياري)" textarea rows={3} span defaultValue={e?.bodyAr} />
        <Field name="bodyFr" label="النص بالفرنسية (اختياري)" textarea rows={3} ltr defaultValue={e?.bodyFr} />
        <Field name="bodyEn" label="النص بالإنجليزية (اختياري)" textarea rows={3} ltr defaultValue={e?.bodyEn} />
      </div>
      <div className="a-actions mt-3">
        <Submit>{e ? "حفظ التعديلات" : "إضافة الحدث"}</Submit>
        {e && <Link className="a-btn" href="/admin/events">رجوع</Link>}
      </div>
    </ActionForm>
  );
}
