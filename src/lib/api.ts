import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { martyrs, monuments, regions, type EventRow, type Region } from "@/db/schema";
import { hashIp } from "./crypto";
import { rateLimit } from "./rate";
import type { getMartyr, getMonument, MonumentRow, SearchRow } from "./data";

/**
 * Helpers of the public, read-only API (/api/v1).
 *
 * Two rules hold for every response:
 *  1. only published records are served (the queries in data.ts enforce it);
 *  2. fields are whitelisted one by one by the serialisers below. A database row is never
 *     spread into a response, so a new column can not leak by accident.
 */

export const API_RATE_MAX = 120; // requests
export const API_RATE_WINDOW = 60; // seconds, per client

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type",
  "Access-Control-Max-Age": "86400",
};

export function json(data: unknown, init: { status?: number; headers?: Record<string, string>; cache?: string } = {}): Response {
  return new Response(JSON.stringify(data), {
    status: init.status ?? 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": init.cache ?? "public, max-age=60",
      "X-Content-Type-Options": "nosniff",
      ...CORS,
      ...init.headers,
    },
  });
}

export function apiError(status: number, code: string, message: string, headers: Record<string, string> = {}): Response {
  return json({ error: { code, message } }, { status, headers, cache: "no-store" });
}

export const notFound = (what = "resource") => apiError(404, "not_found", `No published ${what} matches this identifier.`);

/** Reply to CORS preflight. Export it as OPTIONS from every /api/v1 route. */
export function options(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

export function download(body: string, filename: string, contentType: string): Response {
  return new Response(body, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
      ...CORS,
    },
  });
}

