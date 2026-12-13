import Link from "next/link";
import { formatDate, fullName, pick, type Locale } from "@/lib/i18n";
import { tRegister } from "@/lib/messages/register";
import { Seal } from "@/components/Seal";

/** The fields a search row actually exposes. The archive never shows the internal id first. */
export type RecordRowData = {
  publicId: string;
  firstNameAr: string;
  lastNameAr: string;
  firstNameFr?: string | null;
  lastNameFr?: string | null;
  deathDate?: string | null;
  deathPlaceAr?: string | null;
  deathPlaceFr?: string | null;
  regionNameAr?: string | null;
  regionNameFr?: string | null;
  regionNameEn?: string | null;
};

/**
 * One readable row of the archive: the name is the heading, the place and date
 * are secondary, and the whole row is one link. No internal id, no badge soup.
 */
export function RecordRow({ m, locale }: { m: RecordRowData; locale: Locale }) {
  const t = tRegister(locale);
  const name = fullName(m, locale);
  const alt = locale === "ar" ? `${m.firstNameFr ?? ""} ${m.lastNameFr ?? ""}`.trim() : `${m.firstNameAr} ${m.lastNameAr}`.trim();
  const place = locale === "ar" ? m.deathPlaceAr : m.deathPlaceFr || m.deathPlaceAr;
  const region = pick({ nameAr: m.regionNameAr ?? "", nameFr: m.regionNameFr ?? "", nameEn: m.regionNameEn ?? "" }, "name", locale);
  const date = formatDate(m.deathDate, locale);

  return (
    <li>
      <Link
        href={`/${locale}/m/${m.publicId}`}
        className="group flex items-start gap-4 py-4 hover:bg-panel-2 sm:items-center sm:gap-6 sm:px-2"
      >
        <Seal id={m.publicId} size={52} className="mt-0.5 shrink-0 text-flame-2 sm:mt-0" />
        <span className="min-w-0 flex-1">
          <span className="display block text-xl leading-snug text-ink sm:text-2xl">{name}</span>
          {alt && alt !== name && (
            <span className="mt-0.5 block truncate text-sm text-mute" lang={locale === "ar" ? "fr" : "ar"} dir="auto">
              {alt}
            </span>
          )}
          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-ink-2">
            {place && <span className="font-semibold">{place}</span>}
            {region && <span>{region}</span>}
            {date && <span className="text-mute">{date}</span>}
          </span>
        </span>
        <span className="hidden shrink-0 self-center text-sm font-semibold text-flame-2 underline decoration-transparent underline-offset-4 group-hover:decoration-current sm:inline">
          {t("rowOpen")}
        </span>
        <span aria-hidden="true" className="mt-1 shrink-0 self-center text-flame-2 sm:hidden">{locale === "ar" ? "‹" : "›"}</span>
      </Link>
    </li>
  );
}
