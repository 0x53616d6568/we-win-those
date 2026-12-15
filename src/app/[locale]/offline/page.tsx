import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { tPages } from "@/lib/messages/pages";
import { tCommon } from "@/lib/messages/common";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: tPages(locale)("offTitle"), robots: { index: false } };
}

/** Static on purpose: the service worker precaches it and serves it when a page is not available offline. */
export default async function OfflinePage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tPages(locale);
  const tc = tCommon(locale);
  return (
    <div className="page-narrow py-20">
      <h1 className="display display-xl">{t("offTitle")}</h1>
      <p className="lede mt-4">{t("offBody")}</p>
      <h2 className="label mt-8">{t("offAvailable")}</h2>
      <ul className="prose-quiet mt-2 list-disc ps-6 text-base">
        <li>{t("offItem1")}</li>
        <li>{t("offItem2")}</li>
        <li>{t("offItem3")}</li>
      </ul>
      <div className="mt-8 flex flex-wrap gap-3">
        {/* a plain link: reloading the current address is the retry */}
        <a href="" className="btn btn-primary">{t("offRetry")}</a>
        <Link href={`/${locale}/walk`} className="btn btn-ghost">{tc("navWalk")}</Link>
        <Link href={`/${locale}`} className="btn btn-ghost">{tc("navHome")}</Link>
      </div>
    </div>
  );
}
