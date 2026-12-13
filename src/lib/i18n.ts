export const LOCALES = ["ar", "fr", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ar";

export const isLocale = (v: string | undefined): v is Locale => !!v && (LOCALES as readonly string[]).includes(v);
export const dirOf = (l: Locale) => (l === "ar" ? "rtl" : "ltr");
export const LOCALE_NAME: Record<Locale, string> = { ar: "العربية", fr: "Français", en: "English" };
/** Full, honest language names shown in the switcher: never "Arabic" twice. */
export const LOCALE_LABEL: Record<Locale, string> = { ar: "العربية الفصحى", fr: "Français", en: "English" };

/** The revolution window the timeline replays. */
export const REV_START = "2010-12-17";
export const REV_END = "2011-01-14";

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * Pick a trilingual column (nameAr / nameFr / nameEn) for the active locale.
 * Arabic is the source of truth, so it is the fallback: content is never machine-translated.
 */
export function pick<T extends Record<string, unknown>>(row: T, field: string, locale: Locale): string {
  const v = row[`${field}${cap(locale)}`];
  if (typeof v === "string" && v.trim()) return v;
  if (locale === "en") {
    const fr = row[`${field}Fr`];
    if (typeof fr === "string" && fr.trim()) return fr;
  }
  return (row[`${field}Ar`] as string) ?? "";
}

export function fullName(
  m: { firstNameAr: string; lastNameAr: string; firstNameFr?: string | null; lastNameFr?: string | null },
  locale: Locale,
): string {
  if (locale !== "ar" && (m.firstNameFr || m.lastNameFr)) return `${m.firstNameFr ?? ""} ${m.lastNameFr ?? ""}`.trim();
  return `${m.firstNameAr} ${m.lastNameAr}`.trim();
}

const INTL: Record<Locale, string> = { ar: "ar-TN", fr: "fr-TN", en: "en-GB" };

export function formatDate(iso: string | null | undefined, locale: Locale, opts?: Intl.DateTimeFormatOptions): string {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(INTL[locale], opts ?? { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

export function formatNumber(n: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL[locale]).format(n);
}

export function ageAt(birth: string | null | undefined, death: string | null | undefined): number | null {
  if (!birth || !death) return null;
  const b = new Date(birth), d = new Date(death);
  let a = d.getUTCFullYear() - b.getUTCFullYear();
  if (d.getUTCMonth() < b.getUTCMonth() || (d.getUTCMonth() === b.getUTCMonth() && d.getUTCDate() < b.getUTCDate())) a--;
  return a >= 0 && a < 120 ? a : null;
}
