import "server-only";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { martyrs, monumentMartyrs, monuments, regions, type User } from "@/db/schema";
import { logAudit } from "./audit";
import { randomCode } from "./crypto";
import { parseCsv, parseJsonRows, type CsvRow } from "./csv";
import { buildSearchColumns, normalizeArabic, normalizeLatin } from "./names";
import { formatPublicId, martyrRecordHash, nextPublicNumber, uniqueSlug } from "./admin-data";

/**
 * Import of the foundation's data (CSV or JSON) in two steps:
 *   planImport()  validates every row and says what WOULD happen; it never writes
 *   applyImport() writes the plan in ONE transaction (all rows or none) and logs it
 * Used by the back office (/admin/import) and by the CLI (npm run import).
 */

export type ImportKind = "martyrs" | "monuments";
export type ImportError = { line: number; field: string; message: string };

export const MARTYR_COLUMNS = [
  "public_id", "first_name_ar", "last_name_ar", "first_name_fr", "last_name_fr", "father_name_ar", "father_name_fr",
  "official_number", "marital_status", "birth_date", "birth_place_ar",
  "birth_place_fr", "death_date", "death_place_ar", "death_place_fr", "death_lat", "death_lng", "region",
  "bio_ar", "bio_fr", "bio_en", "status",
] as const;
export const MONUMENT_COLUMNS = [
  "slug", "name_ar", "name_fr", "name_en", "story_ar", "story_fr", "story_en", "address_ar", "address_fr", "address_en", "region", "lat", "lng",
  "status", "martyr_public_ids",
] as const;

/* ------------------------------------------------------------ field parsers */

const text = (max: number) => z.string().trim().max(max, `أطول من ${max} حرفاً`).default("");
const requiredText = (max: number) => z.string().trim().min(1, "حقل إجباري").max(max, `أطول من ${max} حرفاً`);

const MONTHS_AR = ["جانفي", "فيفري", "مارس", "افريل", "ماي", "جوان", "جويليه", "اوت", "سبتمبر", "اكتوبر", "نوفمبر", "ديسمبر"];
const MARITAL: Record<string, "single" | "married" | "divorced" | "widowed"> = {
  single: "single", married: "married", divorced: "divorced", widowed: "widowed",
  "اعزب": "single", "عزباء": "single", "عزبا": "single", "متزوج": "married", "متزوجه": "married",
  "مطلق": "divorced", "مطلقه": "divorced", "ارمل": "widowed", "ارمله": "widowed",
};

