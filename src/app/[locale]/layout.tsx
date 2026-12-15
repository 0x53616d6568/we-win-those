import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../globals.css";
import { dirOf, isLocale, LOCALES } from "@/lib/i18n";
import { A11Y_BOOTSTRAP_SCRIPT } from "@/lib/a11y";
import { tCommon } from "@/lib/messages/common";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PwaRegister } from "@/components/PwaRegister";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#f2eee4", width: "device-width", initialScale: 1 };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tCommon(locale);
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
    title: { default: t("siteLong"), template: `%s — ${t("site")}` },
    description: t("description"),
    manifest: "/manifest.webmanifest",
    icons: { icon: "/icons/icon.svg", apple: "/icons/icon-192.png" },
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])) },
    openGraph: { title: t("siteLong"), description: t("tagline"), type: "website", locale },
  };
}

const IS_DEMO = process.env.DEMO_MODE !== "false";

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tCommon(locale);
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang={locale} dir={dirOf(locale)}>
      <head>
        {/* Reading preferences are applied before paint; no account, no network, no flash. */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: A11Y_BOOTSTRAP_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="skip-link btn btn-primary">{t("skip")}</a>
        <div className="flag-band no-print" aria-hidden />
        {IS_DEMO && (
          <p
            role="note"
            className="no-print flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-line bg-panel-2 px-3 py-1.5 text-center text-sm leading-tight text-ink-2"
          >
            <span className="whitespace-nowrap rounded-md border border-danger px-1.5 py-0.5 font-semibold text-danger">
              {t("fictional")}
            </span>
            <Link href={`/${locale}/about#demo`} className="link whitespace-nowrap font-semibold">
              {t("demoMore")}
              <span className="sr-only"> — {t("fictional")}</span>
            </Link>
          </p>
        )}
        <Header locale={locale} />
        <main id="main" tabIndex={-1} className="relative flex-1">
          {children}
        </main>
        <Footer locale={locale} />
        <PwaRegister />
      </body>
    </html>
  );
}
