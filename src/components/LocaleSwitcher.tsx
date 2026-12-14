"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { LOCALES, LOCALE_NAME, type Locale } from "@/lib/i18n";

export function LocaleSwitcher({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname() ?? `/${locale}`;
  const rest = pathname.replace(/^\/(ar|fr|en)(?=\/|$)/, "");
  const params = useSearchParams();
  // Only carry public search filters across languages, never a private tracking code.
  const search = new URLSearchParams();
  if (rest === "/martyrs") {
    for (const key of ["q", "region", "place", "from", "to", "sort", "page"]) {
      const value = params.get(key);
      if (value) search.set(key, value);
    }
  }
  const suffix = search.size ? "?" + search.toString() : "";
  return (
    <nav aria-label={label} className="flex items-center rounded-full border border-line p-0.5 text-[0.8rem]">
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={`/${l}${rest}${suffix}`}
          hrefLang={l}
          lang={l}
          aria-current={l === locale ? "true" : undefined}
          onClick={() => { document.cookie = `athar_locale=${l}; path=/; max-age=31536000; samesite=lax`; }}
          className={`rounded-full px-2.5 py-1 ${l === locale ? "bg-panel-2 text-flame-2" : "text-mute hover:text-ink"}`}
          title={LOCALE_NAME[l]}
        >
          {l === "ar" ? "ع" : l.toUpperCase()}
          <span className="sr-only"> {LOCALE_NAME[l]}</span>
        </Link>
      ))}
    </nav>
  );
}
