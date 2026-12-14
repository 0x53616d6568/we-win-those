import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { tWall } from "@/lib/messages/wall";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tWall(locale);
  return { title: t("title"), description: t("lede") };
}

/** The wall of names: the 3D monument (public/wall/monument), shown full-height under the site header. */
export default async function WallPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tWall(locale);

  return (
    <iframe
      src={`/wall/monument/index.html?lang=${locale}`}
      title={t("title")}
      className="wall-monument"
      allow="fullscreen"
    />
  );
}
