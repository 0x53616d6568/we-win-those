import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NameSlab } from "@/components/wall/NameSlab";
import { getWall } from "@/lib/data";
import { formatNumber, isLocale } from "@/lib/i18n";
import { tWall } from "@/lib/messages/wall";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tWall(locale);
  return { title: t("title"), description: t("lede") };
}

/** The wall of names: a Tunisian memorial in its garden, every name engraved on the wings under the day it fell. */
export default async function WallPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tWall(locale);
  const names = await getWall();

  return (
    <div className="wall-stage">
      <NameSlab names={names} locale={locale} />
      <div className="page memorial-caption">
        <p className="lede">{t("lede")}</p>
        <p className="mt-2 text-[0.95rem]">
          <span className="index-mark font-semibold text-flame-2">{t("count", { n: formatNumber(names.length, locale) })}</span>
          <span className="text-mute"> · {t("hint")}</span>
        </p>
      </div>
    </div>
  );
}