/** Accepts 2011-01-09, 09/01/2011, 9-1-2011 or "9 جانفي 2011" and returns ISO; "" stays null. */
export function parseDate(raw: string): string | null | undefined {
  const s = raw.trim();
  if (!s) return null;
  let y: number, m: number, d: number;
  let mt = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (mt) [y, m, d] = [Number(mt[1]), Number(mt[2]), Number(mt[3])];
  else if ((mt = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(s))) [d, m, y] = [Number(mt[1]), Number(mt[2]), Number(mt[3])];
  else if ((mt = /^(\d{1,2}) (\S+) (\d{4})$/.exec(normalizeArabic(s))) && MONTHS_AR.includes(mt[2]))
    [d, m, y] = [Number(mt[1]), MONTHS_AR.indexOf(mt[2]) + 1, Number(mt[3])];
  else return undefined;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return undefined;
  if (y < 1900 || dt.getTime() > Date.now()) return undefined;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const dateField = z.string().default("").transform((v, ctx) => {
  const r = parseDate(v);
  if (r === undefined) { ctx.addIssue({ code: "custom", message: "تاريخ غير صالح (المطلوب: YYYY-MM-DD)" }); return z.NEVER; }
  return r;
});

const coord = (min: number, max: number) =>
  z.string().default("").transform((v, ctx) => {
    const s = v.trim().replace(",", ".");
    if (!s) return null;
    const n = Number(s);
    if (!Number.isFinite(n) || n < min || n > max) {
      ctx.addIssue({ code: "custom", message: `إحداثية خارج المجال (${min} … ${max})` });
      return z.NEVER;
    }
    return n;
  });

// Tunisia's bounding box, with a margin: catches swapped latitude / longitude.
const lat = coord(30, 38);
const lng = coord(7, 12);

const status = z.string().default("").transform((v, ctx) => {
  const s = v.trim().toLowerCase();
  if (!s || s === "draft" || s === "مسودة") return "draft" as const;
  if (s === "published" || s === "منشور") return "published" as const;
  ctx.addIssue({ code: "custom", message: "القيمة المقبولة: draft أو published" });
  return z.NEVER;
});

const martyrSchema = z.object({
  public_id: z.string().trim().default("").refine((v) => !v || /^ATH-\d{4,}$/.test(v), "المعرّف يجب أن يكون على شكل ATH-0001"),
  first_name_ar: requiredText(80),
  last_name_ar: requiredText(80),
  first_name_fr: text(80),
  last_name_fr: text(80),
  father_name_ar: text(80),
  father_name_fr: text(80),
  official_number: z.string().trim().default("").refine((v) => /^\d{0,5}$/.test(v), "رقم غير صالح").transform((v) => Number(v) || null),
  marital_status: z.string().default("").transform((v, ctx) => {
    const s = v.trim().toLowerCase();
    if (!s) return "" as const;
    const found = MARITAL[s] ?? MARITAL[normalizeArabic(s)];
    if (!found) { ctx.addIssue({ code: "custom", message: "القيمة المقبولة: single، married، divorced، widowed أو ما يقابلها بالعربية" }); return z.NEVER; }
    return found;
  }),
  birth_date: dateField,
  birth_place_ar: text(120),
  birth_place_fr: text(120),
  death_date: dateField,
  death_place_ar: text(120),
  death_place_fr: text(120),
  death_lat: lat,
  death_lng: lng,
  region: text(80),
  bio_ar: text(20000),
  bio_fr: text(20000),
  bio_en: text(20000),
  status,
});

const monumentSchema = z.object({
  slug: z.string().trim().default("").refine((v) => !v || /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v), "slug: أحرف لاتينية صغيرة وأرقام و-"),
  name_ar: requiredText(160),
  name_fr: text(160),
  name_en: text(160),
  story_ar: text(20000),
  story_fr: text(20000),
  story_en: text(20000),
  address_ar: text(240),
  address_fr: text(240),
  address_en: text(240),
  region: text(80),
  lat: lat.refine((v) => v !== null, "حقل إجباري"),
  lng: lng.refine((v) => v !== null, "حقل إجباري"),
  status,
  martyr_public_ids: z.string().default(""),
});

/* ----------------------------------------------------------------- the plan */

export type MartyrData = {
  firstNameAr: string; lastNameAr: string; firstNameFr: string; lastNameFr: string;
  fatherNameAr: string; fatherNameFr: string; officialNumber: number | null; maritalStatus: string;
  birthDate: string | null; birthPlaceAr: string; birthPlaceFr: string;
  deathDate: string | null; deathPlaceAr: string; deathPlaceFr: string;
  deathLat: number | null; deathLng: number | null; regionId: number | null;
  bioAr: string; bioFr: string; bioEn: string; status: "draft" | "published";
};
export type MonumentData = {
  nameAr: string; nameFr: string; nameEn: string; storyAr: string; storyFr: string; storyEn: string;
  addressAr: string; addressFr: string; addressEn: string; regionId: number | null; lat: number; lng: number; status: "draft" | "published";
  martyrIds: number[];
};

export type ImportPlan =
  | { kind: "martyrs"; total: number; errors: ImportError[];
      toCreate: { line: number; label: string; data: MartyrData }[];
      toUpdate: { line: number; label: string; id: number; key: string; data: MartyrData }[] }
  | { kind: "monuments"; total: number; errors: ImportError[];
      toCreate: { line: number; label: string; data: MonumentData }[];
      toUpdate: { line: number; label: string; id: number; key: string; data: MonumentData }[] };

