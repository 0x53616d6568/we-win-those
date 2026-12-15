"use client";
import { useActionState } from "react";
import type { Locale } from "@/lib/i18n";
import { familySecurity } from "./actions";

export function FamilySecurityForm({ locale }: { locale: Locale }) {
  const [state, action, pending] = useActionState(familySecurity, {});
  const t = (ar: string, fr: string, en: string) => ({ ar, fr, en })[locale];
  return <details className="space-y-3">
    <summary>{t("حماية الحساب", "Sécurité du compte", "Account security")}</summary>
    {state.status === "enabled" ? <p role="status">{t("تفعّل التحقق بخطوتين.", "Double authentification activée.", "Two-factor authentication enabled.")}</p> :
      <form action={action} className="grid gap-3">
        <input type="hidden" name="intent" value={state.secret ? "confirm" : "setup"}/>
        {state.secret ? <>
          <p>{t("انسخ المفتاح إلى تطبيق المصادقة.", "Copiez la clé dans votre application d’authentification.", "Copy the key into your authenticator.")}</p>
          <code dir="ltr">{state.secret}</code>
          <p>{t("احفظ رموز الاسترداد في مكان آمن. يستخدم كل رمز مرة واحدة.", "Conservez les codes de secours. Chaque code sert une fois.", "Keep the recovery codes somewhere safe. Each code works once.")}</p>
          <ul dir="ltr">{state.recovery?.map(code => <li key={code}><code>{code}</code></li>)}</ul>
          <label>{t("رمز التطبيق", "Code de l’application", "Authenticator code")} <input name="code" className="border p-2" dir="ltr" pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" required/></label>
        </> : <label>{t("كلمة المرور", "Mot de passe", "Password")} <input name="password" type="password" className="border p-2" autoComplete="current-password" required/></label>}
        <button className="rounded bg-red-900 p-3 text-white" disabled={pending}>{state.secret ? t("تأكيد", "Confirmer", "Confirm") : t("إعداد التحقق بخطوتين", "Configurer la double authentification", "Set up two-factor authentication")}</button>
      </form>}
    {state.status === "failed" && <p role="alert">{t("تعذّر الإعداد. تحقّق من البيانات.", "Vérifiez vos informations.", "Check your details and try again.")}</p>}
  </details>;
}
