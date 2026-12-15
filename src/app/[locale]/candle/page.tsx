import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { candles, martyrs } from "@/db/schema";
import { formatDate, formatNumber, fullName, isLocale } from "@/lib/i18n";
import { tCandle } from "@/lib/messages/candle";
import { CandleForm } from "@/components/family/CandleForm";
import { CandleScene } from "@/components/candle/CandleScene";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tCandle(locale);
  return { title: t("title"), description: t("lede") };
}

export default async function CandlePage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tCandle(locale);

  const [[{ total }], wall] = await Promise.all([
    db.select({ total: sql<number>`count(*)::int` }).from(candles).where(ne(candles.status, "rejected")),
    db
      .select({
        id: candles.id, name: candles.name, message: candles.message, createdAt: candles.createdAt,
        publicId: martyrs.publicId, firstNameAr: martyrs.firstNameAr, lastNameAr: martyrs.lastNameAr,
        firstNameFr: martyrs.firstNameFr, lastNameFr: martyrs.lastNameFr,
      })
      .from(candles)
      .leftJoin(martyrs, and(eq(martyrs.id, candles.martyrId), eq(martyrs.status, "published")))
      .where(and(eq(candles.status, "approved"), ne(candles.message, "")))
      .orderBy(desc(candles.createdAt))
      .limit(60),
  ]);

  return (
    <div>
      <header className="page grid gap-10 pt-10 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-14">
        <div>
          <p className="eyebrow">{t("sceneEyebrow")}</p>
          <h1 className="display display-xl mt-2 text-ink">{t("title")}</h1>
          <p className="lede mt-3 max-w-2xl">{t("lede")}</p>
          <p className="mt-4 text-ink-2">{t("total", { n: formatNumber(total, locale) })}</p>
          <p className="hint mt-1">{t("totalNote")}</p>
        </div>
        <CandleScene label={t("sceneAlt")} />
      </header>

      <div className="page-narrow py-8">
        <section className="card p-5 sm:p-6" aria-labelledby="before-title">
          <h2 id="before-title" className="display display-m text-ink">{t("beforeTitle")}</h2>
          <ul className="mt-3 grid list-disc gap-1.5 ps-5 text-[0.98rem] leading-relaxed text-ink-2">
            <li>{t("before1")}</li>
            <li>{t("before2")}</li>
            <li>{t("before3")}</li>
            <li>{t("before4")}</li>
          </ul>
        </section>

        <div className="mt-6">
          <CandleForm locale={locale} total={total} />
        </div>

        <section aria-labelledby="wall" className="mt-14">
          <h2 id="wall" className="display display-l text-ink">{t("wallTitle")}</h2>
          <p className="hint mt-1">{t("moderated")}</p>
          {wall.length === 0 ? (
            <p className="muted mt-6">{t("wallEmpty")}</p>
          ) : (
            <ul className="mt-6 grid gap-4">
              {wall.map((c) => (
                <li key={c.id} className="card p-5">
                  <blockquote className="prose-quiet" dir="auto">{c.message}</blockquote>
                  <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-mute">
                    <span className="text-ink-2" dir="auto">{c.name || t("visitor")}</span>
                    <span>{formatDate(c.createdAt.toISOString(), locale)}</span>
                    {c.publicId ? (
                      <Link href={`/${locale}/m/${c.publicId}`} className="link">
                        {t("wallFor", { name: fullName({ firstNameAr: c.firstNameAr!, lastNameAr: c.lastNameAr!, firstNameFr: c.firstNameFr, lastNameFr: c.lastNameFr }, locale) })}
                      </Link>
                    ) : (
                      <span>{t("wallForAll")}</span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