export function parseImportFile(fileName: string, content: string): { headers: string[]; rows: CsvRow[] } {
  const looksJson = /\.json$/i.test(fileName) || /^\s*﻿?\s*\[/.test(content);
  return looksJson ? parseJsonRows(content) : parseCsv(content);
}

function regionResolver(rows: (typeof regions.$inferSelect)[]) {
  const index = new Map<string, number>();
  for (const r of rows) {
    for (const k of [r.code, normalizeLatin(r.nameFr), normalizeLatin(r.nameEn), normalizeArabic(r.nameAr), normalizeArabic(r.nameAr).replace(/^ال/, "")]) {
      if (k) index.set(k, r.id);
    }
  }
  return (raw: string): number | null | undefined => {
    const s = raw.trim().replace(/^ولاية\s+/, "");
    if (!s) return null;
    return index.get(s.toLowerCase()) ?? index.get(normalizeLatin(s)) ?? index.get(normalizeLatin(s).replace(/\s+/g, "-"))
      ?? index.get(normalizeArabic(s)) ?? index.get(normalizeArabic(s).replace(/^ال/, "")) ?? undefined;
  };
}

export async function planImport(kind: ImportKind, rows: CsvRow[], headers: string[] = []): Promise<ImportPlan> {
  const errors: ImportError[] = [];
  const required = kind === "martyrs" ? ["first_name_ar", "last_name_ar"] : ["name_ar", "lat", "lng"];
  if (headers.length) {
    for (const col of required) {
      if (!headers.includes(col)) errors.push({ line: 1, field: col, message: "عمود إجباري غير موجود في الملف" });
    }
    const known: readonly string[] = kind === "martyrs" ? MARTYR_COLUMNS : MONUMENT_COLUMNS;
    for (const h of headers) {
      if (h && !known.includes(h)) errors.push({ line: 1, field: h, message: "عمود غير معروف (تمّ تجاهله)" });
    }
  }
  const resolveRegion = regionResolver(await db.select().from(regions));
  const issues = (line: number, err: z.ZodError) => {
    for (const i of err.issues) errors.push({ line, field: String(i.path[0] ?? ""), message: i.message });
  };

  if (kind === "martyrs") {
    const plan: Extract<ImportPlan, { kind: "martyrs" }> = { kind, total: rows.length, errors, toCreate: [], toUpdate: [] };
    const ids = rows.map((r) => (r.values.public_id ?? "").trim()).filter(Boolean);
    const existing = ids.length
      ? await db.select({ id: martyrs.id, publicId: martyrs.publicId }).from(martyrs).where(inArray(martyrs.publicId, ids))
      : [];
    const byPublicId = new Map(existing.map((e) => [e.publicId, e.id]));
    const seen = new Set<string>();
    for (const row of rows) {
      const parsed = martyrSchema.safeParse(row.values);
      if (!parsed.success) { issues(row.line, parsed.error); continue; }
      const v = parsed.data;
      const regionId = resolveRegion(v.region);
      if (regionId === undefined) { errors.push({ line: row.line, field: "region", message: `جهة غير معروفة: «${v.region}»` }); continue; }
      if (v.birth_date && v.death_date && v.birth_date > v.death_date) {
        errors.push({ line: row.line, field: "birth_date", message: "تاريخ الميلاد بعد تاريخ الاستشهاد" }); continue;
      }
      if ((v.death_lat === null) !== (v.death_lng === null)) {
        errors.push({ line: row.line, field: "death_lat", message: "يجب إدخال خط العرض وخط الطول معاً" }); continue;
      }
      const data: MartyrData = {
        firstNameAr: v.first_name_ar, lastNameAr: v.last_name_ar, firstNameFr: v.first_name_fr, lastNameFr: v.last_name_fr,
        fatherNameAr: v.father_name_ar, fatherNameFr: v.father_name_fr, officialNumber: v.official_number, maritalStatus: v.marital_status,
        birthDate: v.birth_date, birthPlaceAr: v.birth_place_ar, birthPlaceFr: v.birth_place_fr,
        deathDate: v.death_date, deathPlaceAr: v.death_place_ar, deathPlaceFr: v.death_place_fr,
        deathLat: v.death_lat, deathLng: v.death_lng, regionId,
        bioAr: v.bio_ar, bioFr: v.bio_fr, bioEn: v.bio_en, status: v.status,
      };
      const label = `${v.first_name_ar} ${v.last_name_ar}`;
      if (v.public_id) {
        if (seen.has(v.public_id)) { errors.push({ line: row.line, field: "public_id", message: "معرّف مكرّر في الملف" }); continue; }
        seen.add(v.public_id);
        const id = byPublicId.get(v.public_id);
        if (!id) { errors.push({ line: row.line, field: "public_id", message: `لا يوجد ملف بهذا المعرّف: ${v.public_id} (اترك الخانة فارغة لإنشاء ملف جديد)` }); continue; }
        plan.toUpdate.push({ line: row.line, label, id, key: v.public_id, data });
      } else {
        plan.toCreate.push({ line: row.line, label, data });
      }
    }
    return plan;
  }

  const plan: Extract<ImportPlan, { kind: "monuments" }> = { kind, total: rows.length, errors, toCreate: [], toUpdate: [] };
  const slugs = rows.map((r) => (r.values.slug ?? "").trim()).filter(Boolean);
  const existing = slugs.length
    ? await db.select({ id: monuments.id, slug: monuments.slug }).from(monuments).where(inArray(monuments.slug, slugs))
    : [];
  const bySlug = new Map(existing.map((e) => [e.slug, e.id]));
  const wanted = [...new Set(rows.flatMap((r) => (r.values.martyr_public_ids ?? "").split("|").map((s) => s.trim()).filter(Boolean)))];
  const found = wanted.length
    ? await db.select({ id: martyrs.id, publicId: martyrs.publicId }).from(martyrs).where(inArray(martyrs.publicId, wanted))
    : [];
  const martyrByPublicId = new Map(found.map((m) => [m.publicId, m.id]));
  const seen = new Set<string>();
  for (const row of rows) {
    const parsed = monumentSchema.safeParse(row.values);
    if (!parsed.success) { issues(row.line, parsed.error); continue; }
    const v = parsed.data;
    const regionId = resolveRegion(v.region);
    if (regionId === undefined) { errors.push({ line: row.line, field: "region", message: `جهة غير معروفة: «${v.region}»` }); continue; }
    const martyrIds: number[] = [];
    let bad = false;
    for (const pid of v.martyr_public_ids.split("|").map((s) => s.trim()).filter(Boolean)) {
      const id = martyrByPublicId.get(pid);
      if (!id) { errors.push({ line: row.line, field: "martyr_public_ids", message: `لا يوجد ملف شهيد بالمعرّف ${pid}` }); bad = true; }
      else if (!martyrIds.includes(id)) martyrIds.push(id);
    }
    if (bad) continue;
    const data: MonumentData = {
      nameAr: v.name_ar, nameFr: v.name_fr, nameEn: v.name_en, storyAr: v.story_ar, storyFr: v.story_fr, storyEn: v.story_en,
      addressAr: v.address_ar, addressFr: v.address_fr, addressEn: v.address_en, regionId, lat: v.lat as number, lng: v.lng as number, status: v.status, martyrIds,
    };
    if (v.slug && bySlug.has(v.slug)) {
      if (seen.has(v.slug)) { errors.push({ line: row.line, field: "slug", message: "slug مكرّر في الملف" }); continue; }
      seen.add(v.slug);
      plan.toUpdate.push({ line: row.line, label: v.name_ar, id: bySlug.get(v.slug)!, key: v.slug, data });
    } else {
      plan.toCreate.push({ line: row.line, label: v.name_ar, data });
    }
  }
  return plan;
}

/** Errors that only warn (unknown column) do not block; everything else does. */
export function blockingErrors(plan: ImportPlan): ImportError[] {
  return plan.errors.filter((e) => !e.message.includes("تمّ تجاهله"));
}

export type ImportActor = Pick<User, "id" | "email"> | null;

export async function applyImport(plan: ImportPlan, actor: ImportActor, source = ""): Promise<{ created: number; updated: number }> {
  if (blockingErrors(plan).length) throw new Error("import plan has errors: nothing was written");
  const createdIds: string[] = [];
  await db.transaction(async (tx) => {
    if (plan.kind === "martyrs") {
      let n = plan.toCreate.length ? await nextPublicNumber(tx) : 0;
      for (const item of plan.toCreate) {
        const publicId = formatPublicId(n++);
        const d = item.data;
        await tx.insert(martyrs).values({
          ...d, publicId, isDemo: false, ...buildSearchColumns(d), recordHash: martyrRecordHash({ publicId, ...d }),
        });
        createdIds.push(publicId);
      }
      for (const item of plan.toUpdate) {
        const d = item.data;
        await tx.update(martyrs).set({
          ...d, ...buildSearchColumns(d), recordHash: martyrRecordHash({ publicId: item.key, ...d }), updatedAt: new Date(),
        }).where(eq(martyrs.id, item.id));
      }
    } else {
      for (const item of plan.toCreate) {
        const { martyrIds, ...d } = item.data;
        const slug = await uniqueSlug(tx, d.nameEn || d.nameFr, `memorial-${randomCode(5)}`);
        const [row] = await tx.insert(monuments).values({ ...d, slug, qrCode: randomCode(8), isDemo: false }).returning({ id: monuments.id });
        if (martyrIds.length) await tx.insert(monumentMartyrs).values(martyrIds.map((martyrId) => ({ monumentId: row.id, martyrId })));
        createdIds.push(slug);
      }
      for (const item of plan.toUpdate) {
        const { martyrIds, ...d } = item.data;
        await tx.update(monuments).set({ ...d, updatedAt: new Date() }).where(eq(monuments.id, item.id));
        await tx.delete(monumentMartyrs).where(eq(monumentMartyrs.monumentId, item.id));
        if (martyrIds.length) await tx.insert(monumentMartyrs).values(martyrIds.map((martyrId) => ({ monumentId: item.id, martyrId })));
      }
    }
  });
  const result = { created: plan.toCreate.length, updated: plan.toUpdate.length };
  await logAudit({
    // the CLI has no session: the entry is signed "cli"
    actor: actor ?? ({ id: null, email: "cli" } as unknown as Pick<User, "id" | "email">),
    action: `import.${plan.kind}`,
    entity: plan.kind === "martyrs" ? "martyr" : "monument",
    summary: `استيراد ${plan.kind === "martyrs" ? "ملفات شهداء" : "نصب تذكارية"}: ${result.created} جديد، ${result.updated} محيَّن`,
    details: { ...result, source, createdFirst: createdIds[0] ?? null, createdLast: createdIds.at(-1) ?? null, updatedKeys: plan.toUpdate.slice(0, 200).map((u) => u.key) },
  });
  return result;
}

/** Plain-text report shared by the CLI. */
export function formatReport(plan: ImportPlan): string {
  const lines = [
    `kind: ${plan.kind}`,
    `rows read: ${plan.total}`,
    `to create: ${plan.toCreate.length}`,
    `to update: ${plan.toUpdate.length}`,
    `errors: ${blockingErrors(plan).length}  warnings: ${plan.errors.length - blockingErrors(plan).length}`,
  ];
  for (const e of plan.errors) lines.push(`  line ${e.line} [${e.field}] ${e.message}`);
  return lines.join("\n");
}
