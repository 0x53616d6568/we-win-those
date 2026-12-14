"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { LOCALES, LOCALE_LABEL, type Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { NavDisclosure } from "./NavDisclosure";

/**
 * Language is a usability feature, so the switcher shows full, honest names.
 * Tunisian Darija is listed with its real status instead of a machine-translated
 * interface pretending to be reviewed. Switching keeps the current destination,
 * and only public search filters are carried across, never a private tracking code.
 */
export function LocaleSwitcher({ locale, label }: { locale: Locale; label: string }) {
  const t = tCommon(locale);
  const pathname = usePathname() ?? `/${locale}`;
  const params = useSearchParams();
  const rest = pathname.replace(/^\/(ar|fr|en)(?=\/|$)/, "");

  const search = new URLSearchParams();
  if (rest === "/martyrs") {
    for (const key of ["q", "region", "place", "from", "to", "sort", "page"]) {
      const value = params.get(key);
      if (value) search.set(key, value);
    }
  }
  const suffix = search.size ? "?" + search.toString() : "";

  return (
    <NavDisclosure className="group relative">
      <summary className="btn btn-ghost min-h-11 cursor-pointer list-none gap-2 px-3 text-[0.9rem]">
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.7 12h16.6M12 3.5c2.5 2.4 3.8 5.3 3.8 8.5s-1.3 6.1-3.8 8.5c-2.5-2.4-3.8-5.3-3.8-8.5S9.5 5.9 12 3.5Z" />
        </svg>
        <span className="max-w-[9rem] truncate">{LOCALE_LABEL[locale]}</span>
        <span aria-hidden="true" className="text-mute transition-transform group-open:rotate-180">▾</span>
        <span className="sr-only"> — {label}</span>
      </summary>
      <div className="card absolute end-0 top-full z-50 mt-2 w-64 p-1.5 shadow-[var(--shadow-lift)]">
        <p className="px-3 pb-1 pt-2 text-xs font-semibold text-mute">{label}</p>
        <nav aria-label={label}>
          {LOCALES.map((l) => (
            <Link
              key={l}
              href={`/${l}${rest}${suffix}`}
              hrefLang={l}
              lang={l}
              aria-current={l === locale ? "true" : undefined}
              onClick={() => {
                document.cookie = `athar_locale=${l}; path=/; max-age=31536000; samesite=lax`;
              }}
              className={`flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-[0.95rem] ${
                l === locale ? "bg-panel-2 font-semibold text-ink" : "text-ink-2 hover:bg-panel-2 hover:text-ink"
              }`}
            >
              <span>{LOCALE_LABEL[l]}</span>
              {l === locale && <span aria-hidden="true" className="text-flame-2">✓</span>}
            </Link>
          ))}
        </nav>
        <div className="mt-1 border-t border-line px-3 py-2.5">
          <p className="text-[0.92rem] text-ink-2">{t("langDarija")}</p>
          <p className="mt-0.5 text-xs text-mute">{t("langDarijaSoon")}</p>
        </div>
      </div>
    </NavDisclosure>
  );
}