function ipOf(req: Request): string {
  return (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim();
}

/**
 * Per-client rate limit. Returns a 429 response to send back, or null when the request may proceed.
 * The address itself is never stored: only its keyed hash names the bucket.
 */
export async function guard(req: Request): Promise<Response | null> {
  const ok = await rateLimit(`api:${hashIp(ipOf(req))}`, API_RATE_MAX, API_RATE_WINDOW);
  if (ok) return null;
  return apiError(429, "rate_limited", `Too many requests: at most ${API_RATE_MAX} per minute.`, {
    "Retry-After": String(API_RATE_WINDOW),
  });
}

/** Runs a handler behind the rate limit and turns an unexpected failure into a clean 500. */
export async function handle(req: Request, fn: () => Promise<Response>): Promise<Response> {
  try {
    return (await guard(req)) ?? (await fn());
  } catch (e) {
    console.error("[api]", e);
    return apiError(500, "server_error", "Unexpected error.");
  }
}

/* ---------------------------------------------------------------- urls */

export function baseUrl(req: Request): string {
  const env = process.env.SITE_URL?.replace(/\/+$/, "");
  if (env) return env;
  const u = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto") ?? u.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? u.host;
  return `${proto}://${host}`;
}

/** Stored paths are either site-absolute (/demo/…) or relative to the uploads volume (served by /media). */
export function mediaUrl(base: string, p: string | null | undefined): string | null {
  if (!p) return null;
  return p.startsWith("/") ? `${base}${p}` : `${base}/media/${p}`;
}

export const permalink = (base: string, publicId: string) => `${base}/m/${publicId}`;
const monumentUrl = (base: string, slug: string) => `${base}/ar/monuments/${slug}`;

/* --------------------------------------------------------- serialisers */

const tri = (ar: string | null | undefined, fr: string | null | undefined, en: string | null | undefined) => ({
  ar: ar ?? "",
  fr: fr ?? "",
  en: en ?? "",
});

const name = (m: { firstNameAr: string; lastNameAr: string; firstNameFr?: string | null; lastNameFr?: string | null }) => ({
  ar: `${m.firstNameAr} ${m.lastNameAr}`.trim(),
  fr: `${m.firstNameFr ?? ""} ${m.lastNameFr ?? ""}`.trim(),
});

export function serializeRegion(r: Region) {
  return { code: r.code, name: tri(r.nameAr, r.nameFr, r.nameEn), latitude: r.lat, longitude: r.lng };
}

export function serializeMartyrSummary(base: string, m: SearchRow) {
  return {
    id: m.publicId,
    name: name(m),
    birth_date: m.birthDate,
    death_date: m.deathDate,
    death_place: { ar: m.deathPlaceAr, fr: m.deathPlaceFr },
    region: m.regionCode ? { code: m.regionCode, name: tri(m.regionNameAr, m.regionNameFr, m.regionNameEn) } : null,
    permalink: permalink(base, m.publicId),
    url: `${base}/api/v1/martyrs/${m.publicId}`,
  };
}

type MartyrDetail = NonNullable<Awaited<ReturnType<typeof getMartyr>>>;

export function serializeMartyr(base: string, m: MartyrDetail) {
  return {
    id: m.publicId,
    name: name(m),
    first_name: { ar: m.firstNameAr, fr: m.firstNameFr },
    last_name: { ar: m.lastNameAr, fr: m.lastNameFr },
    father_name: { ar: m.fatherNameAr, fr: m.fatherNameFr },
    official_number: m.officialNumber,
    birth_date: m.birthDate,
    birth_place: { ar: m.birthPlaceAr, fr: m.birthPlaceFr },
    death_date: m.deathDate,
    death_place: { ar: m.deathPlaceAr, fr: m.deathPlaceFr },
    coordinates: m.deathLat != null && m.deathLng != null ? { latitude: m.deathLat, longitude: m.deathLng } : null,
    region: m.region ? serializeRegion(m.region) : null,
    biography: tri(m.bioAr, m.bioFr, m.bioEn),
    gallery: m.gallery.map((g) => ({ kind: g.kind, url: mediaUrl(base, g.path), caption: tri(g.captionAr, g.captionFr, g.captionEn) })),
    // Only testimonies published with a "public" consent that has not been withdrawn reach this point
    // (see getMartyr). The author's name and contact details are never exposed: the relation is enough.
    testimonies: m.testimonies.map((t) => ({
      kind: t.kind,
      title: t.title,
      relation: t.relation,
      text: t.body,
      media_url: mediaUrl(base, t.filePath),
      media_type: t.playbackPath ? "video/mp4" : t.fileMime || null,
    })),
    memorials: m.monuments.map((mo) => ({
      slug: mo.slug,
      name: tri(mo.nameAr, mo.nameFr, mo.nameEn),
      url: `${base}/api/v1/monuments/${mo.slug}`,
    })),
    candles: m.candleCount,
    is_demo: m.isDemo,
    record_hash: m.recordHash,
    updated_at: m.updatedAt.toISOString(),
    permalink: permalink(base, m.publicId),
  };
}

export function serializeMonumentSummary(base: string, mo: MonumentRow) {
  return {
    slug: mo.slug,
    name: tri(mo.nameAr, mo.nameFr, mo.nameEn),
    address: tri(mo.addressAr, mo.addressFr, mo.addressEn),
    coordinates: { latitude: mo.lat, longitude: mo.lng },
    region: mo.regionCode ? { code: mo.regionCode, name: tri(mo.regionNameAr, mo.regionNameFr, mo.regionNameEn) } : null,
    photo_url: mediaUrl(base, mo.photo),
    qr_url: `${base}/q/${mo.qrCode}`,
    martyr_count: mo.martyrCount,
    page: monumentUrl(base, mo.slug),
    url: `${base}/api/v1/monuments/${mo.slug}`,
  };
}

type MonumentDetail = NonNullable<Awaited<ReturnType<typeof getMonument>>>;

export function serializeMonument(base: string, mo: MonumentDetail) {
  return {
    slug: mo.slug,
    name: tri(mo.nameAr, mo.nameFr, mo.nameEn),
    story: tri(mo.storyAr, mo.storyFr, mo.storyEn),
    address: tri(mo.addressAr, mo.addressFr, mo.addressEn),
    coordinates: { latitude: mo.lat, longitude: mo.lng },
    region: mo.region ? serializeRegion(mo.region) : null,
    photo_url: mediaUrl(base, mo.photo),
    qr_url: `${base}/q/${mo.qrCode}`,
    martyrs: mo.martyrs.map((m) => ({
      id: m.publicId,
      name: name(m),
      death_date: m.deathDate,
      permalink: permalink(base, m.publicId),
      url: `${base}/api/v1/martyrs/${m.publicId}`,
    })),
    is_demo: mo.isDemo,
    page: monumentUrl(base, mo.slug),
  };
}

export function serializeEvent(e: EventRow, regionCode: string | null) {
  return {
    date: e.date,
    title: tri(e.titleAr, e.titleFr, e.titleEn),
    body: tri(e.bodyAr, e.bodyFr, e.bodyEn),
    region: regionCode,
    is_demo: e.isDemo,
  };
}

/* ------------------------------------------------------------- exports */

/**
 * Bulk open-data export. The brief asks for an export of NON-personal data, so by default each row is
 * a statistical record: identifier, year of birth, age, date, place, governorate and coordinates rounded
 * to about one kilometre. Names join the export only when the foundation decides so
 * (OPEN_DATA_INCLUDE_NAMES=true); they stay available record by record through /api/v1/martyrs.
 */
export const exportIncludesNames = () => process.env.OPEN_DATA_INCLUDE_NAMES === "true";

export type ExportRow = {
  id: string;
  name_ar?: string;
  name_fr?: string;
  birth_year: number | null;
  age: number | null;
  death_date: string | null;
  death_place_ar: string;
  death_place_fr: string;
  region_code: string | null;
  region_ar: string | null;
  region_fr: string | null;
  latitude: number | null;
  longitude: number | null;
  is_demo: boolean;
  permalink: string;
};

const round2 = (n: number | null) => (n == null ? null : Math.round(n * 100) / 100);

export async function exportMartyrs(base: string): Promise<ExportRow[]> {
  const withNames = exportIncludesNames();
  const rows = await db
    .select({
      publicId: martyrs.publicId,
      firstNameAr: martyrs.firstNameAr, lastNameAr: martyrs.lastNameAr,
      firstNameFr: martyrs.firstNameFr, lastNameFr: martyrs.lastNameFr,
      birthYear: sql<number | null>`extract(year from ${martyrs.birthDate})::int`,
      age: sql<number | null>`extract(year from age(${martyrs.deathDate}, ${martyrs.birthDate}))::int`,
      deathDate: martyrs.deathDate,
      deathPlaceAr: martyrs.deathPlaceAr, deathPlaceFr: martyrs.deathPlaceFr,
      deathLat: martyrs.deathLat, deathLng: martyrs.deathLng,
      isDemo: martyrs.isDemo,
      regionCode: regions.code, regionAr: regions.nameAr, regionFr: regions.nameFr,
    })
    .from(martyrs)
    .leftJoin(regions, eq(regions.id, martyrs.regionId))
    .where(eq(martyrs.status, "published"))
    .orderBy(asc(martyrs.deathDate), asc(martyrs.id));
  return rows.map((r) => ({
    id: r.publicId,
    ...(withNames ? { name_ar: `${r.firstNameAr} ${r.lastNameAr}`.trim(), name_fr: `${r.firstNameFr} ${r.lastNameFr}`.trim() } : {}),
    birth_year: r.birthYear,
    age: r.age,
    death_date: r.deathDate,
    death_place_ar: r.deathPlaceAr,
    death_place_fr: r.deathPlaceFr,
    region_code: r.regionCode,
    region_ar: r.regionAr,
    region_fr: r.regionFr,
    latitude: round2(r.deathLat),
    longitude: round2(r.deathLng),
    is_demo: r.isDemo,
    permalink: permalink(base, r.publicId),
  }));
}

export async function exportMonuments(base: string) {
  const rows = await db
    .select({
      slug: monuments.slug, nameAr: monuments.nameAr, nameFr: monuments.nameFr, nameEn: monuments.nameEn,
      addressAr: monuments.addressAr, addressFr: monuments.addressFr, addressEn: monuments.addressEn, lat: monuments.lat, lng: monuments.lng, isDemo: monuments.isDemo,
      regionCode: regions.code,
      martyrCount: sql<number>`(select count(*)::int from monument_martyrs mm where mm.monument_id = ${monuments.id})`,
    })
    .from(monuments)
    .leftJoin(regions, eq(regions.id, monuments.regionId))
    .where(and(eq(monuments.status, "published")))
    .orderBy(asc(monuments.slug));
  return rows.map((r) => ({
    slug: r.slug,
    name_ar: r.nameAr,
    name_fr: r.nameFr,
    name_en: r.nameEn,
    address_ar: r.addressAr,
    address_fr: r.addressFr,
    address_en: r.addressEn,
    region_code: r.regionCode,
    latitude: r.lat,
    longitude: r.lng,
    martyr_count: r.martyrCount,
    is_demo: r.isDemo,
    page: monumentUrl(base, r.slug),
  }));
}

/** RFC 4180 CSV with a UTF-8 BOM, so spreadsheet software opens Arabic text correctly. */
export function toCsv(rows: Record<string, unknown>[], columns?: string[]): string {
  const cols = columns ?? (rows[0] ? Object.keys(rows[0]) : []);
  const cell = (v: unknown) => {
    if (v == null) return "";
    let s = String(v);
    // neutralise spreadsheet formula injection
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))];
  return `﻿${lines.join("\r\n")}\r\n`;
}
