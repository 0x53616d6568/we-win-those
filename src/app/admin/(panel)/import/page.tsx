import { requireUser } from "@/lib/auth";
import { dashboardCounts } from "@/lib/admin-data";
import { MARTYR_COLUMNS, MONUMENT_COLUMNS } from "@/lib/importer";
import { ActionForm, ConfirmField } from "@/components/admin/ActionForm";
import { ImportClient } from "@/components/admin/ImportClient";
import { PageHead } from "@/components/admin/ui";
import { removeDemoData } from "../../actions/importing";

export const dynamic = "force-dynamic";
export const metadata = { title: "استيراد المعطيات" };

export default async function ImportPage() {
  const user = await requireUser("import");
  const c = await dashboardCounts();
  return (
    <>
      <PageHead title="استيراد المعطيات" sub="إدماج المعطيات التي تسلّمها مؤسسة فداء، من ملف CSV أو JSON: معاينة أوّلاً، ثم تأكيد." />
      <section className="a-card">
        <ImportClient />
      </section>

      <section className="a-card" aria-labelledby="fmt-h">
        <h2 id="fmt-h" className="a-h2 mb-2">صيغة الملفات</h2>
        <p className="a-sub mb-2">السطر الأول يحمل أسماء الأعمدة. الفاصل «,» أو «;». التواريخ بصيغة <span className="a-mono">YYYY-MM-DD</span>. الجهة برمزها (<span className="a-mono">kasserine</span>) أو باسمها بأيّ لغة. التوثيق الكامل والأمثلة في <span className="a-mono">docs/data-import.md</span>.</p>
        <dl className="a-dl">
          <dt>ملفات الشهداء</dt><dd className="a-mono">{MARTYR_COLUMNS.join(", ")}</dd>
          <dt>النصب التذكارية</dt><dd className="a-mono">{MONUMENT_COLUMNS.join(", ")}</dd>
        </dl>
        <ul className="a-hint mt-2 list-inside list-disc">
          <li>الأعمدة الإجبارية: <span className="a-mono">first_name_ar, last_name_ar</span> للشهداء، و<span className="a-mono">name_ar, lat, lng</span> للنصب.</li>
          <li><span className="a-mono">public_id</span> فارغ = ملف جديد (يُسنَد له معرّف دائم). <span className="a-mono">public_id</span> موجود = تحيين ذلك الملف.</li>
          <li><span className="a-mono">martyr_public_ids</span>: معرّفات الشهداء المرتبطين بالنصب، مفصولة بـ <span className="a-mono">|</span>.</li>
          <li>من سطر الأوامر: <span className="a-mono">npm run import -- --kind martyrs --file data.csv --dry-run</span></li>
        </ul>
      </section>

      <section className="a-card" aria-labelledby="demo-h">
        <h2 id="demo-h" className="a-h2 mb-1">حذف البيانات التجريبية</h2>
        {c.demo_martyrs > 0 ? (
          <>
            <p className="a-sub mb-3">
              توجد حالياً {c.demo_martyrs} ملفاً وهميّاً. هذه العملية تحذف نهائياً كل ما هو مؤشَّر «وهمي» (ملفات، نصب، شهادات، أحداث، وشموعها)
              ولا تمسّ المعطيات الحقيقية ولا الحسابات ولا سجل التدقيق. تُنجَز قبل إدماج المعطيات النهائية.
            </p>
            {user.role === "admin" ? (
              <ActionForm action={removeDemoData}>
                <ConfirmField expected="DEMO" />
              </ActionForm>
            ) : <p className="a-mute">خاصّة بمدير المنظومة.</p>}
          </>
        ) : (
          <>
            <p className="a-alert a-alert-ok">لا توجد ملفات شهداء تجريبية في القاعدة.</p>
            {user.role === "admin" && (
              <details className="a-details mt-2">
                <summary>حذف ما قد يتبقّى من عناصر تجريبية أخرى (نصب، شهادات، أحداث)</summary>
                <ActionForm action={removeDemoData} className="mt-2"><ConfirmField expected="DEMO" /></ActionForm>
              </details>
            )}
          </>
        )}
      </section>
    </>
  );
}
