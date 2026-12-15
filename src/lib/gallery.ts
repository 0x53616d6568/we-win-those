import "server-only";
import { and, asc, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { martyrs, media, monuments, testimonies } from "@/db/schema";
import { fullName, pick, type Locale } from "./i18n";

export type GalleryType = "photo" | "video" | "audio" | "document";

export type GalleryItem = {
  key: string;
  type: GalleryType;
  src: string;
  /** Caption as written by the foundation or the family (never machine-translated). */
  caption: string;
  /** Companion text of an audio / video testimony (transcript), empty otherwise. */
  text: string;
  /** "memorial" when the item is the photo of a memorial, "record" otherwise. */
  owner: "record" | "memorial";
  ownerName: string;
  href: string;
  date: string | null;
  isDemo: boolean;
};

const mediaUrl = (rel: string) => `/media/${rel}`;

/** Memorial photos are stored as "/demo/…" or "/media/…" URLs; anything else is not displayed. */
const safeMemorialPhoto = (p: string) => (/^\/(demo|media)\/[\w\-/.]+$/.test(p) && !p.includes("..") ? p : "");

/**
 * Every publicly visible photo, video, audio recording and document, in one list:
 * - gallery items (photos, PDF documents) of published records;
 * - files of testimonies that are published, with public consent that has not been withdrawn,
 *   linked to a published record;
 * - photos of published memorials.
 * The same conditions as the /media route and the record pages: nothing here is more public than there.
 */
export async function getGalleryItems(locale: Locale): Promise<GalleryItem[]> {
  const published = eq(martyrs.status, "published");
  const [recordMedia, testimonyFiles, memorials] = await Promise.all([
    db
      .select({
        id: media.id, kind: media.kind, path: media.path, captionAr: media.captionAr, captionFr: media.captionFr, captionEn: media.captionEn,
        publicId: martyrs.publicId, firstNameAr: martyrs.firstNameAr, lastNameAr: martyrs.lastNameAr,
        firstNameFr: martyrs.firstNameFr, lastNameFr: martyrs.lastNameFr, deathDate: martyrs.deathDate, isDemo: martyrs.isDemo,
      })
      .from(media)
      .innerJoin(martyrs, eq(martyrs.id, media.martyrId))
      .where(published)
      .orderBy(asc(martyrs.deathDate), asc(martyrs.id), asc(media.sort), asc(media.id)),
    db
      .select({
        id: testimonies.id, kind: testimonies.kind, filePath: testimonies.filePath, title: testimonies.title, body: testimonies.body,
        createdAt: testimonies.createdAt, isDemo: testimonies.isDemo,
        publicId: martyrs.publicId, firstNameAr: martyrs.firstNameAr, lastNameAr: martyrs.lastNameAr,
        firstNameFr: martyrs.firstNameFr, lastNameFr: martyrs.lastNameFr,
      })
      .from(testimonies)
      .innerJoin(martyrs, eq(martyrs.id, testimonies.martyrId))
      .where(and(
        eq(testimonies.status, "published"), eq(testimonies.consentScope, "public"), isNull(testimonies.consentWithdrawnAt),
        inArray(testimonies.kind, ["photo", "video", "audio"]), ne(testimonies.filePath, ""), published,
      ))
      .orderBy(desc(testimonies.createdAt)),
    db
      .select({
        id: monuments.id, slug: monuments.slug, photo: monuments.photo, nameAr: monuments.nameAr, nameFr: monuments.nameFr,
        nameEn: monuments.nameEn, updatedAt: monuments.updatedAt, isDemo: monuments.isDemo,
      })
      .from(monuments)
      .where(and(eq(monuments.status, "published"), ne(monuments.photo, "")))
      .orderBy(asc(monuments.nameAr)),
  ]);

  const items: GalleryItem[] = [];
  for (const r of recordMedia) {
    items.push({
      key: `m${r.id}`,
      type: r.kind === "document" ? "document" : "photo",
      src: mediaUrl(r.path),
      caption: pick(r, "caption", locale),
      text: "",
      owner: "record",
      ownerName: fullName(r, locale),
      href: `/${locale}/m/${r.publicId}`,
      date: r.deathDate,
      isDemo: r.isDemo,
    });
  }
  for (const t of testimonyFiles) {
    items.push({
      key: `t${t.id}`,
      type: t.kind as GalleryType,
      src: mediaUrl(t.filePath),
      caption: t.title,
      text: t.kind === "photo" ? "" : t.body,
      owner: "record",
      ownerName: fullName(t, locale),
      href: `/${locale}/m/${t.publicId}`,
      date: t.createdAt.toISOString().slice(0, 10),
      isDemo: t.isDemo,
    });
  }
  for (const mo of memorials) {
    const src = safeMemorialPhoto(mo.photo);
    if (!src) continue;
    const name = pick(mo, "name", locale);
    items.push({
      key: `mo${mo.id}`,
      type: "photo",
      src,
      caption: name,
      text: "",
      owner: "memorial",
      ownerName: name,
      href: `/${locale}/monuments/${mo.slug}`,
      date: null,
      isDemo: mo.isDemo,
    });
  }
  return items;
}
