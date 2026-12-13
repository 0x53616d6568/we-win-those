"use client";
import { useId, useState, useTransition } from "react";
import { previewImport, runImport, type ImportReport } from "@/app/admin/actions/importing";

type Loaded = { name: string; content: string };

/** Upload → dry-run preview → explicit confirmation. Nothing is written before the last step. */
export function ImportClient() {
  const [kind, setKind] = useState<"martyrs" | "monuments">("martyrs");
  const [file, setFile] = useState<Loaded | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [problem, setProblem] = useState("");
  const [pending, start] = useTransition();
  const id = useId();

  const reset = () => { setReport(null); setProblem(""); };

  async function onFile(f: File | undefined) {
    reset();
    setFile(null);
    if (!f) return;
    if (f.size > 12 * 1024 * 1024) { setProblem("الملف أكبر من 12 ميغابايت: استعمل أداة سطر الأوامر (npm run import)."); return; }
    setFile({ name: f.name, content: await f.text() });
  }

  const preview = () => file && start(async () => {
    reset();
    try { setReport(await previewImport(kind, file.name, file.content)); } catch { setProblem("تعذّر تحليل الملف. أعد المحاولة."); }
  });
  const apply = () => file && start(async () => {
    try { setReport(await runImport(kind, file.name, file.content)); } catch { setProblem("تعذّر الاستيراد: لم يُكتب شيء."); }
  });

  return (
    <div className="grid gap-4">
      <div className="a-form-grid">
        <div className="a-field">
          <label className="a-label" htmlFor={`${id}-k`}>نوع المعطيات</label>
          <select id={`${id}-k`} className="a-input" value={kind} onChange={(e) => { setKind(e.target.value as "martyrs" | "monuments"); reset(); }}>
            <option value="martyrs">ملفات الشهداء</option>
            <option value="monuments">النصب التذكارية</option>
          </select>
        </div>
        <div className="a-field">
          <label className="a-label" htmlFor={`${id}-f`}>الملف (CSV أو JSON، بترميز UTF-8)</label>
          <input id={`${id}-f`} className="a-input" type="file" accept=".csv,.json,text/csv,application/json" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
      </div>
      <div className="a-actions">
        <button type="button" className="a-btn a-btn-primary" disabled={!file || pending} onClick={preview}>
          {pending && !report ? "جارٍ التحليل…" : "معاينة (دون كتابة)"}
        </button>
        {file && <span className="a-mute a-ltr">{file.name}</span>}
      </div>

      <div aria-live="polite" className="grid gap-3">
        {problem && <p role="alert" className="a-alert a-alert-err">{problem}</p>}
        {report?.fatal && <p role="alert" className="a-alert a-alert-err">{report.fatal}</p>}

        {report && !report.fatal && (
          <section className="a-card" aria-label="تقرير المعاينة">
            {report.applied ? (
              <p role="status" className="a-alert a-alert-ok">تمّ الاستيراد: {report.applied.created} جديد، {report.applied.updated} محيَّن. العملية مقيَّدة في سجل التدقيق.</p>
            ) : (
              <h2 className="a-h2 mb-2">نتيجة المعاينة: لم يُكتب شيء بعد</h2>
            )}
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="a-stat"><b>{report.total}</b><span>سطراً مقروءاً</span></div>
              <div className="a-stat"><b>{report.create}</b><span>للإنشاء</span></div>
              <div className="a-stat"><b>{report.update}</b><span>للتحيين</span></div>
              <div className="a-stat"><b>{report.errors.length}</b><span>خطأ</span></div>
            </div>

            {report.warnings.length > 0 && (
              <ul className="a-alert a-alert-warn mt-3 list-inside list-disc">
                {report.warnings.map((w, i) => <li key={i}><span className="a-mono">{w.field}</span>: {w.message}</li>)}
              </ul>
            )}

            {report.errors.length > 0 && (
              <>
                <p role="alert" className="a-alert a-alert-err mt-3">يحتوي الملف على أخطاء. الاستيراد كلّه أو لا شيء: صحّح الملف ثم أعد المعاينة.</p>
                <div className="a-table-wrap mt-2">
                  <table className="a-table">
                    <caption className="sr-only">أخطاء الملف</caption>
                    <thead><tr><th scope="col">السطر</th><th scope="col">العمود</th><th scope="col">الخطأ</th></tr></thead>
                    <tbody>
                      {report.errors.map((e, i) => (
                        <tr key={i}><td className="a-mono">{e.line}</td><td className="a-mono">{e.field}</td><td>{e.message}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {report.sample.length > 0 && (
              <div className="a-table-wrap mt-3">
                <table className="a-table">
                  <caption className="sr-only">عيّنة من الأسطر</caption>
                  <thead><tr><th scope="col">السطر</th><th scope="col">العملية</th><th scope="col">العنصر</th></tr></thead>
                  <tbody>
                    {report.sample.map((s, i) => (
                      <tr key={i}>
                        <td className="a-mono">{s.line}</td>
                        <td>{s.op === "create" ? <span className="a-badge a-badge-ok">إنشاء</span> : <span className="a-badge a-badge-info">تحيين {s.key}</span>}</td>
                        <td>{s.label}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {report.ok && !report.applied && (
              <div className="a-actions mt-4">
                <button type="button" className="a-btn a-btn-ok" disabled={pending} onClick={apply}>
                  {pending ? "جارٍ الاستيراد…" : `تأكيد الاستيراد (${report.create + report.update} سطراً)`}
                </button>
                <span className="a-hint">تُكتب كل الأسطر في معاملة واحدة. الملفات الجديدة تُنشأ بالحالة المذكورة في الملف، أو «مسودة» إن لم تُذكر.</span>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
