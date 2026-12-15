import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getStats, listEvents, listRegions } from "@/lib/data";
import { formatDate, formatNumber, isLocale, pick, REV_END, REV_START } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { tTimeline } from "@/lib/messages/timeline";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: tTimeline(locale)("title"), description: tTimeline(locale)("lede") } : {};
}

const DAY_MS = 86_400_000;

export default async function TimelinePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tTimeline(locale);
  const tc = tCommon(locale);
  const [events, stats, regions] = await Promise.all([listEvents(), getStats(), listRegions()]);

  const t0 = Date.parse(`${REV_START}T00:00:00Z`);
  const nDays = Math.round((Date.parse(`${REV_END}T00:00:00Z`) - t0) / DAY_MS) + 1;
  const counts = new Map(stats.byDay.map((d) => [d.day as string, d.n]));
  const days = Array.from({ length: nDays }, (_, i) => {
    const iso = new Date(t0 + i * DAY_MS).toISOString().slice(0, 10);
    return { i, iso, n: counts.get(iso) ?? 0, events: events.filter((e) => e.date === iso) };
  });
  const max = Math.max(1, ...days.map((d) => d.n));
  const total = days.reduce((s, d) => s + d.n, 0);
  const after = stats.byDay.filter((d) => d.day! > REV_END).reduce((sum, d) => sum + d.n, 0); // later deaths, outside the 29 days
  const regionById = new Map(regions.map((r) => [r.id, r]));
  const anyDemo = events.some((e) => e.isDemo);
  const short = (iso: string) => formatDate(iso, locale, { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <div className="page-narrow py-12">
      <header>
        <p className="eyebrow">{t("kicker")}</p>
        <h1 className="display mt-1 text-4xl text-ink sm:text-5xl">{t("title")}</h1>
        <p className="lede mt-3">{t("lede")}</p>
        {anyDemo && (
          <p role="note" className="mt-4 note note-warn px-4 py-2 text-sm leading-relaxed text-ink-2">
            <span className="chip chip-flame me-2">{tc("fictional")}</span>
            {t("demoNote")}
          </p>
        )}
      </header>

      {/* the shape of the 29 days at a glance */}
      <section className="card mt-10 p-5" aria-labelledby="shape-title">
        <h2 id="shape-title" className="eyebrow">{t("shape")}</h2>
        <ol className="mt-4 flex h-32 items-end gap-[3px]" dir="ltr">
          {days.map((d) => (
            <li key={d.iso} className="flex h-full flex-1 flex-col justify-end">
              <a
                href={`#d-${d.iso}`}
                title={t("dayCount", { date: formatDate(d.iso, locale), n: d.n })}
                className="block rounded-t-sm bg-flame/85 hover:bg-flame-2"
                style={{ height: d.n ? `${Math.max(6, (d.n / max) * 100)}%` : "2px", opacity: d.n ? 1 : 0.25 }}
              >
                <span className="sr-only">{t("dayCount", { date: formatDate(d.iso, locale), n: d.n })}</span>
              </a>
            </li>
          ))}
        </ol>
        <div className="mt-2 flex justify-between text-xs text-mute" dir="ltr" aria-hidden="true">
          <span>{short(REV_START)}</span>
          <span>{short(REV_END)}</span>
        </div>
        <p className="mt-3 text-sm text-ink-2">{t("total", { n: formatNumber(total, locale) })}</p>
        {after > 0 && (
          <p className="mt-1 text-sm">
            <Link href={`/${locale}/martyrs?from=2011-01-15`} className="link">{t("after", { n: formatNumber(after, locale) })}</Link>
          </p>
        )}
      </section>

      <ol className="relative mt-12 border-s border-line ps-6 sm:ps-8">
        {days
          .filter((d) => d.n > 0 || d.events.length > 0)
          .map((d) => (
            <li key={d.iso} id={`d-${d.iso}`} className="relative scroll-mt-24 pb-10 last:pb-0">
              <span
                aria-hidden="true"
                className="absolute top-2 -ms-[calc(1.5rem+5px)] h-2.5 w-2.5 rounded-full bg-flame sm:-ms-[calc(2rem+5px)]"
                style={{ insetInlineStart: 0 }}
              />
              <p className="eyebrow">{t("dayN", { n: d.i + 1 })}</p>
              <h2 className="display text-2xl">
                <time dateTime={d.iso}>{formatDate(d.iso, locale)}</time>
              </h2>

              {d.events.map((e) => {
                const region = e.regionId ? regionById.get(e.regionId) : undefined;
                const body = pick(e, "body", locale);
                return (
                  <div key={e.id} className="mt-2">
                    <p className="text-lg text-ink">{pick(e, "title", locale)}</p>
                    {body && <p className="mt-1 text-ink-2">{body}</p>}
                    {region && (
                      <p className="mt-1">
                        <Link href={`/${locale}/martyrs?region=${region.code}`} className="link text-sm">
                          {t("seeRegion", { region: pick(region, "name", locale) })}
                        </Link>
                      </p>
                    )}
                  </div>
                );
              })}

              {d.n > 0 && (
                <div className="mt-3">
                  <p className="text-ink-2">{d.n === 1 ? t("fellOne") : t("fell", { n: formatNumber(d.n, locale) })}</p>
                  <div className="mt-1.5 h-1.5 max-w-sm overflow-hidden rounded-full bg-night-2" aria-hidden="true">
                    <div className="h-full rounded-full bg-flame" style={{ width: `${(d.n / max) * 100}%` }} />
                  </div>
                  <p className="mt-2">
                    <Link href={`/${locale}/martyrs?from=${d.iso}&to=${d.iso}`} className="link text-sm">{t("seeDay")}</Link>
                  </p>
                </div>
              )}
            </li>
          ))}
      </ol>
    </div>
  );
}
