import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { Logo } from "./Logo";
import { familyEnabled } from "@/lib/family-api";

export function Footer({ locale }: { locale: Locale }) {
  const t = tCommon(locale);
  const links: [string, string][] = [
    ["/contribute", t("navContribute")],
    ["/privacy", t("navPrivacy")],
    ["/developers", t("navDevelopers")],
    ["/stats", t("navStats")],
    ["/track", t("navTrack")],
  ];
  if (familyEnabled) links.push(["/family", { ar: "مساحة العائلات", fr: "Espace familles", en: "Family space" }[locale]]);
  return (
    <footer className="no-print mt-24 bg-[rgb(250_244_236/0.75)] backdrop-blur-xl">
      <div className="mosaic-band" aria-hidden />
      <div className="page grid gap-8 py-12 md:grid-cols-[1.4fr_1fr]">
        <div>
          <Logo locale={locale} size="lg" />
          <p className="mt-2 text-ink-2">{t("tagline")}</p>
          <p className="mt-4 text-sm text-mute">{t("footerOwner")}</p>
          <p className="mt-1 text-sm text-mute">{t("footerSource")}</p>
        </div>
        <nav aria-label="footer" className="grid content-start gap-2 text-[0.95rem]">
          {links.map(([href, label]) => (
            <Link key={href} href={`/${locale}${href}`} className="text-ink-2 hover:text-flame-2">{label}</Link>
          ))}
          <a href={process.env.ADMIN_ENTRY_URL || "/admin"} className="text-mute hover:text-flame-2">{t("staff")}</a>
        </nav>
      </div>
    </footer>
  );
}
