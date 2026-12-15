import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { Logo } from "./Logo";
import { familyEnabled } from "@/lib/family-api";

export function Footer({ locale }: { locale: Locale }) {
  const t = tCommon(locale);
  const institution: [string, string][] = [
    ["/about", t("navAbout")],
    ["/about#methodology", t("navMethodology")],
    ["/about#sources", t("navSources")],
    ["/about#corrections", t("navCorrections")],
    ["/about#accessibility", t("navAccessibility")],
  ];
  const participate: [string, string][] = [
    ["/candle", t("navCandle")],
    ["/testify", t("navTestify")],
    ["/track", t("navTrack")],
    ["/contribute", t("navContribute")],
  ];
  const transparency: [string, string][] = [
    ["/developers", t("navDevelopers")],
    ["/stats", t("navStats")],
    ["/privacy", t("navPrivacy")],
  ];
  // The family space only appears once the family backend is configured.
  if (familyEnabled) {
    participate.push(["/family", { ar: "مساحة العائلات", fr: "Espace familles", en: "Family space" }[locale]]);
  }
  const column = (title: string, links: [string, string][]) => (
    <nav aria-label={title}>
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      <ul className="mt-2 grid gap-1 text-[0.95rem]">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={`/${locale}${href}`} className="inline-flex min-h-9 items-center text-ink-2 underline decoration-transparent underline-offset-4 hover:text-flame-2 hover:decoration-current">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );

  return (
    <footer className="no-print mt-24 border-t border-line bg-night-2">
      <div className="page grid gap-10 py-12 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Logo locale={locale} size="lg" />
          <p className="mt-3 max-w-sm text-ink-2">{t("tagline")}</p>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-mute">{t("footerOwner")}</p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-mute">{t("footerSource")}</p>
        </div>
        {column(t("footerAbout"), institution)}
        {column(t("footerParticipate"), participate)}
        <div className="grid content-start gap-6">
          {column(t("footerData"), transparency)}
          <div>
            <h2 className="text-sm font-semibold text-ink">{t("footerReading")}</h2>
            <p className="mt-1 text-[0.92rem] leading-relaxed text-mute">
              {t("a11yLabel")} —{" "}
              <Link href={`/${locale}/about#accessibility`} className="link">
                {t("navAccessibility")}
              </Link>
            </p>
          </div>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="page flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-mute">
          <p>© {new Date().getFullYear()} {t("site")} — {t("footerOwner")}</p>
          <Link href="/admin" className="inline-flex min-h-9 items-center underline decoration-transparent underline-offset-4 hover:text-flame-2 hover:decoration-current">
            {t("staff")}
          </Link>
        </div>
      </div>
    </footer>
  );
}
