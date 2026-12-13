import type { Locale } from "@/lib/i18n";

/**
 * The Athar wordmark, typographic only: أثر in Kufic (Arabic) or ATHAR in Roman capitals (French / English),
 * in flag red: Arabic in Amiri (classic Naskh), with a thin gold rule underneath. No emblem.
 */
export function Logo({ locale, size = "md" }: { locale: Locale; size?: "md" | "lg" }) {
  const big = size === "lg";
  return (
    <span className="inline-flex flex-col items-start leading-none" dir={locale === "ar" ? "rtl" : "ltr"}>
      {locale === "ar" ? (
        <span className={`red-lacquer font-bold ${big ? "text-7xl" : "text-[2.6rem]"}`} style={{ fontFamily: "Amiri", lineHeight: 1.55, paddingTop: "0.12em", marginTop: "-0.35em" }}>
          أثر
        </span>
      ) : (
        <span className={`red-lacquer font-semibold ${big ? "text-4xl" : "text-[1.45rem]"}`} style={{ fontFamily: "Cinzel", letterSpacing: "0.24em" }}>
          ATHAR
        </span>
      )}
      <span aria-hidden className="mt-1 h-px w-full bg-gradient-to-l from-transparent via-[var(--color-gold)] to-transparent" />
    </span>
  );
}
