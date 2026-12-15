import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { martyrs, monuments } from "@/db/schema";
import { sha256 } from "./crypto";

/** Anything with .select/.execute: the db itself or a transaction. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type DbLike = typeof db | Tx;

/* ------------------------------------------------------------ permanent ids */

/**
 * Next permanent identifier (ATH-0001…). Call inside the inserting transaction:
 * the advisory lock serialises concurrent creations, and numbers are never reused
 * because the counter also looks at identifiers already cited in the audit log.
 */
export async function nextPublicNumber(tx: Tx): Promise<number> {
  await tx.execute(sql`select pg_advisory_xact_lock(424243)`);
  const res = await tx.execute(sql`
    select greatest(
      coalesce((select max(substring(public_id from '^ATH-([0-9]+)$')::int) from martyrs), 0),
      coalesce((select max(substring(entity_id from '^ATH-([0-9]+)$')::int) from audit_log where entity = 'martyr'), 0)
    ) as n`);
  return Number((res.rows[0] as { n: number | string | null }).n ?? 0) + 1;
}

export const formatPublicId = (n: number) => `ATH-${String(n).padStart(4, "0")}`;

/** Fingerprint of the published content of a record (same shape as scripts/seed.ts). */
export function martyrRecordHash(m: {
  publicId: string; firstNameAr: string; lastNameAr: string; firstNameFr: string; lastNameFr: string;
  birthDate: string | null; deathDate: string | null; deathPlaceAr: string; bioAr: string;
  fatherNameAr: string; fatherNameFr: string; officialNumber: number | null;
}): string {
  const names = { firstNameAr: m.firstNameAr, lastNameAr: m.lastNameAr, firstNameFr: m.firstNameFr, lastNameFr: m.lastNameFr };
  // added only when filled in, so the fingerprints already cited stay valid
  const extra = m.fatherNameAr || m.fatherNameFr || m.officialNumber !== null ? [m.fatherNameAr, m.fatherNameFr, m.officialNumber] : [];
  return sha256(JSON.stringify([m.publicId, names, m.birthDate, m.deathDate, m.deathPlaceAr, m.bioAr, ...extra]));
}

/* --------------------------------------------------------------------- slug */

export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

export async function uniqueSlug(tx: DbLike, base: string, fallback: string): Promise<string> {
  const root = slugify(base) || slugify(fallback) || "memorial";
  const rows = await tx.select({ slug: monuments.slug }).from(monuments).where(sql`${monuments.slug} like ${root + "%"}`);
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(root)) return root;
  for (let i = 2; ; i++) if (!taken.has(`${root}-${i}`)) return `${root}-${i}`;
}

/* --------------------------------------------------------------------- diff */

/** Before/after of the fields that actually changed, for the audit journal. */
export function diffFields<T extends Record<string, unknown>>(
  before: T,
  after: Partial<T>,
  ignore: string[] = [],
): Record<string, { before: unknown; after: unknown }> {
  const out: Record<string, { before: unknown; after: unknown }> = {};
  for (const k of Object.keys(after)) {
    if (ignore.includes(k)) continue;
    const a = before[k], b = after[k];
    const norm = (v: unknown) => (v instanceof Date ? v.toISOString() : v ?? null);
    if (JSON.stringify(norm(a)) !== JSON.stringify(norm(b))) out[k] = { before: clip(norm(a)), after: clip(norm(b)) };
  }
  return out;
}

const clip = (v: unknown) => (typeof v === "string" && v.length > 400 ? `${v.slice(0, 400)}…` : v);

/* ---------------------------------------------------------- testimony flow */

export type TStatus = "proposed" | "in_review" | "published" | "rejected";

/** The only place that says which status may follow which. */
export const TRANSITIONS: Record<TStatus, TStatus[]> = {
  proposed: ["in_review"], // a reviewer first takes the testimony in charge, then decides
  in_review: ["published", "rejected"],
  published: ["in_review"],
  rejected: ["in_review"],
};

