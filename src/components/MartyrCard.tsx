import Link from "next/link";
import { ageAt, formatDate, fullName, type Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { Seal } from "./Seal";

export type MartyrCardData = {
  publicId: string;
  firstNameAr: string; lastNameAr: string; firstNameFr?: string | null; lastNameFr?: string | null;
  birthDate?: string | null; deathDate?: string | null;
  deathPlaceAr?: string | null; deathPlaceFr?: string | null;
};

/** The one card used everywhere a martyr is listed (search, monument, ask, map). */
export function MartyrCard({ m, locale }: { m: MartyrCardData; locale: Locale }) {
  const t = tCommon(locale);
  const age = ageAt(m.birthDate, m.deathDate);
  const place = locale === "ar" ? m.deathPlaceAr : m.deathPlaceFr || m.deathPlaceAr;
  return (
    <Link href={`/${locale}/m/${m.publicId}`} className="card card-hover flex items-center gap-4 p-4">
      <Seal id={m.publicId} size={64} className="shrink-0 text-flame" />
      <span className="min-w-0">
        <span className="display display-s block truncate text-ink">{fullName(m, locale)}</span>
        <span className="mt-0.5 block text-sm text-ink-2">
          {[place, formatDate(m.deathDate, locale)].filter(Boolean).join(" · ")}
        </span>
        {age != null && <span className="block text-sm text-mute">{t("age", { n: age })}</span>}
      </span>
    </Link>
  );
}
