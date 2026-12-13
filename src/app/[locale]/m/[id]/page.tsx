import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CandleButton } from "@/components/CandleButton";
import { Seal } from "@/components/Seal";
import { PermalinkBlock } from "@/components/record/PermalinkBlock";
import "@/components/record/record.css";
import { Loom } from "@/components/weave/Loom";
import { WovenBand } from "@/components/weave/WovenBand";
import { getLights, getMartyr } from "@/lib/data";
import { threadFor } from "@/lib/weave";
import { ageAt, formatDate, fullName, isLocale, pick, type Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { tRecord } from "@/lib/messages/record";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; id: string }> };

const ID_RE = /^[A-Za-z0-9-]{3,40}$/;

async function siteOrigin(): Promise<string> {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  if (!isLocale(locale) || !ID_RE.test(id)) return {};
  const m = await getMartyr(id);
  if (!m) return {};
  const name = fullName(m, locale);
  const place = locale === "ar" ? m.deathPlaceAr : m.deathPlaceFr || m.deathPlaceAr;
  return {
    title: name,
    description: [name, place, formatDate(m.deathDate, locale)].filter(Boolean).join(" · "),
    alternates: { canonical: `/m/${m.publicId}` },
  };
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 py-3 sm:grid-cols-[13rem_1fr] sm:gap-4">
      <dt className="text-sm text-mute">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}

