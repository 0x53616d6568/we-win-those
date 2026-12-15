import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate, formatNumber, isLocale, pick, REV_END, REV_START } from "@/lib/i18n";
import { getStats, K_ANON } from "@/lib/data";
import { tStats } from "@/lib/messages/stats";
import { BarList, ColumnChart } from "@/components/stats/Charts";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tStats(locale);
  return { title: t("title"), description: t("lede") };
}

export default async function StatsPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tStats(locale);
  const s = await getStats();

  const totals: [string, number][] = [
    [t("totMartyrs"), s.totals.martyrs], [t("totMonuments"), s.totals.monuments],
    [t("totTestimonies"), s.totals.testimonies], [t("totCandles"), s.totals.candles],
  ];

  const regions = s.byRegion.filter((r) => r.n > 0).map((r) => ({ label: pick(r, "name", locale), value: r.n }));

  // every day of the window, including the days with no record
  const byDay = new Map(s.byDay.map((d) => [d.day, d.n]));
  const days: { label: string; tick: string; value: number }[] = [];
  for (let d = new Date(`${REV_START}T12:00:00Z`); d <= new Date(`${REV_END}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    days.push({
      label: formatDate(iso, locale),
      tick: formatDate(iso, locale, { day: "numeric", month: "short", timeZone: "UTC" }),
      value: byDay.get(iso) ?? 0,
    });
  }
  const peak = days.reduce((a, b) => (b.value > a.value ? b : a), days[0]);

  const after = s.byDay.filter((d) => d.day! > REV_END).reduce((sum, d) => sum + d.n, 0); // later deaths, outside the 29 days

  const ages = s.ageBands.map((a) => ({ label: t("years", { band: a.band }), value: a.n, note: t("masked") }));
  const head = (first: string): [string, string] => [first, t("colCount")];

  return (
    <div className="page py-12">
      <header className="max-w-2xl">
        <h1 className="display text-4xl text-ink md:text-5xl">{t("title")}</h1>
        <p className="lede mt-3">{t("lede")}</p>
      </header>

      <dl className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {totals.map(([label, n]) => (
          <div key={label} className="card p-5">
            <dt className="text-sm text-ink-2">{label}</dt>
            <dd className="display mt-1 text-4xl text-flame-2 tabular-nums">{formatNumber(n, locale)}</dd>
          </div>
        ))}
      </dl>

      {s.totals.martyrs === 0 ? (
        <p className="card mt-8 p-8 text-center text-ink-2">{t("noData")}</p>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="lg:col-span-2">
            <ColumnChart
              id="by-day" title={t("byDay")} head={head(t("colDay"))} rows={days} tableLabel={t("showTable")}
              note={[peak.value > 0 && t("peak", { date: peak.label, n: peak.value }), after > 0 && t("after", { n: after })].filter(Boolean).join(" · ") || undefined}
            />
          </div>
          <BarList id="by-region" title={t("byRegion")} head={head(t("colRegion"))} rows={regions} tableLabel={t("showTable")} />
          <div className="grid content-start gap-3">
            <BarList id="by-age" title={t("byAge")} head={head(t("colAge"))} rows={ages} tableLabel={t("showTable")} />
            <p className="hint px-1">{t("kAnon", { k: K_ANON })}</p>
          </div>
        </div>
      )}

      <p className="mt-10"><Link href={`/${locale}/developers`} className="link">{t("openData")}</Link></p>
    </div>
  );
}
