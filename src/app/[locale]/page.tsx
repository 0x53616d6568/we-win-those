import Link from "next/link";
import { notFound } from "next/navigation";
import { NightMap } from "@/components/home/NightMap";
import { getLights, getStats, listEvents } from "@/lib/data";
import { formatNumber, isLocale, pick } from "@/lib/i18n";
import { tHome } from "@/lib/messages/home";

export const dynamic = "force-dynamic";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tHome(locale);
  const [lights, events, stats] = await Promise.all([getLights(), listEvents(), getStats()]);

  const entries: [string, string, string][] = [
    ["/martyrs", t("entrySearch"), t("entrySearchBody")],
    ["/map", t("entryMap"), t("entryMapBody")],
    ["/candle", t("entryCandle"), t("entryCandleBody")],
    ["/testify", t("entryTestify"), t("entryTestifyBody")],
  ];
  const totals: [number, string][] = [
    [stats.totals.martyrs, t("totMartyrs")],
    [stats.totals.monuments, t("totMonuments")],
    [stats.totals.testimonies, t("totTestimonies")],
    [stats.totals.candles, t("totCandles")],
  ];

  return (
    <>
      <NightMap
        locale={locale}
        lights={lights}
        events={events.map((e) => ({ date: e.date, title: pick(e, "title", locale) }))}
      />

      <section className="page mt-6" aria-labelledby="totals-title">
        <h2 id="totals-title" className="sr-only">{t("totalsTitle")}</h2>
        <hr className="rule" />
        <dl className="grid grid-cols-2 gap-y-6 py-7 text-center md:grid-cols-4">
          {totals.map(([n, label]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-sm text-mute">{label}</dt>
              <dd className="display gold-foil text-4xl sm:text-5xl">{formatNumber(n, locale)}</dd>
            </div>
          ))}
        </dl>
        <hr className="rule" />
      </section>

      <figure className="relative isolate mt-16 overflow-hidden" aria-labelledby="quote-by">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[url('/demo/flag-crowd.webp')] bg-cover bg-[center_35%]" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[rgb(18_9_5/0.5)]" />
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-16 bg-gradient-to-b from-[var(--color-night)] to-transparent" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-16 bg-gradient-to-t from-[var(--color-night)] to-transparent" />
        <div className="page-narrow py-24 text-center sm:py-32">
          <div className="ornament mx-auto max-w-xs" aria-hidden><span className="text-xl">✦</span></div>
          <blockquote lang="ar" dir="rtl" className="hand mt-6 text-3xl leading-[1.9] text-white drop-shadow-[0_3px_18px_rgb(0_0_0/0.8)] sm:text-[2.6rem] sm:leading-[1.8]">
            <p>{tHome("ar")("quote1").split(" ... ").map((h, i) => <span key={i} className="block">{h}</span>)}</p>
            <p className="mt-4">{tHome("ar")("quote2").split(" ... ").map((h, i) => <span key={i} className="gold-foil block">{h}</span>)}</p>
          </blockquote>
          {locale !== "ar" && (
            <p className="mt-6 text-xl italic text-white/85" style={{ fontFamily: "Cormorant, Georgia, serif" }}>
              {t("quote1")}. {t("quote2")}.
            </p>
          )}
          <figcaption id="quote-by" className="eyebrow mt-8 !text-[#f3dc9a]">{t("quoteBy")}</figcaption>
        </div>
      </figure>

      <section className="page mt-14" aria-labelledby="entry-title">
        <h2 id="entry-title" className="display text-3xl">{t("entryTitle")}</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {entries.map(([href, title, body]) => (
            <li key={href}>
              <Link href={`/${locale}${href}`} className="card card-hover block h-full p-5">
                <span className="mosaic-medallion mb-4 block" aria-hidden />
                <span className="display block text-xl text-flame-2">{title}</span>
                <span className="mt-2 block text-[0.95rem] text-ink-2">{body}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
