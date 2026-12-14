import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import { dirOf, isLocale, LOCALES } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { ReadingTools } from "@/components/ReadingTools";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PwaRegister } from "@/components/PwaRegister";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#c8102e", width: "device-width", initialScale: 1 };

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
  return (
    <html lang={locale} dir={dirOf(locale)}>
      <head>
        <link rel="preload" as="image" href="/demo/stone-portrait.webp" media="(max-width: 639px)" fetchPriority="high" />
        <link rel="preload" as="image" href="/demo/hero-stone.webp" media="(min-width: 640px)" fetchPriority="high" />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="skip-link btn btn-primary">{t("skip")}</a>
        <div className="mosaic-band no-print" aria-hidden />
        {IS_DEMO && (
          <p role="note" className="no-print border-b border-white/60 bg-[rgb(244_233_207/0.7)] px-4 py-1.5 backdrop-blur text-center text-[0.8rem] text-gold-ink">
            {t("demoBanner")}
          </p>
        )}
        <ReadingTools locale={locale} />
        <Header locale={locale} />
        <main id="main" tabIndex={-1} className="relative isolate flex-1">
          <div className="page-stone no-print" aria-hidden />
          {children}
        </main>
        <Footer locale={locale} />
        <PwaRegister />
      </body>
    </html>
  );
}
