import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { NavDisclosure } from "./NavDisclosure";
import { Logo } from "./Logo";

export function Header({ locale }: { locale: Locale }) {
  const t = tCommon(locale);
  const nav: [string, string][] = [
    ["/martyrs", t("navRegister")],
    ["/map", t("navMap")],
    ["/timeline", t("navTimeline")],
    ["/monuments", t("navMonuments")],
    ["/gallery", t("navGallery")],
    ["/candle", t("navCandle")],
    ["/testify", t("navTestify")],
  ];
  const more: [string, string][] = [
    ["/walk", t("navWalk")],
    ["/ask", t("navAsk")],
    ["/stats", t("navStats")],
    ["/track", t("navTrack")],
  ];
  return (
    <header className="no-print sticky top-0 z-40 border-b border-white/60 bg-[rgb(255_253_249/0.62)] shadow-[0_10px_30px_-20px_rgb(80_40_10/0.4)] backdrop-blur-xl backdrop-saturate-150">
      <div className="page flex h-[4.5rem] items-center gap-4">
        <Link href={`/${locale}`} aria-label={t("siteLong")} className="shrink-0">
          <Logo locale={locale} />
        </Link>
        <nav aria-label={t("menu")} className="ms-4 hidden flex-1 items-center gap-1 lg:flex">
          {nav.map(([href, label]) => (
            <Link key={href} href={`/${locale}${href}`} className="rounded-full px-3 py-1.5 text-[0.93rem] text-ink-2 hover:bg-panel hover:text-ink">
              {label}
            </Link>
          ))}
          <NavDisclosure className="group relative">
            <summary className="cursor-pointer list-none rounded-full px-3 py-1.5 text-[0.93rem] text-ink-2 hover:bg-panel hover:text-ink">
              <span aria-hidden>⋯</span> <span className="sr-only">{t("menu")}</span>
            </summary>
            <div className="card absolute end-0 top-10 grid min-w-52 gap-1 p-2 shadow-2xl">
              {more.map(([href, label]) => (
                <Link key={href} href={`/${locale}${href}`} className="rounded-lg px-3 py-2 text-[0.93rem] text-ink-2 hover:bg-panel-2 hover:text-ink">
                  {label}
                </Link>
              ))}
            </div>
          </NavDisclosure>
        </nav>
        <div className="ms-auto flex items-center gap-2 lg:ms-0">
          <LocaleSwitcher locale={locale} label={t("language")} />
          <NavDisclosure className="relative lg:hidden">
            <summary className="btn btn-ghost cursor-pointer list-none px-4">{t("menu")}</summary>
            <nav aria-label={t("menu")} className="card absolute end-0 top-12 grid max-h-[65dvh] w-64 gap-1 overflow-y-auto p-2 shadow-2xl">
              {[...nav, ...more].map(([href, label]) => (
                <Link key={href} href={`/${locale}${href}`} className="rounded-lg px-3 py-2.5 text-ink-2 hover:bg-panel-2 hover:text-ink">
                  {label}
                </Link>
              ))}
            </nav>
          </NavDisclosure>
        </div>
      </div>
    </header>
  );
}
