import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GalleryClient, type GalleryCardItem, type GalleryFilter } from "@/components/gallery/GalleryClient";
import { getGalleryItems } from "@/lib/gallery";
import { formatDate, isLocale } from "@/lib/i18n";
import { tGallery } from "@/lib/messages/gallery";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ type?: string | string[] }> };

const FILTERS: GalleryFilter[] = ["all", "photo", "video", "audio", "document", "memorial"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tGallery(locale);
  return { title: t("title"), description: t("lede") };
}

export default async function GalleryPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const raw = (await searchParams).type;
  const initial = FILTERS.find((f) => f === (Array.isArray(raw) ? raw[0] : raw)) ?? "all";
  const t = tGallery(locale);

  const rows = await getGalleryItems(locale);
  // recordings first (the rarest and most personal), then the records' pieces, then the memorials
  const rank = (i: (typeof rows)[number]) => (i.type === "video" || i.type === "audio" ? 0 : i.owner === "memorial" ? 2 : 1);
  const items: GalleryCardItem[] = rows
    .map((i, n) => ({ i, n }))
    .sort((a, b) => rank(a.i) - rank(b.i) || a.n - b.n)
    .map(({ i }) => ({
      ...i,
      dateLabel: i.date ? formatDate(i.date, locale) : "",
      caption: i.caption || (i.owner === "memorial" ? i.ownerName : ""),
    }));

  return (
    <div className="page py-12">
      <header className="fade-up max-w-3xl">
        <div className="flex items-center gap-3">
          <span className="mosaic-medallion" aria-hidden />
          <p className="eyebrow">{t("eyebrow")}</p>
        </div>
        <h1 className="display mt-3 text-4xl md:text-5xl">
          <span className="gold-foil">{t("title")}</span>
        </h1>
        <p className="lede mt-3">{t("lede")}</p>
      </header>
      <div className="ornament mt-8" aria-hidden>
        <span className="text-sm">◆</span>
      </div>

      <GalleryClient locale={locale} items={items} initial={initial} />

      <p className="muted mt-12 max-w-2xl text-sm">
        {t("consentNote")}{" "}
        <Link href={`/${locale}/track`} className="link">{t("track")}</Link>
      </p>
    </div>
  );
}
