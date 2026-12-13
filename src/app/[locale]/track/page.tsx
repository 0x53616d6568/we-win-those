import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatDate, isLocale } from "@/lib/i18n";
import { tTestify, type TestifyKey } from "@/lib/messages/testify";
import { trackTestimony } from "@/app/actions/testimony";
import { WithdrawForm } from "@/components/family/WithdrawForm";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ code?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = tTestify(locale);
  return { title: t("trackTitle"), description: t("trackLede"), robots: { index: false } };
}

export default async function TrackPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { code } = await searchParams;
  const t = tTestify(locale);
  const res = code ? await trackTestimony(code) : null;

  const steps = ["proposed", "in_review", res?.ok && res.status === "rejected" ? "rejected" : "published"] as const;
  const reached = res?.ok ? (res.status === "proposed" ? 0 : res.status === "in_review" ? 1 : 2) : -1;

  return (
    <div className="page-narrow py-12">
      <header className="fade-up">
        <h1 className="display text-4xl md:text-5xl">{t("trackTitle")}</h1>
        <p className="lede mt-3">{t("trackLede")}</p>
      </header>

      <form method="get" className="mt-8 flex flex-wrap items-end gap-3">
        <div className="field min-w-64 flex-1">
          <label className="label" htmlFor="code">{t("trackingCode")}</label>
          <input id="code" name="code" className="input font-mono uppercase tracking-widest" dir="ltr" required minLength={6} maxLength={16} autoComplete="off" defaultValue={res?.ok ? res.code : ""} aria-describedby="code-e" />
        </div>
        <button type="submit" className="btn btn-primary">{t("trackBtn")}</button>
      </form>
      <p id="code-e" role="alert" className="error mt-2 min-h-6">
        {res && !res.ok ? (res.reason === "rate" ? t("trackRate") : t("trackNotFound")) : ""}
      </p>

      {res?.ok && (
        <section aria-labelledby="st" className="mt-6 grid gap-6">
          <div className="card p-5 md:p-7">
            <h2 id="st" className="display text-2xl">{t("status")}</h2>
            <ol className="mt-5 grid gap-3 sm:grid-cols-3">
              {steps.map((s, i) => {
                const isCurrent = i === reached;
                const isDone = i <= reached;
                const label =
                  s === "published" && res.status === "published" && res.scope !== "public" ? t("st_accepted") : t(`st_${s}` as TestifyKey);
                return (
                  <li
                    key={s}
                    aria-current={isCurrent ? "step" : undefined}
                    className={`rounded-xl border p-4 ${isCurrent ? (s === "rejected" ? "border-danger bg-panel-2" : "border-flame bg-panel-2") : isDone ? "border-gold bg-gold-soft/50" : "border-line text-mute"}`}
                  >
                    <span className="block text-sm text-mute" dir="ltr">{i + 1} / 3</span>
                    <span className={`display block text-xl ${isCurrent ? (s === "rejected" ? "text-danger" : "text-flame-2") : ""}`}>{label}</span>
                    {isCurrent && <span className="block text-sm text-ink-2">{t("stCurrent")}</span>}
                  </li>
                );
              })}
            </ol>
            <dl className="mt-6 grid gap-2 text-ink-2 sm:grid-cols-[11rem_1fr]">
              <dt className="muted">{t("submittedOn")}</dt><dd>{formatDate(res.submittedAt, locale)}</dd>
              <dt className="muted">{t("scope")}</dt><dd>{t(`scope_${res.scope}` as TestifyKey)}</dd>
              {res.reviewNote && (<><dt className="muted">{t("reviewNote")}</dt><dd dir="auto">{res.reviewNote}</dd></>)}
            </dl>
            {res.withdrawnAt && (
              <p className="mt-5 rounded-xl border border-line bg-night-2 p-4 text-ink-2">
                {t("withdrawn", { date: formatDate(res.withdrawnAt, locale) })}
              </p>
            )}
          </div>
          {!res.withdrawnAt && <WithdrawForm locale={locale} code={res.code} />}
        </section>
      )}
    </div>
  );
}
