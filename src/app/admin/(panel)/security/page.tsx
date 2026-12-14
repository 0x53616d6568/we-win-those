import Link from "next/link";
import { PageHead, fmtDateTime, one } from "@/components/admin/ui";
import { events, securityOverview } from "@/lib/security-center";

export const dynamic = "force-dynamic";
export const metadata = { title: "مركز الأمن" };

const periods = [[1, "1h", "آخر ساعة"], [24, "24h", "آخر 24 ساعة"], [168, "7d", "آخر 7 أيام"]] as const;
const delivery: Record<string, string> = {
  stored: "محفوظ فقط", queued: "انتظار Mailpit", security_queued: "انتظار Mailpit",
  gmail_queued: "انتظار Gmail", security_gmail_queued: "انتظار Gmail",
  captured: "استلمه Mailpit", accepted: "قبله خادم Gmail", failed: "فشل الإرسال",
};
const levels = { info: "معلومة", warn: "تنبيه", err: "أولوية عالية" };

export default async function SecurityPage({ searchParams }: {
  searchParams: Promise<{ period?: string | string[] }>;
}) {
  const data = await securityOverview(one((await searchParams).period));
  const stats = [
    ["فشل الدخول", data.failed], ["فشل التحقق بخطوتين", data.invalid],
    ["محاولات رُفضت أثناء الحظر", data.blocked], ["رفض الوصول", data.denied],
    ["تنبيهات أمنية", data.alerts],
    ["دخول ناجح", data.successful],
    ["ملفات مشبوهة محظورة", data.infected], ["ملفات رُفضت لتعذّر الفحص", data.unavailable],
  ] as const;
  return <>
    <PageHead title="مركز الأمن" sub="مراقبة الملفات المرفوعة والدخول والصلاحيات في فضاء الإدارة. تُحدَّث البيانات عند فتح الصفحة أو إعادة تحميلها.">
      <Link className="a-btn" href="/admin/audit">سجل التدقيق</Link>
    </PageHead>
    <nav className="a-tabs" aria-label="الفترة الزمنية">
      {periods.map(([hours, key, label]) =>
        <Link key={key} href={`/admin/security?period=${key}`} aria-current={hours === data.hours ? "page" : undefined}>{label}</Link>)}
    </nav>
    <div className="grid gap-3 grid-cols-2 md:grid-cols-4 mb-5">
      {stats.map(([label, n]) => <div className="a-stat" key={label}><span>{label}</span><b>{n}</b></div>)}
    </div>
    {data.alerts > 0 && <p role="status" className="a-alert a-alert-warn mb-4">
      رُصد نشاط يستحق المراجعة خلال الفترة المختارة. راجع سجل التدقيق لمعرفة التفاصيل.
    </p>}
    <p className="a-mute mb-4">يصدر تنبيه عند رفض الوصول ثلاث مرات أو فشل التحقق بخطوتين ثلاث مرات للحساب نفسه خلال 15 دقيقة. يُرسل تنبيه واحد لكل نوع وحساب خلال هذه المدة.</p>
    <p className="a-mute mb-4">يُسجّل كلّ ملف محظور. يصدر تنبيه عند أول حظر لملف مشبوه أو تعذّر فحصه، ثمّ تنبيه واحد على الأكثر لكلّ نوع خلال 15 دقيقة. هذه الأرقام تخصّ عمليات الرفع ولا تصف حالة الخدمة الآن.</p>
    <h2 className="text-lg font-semibold mb-2">أحدث الأحداث</h2>
    <p className="a-mute mb-3">آخر 30 حدثًا كحدّ أقصى. تشمل الأعداد أعلاه كامل الفترة. تُحتسب التنبيهات منفصلة عن المحاولات.</p>
    {!data.rows.length ? <p className="a-empty">لا توجد أحداث أمنية خلال هذه الفترة.</p> :
      <div className="a-table-wrap">
        <table className="a-table" aria-label="أحداث الأمن">
          <thead><tr><th scope="col">التوقيت</th><th scope="col">الأولوية</th><th scope="col">الحدث</th><th scope="col">البريد</th><th scope="col">المرجع</th></tr></thead>
          <tbody>{data.rows.map(row => {
            const [label, level] = events[row.kind];
            return <tr key={row.kind + row.id}>
              <td>{fmtDateTime(row.at)}</td>
              <td><span className={`a-badge a-badge-${level}`}>{levels[level]}</span></td>
              <td>{label}</td>
              <td>{row.status ? delivery[row.status] ?? "غير معروف" : "—"}</td>
              <td>{row.kind.startsWith("security.") ? "إشعار" :
                <Link className="a-link" href={`/admin/audit?action=${row.kind}`}>سجل التدقيق</Link>} #{row.id}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
  </>;
}
