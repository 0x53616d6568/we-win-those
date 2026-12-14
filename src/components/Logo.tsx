import type { Locale } from "@/lib/i18n";

/**
 * The Athar wordmark, typographic only: أثر in Amiri for Arabic, ATHAR in
 * inscriptional capitals for Latin. Drawn in ink, with a single olive hairline:
 * the archive signs its name, it does not decorate it.
 */
export function Logo({ locale, size = "md" }: { locale: Locale; size?: "md" | "lg" }) {
  const big = size === "lg";
  return (
    <span className="inline-flex flex-col items-start leading-none" dir={locale === "ar" ? "rtl" : "ltr"}>
      {locale === "ar" ? (
        <span
          className={`font-bold text-flame ${big ? "text-6xl" : "text-[2.35rem]"}`}
          style={{ fontFamily: "'Athar Wordmark', Amiri", lineHeight: 1.45, paddingTop: "0.12em", marginTop: "-0.3em" }}
        >
          أثر
        </span>
      ) : (
        <span
          className={`font-semibold text-flame ${big ? "text-4xl" : "text-[1.35rem]"}`}
          style={{ fontFamily: "Cinzel", letterSpacing: "0.22em" }}
        >
          ATHAR
        </span>
      )}
      <span aria-hidden className={`mt-1 h-[2px] bg-gold ${big ? "w-16" : "w-10"}`} />
    </span>
  );
}
