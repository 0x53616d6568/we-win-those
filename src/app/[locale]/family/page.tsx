import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Families use the mobile app only. The page stays so that older links explain where to go. */
export default async function FamilyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = (ar: string, fr: string, en: string) => locale === "ar" ? ar : locale === "fr" ? fr : en;
  return <section className="mx-auto max-w-xl space-y-5 p-6 text-lg">
    <h1 className="text-3xl font-bold">{t("مساحة العائلات", "Espace familles", "Family space")}</h1>
    <p>{t("مساحة العائلات متاحة في تطبيق أثر على الهاتف فقط.",
      "L’espace familles est disponible uniquement dans l’application mobile Athar.",
      "The family space is available only in the Athar mobile app.")}</p>
    <p>{t("افتح التطبيق، ثم «مساحة العائلات»، لتفعيل حسابك أو الانضمام إلى عائلتك أو استرجاع حسابك.",
      "Ouvrez l’application, puis « Espace familles », pour activer votre compte, rejoindre votre famille ou récupérer votre compte.",
      "Open the app, then “Family space”, to activate your account, join your family or recover your account.")}</p>
    <Link className="inline-flex min-h-11 items-center underline" href={`/${locale}`}>
      {t("العودة إلى الموقع", "Retour au site", "Back to the site")}
    </Link>
  </section>;
}
