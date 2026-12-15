"use client";
import { useEffect, useId, useRef, useState } from "react";

export type PickedMartyr = { publicId: string; label: string; sub: string };

/* /api/suggest answers { items: [{ id, nameAr, nameFr, placeAr, placeFr, date }] }; the flat row shape is accepted too */
type SuggestRow = {
  id?: string; publicId?: string;
  nameAr?: string; nameFr?: string; placeAr?: string | null; placeFr?: string | null; date?: string | null;
  firstNameAr?: string; lastNameAr?: string; firstNameFr?: string | null; lastNameFr?: string | null;
  deathPlaceAr?: string | null; deathPlaceFr?: string | null; deathDate?: string | null;
};

type Labels = { search: string; hint: string; noResult: string; selected: string; remove: string };

function listOf(data: unknown): SuggestRow[] {
  if (Array.isArray(data)) return data as SuggestRow[];
  const d = data as { items?: SuggestRow[]; rows?: SuggestRow[]; results?: SuggestRow[] } | null;
  return d?.items ?? d?.rows ?? d?.results ?? [];
}

function toPicked(r: SuggestRow, locale: string): PickedMartyr {
  const ar = (r.nameAr ?? `${r.firstNameAr ?? ""} ${r.lastNameAr ?? ""}`).trim();
  const fr = (r.nameFr ?? `${r.firstNameFr ?? ""} ${r.lastNameFr ?? ""}`).trim();
  const placeAr = r.placeAr ?? r.deathPlaceAr, placeFr = r.placeFr ?? r.deathPlaceFr;
  const place = locale === "ar" ? placeAr : placeFr || placeAr;
  return {
    publicId: (r.id ?? r.publicId ?? "") as string,
    label: (locale !== "ar" && fr ? fr : ar) || fr,
    sub: [locale !== "ar" && fr ? ar : fr, place, r.date ?? r.deathDate].filter(Boolean).join(" · "),
  };
}

/** Name search over the register (GET /api/suggest), as an accessible combobox. */
export function MartyrPicker({
  locale, labels, value, onChange,
}: {
  locale: string; labels: Labels; value: PickedMartyr | null; onChange: (m: PickedMartyr | null) => void;
}) {
  const uid = useId();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<PickedMartyr[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [searched, setSearched] = useState(false);
  const seq = useRef(0);
  const term = q.trim();
  const ready = term.length >= 2;

  useEffect(() => {
    if (!ready) return;
    const mine = ++seq.current;
    const timer = setTimeout(() => {
      fetch(`/api/suggest?q=${encodeURIComponent(term)}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((data) => {
          if (mine !== seq.current) return;
          setRows(listOf(data).slice(0, 8).map((r) => toPicked(r, locale)).filter((r) => r.publicId));
          setSearched(true);
          setOpen(true);
          setActive(-1);
        })
        .catch(() => { if (mine === seq.current) { setRows([]); setSearched(true); } });
    }, 220);
    return () => clearTimeout(timer);
  }, [ready, term, locale]);

  // A short term shows nothing; the last results stay hidden rather than being cleared inside the effect.
  const visible = ready ? rows : [];

  function choose(m: PickedMartyr) {
    onChange(m);
    setQ("");
    setRows([]);
    setOpen(false);
    setSearched(false);
  }

  if (value) {
    return (
      <div className="card flex flex-wrap items-center gap-3 p-3">
        <span className="chip chip-flame">{labels.selected}</span>
        <span className="min-w-0 flex-1">
          <span className="display block text-lg">{value.label}</span>
          {value.sub && <span className="block text-sm text-ink-2">{value.sub}</span>}
        </span>
        <button type="button" className="btn btn-ghost" onClick={() => onChange(null)}>{labels.remove}</button>
      </div>
    );
  }

  return (
    <div className="field relative">
      <label className="label" htmlFor={`${uid}-q`}>{labels.search}</label>
      <input
        id={`${uid}-q`}
        className="input"
        type="search"
        role="combobox"
        aria-expanded={open && visible.length > 0}
        aria-controls={`${uid}-list`}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${uid}-o${active}` : undefined}
        aria-describedby={`${uid}-h`}
        autoComplete="off"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(visible.length - 1, a + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
          else if (e.key === "Enter" && open && active >= 0 && visible[active]) { e.preventDefault(); choose(visible[active]); }
          else if (e.key === "Enter") { e.preventDefault(); }
          else if (e.key === "Escape") setOpen(false);
        }}
      />
      <p id={`${uid}-h`} className="hint">{labels.hint}</p>
      <ul id={`${uid}-list`} role="listbox" aria-label={labels.search} className={open && visible.length > 0 ? "card absolute inset-x-0 top-[4.7rem] z-20 max-h-80 overflow-auto p-1 shadow-lg" : "hidden"}>
        {visible.map((r, i) => (
          <li
            key={r.publicId}
            id={`${uid}-o${i}`}
            role="option"
            aria-selected={i === active}
            className={`cursor-pointer rounded-lg px-3 py-2 ${i === active ? "bg-panel-2" : "hover:bg-panel-2"}`}
            onMouseDown={(e) => { e.preventDefault(); choose(r); }}
          >
            <span className="display block text-lg">{r.label}</span>
            {r.sub && <span className="block text-sm text-ink-2">{r.sub}</span>}
          </li>
        ))}
      </ul>
      <p role="status" aria-live="polite" className="hint">{ready && searched && visible.length === 0 ? labels.noResult : ""}</p>
    </div>
  );
}
