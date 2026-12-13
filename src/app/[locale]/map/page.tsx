import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AtlasMap } from "@/components/map/AtlasMap";
import { getLights, listMonuments, listRegions } from "@/lib/data";
import { isLocale, pick } from "@/lib/i18n";
import { tMap } from "@/lib/messages/map";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: tMap(locale)("title"), description: tMap(locale)("lede") } : {};
}

export default async function MapPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tMap(locale);
  const [lights, monuments, regions] = await Promise.all([getLights(), listMonuments(), listRegions()]);
  return (
    <div className="page py-10">
      <header className="max-w-2xl">
        <h1 className="display text-4xl text-ink sm:text-5xl">{t("title")}</h1>
        <p className="lede mt-3">{t("lede")}</p>
      </header>
      <div className="mt-8">
        <AtlasMap
          locale={locale}
          lights={lights}
          monuments={monuments.map((m) => ({
            slug: m.slug, name: pick(m, "name", locale), lat: m.lat, lng: m.lng, region: m.regionCode, martyrCount: m.martyrCount,
          }))}
          regions={regions
            .map((r) => ({ code: r.code, name: pick(r, "name", locale) }))
            .sort((a, b) => a.name.localeCompare(b.name, locale))}
        />
      </div>
    </div>
  );
}
