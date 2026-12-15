import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lte, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { candles, events, martyrs, media, monumentMartyrs, monuments, regions, testimonies } from "@/db/schema";
import { nameKey, normalizeArabic, normalizeLatin } from "./names";

const published = eq(martyrs.status, "published");

export const listRegions = () => db.select().from(regions).orderBy(asc(regions.nameFr));

/* ------------------------------------------------------------------ search */

export type SearchParams = {
  q?: string;
  region?: string; // region code
  from?: string; // ISO date
  to?: string;
  place?: string;
  sort?: "relevance" | "name" | "date" | "date_desc";
  page?: number;
  pageSize?: number;
};

const isoDate = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);

/** Similarity of a free-text query against the stored name keys (0..1). */
function scoreExpr(q: string): SQL<number> {
  const key = nameKey(q);
  const compact = key.replace(/\s+/g, "");
  const norm = /[؀-ۿ]/.test(q) ? normalizeArabic(q) : normalizeLatin(q);
  const like = `%${norm.replace(/[%_\\]/g, "")}%`;
  const short = key.replace(/[^a-z0-9 ]/g, "");
  const keyLike = `%${key.replace(/[%_\\]/g, "")}%`;
  // a one-consonant key ("zzzz" → z) carries no signal: only the literal text may match
  if (compact.length < 2) {
    return sql<number>`(case when ${norm.length >= 2} and ${martyrs.searchText} like ${like} then 1.0 else 0 end)::float`;
  }
  return sql<number>`greatest(
    case when ${norm} <> '' and ${martyrs.searchText} like ${like} then 1.0 else 0 end,
    case when ${compact.length >= 3} and ${martyrs.searchKey} like ${keyLike} then 0.9
         when ${compact.length === 2} and ${martyrs.searchKey} ~ ${`(^| )${short}( |$)`} then 0.9
         when ${compact.length === 2} and ${martyrs.searchKey} ~ ${`(^| )${short}`} then 0.5
         else 0 end,
    similarity(${martyrs.searchKey}, ${key}),
    similarity(${martyrs.searchKeyCompact}, ${compact}),
    word_similarity(${key}, ${martyrs.searchKey}) * 0.95
  )::float`;
}

const SCORE_MIN = 0.42;
/** Once a name really matches, loosely similar ones are noise: they only help when nothing better exists. */
const SCORE_SURE = 0.9, SCORE_MIN_WHEN_SURE = 0.65;

function filters(p: SearchParams): SQL[] {
  const w: SQL[] = [published];
  const from = isoDate(p.from), to = isoDate(p.to);
  if (from) w.push(gte(martyrs.deathDate, from));
  if (to) w.push(lte(martyrs.deathDate, to));
  if (p.region) w.push(sql`${martyrs.regionId} = (select id from regions where code = ${p.region})`);
  if (p.place?.trim()) {
    const ar = `%${normalizeArabic(p.place)}%`;
    const la = `%${normalizeLatin(p.place)}%`;
    // normalise the stored Arabic the same way (hamza / ta marbuta) before comparing
    w.push(sql`(
      (${normalizeArabic(p.place)} <> '' and translate(${martyrs.deathPlaceAr}, 'أإآةى', 'اااهي') like ${ar})
      or (${normalizeLatin(p.place)} <> '' and lower(${martyrs.deathPlaceFr}) like ${la})
    )`);
  }
  return w;
}

