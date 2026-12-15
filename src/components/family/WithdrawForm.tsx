"use client";
import { useActionState, useId } from "react";
import type { Locale } from "@/lib/i18n";
import { tTestify } from "@/lib/messages/testify";
import { withdrawConsent, type WithdrawState } from "@/app/actions/testimony";

export function WithdrawForm({ locale, code }: { locale: Locale; code: string }) {
  const t = tTestify(locale);
  const uid = useId();
  const [state, action, pending] = useActionState<WithdrawState, FormData>(withdrawConsent, { done: false, error: "" });

  if (state.done) return <p role="status" className="card border-ok p-4 text-ok">{t("withdrawOk")}</p>;

  return (
    <details className="card p-5">
      <summary className="display display-s cursor-pointer">{t("withdrawTitle")}</summary>
      <p className="prose-quiet mt-3 text-base">{t("withdrawBody")}</p>
      <form action={action} className="mt-4 grid gap-4">
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="locale" value={locale} />
        <div className="field">
          <label className="label" htmlFor={`${uid}-c`}>{t("contact")}</label>
          <input id={`${uid}-c`} name="contact" className="input" dir="ltr" required minLength={5} maxLength={160} autoComplete="off" aria-describedby={`${uid}-e`} />
        </div>
        <p id={`${uid}-e`} role="alert" className="error min-h-6">
          {state.error === "bad" ? t("withdrawBad") : state.error === "rate" ? t("trackRate") : ""}
        </p>
        <div><button type="submit" className="btn btn-ghost" disabled={pending}>{t("withdrawBtn")}</button></div>
      </form>
    </details>
  );
}
