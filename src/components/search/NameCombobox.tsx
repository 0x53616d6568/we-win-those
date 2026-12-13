"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { formatDate, type Locale } from "@/lib/i18n";
import { tRegister } from "@/lib/messages/register";

type Item = { id: string; nameAr: string; nameFr: string; placeAr: string; placeFr: string; date: string | null };

/**
 * Name field with suggestions while typing (ARIA combobox, list autocomplete).
 * It is a plain text input named "q" inside a GET form: without JavaScript the search still works.
 */
export function NameCombobox({ locale, defaultValue }: { locale: Locale; defaultValue: string }) {
  const t = tRegister(locale);
  const router = useRouter();
  const uid = useId();
  const listId = `${uid}-list`;
  const [value, setValue] = useState(defaultValue);
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const seq = useRef(0);
  const typed = useRef(false);

  useEffect(() => {
    if (!typed.current) return;
    const q = value.trim();
    const mine = ++seq.current;
    const timer = window.setTimeout(async () => {
      if (q.length < 2) {
        setItems([]);
        setOpen(false);
        return;
      }
      try {
        const res = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`);
        if (!res.ok || mine !== seq.current) return;
        const data = (await res.json()) as { items: Item[] };
        setItems(data.items);
        setActive(-1);
        setOpen(data.items.length > 0);
      } catch {}
    }, 180);
    return () => window.clearTimeout(timer);
  }, [value]);

  const nameOf = (i: Item) => (locale === "ar" ? i.nameAr : i.nameFr || i.nameAr);
  const altOf = (i: Item) => (locale === "ar" ? i.nameFr : i.nameAr);
  const placeOf = (i: Item) => (locale === "ar" ? i.placeAr : i.placeFr || i.placeAr);
  const go = (i: Item) => router.push(`/${locale}/m/${i.id}`);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && items.length) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === "ArrowUp" && items.length) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === "Enter" && open && active >= 0) {
      e.preventDefault();
      go(items[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
      setActive(-1);
    }
  }

  return (
    <div className="relative">
      <input
        id="q"
        name="q"
        type="search"
        className="input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${uid}-o${active}` : undefined}
        aria-describedby="q-hint"
        autoComplete="off"
        spellCheck={false}
        maxLength={80}
        placeholder={t("namePh")}
        value={value}
        onChange={(e) => {
          typed.current = true;
          setValue(e.target.value);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => items.length > 0 && setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={t("suggestions")}
        hidden={!open}
        className="card absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-auto p-1 shadow-lg"
      >
        {items.map((i, idx) => (
          <li
            key={i.id}
            id={`${uid}-o${idx}`}
            role="option"
            aria-selected={idx === active}
            className={`cursor-pointer rounded-[2px] px-3 py-2 ${idx === active ? "bg-panel-2 text-ink" : "text-ink-2"}`}
            onMouseDown={(e) => {
              e.preventDefault();
              go(i);
            }}
            onMouseEnter={() => setActive(idx)}
          >
            <span className="block font-semibold text-ink">
              {nameOf(i)}
              {altOf(i) && <span className="ms-2 text-sm font-normal text-mute" dir="auto">{altOf(i)}</span>}
            </span>
            <span className="block text-sm text-mute">{[placeOf(i), formatDate(i.date, locale)].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </ul>
      <p className="sr-only" role="status" aria-live="polite">
        {open ? t("suggestCount", { n: items.length }) : ""}
      </p>
    </div>
  );
}
