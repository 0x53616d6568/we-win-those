import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, pick } from "@/lib/i18n";
import { listMonuments, listRegions } from "@/lib/data";
import { tWalk } from "@/lib/messages/walk";
import { WalkClient, type WalkStop } from "@/components/field/WalkClient";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ from?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tWalk(locale);
  return { title: t("title"), description: t("lede") };
}

/** The memorial list is rendered into the page: the visitor's position is only ever used in the browser. */
export default async function WalkPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { from } = await searchParams;
  const t = tWalk(locale);
  const [mons, regs] = await Promise.all([listMonuments(), listRegions()]);
  const stops: WalkStop[] = mons.map((m) => ({
    slug: m.slug, name: pick(m, "name", locale),
    region: pick({ nameAr: m.regionNameAr, nameFr: m.regionNameFr, nameEn: m.regionNameEn }, "name", locale),
    regionCode: m.regionCode ?? "", lat: m.lat, lng: m.lng, photo: m.photo, martyrCount: m.martyrCount,
  }));
  const used = new Set(stops.map((s) => s.regionCode));
  const regions = regs.filter((r) => used.has(r.code)).map((r) => ({ code: r.code, name: pick(r, "name", locale), lat: r.lat, lng: r.lng }));

  return (
    <div className="page-narrow py-12">
      <header className="fade-up">
        <h1 className="display text-4xl md:text-5xl">{t("title")}</h1>
        <p className="lede mt-3">{t("lede")}</p>
      </header>
      <div className="mt-8">
        <WalkClient locale={locale} stops={stops} regions={regions} fromSlug={from} />
      </div>
    </div>
  );
}
