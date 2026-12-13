import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate, isLocale, pick } from "@/lib/i18n";
import { ask, type AskAnswer } from "@/lib/ask";
import { clientIp } from "@/lib/auth";
import { hashIp } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate";
import { tAsk } from "@/lib/messages/ask";
import { MartyrCard } from "@/components/MartyrCard";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tAsk(locale);
  return { title: t("title"), description: t("lede") };
}

export default async function AskPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tAsk(locale);
  const q = ((await searchParams).q ?? "").trim().slice(0, 200);

  let answer: AskAnswer | null = null;
  let limited = false;
  if (q.length >= 2) {
    if (await rateLimit(`ask:${hashIp(await clientIp())}`, 30, 60)) answer = await ask(q);
    else limited = true;
  }

  const f = answer?.filters;
  const chips: [string, string][] = [];
  if (f) {
    if (f.monuments) chips.push([t("fMonuments"), ""]);
    if (f.regionLabel) chips.push([t("fRegion"), pick(f.regionLabel, "name", locale)]);
    if (f.place) chips.push([t("fPlace"), locale === "ar" ? f.place.ar || f.place.fr : f.place.fr || f.place.ar]);
    if (f.month) chips.push([t("fMonth"), formatDate(`${f.month}-01`, locale, { month: "long", year: "numeric", timeZone: "UTC" })]);
    else if (f.from && f.from === f.to) chips.push([t("fDate"), formatDate(f.from, locale)]);
    else if (f.from && f.to) { chips.push([t("fFrom"), formatDate(f.from, locale)]); chips.push([t("fTo"), formatDate(f.to, locale)]); }
    if (f.ageMax != null) chips.push([t("fAgeMax"), String(f.ageMax)]);
    if (f.ageMin != null) chips.push([t("fAgeMin"), String(f.ageMin)]);
    if (f.ageExact != null) chips.push([t("fAge"), String(f.ageExact)]);
    if (f.name) chips.push([t("fName"), f.name]);
  }
  const examples = [t("ex1"), t("ex2"), t("ex3"), t("ex4")];
  const shown = answer ? (answer.filters.monuments ? answer.monuments.length : answer.martyrs.length) : 0;

  return (
    <div className="page-narrow py-12">
      <header>
        <h1 className="display text-4xl text-ink md:text-5xl">{t("title")}</h1>
        <p className="lede mt-3">{t("lede")}</p>
        <p className="mt-4 border-s-4 border-line bg-panel-2 px-4 py-3 text-sm leading-relaxed text-ink-2">{t("statement")}</p>
      </header>

      <form method="get" role="search" className="mt-8 grid gap-3">
        <div className="field">
          <label className="label" htmlFor="q">{t("label")}</label>
          <input id="q" name="q" type="search" className="input text-lg" defaultValue={q} placeholder={t("placeholder")} maxLength={200} dir="auto" autoComplete="off" />
        </div>
        <div><button type="submit" className="btn btn-primary">{t("submit")}</button></div>
      </form>

      <section className="mt-8" aria-live="polite">
        {limited && <p className="error" role="alert">{t("rate")}</p>}

        {answer && answer.understood && (
          <>
            <h2 className="label">{t("understood")}</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {chips.map(([k, v], i) => (
                <li key={i} className="chip chip-flame"><span className="text-mute">{k}</span>{v && <span dir="auto">{v}</span>}</li>
              ))}
            </ul>
            <p className="display mt-6 text-2xl">
              {answer.total === 0
                ? t("nothing")
                : answer.filters.monuments ? t("foundMonuments", { n: answer.total }) : t("found", { n: answer.total })}
            </p>
            {answer.total > shown && shown > 0 && <p className="hint">{t("showing", { n: shown })}</p>}

            {answer.martyrs.length > 0 && (
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {answer.martyrs.map((m) => <li key={m.publicId}><MartyrCard m={m} locale={locale} /></li>)}
              </ul>
            )}
            {answer.monuments.length > 0 && (
              <ul className="mt-5 grid gap-3">
                {answer.monuments.map((m) => (
                  <li key={m.id}>
                    <Link href={`/${locale}/monuments/${m.slug}`} className="card card-hover flex items-center gap-4 p-3">
                      {m.photo && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.photo} alt="" loading="lazy" width={160} height={120} className="aspect-[4/3] w-28 shrink-0 rounded-[2px] border border-line object-cover" />
                      )}
                      <span className="min-w-0">
                        <span className="display block text-xl">{pick(m, "name", locale)}</span>
                        <span className="block text-sm text-ink-2">
                          {pick({ nameAr: m.regionNameAr, nameFr: m.regionNameFr, nameEn: m.regionNameEn }, "name", locale)} · {t("monumentMartyrs", { n: m.martyrCount })}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {answer && !answer.understood && <p className="display text-2xl">{t("notUnderstood")}</p>}

        {(!answer || answer.total === 0) && !limited && (
          <div className="mt-8">
            <h2 className="label">{t("examples")}</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {examples.map((ex) => (
                <li key={ex}><Link href={`/${locale}/ask?q=${encodeURIComponent(ex)}`} className="chip hover:border-flame hover:text-flame-2">{ex}</Link></li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
