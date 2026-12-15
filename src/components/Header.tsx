import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { NavDisclosure } from "./NavDisclosure";
import { Logo } from "./Logo";
import { AccessibilityMenu } from "./a11y/AccessibilityMenu";

/**
 * Persistent product utilities in the header: language, reading preferences and
 * one restrained participation action (light a candle). The archive itself
 * remains the loudest thing on the page.
 */
export function Header({ locale }: { locale: Locale }) {
  const t = tCommon(locale);
  const memory: [string, string][] = [
    ["/wall", t("navWall")],
    ["/timeline", t("navTimeline")],
    ["/map", t("navMap")],
    ["/walk", t("navWalk")],
    ["/ask", t("navAsk")],
  ];
  const about: [string, string][] = [
    ["/about", t("navAbout")],
    ["/about#methodology", t("navMethodology")],
    ["/about#sources", t("navSources")],
    ["/about#corrections", t("navCorrections")],
    ["/about#accessibility", t("navAccessibility")],
    ["/privacy", t("navPrivacy")],
  ];
  const primary: [string, string][] = [
    ["/martyrs", t("navRegister")],
    ["/monuments", t("navMonuments")],
    ["/gallery", t("navGallery")],
  ];
  const linkClass = "rounded-lg px-3 py-2 text-[0.95rem] lg:max-xl:px-2 text-ink-2 hover:bg-panel-2 hover:text-ink";

  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-night">
      <div className="page flex min-h-[4.75rem] items-center gap-3 max-[359px]:gap-1">
        <Link href={`/${locale}`} aria-label={t("siteLong")} className="shrink-0 py-2">
          <Logo locale={locale} />
        </Link>

        <nav aria-label={t("menu")} className="ms-4 hidden flex-1 lg:max-xl:ms-1 items-center gap-0.5 lg:flex">
          <Link href={`/${locale}/martyrs`} className={linkClass}>{t("navRegister")}</Link>
          <NavDisclosure className="group relative">
            <summary className={`${linkClass} flex cursor-pointer list-none items-center gap-1`}>
              {t("navMemory")}
              <span aria-hidden="true" className="text-[0.7rem] text-mute transition-transform group-open:rotate-180">▾</span>
            </summary>
            <div className="card absolute start-0 top-full mt-1 grid w-60 gap-0.5 p-1.5 shadow-[var(--shadow-lift)]">
              {memory.map(([href, label]) => (
                <Link key={href} href={`/${locale}${href}`} className="flex min-h-11 items-center rounded-lg px-3 py-2 text-[0.94rem] text-ink-2 hover:bg-panel-2 hover:text-ink">
                  {label}
                </Link>
              ))}
            </div>
          </NavDisclosure>
          <Link href={`/${locale}/monuments`} className={linkClass}>{t("navMonuments")}</Link>
          <Link href={`/${locale}/gallery`} className={linkClass}>{t("navGallery")}</Link>
          <NavDisclosure className="group relative">
            <summary className={`${linkClass} flex cursor-pointer list-none items-center gap-1`}>
              {t("navAbout")}
              <span aria-hidden="true" className="text-[0.7rem] text-mute transition-transform group-open:rotate-180">▾</span>
            </summary>
            <div className="card absolute start-0 top-full mt-1 grid w-64 gap-0.5 p-1.5 shadow-[var(--shadow-lift)]">
              {about.map(([href, label]) => (
                <Link key={href} href={`/${locale}${href}`} className="flex min-h-11 items-center rounded-lg px-3 py-2 text-[0.94rem] text-ink-2 hover:bg-panel-2 hover:text-ink">
                  {label}
                </Link>
              ))}
            </div>
          </NavDisclosure>
        </nav>

        <div className="ms-auto flex items-center gap-1.5 max-[359px]:gap-1 max-[359px]:[&_.btn]:px-2">
          <LocaleSwitcher locale={locale} label={t("language")} />
          <AccessibilityMenu locale={locale} />
          <Link href={`/${locale}/candle`} className="btn btn-primary hidden min-h-11 px-3.5 text-[0.93rem] sm:inline-flex">
            <svg viewBox="0 0 24 30" width="15" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 1.5c1 4 5 6.3 5 11a5 5 0 0 1-10 0c0-2.2 1.1-3.7 2.2-5.1.3 1.5.9 2.3 1.7 2.7-.5-3.2 0-5.9 1.1-8.6Z" />
              <path d="M12 21v7" opacity="0.6" />
            </svg>
            {t("navCandle")}
          </Link>

          <NavDisclosure className="relative lg:hidden">
            <summary className="btn btn-ghost min-h-11 cursor-pointer list-none px-3">
              <span aria-hidden="true">☰</span>
              <span className="sr-only">{t("menu")}</span>
            </summary>
            <nav aria-label={t("menu")} className="card absolute end-0 top-full mt-2 grid max-h-[70dvh] w-[min(88vw,19rem)] gap-0.5 overflow-y-auto p-2 shadow-[var(--shadow-lift)]">
              <Link href={`/${locale}`} className={`${linkClass} flex min-h-11 items-center`}>{t("navHome")}</Link>
              {primary.map(([href, label]) => (
                <Link key={href} href={`/${locale}${href}`} className={`${linkClass} flex min-h-11 items-center`}>{label}</Link>
              ))}
              <p className="mt-2 px-3 pb-1 text-xs font-semibold text-mute">{t("navMemory")}</p>
              {memory.map(([href, label]) => (
                <Link key={href} href={`/${locale}${href}`} className={`${linkClass} flex min-h-11 items-center ps-5`}>{label}</Link>
              ))}
              <p className="mt-2 px-3 pb-1 text-xs font-semibold text-mute">{t("navAbout")}</p>
              {about.map(([href, label]) => (
                <Link key={href} href={`/${locale}${href}`} className={`${linkClass} flex min-h-11 items-center ps-5`}>{label}</Link>
              ))}
              <p className="mt-2 px-3 pb-1 text-xs font-semibold text-mute">{t("footerParticipate")}</p>
              <Link href={`/${locale}/candle`} className="flex min-h-11 items-center rounded-lg px-3 py-2 font-semibold text-flame-2 hover:bg-panel-2">{t("navCandle")}</Link>
              <Link href={`/${locale}/testify`} className={`${linkClass} flex min-h-11 items-center`}>{t("navTestify")}</Link>
              <Link href={`/${locale}/track`} className={`${linkClass} flex min-h-11 items-center`}>{t("navTrack")}</Link>
            </nav>
          </NavDisclosure>
        </div>
      </div>
    </header>
  );
}
