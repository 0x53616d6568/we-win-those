import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, pick } from "@/lib/i18n";
import { listMonuments, listRegions } from "@/lib/data";
import { tMonuments } from "@/lib/messages/monuments";
import { tCommon } from "@/lib/messages/common";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ region?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tMonuments(locale);
  return { title: t("title"), description: t("lede") };
}

export default async function MonumentsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { region } = await searchParams;
  const t = tMonuments(locale);
  const tc = tCommon(locale);
  const [all, regions] = await Promise.all([listMonuments(), listRegions()]);
  const used = new Set(all.map((m) => m.regionCode));
  const rows = region ? all.filter((m) => m.regionCode === region) : all;

  return (
    <div className="page py-12">
      <header className="max-w-2xl">
        <p className="eyebrow">{tc("site")}</p>
        <h1 className="display mt-1 text-4xl text-ink md:text-5xl">{t("title")}</h1>
        <p className="lede mt-3">{t("lede")}</p>
      </header>

      <form method="get" className="mt-8 flex flex-wrap items-end gap-3">
        <div className="field min-w-56">
          <label className="label" htmlFor="region">{t("filterRegion")}</label>
          <select id="region" name="region" defaultValue={region ?? ""} className="input">
            <option value="">{tc("all")}</option>
            {regions.filter((r) => used.has(r.code)).map((r) => (
              <option key={r.code} value={r.code}>{pick(r, "name", locale)}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-ghost">{t("filterApply")}</button>
        <p className="muted ms-auto text-sm" aria-live="polite">{t("count", { n: rows.length })}</p>
      </form>

      {rows.length === 0 ? (
        <p className="card mt-8 p-8 text-center text-ink-2">{t("none")}</p>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((m) => {
            const name = pick(m, "name", locale);
            return (
              <li key={m.id}>
                <Link href={`/${locale}/monuments/${m.slug}`} className="card card-hover block overflow-hidden">
                  {m.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.photo} alt="" loading="lazy" width={700} height={525} className="aspect-[4/3] w-full object-cover opacity-90" />
                  ) : (
                    <div className="aspect-[4/3] w-full bg-night-2" aria-hidden />
                  )}
                  <div className="p-4">
                    <h2 className="display text-xl text-ink">{name}</h2>
                    <p className="mt-1 flex flex-wrap gap-2 text-sm">
                      <span className="chip">{pick({ nameAr: m.regionNameAr, nameFr: m.regionNameFr, nameEn: m.regionNameEn }, "name", locale)}</span>
                      <span className="chip chip-flame">{t("martyrCount", { n: m.martyrCount })}</span>
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
