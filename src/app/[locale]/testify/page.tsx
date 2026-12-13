import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { martyrs } from "@/db/schema";
import { formatDate, fullName, isLocale } from "@/lib/i18n";
import { tTestify } from "@/lib/messages/testify";
import { TestifyForm } from "@/components/family/TestifyForm";
import type { PickedMartyr } from "@/components/family/MartyrPicker";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ m?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tTestify(locale);
  return { title: t("title"), description: t("lede") };
}

export default async function TestifyPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { m } = await searchParams;
  const t = tTestify(locale);

  let initial: PickedMartyr | null = null;
  if (m && /^[A-Za-z0-9-]{1,32}$/.test(m)) {
    const [row] = await db.select().from(martyrs).where(and(eq(martyrs.publicId, m), eq(martyrs.status, "published"))).limit(1);
    if (row) {
      const place = locale === "ar" ? row.deathPlaceAr : row.deathPlaceFr || row.deathPlaceAr;
      initial = { publicId: row.publicId, label: fullName(row, locale), sub: [place, formatDate(row.deathDate, locale)].filter(Boolean).join(" · ") };
    }
  }

  return (
    <div className="page-narrow py-10">
      <header className="no-print">
        <h1 className="display text-4xl text-ink md:text-5xl">{t("title")}</h1>
        <p className="lede mt-3">{t("lede")}</p>
      </header>

      <section className="card mt-6 p-5 sm:p-6" aria-labelledby="before-title">
        <h2 id="before-title" className="display text-2xl text-ink">{t("beforeTitle")}</h2>
        <ul className="mt-3 grid list-disc gap-1.5 ps-5 text-[0.98rem] leading-relaxed text-ink-2">
          <li>{t("beforePublic")}</li>
          <li>{t("beforeReview")}</li>
          <li>{t("beforeMatch")}</li>
          <li>{t("beforeWithdraw")}</li>
        </ul>
      </section>

      <div className="mt-6">
        <TestifyForm locale={locale} initial={initial} />
      </div>
    </div>
  );
}
