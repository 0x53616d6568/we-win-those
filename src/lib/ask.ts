import "server-only";
import { and, asc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { martyrs, regions } from "@/db/schema";
import { listMonuments, listRegions, searchMartyrs, type MonumentRow } from "./data";
import { ageAt } from "./i18n";
import { normalizeArabic, normalizeLatin } from "./names";
import type { MartyrCardData } from "@/components/MartyrCard";

/**
 * "Ask Athar": turns a question written in Arabic, French or English into register filters with plain rules.
 * Nothing is generated. The answer is always a list of existing, published records.
 */

export type AskFilters = {
  regionCode?: string;
  regionLabel?: { nameAr: string; nameFr: string; nameEn: string };
  place?: { ar: string; fr: string };
  from?: string;
  to?: string;
  month?: string; // "2011-01" when the question named a whole month
  ageMax?: number; // strictly under
  ageMin?: number; // strictly over
  ageExact?: number;
  name?: string;
  monuments: boolean;
};

export type AskAnswer = {
  filters: AskFilters;
  understood: boolean;
  total: number;
  martyrs: MartyrCardData[];
  monuments: MonumentRow[];
};

const MONTHS: { re: RegExp; ar: RegExp; mm: string; year: string }[] = [
  { re: /\b(janvier|january|janv|jan)\b/, ar: /(جانفي|يناير|كانون الثاني)/, mm: "01", year: "2011" },
  { re: /\b(decembre|december|dec)\b/, ar: /(ديسمبر|دجنبر|كانون الاول)/, mm: "12", year: "2010" },
];

const STOP_LA = new Set(
  ("martyr martyrs martyre martyres chahid chouhada de du des d le la les l en a au aux qui est sont ete tombe tombes tombee tombees mort morts " +
    "of in on at the who fell died were was killed and et ou or entre between from to du au liste list noms names nom name combien how many " +
    "gouvernorat governorate region ville city town ans an years year old age ages aged agee moins plus under over below above younger older than " +
    "que quels quelles which what show me montre montrez dans pendant during jour day le date dates revolution").split(" "),
);
const STOP_AR_RAW =
  "شهداء شهيد شهيدة الشهداء الشهيد الشهيدة من في يوم أيام استشهد استشهدوا استشهدت الذين التي الذي سقط سقطوا هم هو هي ما هل كم عدد أسماء اسم قائمة " +
  "ولاية جهة مدينة بين و أو إلى حتى سنة سنوات عمر عمره العمر السن أقل أكثر دون فوق تحت عن على خلال الثورة تاريخ اعرض ابحث";

const toLatinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const stripAl = (s: string) => s.replace(/(^|\s)ال/g, "$1");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pad = (n: number | string) => String(n).padStart(2, "0");
// stop words go through the same normalisation as the question (hamza, ta marbuta, article)
const STOP_AR = new Set(STOP_AR_RAW.split(" ").map((w) => stripAl(normalizeArabic(w))));
const lastDay = (ym: string) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();

/** Removes the first whole-word occurrence of `needle`; returns the new haystack or null when absent. */
function take(hay: string, needle: string): string | null {
  if (!needle) return null;
  const re = new RegExp(`(^|\\s)${esc(needle)}(?=\\s|$)`);
  return re.test(hay) ? hay.replace(re, " ").replace(/\s+/g, " ").trim() : null;
}

export async function parseQuestion(question: string): Promise<AskFilters> {
  const q = toLatinDigits(question).slice(0, 200);
  let la = normalizeLatin(q);
  let ar = stripAl(normalizeArabic(q));
  const f: AskFilters = { monuments: false };

  /* memorials */
  if (/\b(memorial|memoriaux|memorials|monument|monuments|stele|steles)\b/.test(la) || /(نصب|انصاب|تذكاري)/.test(ar)) {
    f.monuments = true;
    la = la.replace(/\b(memorial|memoriaux|memorials|monument|monuments|stele|steles)\b/g, " ");
    ar = ar.replace(/(نصب|انصاب)\S*/g, " ").replace(/تذكاري\S*/g, " ");
  }

  /* ISO dates */
  const iso = [...q.matchAll(/\b(20(?:10|11))-(\d{2})-(\d{2})\b/g)].map((m) => `${m[1]}-${m[2]}-${m[3]}`);
  la = la.replace(/\b20(?:10|11) \d{2} \d{2}\b/g, " ");
  ar = ar.replace(/\b20(?:10|11) \d{2} \d{2}\b/g, " ");

  /* "8 جانفي", "le 9 janvier 2011", then bare months */
  const dated: string[] = [...iso];
  const months: string[] = [];
  for (const mo of MONTHS) {
    for (const [src, set] of [[mo.re.source, "la"], [mo.ar.source, "ar"]] as const) {
      const withDay = new RegExp(`(?:^|\\s)(\\d{1,2})(?:er)? ${src}(?: (20(?:10|11)))?`, "g");
      const bare = new RegExp(`${src}(?: (20(?:10|11)))?`, "g");
      let text = set === "la" ? la : ar;
      for (const m of text.matchAll(withDay)) {
        const day = Number(m[1]);
        const year = m[m.length - 1] ?? mo.year;
        if (day >= 1 && day <= 31) dated.push(`${year}-${mo.mm}-${pad(day)}`);
      }
      text = text.replace(withDay, " ");
      for (const m of text.matchAll(bare)) months.push(`${m[m.length - 1] ?? mo.year}-${mo.mm}`);
      text = text.replace(bare, " ");
      if (set === "la") la = text; else ar = text;
    }
  }
  dated.sort();
  if (dated.length >= 2) { f.from = dated[0]; f.to = dated[dated.length - 1]; }
  else if (dated.length === 1) { f.from = dated[0]; f.to = dated[0]; }
  else if (months.length) {
    months.sort();
    f.from = `${months[0]}-01`;
    const end = months[months.length - 1];
    f.to = `${end}-${pad(lastDay(end))}`;
    if (months.length === 1) f.month = months[0];
  }

  /* age */
  const ageRules: [RegExp, "max" | "min" | "exact"][] = [
    [/(?:moins de|under|below|younger than) ?(\d{1,2})/, "max"],
    [/(?:اقل من|دون|تحت) ?(\d{1,2})/, "max"],
    [/(?:plus de|over|above|older than) ?(\d{1,2})/, "min"],
    [/(?:اكثر من|فوق) ?(\d{1,2})/, "min"],
    [/(?:age de|ages de|aged|agee de) ?(\d{1,2})/, "exact"],
    [/(?:عمره|عمرها|عمرهم) ?(\d{1,2})/, "exact"],
    [/(\d{1,2}) ?(?:ans|years old|year old)/, "exact"],
    [/(\d{1,2}) ?(?:سنه|عاما|عام)/, "exact"],
  ];
  for (const [re, kind] of ageRules) {
    for (const which of ["la", "ar"] as const) {
      const text = which === "la" ? la : ar;
      const m = re.exec(text);
      if (!m) continue;
      const n = Number(m[1]);
      if (n < 1 || n > 99) continue;
      if (kind === "max" && f.ageMax == null) f.ageMax = n;
      else if (kind === "min" && f.ageMin == null) f.ageMin = n;
      else if (kind === "exact" && f.ageMax == null && f.ageMin == null && f.ageExact == null) f.ageExact = n;
      else continue;
      if (which === "la") la = la.replace(re, " "); else ar = ar.replace(re, " ");
    }
  }

  /* governorates (longest name first, so "Sidi Bouzid" wins over a shorter overlap) */
  const regs = await listRegions();
  const regionNames = regs
    .flatMap((r) => [
      { r, set: "ar" as const, n: stripAl(normalizeArabic(r.nameAr)) },
      { r, set: "la" as const, n: normalizeLatin(r.nameFr) },
      { r, set: "la" as const, n: normalizeLatin(r.nameEn) },
    ])
    .sort((a, b) => b.n.length - a.n.length);

  /* towns known to the register */
  const townRows = await db
    .selectDistinct({ ar: martyrs.deathPlaceAr, fr: martyrs.deathPlaceFr })
    .from(martyrs)
    .where(eq(martyrs.status, "published"));
  const towns = townRows
    .filter((t) => t.ar || t.fr)
    .flatMap((t) => [
      { t, set: "ar" as const, n: stripAl(normalizeArabic(t.ar)) },
      { t, set: "la" as const, n: normalizeLatin(t.fr) },
    ])
    .filter((x) => x.n.length >= 3)
    .sort((a, b) => b.n.length - a.n.length);

  // a town whose name is longer than any governorate match is the more precise reading ("تونس العاصمة")
  for (const x of towns) {
    const isRegionName = regionNames.some((rn) => rn.n === x.n);
    if (isRegionName) continue;
    const next = take(x.set === "la" ? la : ar, x.n);
    if (next == null) continue;
    if (x.set === "la") la = next; else ar = next;
    f.place = { ar: x.t.ar, fr: x.t.fr };
    break;
  }
  for (const x of regionNames) {
    const next = take(x.set === "la" ? la : ar, x.n);
    if (next == null) continue;
    if (x.set === "la") la = next; else ar = next;
    f.regionCode = x.r.code;
    f.regionLabel = { nameAr: x.r.nameAr, nameFr: x.r.nameFr, nameEn: x.r.nameEn };
    break;
  }

  /* what is left is read as a person's name */
  const rest = [
    ...ar.split(" ").filter((w) => w.length > 1 && !STOP_AR.has(w) && !STOP_AR.has(w.replace(/^[وبلف]/, "")) && !/^\d+$/.test(w)),
    ...la.split(" ").filter((w) => w.length > 1 && !STOP_LA.has(w) && !/^\d+$/.test(w)),
  ];
  // glued Arabic prepositions before a place were already consumed with the place; drop lone particles
  const name = rest.join(" ").trim();
  if (name.length >= 2 && !f.monuments) f.name = name.slice(0, 80);
  return f;
}

const CARD = {
  publicId: martyrs.publicId,
  firstNameAr: martyrs.firstNameAr, lastNameAr: martyrs.lastNameAr,
  firstNameFr: martyrs.firstNameFr, lastNameFr: martyrs.lastNameFr,
  birthDate: martyrs.birthDate, deathDate: martyrs.deathDate,
  deathPlaceAr: martyrs.deathPlaceAr, deathPlaceFr: martyrs.deathPlaceFr,
};

const LIMIT = 60;

function ageOk(f: AskFilters, birth?: string | null, death?: string | null): boolean {
  if (f.ageMax == null && f.ageMin == null && f.ageExact == null) return true;
  const a = ageAt(birth, death);
  if (a == null) return false;
  if (f.ageMax != null && !(a < f.ageMax)) return false;
  if (f.ageMin != null && !(a > f.ageMin)) return false;
  if (f.ageExact != null && a !== f.ageExact) return false;
  return true;
}

export async function ask(question: string): Promise<AskAnswer> {
  const f = await parseQuestion(question);
  const hasAge = f.ageMax != null || f.ageMin != null || f.ageExact != null;
  const understood = !!(f.regionCode || f.place || f.from || hasAge || f.name || f.monuments);
  const empty: AskAnswer = { filters: f, understood, total: 0, martyrs: [], monuments: [] };
  if (!understood) return empty;

  if (f.monuments) {
    const all = await listMonuments();
    const placeAr = f.place ? stripAl(normalizeArabic(f.place.ar)) : "";
    const placeFr = f.place ? normalizeLatin(f.place.fr) : "";
    const rows = all.filter((m) => {
      if (f.regionCode && m.regionCode !== f.regionCode) return false;
      if (f.place) {
        const hay = `${stripAl(normalizeArabic(m.nameAr))} ${stripAl(normalizeArabic(m.addressAr))} | ${normalizeLatin(m.nameFr)} ${normalizeLatin(m.nameEn)}`;
        if (!((placeAr && hay.includes(placeAr)) || (placeFr && hay.includes(placeFr)))) return false;
      }
      return true;
    });
    return { ...empty, total: rows.length, monuments: rows.slice(0, LIMIT) };
  }

  /* a name is scored by the register's own search; the other filters are applied on top */
  if (f.name) {
    const res = await searchMartyrs({
      q: f.name, region: f.regionCode, from: f.from, to: f.to,
      place: f.place ? f.place.ar || f.place.fr : undefined, pageSize: 100,
    });
    const rows = res.rows.filter((r) => ageOk(f, r.birthDate, r.deathDate));
    return { ...empty, total: hasAge ? rows.length : res.total, martyrs: rows.slice(0, LIMIT) };
  }

  const age = sql<number>`extract(year from age(${martyrs.deathDate}, ${martyrs.birthDate}))`;
  const w: SQL[] = [eq(martyrs.status, "published")];
  if (f.regionCode) w.push(eq(regions.code, f.regionCode));
  if (f.from) w.push(gte(martyrs.deathDate, f.from));
  if (f.to) w.push(lte(martyrs.deathDate, f.to));
  if (f.place) w.push(sql`(${martyrs.deathPlaceAr} = ${f.place.ar} and ${martyrs.deathPlaceFr} = ${f.place.fr})`);
  if (hasAge) w.push(sql`${martyrs.birthDate} is not null and ${martyrs.deathDate} is not null`);
  if (f.ageMax != null) w.push(sql`${age} < ${f.ageMax}`);
  if (f.ageMin != null) w.push(sql`${age} > ${f.ageMin}`);
  if (f.ageExact != null) w.push(sql`${age} = ${f.ageExact}`);

  const [rows, [{ total }]] = await Promise.all([
    db.select(CARD).from(martyrs).leftJoin(regions, eq(regions.id, martyrs.regionId)).where(and(...w))
      .orderBy(asc(martyrs.deathDate), asc(martyrs.id)).limit(LIMIT),
    db.select({ total: sql<number>`count(*)::int` }).from(martyrs).leftJoin(regions, eq(regions.id, martyrs.regionId)).where(and(...w)),
  ]);
  return { ...empty, total, martyrs: rows };
}
