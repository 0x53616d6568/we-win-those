"use client";
import { useId, useState, useTransition } from "react";
import { ISSUE_LABEL } from "@/lib/family-issues";
import { applyFamilyImport, previewFamilyImport, type FamilyReport } from "./actions";

/** Choose a file → read every problem → fix the file, or continue without the unusable rows. */
export function FamilyImportClient() {
  const [file, setFile] = useState<File | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [report, setReport] = useState<FamilyReport | null>(null);
  const [stale, setStale] = useState(false); // a martyr was picked after the last check
  const [problem, setProblem] = useState("");
  const [pending, start] = useTransition();
  const id = useId();

  const send = (action: typeof previewFamilyImport, acceptIssues = false) => start(async () => {
    if (!file) return;
    setProblem("");
    const fd = new FormData();
    fd.set("file", file);
    fd.set("links", JSON.stringify(links));
    if (acceptIssues) fd.set("acceptIssues", "yes");
    try {
      const next = await action(fd);
      if (next.fatal) { setProblem(next.fatal); if (action === previewFamilyImport) setReport(null); return; }
      setReport(next);
      setStale(false);
    } catch {
      setProblem("انقطع الاتصال. راجع قائمة الحسابات قبل إعادة المحاولة.");
    }
  });

  const troubled = report?.rows.filter((r) => r.issues.length) ?? [];
  return (
    <div className="grid gap-4">
      <div className="a-field">
        <label className="a-label" htmlFor={`${id}-f`}>الملف (Excel بصيغة xlsx، أو CSV)</label>
        <input id={`${id}-f`} className="a-input" type="file" accept=".xlsx,.csv" disabled={pending}
          onChange={(e) => { setFile(e.target.files?.[0] ?? null); setLinks({}); setReport(null); setProblem(""); }} />
      </div>
      <div className="a-actions">
        <button type="button" className="a-btn a-btn-primary" disabled={!file || pending} onClick={() => send(previewFamilyImport)}>
          {pending ? "جارٍ التحقّق…" : report && !report.applied ? "إعادة التحقّق" : "التحقّق من الملف"}
        </button>
        <a className="a-btn" href="/admin/family/accounts/template" download>تنزيل النموذج</a>
      </div>

      <div aria-live="polite" className="grid gap-3">
        {problem && <p role="alert" className="a-alert a-alert-err">{problem}</p>}
        {report?.applied && <p role="status" className="a-alert a-alert-ok">
          اكتمل الاستيراد. الحسابات المنشأة: {report.create}، الأسطر المتروكة: {report.skip}. رموز التفعيل في قائمة الإرسال.
        </p>}
        {report && !report.applied && <>
          <h3 className="a-h2">نتيجة التحقّق: لم يُنشأ أيّ حساب بعد</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="a-stat"><b>{report.rows.length}</b><span>عدد الأسطر</span></div>
            <div className="a-stat"><b>{report.create}</b><span>حسابات ستُنشأ</span></div>
            <div className="a-stat"><b>{report.skip}</b><span>أسطر ستُترك</span></div>
          </div>
          {troubled.length === 0
            ? <p className="a-alert a-alert-ok">كل الحقول مكتملة.</p>
            : <p role="alert" className="a-alert a-alert-warn">الأسطر التي فيها نقص أو ملاحظة: {troubled.length}. صحّح الملف، أو واصل رغم ذلك.</p>}
          <div className="a-table-wrap">
            <table className="a-table">
              <caption className="sr-only">أسطر الملف</caption>
              <thead><tr><th scope="col">السطر</th><th scope="col">الاسم</th><th scope="col">الشهيد</th><th scope="col">النتيجة</th><th scope="col">الملاحظات</th></tr></thead>
              <tbody>{report.rows.map((r) => <tr key={r.line}>
                <td className="a-mono">{r.line}</td>
                <td>{r.fullName || "—"}</td>
                <td>
                  {r.options.length > 0
                    ? <select className="a-input min-w-52" aria-label={`الشهيد، السطر ${r.line}`} disabled={pending} value={links[r.line] ?? r.martyr?.id ?? ""}
                        onChange={(e) => {
                          setLinks((all) => {
                            const next = { ...all };
                            if (e.target.value) next[r.line] = e.target.value; else delete next[r.line];
                            return next;
                          });
                          setStale(true);
                        }}>
                        <option value="">اختر الشهيد…</option>
                        {r.options.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.id})</option>)}
                      </select>
                    : <span className="a-mute">{r.martyrName ? "لا يوجد ملف مطابق" : "—"}</span>}
                  {r.martyrName && <span className="a-hint block">في الملف: {r.martyrName}</span>}
                </td>
                <td>{r.create ? <span className="a-badge a-badge-ok">يُنشأ</span> : <span className="a-badge a-badge-err">يُترك</span>}</td>
                <td>{r.issues.map((i) => ISSUE_LABEL[i] ?? i).join("، ")}</td>
              </tr>)}</tbody>
            </table>
          </div>
          {stale && <p className="a-alert a-alert-warn">غيّرت اختيار الشهيد. أعد التحقّق قبل إنشاء الحسابات.</p>}
          {report.create > 0 && <div className="a-actions">
            <button type="button" className="a-btn a-btn-ok" disabled={pending || stale} onClick={() => send(applyFamilyImport, troubled.length > 0)}>
              {troubled.length ? `المواصلة رغم الملاحظات (${report.create})` : `إنشاء الحسابات (${report.create})`}
            </button>
          </div>}
        </>}
      </div>
    </div>
  );
}
