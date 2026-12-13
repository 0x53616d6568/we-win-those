"use client";
import { useId, useMemo, useState } from "react";

export type MartyrOption = { id: number; publicId: string; label: string; latin: string; place: string };

/**
 * Searchable picker of martyr records. `multiple` posts several `name` values (memorial ↔ martyrs),
 * otherwise one (testimony ↔ martyr). Plain checkboxes / radios underneath: works with the keyboard and screen readers.
 */
export function MartyrPicker({ name, options, selected, multiple = true, legend }: {
  name: string; options: MartyrOption[]; selected: number[]; multiple?: boolean; legend: string;
}) {
  const [q, setQ] = useState("");
  const [chosen, setChosen] = useState<number[]>(selected);
  const id = useId();
  const needle = q.trim().toLowerCase();
  const visible = useMemo(() => {
    const list = needle
      ? options.filter((o) => o.label.includes(q.trim()) || o.latin.toLowerCase().includes(needle) || o.publicId.toLowerCase().includes(needle) || o.place.includes(q.trim()))
      : options;
    return list.slice(0, 60);
  }, [needle, q, options]);
  const toggle = (oid: number) =>
    setChosen((c) => (multiple ? (c.includes(oid) ? c.filter((x) => x !== oid) : [...c, oid]) : [oid]));
  const chosenOptions = options.filter((o) => chosen.includes(o.id));

  return (
    <fieldset className="a-field a-span">
      <legend className="a-label">{legend}</legend>
      {/* the selection is posted from hidden inputs, so filtering the list never drops a choice */}
      {chosen.map((c) => <input key={c} type="hidden" name={name} value={c} />)}
      <p className="a-hint" aria-live="polite">
        {chosenOptions.length ? `المختار (${chosenOptions.length}): ` : "لم يُختر أيّ ملف."}
        {chosenOptions.slice(0, 12).map((o) => (
          <button type="button" key={o.id} className="a-badge a-badge-demo me-1" onClick={() => toggle(o.id)} title="إزالة">
            {o.label} ×
          </button>
        ))}
        {chosenOptions.length > 12 && "…"}
      </p>
      <label htmlFor={id} className="sr-only">بحث في الملفات</label>
      <input id={id} className="a-input" type="search" placeholder="ابحث بالاسم أو بالمعرّف…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="max-h-56 overflow-y-auto rounded-lg border border-[var(--a-line)] bg-white p-1">
        {visible.map((o) => (
          <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-[var(--a-surface-2)]">
            <input type={multiple ? "checkbox" : "radio"} name={`${id}-ui`} checked={chosen.includes(o.id)} onChange={() => toggle(o.id)} />
            <span>{o.label}</span>
            <span className="a-mono a-mute">{o.publicId}</span>
            <span className="a-mute text-xs">{o.place}</span>
          </label>
        ))}
        {!visible.length && <p className="a-empty">لا نتيجة</p>}
        {visible.length === 60 && <p className="a-hint px-2">أول 60 نتيجة: دقّق البحث لرؤية غيرها.</p>}
      </div>
      {!multiple && chosen.length > 0 && (
        <button type="button" className="a-btn a-btn-sm justify-self-start" onClick={() => setChosen([])}>إلغاء الربط</button>
      )}
    </fieldset>
  );
}
