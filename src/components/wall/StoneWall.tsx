import Link from "next/link";
import { formatDate, type Locale } from "@/lib/i18n";
import type { WallName } from "@/lib/data";
import { tWall } from "@/lib/messages/wall";

const DAY = 86_400_000;
/** A name added after the founding batch, within this window, shows as freshly carved. */
const FRESH_DAYS = 14;

/** Small deterministic variation so no two neighbouring stones look cut from the same block. */
function grain(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 4;
}

/**
 * Which names are freshly carved. The first batch that founded the wall is the
 * wall itself; only names added afterwards, and recently, get the chisel mark.
 */
export function freshIds(names: WallName[], now = Date.now()): Set<string> {
  if (!names.length) return new Set();
  const founding = Math.min(...names.map((n) => new Date(n.carvedAt).getTime()));
  return new Set(
    names
      .filter((n) => {
        const t = new Date(n.carvedAt).getTime();
        return t - founding > 3_600_000 && now - t < FRESH_DAYS * DAY;
      })
      .map((n) => n.id),
  );
}

type StoneProps = { name: WallName; locale: Locale; fresh?: boolean; size?: "md" | "lg"; anchor?: boolean; href?: string };

/** One carved stone: the name in Kufic, the day and the place beneath it. */
export function Stone({ name, locale, fresh, size = "md", anchor, href }: StoneProps) {
  const t = tWall(locale);
  const place = locale === "ar" ? name.regionAr : name.regionFr || name.regionAr;
  const date = formatDate(name.date, locale);
  return (
    <Link
      href={href ?? `/${locale}/m/${name.id}`}
      id={anchor ? `stone-${name.id}` : undefined}
      className={`stone stone-g${grain(name.id)} ${fresh ? "stone-fresh" : ""} ${size === "lg" ? "stone-lg" : ""}`}
    >
      {/* The inscription is always the Arabic name, as it would be cut in stone in Tunisia. */}
      <span className="carved" lang="ar" dir="rtl" translate="no">{name.nameAr}</span>
      {locale !== "ar" && name.nameFr && <span className="carved-latin" translate="no">{name.nameFr}</span>}
      <span className="carved-small">
        {date && <span>{date}</span>}
        {date && place && <span className="carved-sep">{locale === "ar" ? "، " : ", "}</span>}
        {place && <span>{place}</span>}
      </span>
      {fresh && <span className="stone-new">{t("fresh")}</span>}
    </Link>
  );
}