export default async function RecordPage({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !ID_RE.test(id)) notFound();
  const m = await getMartyr(id);
  if (!m) notFound();

  const t = tRecord(locale);
  const tc = tCommon(locale);
  const name = fullName(m, locale);
  const nameAr = `${m.firstNameAr} ${m.lastNameAr}`.trim();
  const nameFr = `${m.firstNameFr} ${m.lastNameFr}`.trim();
  const otherName = locale === "ar" ? nameFr : nameAr;
  const placeOf = (ar: string, fr: string) => (locale === "ar" ? ar : fr || ar);
  const birthPlace = placeOf(m.birthPlaceAr, m.birthPlaceFr);
  const deathPlace = placeOf(m.deathPlaceAr, m.deathPlaceFr);
  const age = ageAt(m.birthDate, m.deathDate);
  const bio = pick(m, "bio", locale);
  const photos = m.gallery.filter((g) => g.kind === "photo");
  const portrait = m.gallery.find((g) => g.kind === "portrait");
  const documents = m.gallery.filter((g) => g.kind !== "photo" && g.kind !== "portrait");
  const origin = await siteOrigin();
  const permalink = `${origin}/m/${m.publicId}`;
  const thread = threadFor(m.region?.code);
  const lights = await getLights();
  const inWeave = lights.some((l) => l.id === m.publicId);
  const citation = t("citation", { name, url: permalink, date: formatDate(new Date().toISOString(), locale) });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": permalink,
    url: permalink,
    name: nameAr,
    alternateName: nameFr || undefined,
    birthDate: m.birthDate ?? undefined,
    deathDate: m.deathDate ?? undefined,
    birthPlace: m.birthPlaceAr ? { "@type": "Place", name: m.birthPlaceAr } : undefined,
    deathPlace: m.deathPlaceAr
      ? {
          "@type": "Place",
          name: m.deathPlaceAr,
          ...(m.deathLat != null && m.deathLng != null
            ? { geo: { "@type": "GeoCoordinates", latitude: m.deathLat, longitude: m.deathLng } }
            : {}),
        }
      : undefined,
  };

  return (
    <article className="record page-narrow py-10" lang={locale}>
      <script nonce={(await headers()).get("x-nonce") ?? undefined} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav aria-label={t("breadcrumb")} className="no-print flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-mute">
        <Link href={`/${locale}`} className="link">{tc("navHome")}</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/${locale}/martyrs`} className="link">{tc("navRegister")}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="text-ink-2">{name}</span>
      </nav>

      <header className="mt-6 grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start sm:gap-7">
        {portrait ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/media/${portrait.path}`}
            alt={t("photoOf", { name })}
            width={160}
            height={160}
            className="h-40 w-40 shrink-0 rounded-lg border border-line object-cover"
          />
        ) : (
          <Seal id={m.publicId} size={148} className="record-seal shrink-0" />
        )}
        <div className="min-w-0">
          <p className="eyebrow index-mark">
            {t("record")} · <bdi dir="ltr">{m.publicId}</bdi>
          </p>
          <h1 className="display mt-1 text-4xl leading-tight text-ink sm:text-5xl">{name}</h1>
          {otherName && otherName !== name && (
            <p className="mt-1 text-lg text-ink-2" lang={locale === "ar" ? "fr" : "ar"} dir="auto">
              <bdi>{otherName}</bdi>
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-2">
            {deathPlace && <span className="chip">{deathPlace}</span>}
            {m.deathDate && <span className="chip">{formatDate(m.deathDate, locale)}</span>}
            {m.isDemo && <span className="chip chip-flame">{tc("fictional")}</span>}
          </p>
          <WovenBand dye={thread.dye} motif={thread.motif} className="mt-5 max-w-[15rem]" />
        </div>
      </header>

      {m.isDemo && (
        <p role="note" className="mt-6 note note-warn px-4 py-3 text-[0.98rem] leading-relaxed text-ink-2">
          {t("demoNote")}
        </p>
      )}

      <section className="mt-8" aria-labelledby="facts-title">
        <h2 id="facts-title" className="sr-only">{t("facts")}</h2>
        <dl className="divide-y divide-line border-y border-line">
          {(m.birthDate || birthPlace) && (
            <Fact label={t("birth")}>{[formatDate(m.birthDate, locale), birthPlace].filter(Boolean).join(" · ")}</Fact>
          )}
          {(m.deathDate || deathPlace) && (
            <Fact label={t("death")}>{[formatDate(m.deathDate, locale), deathPlace].filter(Boolean).join(" · ")}</Fact>
          )}
          {m.region && (
            <Fact label={t("region")}>
              <Link href={`/${locale}/martyrs?region=${m.region.code}`} className="link">{pick(m.region, "name", locale)}</Link>
            </Fact>
          )}
          {age != null && <Fact label={t("age")}>{t("ageValue", { n: age })}</Fact>}
        </dl>
      </section>

      <section className="mt-12" aria-labelledby="bio-title">
        <h2 id="bio-title" className="display text-2xl text-ink">{t("bio")}</h2>
        {bio ? (
          <div className="prose-quiet mt-4">
            {bio.split(/\n{2,}/).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        ) : (
          <p className="muted mt-4">{t("noBio")}</p>
        )}
      </section>

      {(photos.length > 0 || documents.length > 0) && (
        <section className="mt-12" aria-labelledby="gallery-title">
          <h2 id="gallery-title" className="display text-2xl text-ink">{t("gallery")}</h2>
          {photos.length > 0 && (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((g) => (
                <li key={g.id}>
                  <figure>
                    <a href={`/media/${g.path}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/media/${g.path}`}
                        alt={g.captionAr || t("photoOf", { name })}
                        loading="lazy"
                        className="aspect-square w-full rounded-lg border border-line object-cover"
                      />
                    </a>
                    {g.captionAr && <figcaption className="mt-1 text-sm text-mute" lang="ar" dir="rtl">{g.captionAr}</figcaption>}
                  </figure>
                </li>
              ))}
            </ul>
          )}
          {documents.length > 0 && (
            <ul className="mt-4 grid gap-2">
              {documents.map((g) => (
                <li key={g.id}>
                  <a href={`/media/${g.path}`} className="link" lang={g.captionAr ? "ar" : undefined}>
                    {g.captionAr || t("document")}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="mt-12" aria-labelledby="testimonies-title">
        <h2 id="testimonies-title" className="display text-2xl text-ink">{t("testimonies")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-mute">{t("testimonyNote")}</p>
        {m.testimonies.length === 0 ? (
          <p className="muted mt-4">{t("noTestimonies")}</p>
        ) : (
          <ul className="mt-4 grid gap-4">
            {m.testimonies.map((te) => (
              <li key={te.id} className="card p-5">
                <Testimony te={te} locale={locale} transcriptLabel={t("transcript")} byline={t("by", { name: te.authorName, relation: te.relation })} />
              </li>
            ))}
          </ul>
        )}
        <p className="no-print mt-5">
          <Link href={`/${locale}/testify?m=${m.publicId}`} className="btn btn-ghost">{t("shareTestimony")}</Link>
        </p>
      </section>

      {m.monuments.length > 0 && (
        <section className="mt-12" aria-labelledby="memorials-title">
          <h2 id="memorials-title" className="display text-2xl text-ink">{t("memorials")}</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {m.monuments.map((mo) => (
              <li key={mo.slug}>
                <Link href={`/${locale}/monuments/${mo.slug}`} className="card card-hover flex items-center gap-4 overflow-hidden p-3">
                  {mo.photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mo.photo} alt="" loading="lazy" className="h-16 w-20 shrink-0 rounded-lg object-cover" />
                  )}
                  <span className="display text-lg text-ink">{pick(mo, "name", locale)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {inWeave && (
        <section className="mt-12" aria-labelledby="thread-title">
          <h2 id="thread-title" className="display text-2xl">{t("threadTitle")}</h2>
          <div className="mt-4 grid items-start gap-6 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
            <Link href={`/${locale}/timeline`} className="block rounded-2xl">
              <Loom
                locale={locale}
                stitches={lights.map((l) => ({ id: l.id, date: l.date, region: l.region, glow: l.glow }))}
                highlightId={m.publicId}
                label={t("threadLabel", { name })}
              />
            </Link>
            <p className="text-[1.02rem] leading-loose text-ink-2">
              {t("threadBody", {
                n: lights.length,
                date: formatDate(m.deathDate, locale),
                region: m.region ? pick(m.region, "name", locale) : deathPlace,
              })}
            </p>
          </div>
        </section>
      )}

      <section className="no-print card mt-12 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between" aria-labelledby="candle-title">
        <div>
          <h2 id="candle-title" className="display text-2xl text-ink">{t("candle")}</h2>
          <p className="mt-1 text-ink-2">{t("candleBody")}</p>
        </div>
        <CandleButton publicId={m.publicId} locale={locale} count={m.candleCount} />
      </section>

      <section className="mt-12 border-t border-line pt-8" aria-labelledby="sources-title">
        <h2 id="sources-title" className="display text-2xl text-ink">{t("sourcesTitle")}</h2>
        <p className="mt-2 text-[1rem] leading-relaxed text-ink-2">{t("sourcesBody")}</p>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[0.98rem]">
          <li><Link href={`/${locale}/about#methodology`} className="link">{tc("navMethodology")}</Link></li>
          <li><Link href={`/${locale}/about#sources`} className="link">{tc("navSources")}</Link></li>
          <li><Link href={`/${locale}/contribute`} className="link">{tc("navCorrections")}</Link></li>
        </ul>
        <p className="mt-3 text-[0.95rem] leading-relaxed text-ink-2">{t("correctBody")}</p>
      </section>

      <section className="mt-12" aria-labelledby="permalink-title">
        <h2 id="permalink-title" className="display text-2xl text-ink">{t("permalink")}</h2>
        <p className="mt-2 text-ink-2">{t("permalinkBody")}</p>
        <div className="card mt-4 p-5">
          <PermalinkBlock locale={locale} url={permalink} citation={citation} name={name} />
          {m.recordHash && (
            <details className="mt-5 border-t border-line pt-4">
              <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-flame-2">
                {t("integrityTitle")}
              </summary>
              <div className="mt-2">
                <p className="text-sm text-mute">
                  {t("fingerprint")} :{" "}
                  <code className="break-all font-mono text-ink-2" dir="ltr" title={m.recordHash}>{m.recordHash}</code>
                </p>
                <p className="hint mt-1">{t("fingerprintBody")}</p>
              </div>
            </details>
          )}
        </div>
      </section>
    </article>
  );
}

type TestimonyRow = NonNullable<Awaited<ReturnType<typeof getMartyr>>>["testimonies"][number];

function Testimony({ te, locale, transcriptLabel, byline }: { te: TestimonyRow; locale: Locale; transcriptLabel: string; byline: string }) {
  const src = te.filePath ? `/media/${te.filePath}` : "";
  const mime = te.playbackPath ? "video/mp4" : te.fileMime || "";
  const isAudio = mime.startsWith("audio/");
  const isVideo = mime.startsWith("video/");
  const isImage = mime.startsWith("image/");
  const hasMedia = !!src && (isAudio || isVideo);
  return (
    <figure>
      {te.title && <h3 className="display text-xl text-ink" lang="ar" dir="auto">{te.title}</h3>}
      {src && isAudio && (
        <audio controls preload="none" className="mt-3 w-full" aria-label={te.title || byline}>
          <source src={src} type={mime} />
        </audio>
      )}
      {src && isVideo && (
        <video controls preload="metadata" playsInline className="mt-3 w-full rounded-lg border border-line bg-night-2" aria-label={te.title || byline}>
          <source src={src} type={mime} />
        </video>
      )}
      {src && isImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={te.title || byline} loading="lazy" className="mt-3 max-h-[32rem] w-full rounded-lg border border-line object-contain" />
      )}
      {src && !isAudio && !isVideo && !isImage && (
        <p className="mt-3"><a href={src} className="link">{te.title || byline}</a></p>
      )}
      {te.body && (
        <>
          {hasMedia && <p className="mt-4 text-sm font-semibold text-mute">{transcriptLabel}</p>}
          <blockquote className="prose-quiet mt-2 border-s-2 border-flame/50 ps-4" lang="ar" dir="auto">
            {te.body.split(/\n{2,}/).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </blockquote>
        </>
      )}
      <figcaption className="mt-3 text-sm text-mute" dir="auto">
        {byline} · {formatDate(te.createdAt.toISOString(), locale)}
      </figcaption>
    </figure>
  );
}
