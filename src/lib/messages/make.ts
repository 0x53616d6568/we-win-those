import type { Locale } from "@/lib/i18n";

export type Dict = Record<string, { ar: string; fr: string; en: string }>;

/**
 * Tiny typed dictionary helper. Each area of the site owns one dictionary file:
 *   const t = tHome(locale);  t("intro1");  t("found", { n: 12 })
 * Interface strings only. Content about people is never translated by a machine.
 */
export function makeT<D extends Dict>(dict: D) {
  return (locale: Locale) =>
    (key: keyof D, vars?: Record<string, string | number>): string => {
      let s: string = dict[key]?.[locale] ?? dict[key]?.ar ?? String(key);
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    };
}
