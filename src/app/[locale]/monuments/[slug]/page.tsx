import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, pick } from "@/lib/i18n";
import { getMonument } from "@/lib/data";
import { tMonuments } from "@/lib/messages/monuments";
import { tCommon } from "@/lib/messages/common";
import { MartyrCard } from "@/components/MartyrCard";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<{ src?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const mo = await getMonument({ slug });
  if (!mo) return {};
  return { title: pick(mo, "name", locale), description: pick(mo, "story", locale).slice(0, 160) };
}

/** Also the QR landing page: names first, big type, nothing heavy above the fold. */
export default async function MonumentPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const mo = await getMonument({ slug });
  if (!mo) notFound();
  const { src } = await searchParams;
  const t = tMonuments(locale);
  const tc = tCommon(locale);
  const name = pick(mo, "name", locale);
  const story = pick(mo, "story", locale);
  const osm = `https://www.openstreetmap.org/directions?to=${mo.lat.toFixed(5)}%2C${mo.lng.toFixed(5)}#map=16/${mo.lat.toFixed(5)}/${mo.lng.toFixed(5)}`;

  return (
    <article className="page-narrow py-8 md:py-12">
      <header>
        <p className="eyebrow">{src === "qr" ? t("youAreHere") : t("eyebrow")}</p>
        <h1 className="display mt-1 text-4xl leading-snug text-ink md:text-5xl">{name}</h1>
        <p className="mt-3 flex flex-wrap gap-2">
          {mo.region && <span className="chip">{pick(mo.region, "name", locale)}</span>}
          <span className="chip chip-flame">{t("martyrCount", { n: mo.martyrs.length })}</span>
          {mo.isDemo && <span className="chip">{tc("fictional")}</span>}
        </p>
      </header>

      <section aria-labelledby="names" className="mt-8">
        <h2 id="names" className="display text-2xl text-flame-2">{t("namesTitle")}</h2>
        {mo.martyrs.length === 0 ? (
          <p className="muted mt-3">{t("noNames")}</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {mo.martyrs.map((m) => (
              <li key={m.publicId}><MartyrCard m={m} locale={locale} /></li>
            ))}
          </ul>
        )}
      </section>

      {mo.photo && (
        <figure className="mt-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mo.photo} alt={t("photoAlt", { name })} loading="lazy" width={1400} height={1050} className="w-full rounded-lg border border-line object-cover" />
          {mo.isDemo && <figcaption className="hint mt-2">{t("demoPhoto")}</figcaption>}
        </figure>
      )}

      {story && (
        <section aria-labelledby="story" className="mt-10">
          <h2 id="story" className="display text-2xl text-flame-2">{t("storyTitle")}</h2>
          <div className="prose-quiet mt-3">
            {story.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </section>
      )}

      <section aria-labelledby="where" className="card mt-10 p-5">
        <h2 id="where" className="display text-xl">{t("whereTitle")}</h2>
        <dl className="mt-3 grid gap-2 text-ink-2">
          {pick(mo, "address", locale) && (
            <div className="flex flex-wrap gap-2"><dt className="muted">{t("address")}</dt><dd dir="auto">{pick(mo, "address", locale)}</dd></div>
          )}
          <div className="flex flex-wrap gap-2">
            <dt className="muted">{t("coords")}</dt>
            <dd dir="ltr">{mo.lat.toFixed(5)}, {mo.lng.toFixed(5)}</dd>
          </div>
        </dl>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href={osm} target="_blank" rel="noopener noreferrer" className="btn btn-primary">{t("directions")}</a>
          <Link href={`/${locale}/walk?from=${mo.slug}`} className="btn btn-ghost">{t("startWalk")}</Link>
        </div>
      </section>

      <p className="mt-8"><Link href={`/${locale}/monuments`} className="link">{t("allMonuments")}</Link></p>
    </article>
  );
}