export async function searchMartyrs(p: SearchParams) {
  const pageSize = Math.min(Math.max(p.pageSize ?? 12, 1), 100);
  const page = Math.max(p.page ?? 1, 1);
  const q = (p.q ?? "").trim().slice(0, 80);
  const w = filters(p);
  const score = q ? scoreExpr(q) : sql<number>`0::float`;
  if (q) {
    const [{ best }] = await db.select({ best: sql<number>`coalesce(max(${score}), 0)::float` }).from(martyrs).where(and(...w));
    w.push(sql`${score} >= ${best >= SCORE_SURE ? SCORE_MIN_WHEN_SURE : SCORE_MIN}`);
  }

  const order =
    p.sort === "name" ? [asc(martyrs.lastNameAr), asc(martyrs.firstNameAr)]
    : p.sort === "date" ? [asc(martyrs.deathDate), asc(martyrs.id)]
    : p.sort === "date_desc" ? [desc(martyrs.deathDate), asc(martyrs.id)]
    : q ? [desc(score), asc(martyrs.id)]
    : [asc(martyrs.deathDate), asc(martyrs.id)];

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: martyrs.id, publicId: martyrs.publicId,
        firstNameAr: martyrs.firstNameAr, lastNameAr: martyrs.lastNameAr,
        firstNameFr: martyrs.firstNameFr, lastNameFr: martyrs.lastNameFr,
        birthDate: martyrs.birthDate, deathDate: martyrs.deathDate,
        deathPlaceAr: martyrs.deathPlaceAr, deathPlaceFr: martyrs.deathPlaceFr,
        regionCode: regions.code, regionNameAr: regions.nameAr, regionNameFr: regions.nameFr, regionNameEn: regions.nameEn,
        score,
      })
      .from(martyrs)
      .leftJoin(regions, eq(regions.id, martyrs.regionId))
      .where(and(...w))
      .orderBy(...order)
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: sql<number>`count(*)::int` }).from(martyrs).where(and(...w)),
  ]);
  return { rows, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export type SearchRow = Awaited<ReturnType<typeof searchMartyrs>>["rows"][number];

export async function suggest(q: string) {
  q = q.trim().slice(0, 60);
  if (q.length < 2) return [];
  const { rows } = await searchMartyrs({ q, pageSize: 6 });
  return rows;
}

/* ------------------------------------------------------------- map / lights */

/** One light per published martyr: everything the night map and the timeline need. */
export async function getLights() {
  const since = new Date(Date.now() - 86_400_000);
  const recent = db.select({
    record: candles.martyrId,
    n: sql<number>`count(*)::int`.as("recent_count"),
  }).from(candles)
    .where(sql`${candles.createdAt} > ${since} and ${candles.status} <> 'rejected'`)
    .groupBy(candles.martyrId).as("recent");
  return db
    .select({
      id: martyrs.publicId,
      nameAr: sql<string>`${martyrs.firstNameAr} || ' ' || ${martyrs.lastNameAr}`,
      nameFr: sql<string>`trim(${martyrs.firstNameFr} || ' ' || ${martyrs.lastNameFr})`,
      lat: martyrs.deathLat, lng: martyrs.deathLng,
      date: martyrs.deathDate,
      placeAr: martyrs.deathPlaceAr, placeFr: martyrs.deathPlaceFr,
      region: regions.code,
      glow: sql<number>`coalesce(${recent.n}, 0)`,
    })
    .from(martyrs)
    .leftJoin(recent, eq(recent.record, martyrs.id))
    .leftJoin(regions, eq(regions.id, martyrs.regionId))
    .where(and(published, sql`${martyrs.deathLat} is not null`))
    .orderBy(asc(martyrs.deathDate), asc(martyrs.id));
}
export type Light = Awaited<ReturnType<typeof getLights>>[number];

/* ------------------------------------------------------------------ the wall */

/**
 * Every published name, as carved on the wall of names: in the order they fell,
 * so the wall reads like the 29 days. `carvedAt` is when the record entered the
 * archive, which is what makes a newly added name appear freshly carved.
 */
export async function getWall() {
  return db
    .select({
      id: martyrs.publicId,
      nameAr: sql<string>`${martyrs.firstNameAr} || ' ' || ${martyrs.lastNameAr}`,
      nameFr: sql<string>`trim(${martyrs.firstNameFr} || ' ' || ${martyrs.lastNameFr})`,
      date: martyrs.deathDate,
      regionAr: regions.nameAr,
      regionFr: regions.nameFr,
      carvedAt: martyrs.createdAt,
    })
    .from(martyrs)
    .leftJoin(regions, eq(regions.id, martyrs.regionId))
    .where(published)
    .orderBy(asc(martyrs.deathDate), asc(martyrs.id));
}
export type WallName = Awaited<ReturnType<typeof getWall>>[number];

/* ------------------------------------------------------------------ records */

export async function getPublishedMartyrName(publicId: string) {
  const [row] = await db.select({
    firstNameAr: martyrs.firstNameAr, lastNameAr: martyrs.lastNameAr,
    firstNameFr: martyrs.firstNameFr, lastNameFr: martyrs.lastNameFr,
  }).from(martyrs).where(and(eq(martyrs.publicId, publicId), published)).limit(1);
  if (!row) return null;
  return {
    ar: [row.firstNameAr, row.lastNameAr].filter(Boolean).join(" ").trim(),
    fr: [row.firstNameFr, row.lastNameFr].filter(Boolean).join(" ").trim(),
  };
}

export async function getMartyr(publicId: string) {
  const [row] = await db
    .select({ m: martyrs, region: regions })
    .from(martyrs)
    .leftJoin(regions, eq(regions.id, martyrs.regionId))
    .where(and(eq(martyrs.publicId, publicId), published))
    .limit(1);
  if (!row) return null;
  const id = row.m.id;
  const [gallery, mons, tests, [{ n: candleCount }]] = await Promise.all([
    db.select().from(media).where(eq(media.martyrId, id)).orderBy(asc(media.sort), asc(media.id)),
    db
      .select({ slug: monuments.slug, nameAr: monuments.nameAr, nameFr: monuments.nameFr, nameEn: monuments.nameEn, photo: monuments.photo })
      .from(monumentMartyrs)
      .innerJoin(monuments, eq(monuments.id, monumentMartyrs.monumentId))
      .where(and(eq(monumentMartyrs.martyrId, id), eq(monuments.status, "published"))),
    db
      .select()
      .from(testimonies)
      .where(and(
        eq(testimonies.martyrId, id), eq(testimonies.status, "published"),
        eq(testimonies.consentScope, "public"), isNull(testimonies.consentWithdrawnAt),
      ))
      .orderBy(asc(testimonies.id)),
    db.select({ n: sql<number>`count(*)::int` }).from(candles).where(and(eq(candles.martyrId, id), sql`${candles.status} <> 'rejected'`)),
  ]);
  return { ...row.m, region: row.region, gallery, monuments: mons, testimonies: tests, candleCount };
}

export async function listMonuments() {
  return db
    .select({
      id: monuments.id, slug: monuments.slug, qrCode: monuments.qrCode,
      nameAr: monuments.nameAr, nameFr: monuments.nameFr, nameEn: monuments.nameEn,
      addressAr: monuments.addressAr, addressFr: monuments.addressFr, addressEn: monuments.addressEn, lat: monuments.lat, lng: monuments.lng, photo: monuments.photo,
      regionCode: regions.code, regionNameAr: regions.nameAr, regionNameFr: regions.nameFr, regionNameEn: regions.nameEn,
      martyrCount: sql<number>`(select count(*)::int from monument_martyrs mm where mm.monument_id = ${monuments.id})`,
    })
    .from(monuments)
    .leftJoin(regions, eq(regions.id, monuments.regionId))
    .where(eq(monuments.status, "published"))
    .orderBy(asc(monuments.nameAr));
}
export type MonumentRow = Awaited<ReturnType<typeof listMonuments>>[number];

export async function getMonument(by: { slug?: string; qrCode?: string }) {
  const cond = by.slug ? eq(monuments.slug, by.slug) : eq(monuments.qrCode, by.qrCode ?? "");
  const [row] = await db
    .select({ mo: monuments, region: regions })
    .from(monuments)
    .leftJoin(regions, eq(regions.id, monuments.regionId))
    .where(and(cond, eq(monuments.status, "published")))
    .limit(1);
  if (!row) return null;
  const linked = await db
    .select({
      publicId: martyrs.publicId, firstNameAr: martyrs.firstNameAr, lastNameAr: martyrs.lastNameAr,
      firstNameFr: martyrs.firstNameFr, lastNameFr: martyrs.lastNameFr, deathDate: martyrs.deathDate, birthDate: martyrs.birthDate,
    })
    .from(monumentMartyrs)
    .innerJoin(martyrs, eq(martyrs.id, monumentMartyrs.martyrId))
    .where(and(eq(monumentMartyrs.monumentId, row.mo.id), published))
    .orderBy(asc(martyrs.deathDate));
  return { ...row.mo, region: row.region, martyrs: linked };
}

export const listEvents = () => db.select().from(events).orderBy(asc(events.date), asc(events.id));

/* -------------------------------------------------------------------- stats */

/** Public statistics. Age bands with fewer than K people are merged out (k-anonymity). */
export const K_ANON = 3;

export async function getTotals() {
  const [totals] = await db
    .select({
      martyrs: sql<number>`(select count(*)::int from martyrs where status = 'published')`,
      monuments: sql<number>`(select count(*)::int from monuments where status = 'published')`,
      testimonies: sql<number>`(select count(*)::int from testimonies where status = 'published' and consent_withdrawn_at is null)`,
      candles: sql<number>`(select count(*)::int from candles where status <> 'rejected')`,
    })
    .from(sql`(select 1) as one`);
  return totals;
}

export async function getStats() {
  const [byRegion, byDay, ages, totals] = await Promise.all([
    db
      .select({ code: regions.code, nameAr: regions.nameAr, nameFr: regions.nameFr, nameEn: regions.nameEn, n: sql<number>`count(${martyrs.id})::int` })
      .from(regions)
      .leftJoin(martyrs, and(eq(martyrs.regionId, regions.id), published))
      .groupBy(regions.id)
      .orderBy(desc(sql`count(${martyrs.id})`)),
    db
      .select({ day: martyrs.deathDate, n: sql<number>`count(*)::int` })
      .from(martyrs)
      .where(and(published, sql`${martyrs.deathDate} is not null`))
      .groupBy(martyrs.deathDate)
      .orderBy(asc(martyrs.deathDate)),
    db
      .select({
        band: sql<string>`case
          when extract(year from age(${martyrs.deathDate}, ${martyrs.birthDate})) < 18 then '<18'
          when extract(year from age(${martyrs.deathDate}, ${martyrs.birthDate})) < 25 then '18-24'
          when extract(year from age(${martyrs.deathDate}, ${martyrs.birthDate})) < 35 then '25-34'
          when extract(year from age(${martyrs.deathDate}, ${martyrs.birthDate})) < 50 then '35-49'
          else '50+' end`,
        n: sql<number>`count(*)::int`,
      })
      .from(martyrs)
      .where(and(published, sql`${martyrs.birthDate} is not null and ${martyrs.deathDate} is not null`))
      .groupBy(sql`1`),
    getTotals(),
  ]);
  const order = ["<18", "18-24", "25-34", "35-49", "50+"];
  const ageBands = order.map((band) => {
    const n = ages.find((a) => a.band === band)?.n ?? 0;
    return { band, n: n > 0 && n < K_ANON ? null : n }; // null = masked
  });
  return { byRegion, byDay, ageBands, totals };
}

export async function martyrsByIds(ids: number[]) {
  if (!ids.length) return [];
  return db.select().from(martyrs).where(inArray(martyrs.id, ids));
}
