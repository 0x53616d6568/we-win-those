import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NameCombobox } from "@/components/search/NameCombobox";
import { RecordRow } from "@/components/record/RecordRow";
import { listRegions, searchMartyrs, type SearchParams } from "@/lib/data";
import { formatNumber, isLocale, pick, REV_END, REV_START } from "@/lib/i18n";
import { tRegister } from "@/lib/messages/register";

export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const SORTS = ["relevance", "name", "date", "date_desc"] as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: tRegister(locale)("title") } : {};
}

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Query>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tRegister(locale);
  const sp = await searchParams;

  const q = one(sp.q).trim().slice(0, 80);
  const region = one(sp.region);
  const from = one(sp.from);
  const to = one(sp.to);
  const place = one(sp.place).trim().slice(0, 60);
  const sortRaw = one(sp.sort);
  const sort = (SORTS as readonly string[]).includes(sortRaw) ? (sortRaw as SearchParams["sort"]) : undefined;
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);

  const [regions, result] = await Promise.all([
    listRegions(),
    searchMartyrs({ q, region: region || undefined, from: from || undefined, to: to || undefined, place, sort, page, pageSize: 15 }),
  ]);
  const sortedRegions = [...regions].sort((a, b) => pick(a, "name", locale).localeCompare(pick(b, "name", locale), locale));
  const advanced = !!(region || from || to || place || sort);
  const filtered = !!(q || advanced);

  const hrefFor = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (region) u.set("region", region);
    if (from) u.set("from", from);
    if (to) u.set("to", to);
    if (place) u.set("place", place);
    if (sort) u.set("sort", sort);
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return `/${locale}/martyrs${s ? `?${s}` : ""}`;
  };

  // compact page list: 1 … 4 5 [6] 7 8 … 12
  const pagesList: (number | "gap")[] = [];
  for (let p = 1; p <= result.pages; p++) {
    if (p === 1 || p === result.pages || Math.abs(p - result.page) <= 2) pagesList.push(p);
    else if (pagesList[pagesList.length - 1] !== "gap") pagesList.push("gap");
  }

  return (
    <div className="page py-10">
      <header className="max-w-2xl">
        <h1 className="display text-4xl text-ink sm:text-5xl">{t("title")}</h1>
        <p className="lede mt-3">{t("lede")}</p>
      </header>

      <form method="get" action={`/${locale}/martyrs`} role="search" aria-label={t("title")} className="mt-8">
        <div className="card p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <div className="field">
              <label className="label text-lg" htmlFor="q">{t("name")}</label>
              <NameCombobox locale={locale} defaultValue={q} />
              <p id="q-hint" className="hint">{t("nameHint")}</p>
            </div>
            <div className="flex gap-2 sm:pt-[2.35rem]">
              <button type="submit" className="btn btn-primary flex-1 sm:min-w-32">{t("submit")}</button>
              {filtered && <Link href={`/${locale}/martyrs`} className="btn btn-ghost">{t("reset")}</Link>}
            </div>
          </div>

          <details open={advanced} className="mt-5 border-t border-line pt-4">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-[1rem] font-semibold text-flame-2">
              <span aria-hidden="true" className="text-[0.8rem]">＋</span>
              {t("advLabel")}
            </summary>
            <p className="hint mt-1">{t("advHint")}</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              <div className="field">
                <label className="label" htmlFor="region">{t("region")}</label>
                <select id="region" name="region" className="input" defaultValue={region}>
                  <option value="">{t("allRegions")}</option>
                  {sortedRegions.map((r) => (
                    <option key={r.code} value={r.code}>{pick(r, "name", locale)}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="place">{t("place")}</label>
                <input id="place" name="place" className="input" defaultValue={place} placeholder={t("placePh")} maxLength={60} />
              </div>
              <div className="field">
                <label className="label" htmlFor="sort">{t("sort")}</label>
                <select id="sort" name="sort" className="input" defaultValue={sort ?? ""}>
                  <option value="">{t("sortRelevance")}</option>
                  <option value="name">{t("sortName")}</option>
                  <option value="date">{t("sortDate")}</option>
                  <option value="date_desc">{t("sortDateDesc")}</option>
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="from">{t("from")}</label>
                <input id="from" name="from" type="date" className="input" defaultValue={from} min={REV_START} max={REV_END} />
              </div>
              <div className="field">
                <label className="label" htmlFor="to">{t("to")}</label>
                <input id="to" name="to" type="date" className="input" defaultValue={to} min={REV_START} max={REV_END} />
              </div>
              <div className="flex items-end">
                <button type="submit" className="btn btn-ghost w-full">{t("apply")}</button>
              </div>
            </div>
          </details>
        </div>
      </form>

      <section className="mt-10" aria-labelledby="results-title">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
          <h2 id="results-title" className="display text-2xl text-ink">{t("results")}</h2>
          <p className="text-ink-2" role="status">{t("count", { n: formatNumber(result.total, locale) })}</p>
        </div>

        {result.rows.length === 0 ? (
          <div className="card mt-6 p-8 text-center">
            <p className="display text-2xl text-ink">{t("noneTitle")}</p>
            <p className="lede mx-auto mt-2 max-w-xl">{t("noneBody")}</p>
            <Link href={`/${locale}/martyrs`} className="btn btn-ghost mt-6">{t("reset")}</Link>
          </div>
        ) : (
          <ol aria-label={t("listLabel")} className="divide-y divide-line">
            {result.rows.map((m) => (
              <RecordRow key={m.publicId} m={m} locale={locale} />
            ))}
          </ol>
        )}

        {result.pages > 1 && (
          <nav aria-label={t("pagination")} className="mt-8 flex flex-col items-center gap-3">
            <p className="text-sm text-mute">{t("pageOf", { n: formatNumber(result.page, locale), total: formatNumber(result.pages, locale) })}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {result.page > 1 ? (
                <Link href={hrefFor(result.page - 1)} rel="prev" className="btn btn-ghost min-h-11 px-4">{t("prev")}</Link>
              ) : (
                <span aria-hidden="true" className="btn btn-ghost min-h-11 px-4 opacity-40">{t("prev")}</span>
              )}
              {pagesList.map((p, i) =>
                p === "gap" ? (
                  <span key={`g${i}`} className="px-1 text-mute" aria-hidden="true">…</span>
                ) : (
                  <Link
                    key={p}
                    href={hrefFor(p)}
                    aria-label={t("page", { n: p })}
                    aria-current={p === result.page ? "page" : undefined}
                    className={`btn min-h-11 min-w-11 px-3 ${p === result.page ? "btn-primary" : "btn-ghost"}`}
                  >
                    {formatNumber(p, locale)}
                  </Link>
                ),
              )}
              {result.page < result.pages ? (
                <Link href={hrefFor(result.page + 1)} rel="next" className="btn btn-ghost min-h-11 px-4">{t("next")}</Link>
              ) : (
                <span aria-hidden="true" className="btn btn-ghost min-h-11 px-4 opacity-40">{t("next")}</span>
              )}
            </div>
          </nav>
        )}
      </section>
    </div>
  );
}
