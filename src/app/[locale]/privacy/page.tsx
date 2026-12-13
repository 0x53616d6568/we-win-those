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
  return { title: t("prTitle"), description: t("prLede") };
}

export const dynamic = "force-dynamic"; // reads the controller contact at request time

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tPages(locale);
  const email = process.env.DPO_EMAIL ?? process.env.CONTACT_EMAIL ?? "contact@example.tn";
  const sections: { id: string; title: string; body: string; extra?: React.ReactNode }[] = [
    { id: "collect", title: t("pr1Title"), body: t("pr1Body") },
    { id: "never", title: t("pr2Title"), body: t("pr2Body") },
    {
      id: "consent", title: t("pr3Title"), body: t("pr3Body"),
      extra: (
        <ul className="mt-2 list-disc ps-6">
          <li>{t("pr3a")}</li>
          <li>{t("pr3b")}</li>
          <li>{t("pr3c")}</li>
        </ul>
      ),
    },
    { id: "withdraw", title: t("pr4Title"), body: t("pr4Body"), extra: <p className="mt-2"><Link href={`/${locale}/track`} className="link">{t("pr4Cta")}</Link></p> },
    { id: "retention", title: t("pr5Title"), body: t("pr5Body") },
    { id: "security", title: t("pr6Title"), body: t("pr6Body") },
    { id: "law", title: t("pr7Title"), body: t("pr7Body") },
    { id: "controller", title: t("pr8Title"), body: t("pr8Body"), extra: <p className="mt-2" dir="ltr"><a href={`mailto:${email}`} className="link">{email}</a></p> },
  ];
  return (
    <article className="page-narrow py-12">
      <header>
        <h1 className="display text-4xl text-ink md:text-5xl">{t("prTitle")}</h1>
        <p className="lede mt-3">{t("prLede")}</p>
        <p role="note" className="mt-4 border-s-4 border-danger bg-[color-mix(in_srgb,var(--color-danger)_7%,var(--color-panel))] px-4 py-3 text-sm leading-relaxed text-ink-2">{t("prDraft")}</p>
      </header>
      {sections.map((s) => (
        <section key={s.id} aria-labelledby={s.id} className="mt-10">
          <h2 id={s.id} className="display text-2xl text-flame-2">{s.title}</h2>
          <div className="prose-quiet mt-2 text-base">
            <p>{s.body}</p>
            {s.extra}
          </div>
        </section>
      ))}
    </article>
  );
}