export function canTransition(from: TStatus, to: TStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export const T_STATUS_LABEL: Record<TStatus, string> = {
  proposed: "مقترحة",
  in_review: "قيد المراجعة",
  published: "منشورة",
  rejected: "مرفوضة",
};

export const KIND_LABEL: Record<string, string> = {
  text: "نص", photo: "صورة", audio: "صوت", video: "فيديو", document: "وثيقة",
};
export const SCOPE_LABEL: Record<string, string> = {
  public: "نشر للعموم", researchers: "للباحثين فقط", archive: "للأرشيف فقط",
};

export const MARITAL_LABEL: Record<string, string> = {
  single: "أعزب / عزباء", married: "متزوّج(ة)", divorced: "مطلّق(ة)", widowed: "أرمل(ة)",
};

/* ---------------------------------------------------------------- dashboard */

export async function dashboardCounts() {
  const res = await db.execute(sql`
    select
      (select count(*)::int from martyrs where status = 'published') as martyrs_published,
      (select count(*)::int from martyrs where status = 'draft') as martyrs_draft,
      (select count(*)::int from monuments where status = 'published') as monuments_published,
      (select count(*)::int from monuments where status = 'draft') as monuments_draft,
      (select count(*)::int from testimonies where status = 'proposed') as t_proposed,
      (select count(*)::int from testimonies where status = 'in_review') as t_in_review,
      (select count(*)::int from testimonies where status = 'published') as t_published,
      (select count(*)::int from testimonies where status = 'rejected') as t_rejected,
      (select count(*)::int from candles where status = 'pending') as candles_pending,
      (select count(*)::int from candles) as candles_total,
      (select count(*)::int from martyrs where is_demo) as demo_martyrs
  `);
  return res.rows[0] as Record<
    | "martyrs_published" | "martyrs_draft" | "monuments_published" | "monuments_draft"
    | "t_proposed" | "t_in_review" | "t_published" | "t_rejected" | "candles_pending" | "candles_total" | "demo_martyrs",
    number
  >;
}

/** Exact statistics for staff (the public page masks small groups; the back office does not). */
export async function adminStats() {
  const [byRegion, byDay, byAge] = await Promise.all([
    db.execute(sql`
      select r.name_ar as label, count(m.id)::int as n
      from regions r left join martyrs m on m.region_id = r.id
      group by r.id order by count(m.id) desc, r.name_ar`),
    db.execute(sql`
      select death_date::text as label, count(*)::int as n
      from martyrs where death_date is not null group by death_date order by death_date`),
    db.execute(sql`
      select band as label, count(*)::int as n from (
        select case
          when a < 18 then '<18' when a < 25 then '18-24' when a < 35 then '25-34' when a < 50 then '35-49' else '50+' end as band
        from (select extract(year from age(death_date, birth_date)) as a from martyrs
              where birth_date is not null and death_date is not null) x
      ) y group by band`),
  ]);
  const order = ["<18", "18-24", "25-34", "35-49", "50+"];
  const ages = (byAge.rows as { label: string; n: number }[]).sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
  return {
    byRegion: byRegion.rows as { label: string; n: number }[],
    byDay: byDay.rows as { label: string; n: number }[],
    byAge: ages,
  };
}

export const martyrLabel = (m: { firstNameAr: string; lastNameAr: string }) => `${m.firstNameAr} ${m.lastNameAr}`.trim();

/** Light list for pickers (memorial ↔ martyrs, testimony ↔ martyr). */
export function martyrOptions() {
  return db
    .select({
      id: martyrs.id, publicId: martyrs.publicId, firstNameAr: martyrs.firstNameAr, lastNameAr: martyrs.lastNameAr,
      firstNameFr: martyrs.firstNameFr, lastNameFr: martyrs.lastNameFr, deathPlaceAr: martyrs.deathPlaceAr,
    })
    .from(martyrs)
    .orderBy(martyrs.lastNameAr, martyrs.firstNameAr);
}
