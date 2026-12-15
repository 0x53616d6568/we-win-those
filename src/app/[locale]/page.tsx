import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { NightMap } from "@/components/home/NightMap";
import { NameCombobox } from "@/components/search/NameCombobox";
import { getLights, getTotals, listEvents } from "@/lib/data";
import { formatNumber, isLocale, pick } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { tHome } from "@/lib/messages/home";
import { tWall } from "@/lib/messages/wall";

export const dynamic = "force-dynamic";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tHome(locale);
  // The epigraph is the poem itself: the Arabic is the artefact and stays Arabic
  // on every locale, with the translation set beneath it.
  const tAr = tHome("ar");
  const tc = tCommon(locale);
  const tw = tWall(locale);
  const [lights, events, counts] = await Promise.all([getLights(), listEvents(), getTotals()]);

  const paths: { href: string; title: string; body: string }[] = [
    { href: "/martyrs", title: t("pathSearchTitle"), body: t("pathSearchBody") },
    { href: "/map", title: t("pathMapTitle"), body: t("pathMapBody") },
    { href: "/timeline", title: t("pathJourneyTitle"), body: t("pathJourneyBody") },
  ];

  const totals: [number, string][] = [
    [counts.martyrs, t("totMartyrs")],
    [counts.monuments, t("totMonuments")],
    [counts.testimonies, t("totTestimonies")],
    [counts.candles, t("totCandles")],
  ];

  const holdings: [string, string][] = [
    [t("archiveRecord"), t("archiveRecordBody")],
    [t("archiveMemorial"), t("archiveMemorialBody")],
    [t("archiveTestimony"), t("archiveTestimonyBody")],
    [t("archiveCandle"), t("archiveCandleBody")],
  ];

  return (
    <>
      {/* 1 — mission, then one obvious action */}
      <section aria-labelledby="home-title">
        <div className="page grid gap-10 py-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-14 lg:py-16">
          <div>
            <p className="eyebrow">{t("kicker")}</p>
            <h1 id="home-title" className="display display-xl mt-3 text-ink">
              <span className="block">{t("line1")}</span>
              <span className="mt-1 block text-flame-2">{t("line2")}</span>
            </h1>
            <p className="lede mt-5 max-w-2xl">{t("mission")}</p>

            <form action={`/${locale}/martyrs`} method="get" role="search" aria-labelledby="home-search" className="mt-7 border-y border-line py-5">
              <label id="home-search" htmlFor="q" className="label text-lg">{t("searchLabel")}</label>
              <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                <div>
                  <NameCombobox locale={locale} defaultValue="" />
                  <p id="q-hint" className="hint mt-1">{t("searchHint")}</p>
                </div>
                <button type="submit" className="btn btn-primary w-full sm:w-auto sm:min-w-36">
                  {t("searchBtn")}
                </button>
              </div>
            </form>

            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={`/${locale}/map`} className="btn btn-ghost">{t("mapCta")}</Link>
              <Link href={`/${locale}/timeline`} className="btn btn-ghost">{t("journeyCta")}</Link>
            </div>
          </div>

          {/* 2 — the register's own index card, quietly visible */}
          <aside className="card self-start p-6 sm:p-7" aria-label={t("archiveIndex")}>
            <p className="index-mark text-sm text-mute">{t("archiveIndex")}</p>
            <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-6">
              {totals.map(([n, label]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="mt-1 text-sm leading-snug text-mute">{label}</dt>
                  <dd className="display index-mark text-4xl text-ink">{formatNumber(n, locale)}</dd>
                </div>
              ))}
            </dl>
            <p className="hint mt-5">{t("archiveNote")}</p>
            <Link href={`/${locale}/about#methodology`} className="link mt-3 inline-block text-sm font-semibold">
              {t("trustMethodology")}
            </Link>
          </aside>
        </div>
      </section>

      {/* 3 — three understandable ways to explore */}
      <section className="page mt-14" aria-labelledby="paths-title">
        <h2 id="paths-title" className="display display-l">{t("pathsTitle")}</h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {paths.map((p) => (
            <li key={p.href}>
              <Link href={`/${locale}${p.href}`} className="group card card-hover flex h-full flex-col p-5 sm:p-6">
                <span className="display display-m block text-ink">{p.title}</span>
                <span className="mt-2 block text-[1rem] leading-relaxed text-ink-2">{p.body}</span>
                <span className="mt-auto pt-4 text-sm font-semibold text-flame-2 underline decoration-transparent underline-offset-4 group-hover:decoration-current">
                  {t("openPath")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 4 — the 29-day journey, now a chapter rather than the front door */}
      <section className="page mt-20" aria-labelledby="journey-title">
        <div className="max-w-3xl">
          <h2 id="journey-title" className="display display-l">{t("journeyTitle")}</h2>
          <p className="lede mt-2">{t("journeyLede")}</p>
          <p className="mt-3">
            <Link href={`/${locale}/timeline`} className="link font-semibold">{t("journeyCta")}</Link>
          </p>
        </div>
        <div className="mt-6">
          <NightMap
            locale={locale}
            lights={lights}
            events={events.map((e) => ({ date: e.date, title: pick(e, "title", locale) }))}
            wall={
              <section className="card flex flex-col items-start gap-4 p-5 sm:p-6" aria-labelledby="wall-entry">
                <div>
                  <h3 id="wall-entry" className="display display-m text-ink">{tw("title")}</h3>
                  <p className="mt-1 text-[0.98rem] leading-relaxed text-ink-2">{tw("enterLede")}</p>
                </div>
                <Link href={`/${locale}/wall`} className="btn btn-primary">{tw("enter")}</Link>
              </section>
            }
          />
        </div>
      </section>

      {/* 5 — what the archive actually contains, without flattening everything into one counter */}
      <section className="page mt-20" aria-labelledby="archive-title">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          <div>
            <h2 id="archive-title" className="display display-l">{t("archiveTitle")}</h2>
            <p className="lede mt-3">{t("archiveLede")}</p>
            <p className="mt-4">
              <Link href={`/${locale}/martyrs`} className="btn btn-primary">{t("searchBtn")}</Link>
            </p>
          </div>
          <dl className="divide-y divide-line border-y border-line">
            {holdings.map(([title, body]) => (
              <div key={title} className="grid gap-1 py-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6">
                <dt className="font-semibold text-ink">{title}</dt>
                <dd className="text-[0.98rem] leading-relaxed text-ink-2">{body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 6 — the epigraph, set over the crowd */}
      <figure className="echebbi" aria-labelledby="quote-by">
        <Image src="/demo/flag-crowd.webp" alt="" fill sizes="100vw" className="echebbi-photo" />
        <div className="echebbi-veil" aria-hidden="true" />
        <div className="page-narrow relative py-16 text-center sm:py-24">
          <blockquote lang="ar" dir="rtl" className="hand text-[1.75rem] leading-[2] sm:text-4xl sm:leading-[1.9]">
            <p>{tAr("quote1").split(" ... ").map((half, i) => <span key={i} className="block">{half}</span>)}</p>
            <p className="mt-3">{tAr("quote2").split(" ... ").map((half, i) => <span key={i} className="block">{half}</span>)}</p>
          </blockquote>
          {locale !== "ar" && (
            <p className="echebbi-latin mt-4 text-lg italic" style={{ fontFamily: "Cormorant, Georgia, serif" }}>
              {t("quote1")}. {t("quote2")}.
            </p>
          )}
          <figcaption id="quote-by" className="eyebrow mt-5">{t("quoteBy")}</figcaption>
          <p className="echebbi-note mt-2">{t("quoteImageNote")}</p>
        </div>
      </figure>

      {/* 7 — participation, stated calmly */}
      <section className="page" aria-labelledby="participate-title">
        <h2 id="participate-title" className="sr-only">{tc("footerParticipate")}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card flex flex-col p-6 sm:p-7">
            <h3 className="display display-m text-ink">{t("candleTitle")}</h3>
            <p className="mt-2 text-[1rem] leading-relaxed text-ink-2">{t("candleBody")}</p>
            <p className="mt-auto pt-5">
              <Link href={`/${locale}/candle`} className="btn btn-ghost">{t("candleCta")}</Link>
            </p>
          </div>
          <div className="card flex flex-col p-6 sm:p-7">
            <h3 className="display display-m text-ink">{t("testimonyTitle")}</h3>
            <p className="mt-2 text-[1rem] leading-relaxed text-ink-2">{t("testimonyBody")}</p>
            <p className="mt-auto pt-5">
              <Link href={`/${locale}/testify`} className="btn btn-ghost">{t("testimonyCta")}</Link>
            </p>
          </div>
        </div>
      </section>

      {/* 8 — institutional trust */}
      <section className="page mt-20 border-t border-line pt-10" aria-labelledby="trust-title">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start lg:gap-14">
          <div className="max-w-2xl">
            <h2 id="trust-title" className="display display-m">{t("trustTitle")}</h2>
            <p className="mt-2 text-[1rem] leading-relaxed text-ink-2">{t("trustBody")}</p>
          </div>
          <ul className="grid gap-2 text-[0.98rem]">
            <li><Link href={`/${locale}/about#methodology`} className="link">{t("trustMethodology")}</Link></li>
            <li><Link href={`/${locale}/about#sources`} className="link">{t("trustSources")}</Link></li>
            <li><Link href={`/${locale}/about#corrections`} className="link">{t("trustCorrections")}</Link></li>
          </ul>
        </div>
      </section>
    </>
  );
}
