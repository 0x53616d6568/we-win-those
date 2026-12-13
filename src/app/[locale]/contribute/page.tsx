import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { tPages } from "@/lib/messages/pages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tPages(locale);
  return { title: t("conTitle"), description: t("conLede") };
}

export const dynamic = "force-dynamic"; // reads CONTACT_EMAIL at request time

export default async function ContributePage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tPages(locale);
  const email = process.env.CONTACT_EMAIL ?? "contact@example.tn";
  const ways: { title: string; body: string; cta: string; href: string; external?: boolean }[] = [
    { title: t("con1Title"), body: t("con1Body"), cta: t("con1Cta"), href: `/${locale}/testify` },
    { title: t("con2Title"), body: t("con2Body"), cta: t("con2Cta"), href: `/${locale}/candle` },
    { title: t("con3Title"), body: t("con3Body"), cta: t("con3Cta"), href: `mailto:${email}?subject=${encodeURIComponent(t("con3Subject"))}`, external: true },
    { title: t("con4Title"), body: t("con4Body"), cta: t("con4Cta"), href: `/${locale}/martyrs` },
    { title: t("con5Title"), body: t("con5Body"), cta: t("con5Cta"), href: `/${locale}/walk` },
  ];
  return (
    <div className="page-narrow py-12">
      <header className="fade-up">
        <h1 className="display text-4xl md:text-5xl">{t("conTitle")}</h1>
        <p className="lede mt-3">{t("conLede")}</p>
      </header>
      <ol className="mt-8 grid gap-4">
        {ways.map((w, i) => (
          <li key={w.title} className="card flex gap-4 p-5 md:p-6">
            <span aria-hidden className="display flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold bg-gold-soft text-lg text-gold-ink">{i + 1}</span>
            <div>
              <h2 className="display text-2xl">{w.title}</h2>
              <p className="prose-quiet mt-1 text-base">{w.body}</p>
              <p className="mt-3">
                {w.external ? <a href={w.href} className="link">{w.cta}</a> : <Link href={w.href} className="link">{w.cta}</Link>}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-8 rounded-xl border border-line bg-night-2 p-5 text-ink">{t("conNoDonation")}</p>
    </div>
  );
}
