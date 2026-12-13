import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { candles, martyrs } from "@/db/schema";
import { formatDate, formatNumber, fullName, isLocale } from "@/lib/i18n";
import { tCandle } from "@/lib/messages/candle";
import { CandleForm } from "@/components/family/CandleForm";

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
      {/* the photograph stays dark: white text over a scrim */}
      <header className="relative isolate overflow-hidden bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/demo/flag-wall.webp" alt={t("photoAlt")} width={1400} height={1050} className="absolute inset-0 -z-10 h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/45 to-black/30" aria-hidden />
        <div className="page fade-up py-20 text-white md:py-28">
          <h1 className="display text-4xl md:text-6xl">{t("title")}</h1>
          <p className="mt-3 max-w-2xl text-lg text-white/90">{t("lede")}</p>
          <p className="mt-6 text-xl text-gold-soft">{t("total", { n: formatNumber(total, locale) })}</p>
        </div>
      </header>

      <div className="page-narrow py-10">
        <CandleForm locale={locale} total={total} />

        <section aria-labelledby="wall" className="mt-14">
          <h2 id="wall" className="display text-3xl">{t("wallTitle")}</h2>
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
