import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { tAbout } from "@/lib/messages/about";
import { tCommon } from "@/lib/messages/common";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tAbout(locale);
  return { title: t("title"), description: t("lede") };
}

const NAV = ["demo", "methodology", "sources", "corrections", "accessibility", "contact"] as const;

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tAbout(locale);
  const tc = tCommon(locale);

  const tocLabel: Record<(typeof NAV)[number], string> = {
    demo: t("statusTitle"),
    methodology: t("methodTitle"),
    sources: t("sourcesTitle"),
    corrections: t("correctionsTitle"),
    accessibility: t("accessTitle"),
    contact: t("contactTitle"),
  };

  const steps: [string, string][] = [
    [t("method1Title"), t("method1Body")],
    [t("method2Title"), t("method2Body")],
    [t("method3Title"), t("method3Body")],
    [t("method4Title"), t("method4Body")],
  ];

  return (
    <div className="page-narrow py-10">
      <header>
        <p className="eyebrow">{t("kicker")}</p>
        <h1 className="display mt-1 text-4xl text-ink sm:text-5xl">{t("title")}</h1>
        <p className="lede mt-3">{t("lede")}</p>
      </header>

      <nav aria-label={t("toc")} className="card mt-7 p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-ink">{t("toc")}</h2>
        <ul className="mt-2 grid gap-x-6 gap-y-1 text-[0.97rem] sm:grid-cols-2">
          {NAV.map((id) => (
            <li key={id}>
              <a href={`#${id}`} className="link">{tocLabel[id]}</a>
            </li>
          ))}
        </ul>
      </nav>

      <section id="demo" className="mt-12 scroll-mt-28" aria-labelledby="demo-title">
        <h2 id="demo-title" className="display text-2xl text-ink">{t("statusTitle")}</h2>
        <div className="mt-4 border-s-4 border-danger bg-[color-mix(in_srgb,var(--color-danger)_7%,var(--color-panel))] px-4 py-3">
          <p className="leading-relaxed text-ink-2">{t("statusBody")}</p>
          <p className="mt-2 font-semibold leading-relaxed text-ink">{t("statusRule")}</p>
        </div>
      </section>

      <section id="methodology" className="mt-12 scroll-mt-28" aria-labelledby="method-title">
        <h2 id="method-title" className="display text-2xl text-ink">{t("methodTitle")}</h2>
        <p className="mt-3 prose-quiet">{t("methodLede")}</p>
        <ol className="mt-5 grid gap-4">
          {steps.map(([title, body], i) => (
            <li key={title} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3">
              <span aria-hidden="true" className="index-mark pt-0.5 text-lg font-semibold text-gold-ink">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-[1rem] leading-relaxed text-ink-2">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="sources" className="mt-12 scroll-mt-28" aria-labelledby="sources-title">
        <h2 id="sources-title" className="display text-2xl text-ink">{t("sourcesTitle")}</h2>
        <div className="prose-quiet mt-3">
          <p>{t("sourcesBody")}</p>
          <p>{t("sourcesNote")}</p>
        </div>
      </section>

      <section id="corrections" className="mt-12 scroll-mt-28" aria-labelledby="corrections-title">
        <h2 id="corrections-title" className="display text-2xl text-ink">{t("correctionsTitle")}</h2>
        <p className="mt-3 prose-quiet">{t("correctionsBody")}</p>
        <ul className="mt-4 grid gap-2 text-[0.98rem]">
          <li>
            <Link href={`/${locale}/contribute`} className="link font-semibold">{t("correctionsCta")}</Link>
          </li>
          <li>
            <Link href={`/${locale}/privacy`} className="link">{t("correctionsPrivacy")}</Link>
          </li>
        </ul>
      </section>

      <section id="accessibility" className="mt-12 scroll-mt-28" aria-labelledby="access-title">
        <h2 id="access-title" className="display text-2xl text-ink">{t("accessTitle")}</h2>
        <p className="mt-3 prose-quiet">{t("accessLede")}</p>
        <p className="mt-3 text-[1rem] leading-relaxed text-ink-2">{t("accessBody")}</p>
        <p className="mt-3 border-s-2 border-line ps-4 text-[0.95rem] leading-relaxed text-mute">{t("accessLimit")}</p>
        <p className="mt-3 text-[0.95rem]">
          <Link href={`/${locale}/privacy`} className="link">{tc("navPrivacy")}</Link>
        </p>
      </section>

      <section id="contact" className="mt-12 scroll-mt-28 border-t border-line pt-8" aria-labelledby="contact-title">
        <h2 id="contact-title" className="display text-2xl text-ink">{t("contactTitle")}</h2>
        <p className="mt-3 prose-quiet">{t("contactBody")}</p>
        <p className="mt-4">
          <Link href={`/${locale}/contribute`} className="btn btn-ghost">{t("contactCta")}</Link>
        </p>
      </section>
    </div>
  );
}
