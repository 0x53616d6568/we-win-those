import { afterAll, describe, expect, it } from "vitest";
import { dbUp, FX, SECRETS } from "./helpers/db";

const ORIGIN = "http://athar.test";
const get = (path: string, ip = "198.51.100.1") => new Request(`${ORIGIN}${path}`, { headers: { "x-forwarded-for": ip } });
const params = <T extends object>(p: T) => ({ params: Promise.resolve(p) });

/** Keys that must never appear at any depth of a public response. */
const FORBIDDEN_KEYS = /^(contact|author|author_name|authorname|email|phone|ip|ip_hash|iphash|tracking_code|trackingcode|password|password_hash|search_key|searchkey|search_text|review_note|reviewnote|qr_code|consent_scope)$/i;

function keysOf(v: unknown, out: string[] = []): string[] {
  if (Array.isArray(v)) v.forEach((x) => keysOf(x, out));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.push(k); keysOf(x, out); }
  return out;
}

function expectClean(body: unknown) {
  const text = JSON.stringify(body);
  for (const s of SECRETS) expect(text, `leaked ${s}`).not.toContain(s);
  expect(text).not.toContain("IPHASH-PRIVATE");
  expect(keysOf(body).filter((k) => FORBIDDEN_KEYS.test(k))).toEqual([]);
}

describe.skipIf(!dbUp)("public API /api/v1 (database)", async () => {
  delete process.env.SITE_URL;
  delete process.env.OPEN_DATA_INCLUDE_NAMES;
  const list = await import("@/app/api/v1/martyrs/route");
  const one = await import("@/app/api/v1/martyrs/[publicId]/route");
  const monuments = await import("@/app/api/v1/monuments/route");
  const monument = await import("@/app/api/v1/monuments/[slug]/route");
  const regions = await import("@/app/api/v1/regions/route");
  const events = await import("@/app/api/v1/events/route");
  const stats = await import("@/app/api/v1/stats/route");
  const openapi = await import("@/app/api/v1/openapi.json/route");
  const csv = await import("@/app/api/v1/export/martyrs.csv/route");
  const jsonExport = await import("@/app/api/v1/export/martyrs.json/route");
  const geo = await import("@/app/api/v1/export/martyrs.geojson/route");
  const monCsv = await import("@/app/api/v1/export/monuments.csv/route");
  const health = await import("@/app/api/health/route");
  const { guard, toCsv, API_RATE_MAX } = await import("@/lib/api");
  const { pool } = await import("@/db");
  afterAll(() => pool.end());

  it("lists published records with pagination meta and links", async () => {
    const res = await list.GET(get("/api/v1/martyrs?page_size=8"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(res.headers.get("cache-control")).toBe("public, max-age=60");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    const body = await res.json();
    expect(body.meta).toEqual({ total: FX.total, page: 1, page_size: 8, pages: 3 });
    expect(body.data).toHaveLength(8);
    expect(body.links.prev).toBeNull();
    expect(body.links.next).toBe(`${ORIGIN}/api/v1/martyrs?page_size=8&page=2`);
    expect(Object.keys(body.data[0]).sort()).toEqual(["birth_date", "death_date", "death_place", "id", "name", "permalink", "region", "url"]);
    expectClean(body);
  });

  it("walks the pages through links.next until the end", async () => {
    const seen = new Set<string>();
    let url: string | null = `${ORIGIN}/api/v1/martyrs?page_size=7`;
    let hops = 0;
    while (url && hops++ < 10) {
      const body = await (await list.GET(new Request(url))).json();
      body.data.forEach((m: { id: string }) => seen.add(m.id));
      url = body.links.next;
    }
    expect(seen.size).toBe(FX.total);
    expect(seen.has(FX.draft)).toBe(false);
  });

  it("searches across scripts and applies filters", async () => {
    const byName = await (await list.GET(get("/api/v1/martyrs?q=wassim+tlili"))).json();
    expect(byName.data[0].id).toBe(FX.wassim);
    expect(byName.data[0].name).toEqual({ ar: "وسيم التليلي", fr: "Wassim Tlili" });
    expect(byName.data[0].permalink).toBe(`${ORIGIN}/m/${FX.wassim}`);
    expect(byName.data[0].region.code).toBe("kasserine");

    const filtered = await (await list.GET(get("/api/v1/martyrs?region=kasserine&from=2011-01-10&to=2011-01-10"))).json();
    expect(filtered.data.map((m: { id: string }) => m.id)).toEqual([FX.abdelkader]);
  });

  it("caps page_size at 100 and falls back on bad paging values", async () => {
    expect((await (await list.GET(get("/api/v1/martyrs?page_size=100000"))).json()).meta.page_size).toBe(100);
    expect((await (await list.GET(get("/api/v1/martyrs?page=-3&page_size=abc"))).json()).meta).toMatchObject({ page: 1, page_size: 20 });
  });

  it("answers 400 with the standard error shape for invalid parameters", async () => {
    for (const path of ["/api/v1/martyrs?from=14-01-2011", "/api/v1/martyrs?to=yesterday", "/api/v1/martyrs?sort=password"]) {
      const res = await list.GET(get(path));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body).toEqual({ error: { code: "invalid_parameter", message: expect.any(String) } });
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("returns one record with trilingual fields and only the consented public testimony", async () => {
    const res = await one.GET(get(`/api/v1/martyrs/${FX.wassim}`), params({ publicId: FX.wassim }));
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.id).toBe(FX.wassim);
    expect(data.biography).toEqual({ ar: "سيرة وهميّة.", fr: "Biographie fictive.", en: "Fictional biography." });
    expect(data.region).toMatchObject({ code: "kasserine", name: { ar: "القصرين", fr: "Kasserine", en: "Kasserine" } });
    expect(data.coordinates).toEqual({ latitude: expect.any(Number), longitude: expect.any(Number) });
    expect(data.permalink).toBe(`${ORIGIN}/m/${FX.wassim}`);
    expect(data).toMatchObject({ official_number: 17, father_name: { ar: "المثالي", fr: "" } });
    expect(JSON.stringify(data)).not.toContain("widowed"); // marital status is for staff only
    expect(data.record_hash).toBe(`hash-${FX.wassim}`);
    expect(data.is_demo).toBe(true);
    expect(data.memorials.map((m: { slug: string }) => m.slug)).toEqual([FX.monument]);
    // four testimonies exist for this person: researchers-only, unreviewed and withdrawn ones stay out
    expect(data.testimonies).toHaveLength(1);
    expect(data.testimonies[0]).toEqual({ kind: "text", title: "شهادة", relation: "الأخ", text: "PUBLIC-TESTIMONY", media_url: null, media_type: null });
    expectClean(data);
  });

  it("answers 404 for an unknown id, a malformed id and a draft", async () => {
    for (const id of ["ATH-9999", "../../etc/passwd", "x".repeat(200), FX.draft]) {
      const res = await one.GET(get(`/api/v1/martyrs/${encodeURIComponent(id)}`), params({ publicId: id }));
      expect(res.status, id).toBe(404);
      const body = await res.json();
      expect(body.error.code).toBe("not_found");
      expectClean(body);
    }
  });

  it("lists memorials, without drafts, and filters by governorate", async () => {
    const body = await (await monuments.GET(get("/api/v1/monuments"))).json();
    expect(body.data.map((m: { slug: string }) => m.slug)).toEqual([FX.monument]);
    expect(body.data[0]).toMatchObject({
      name: { ar: "نصب تجريبي", fr: "Mémorial de test", en: "Test memorial" },
      photo_url: `${ORIGIN}/demo/monument-1.webp`,
      coordinates: { latitude: 35.17, longitude: 8.83 },
    });
    expect((await (await monuments.GET(get("/api/v1/monuments?region=tunis"))).json()).data).toEqual([]);
    expectClean(body);
  });

  it("returns one memorial with its published martyrs only", async () => {
    const res = await monument.GET(get(`/api/v1/monuments/${FX.monument}`), params({ slug: FX.monument }));
    const { data } = await res.json();
    // the draft record linked to this memorial is not listed
    expect(data.martyrs.map((m: { id: string }) => m.id).sort()).toEqual([FX.wassim, FX.abdelkader].sort());
    expect(data.qr_url).toBe(`${ORIGIN}/q/TESTQR01`);
    expect(data.story.ar).toBe("قصة وهميّة.");
    expectClean(data);
    const draft = await monument.GET(get(`/api/v1/monuments/${FX.draftMonument}`), params({ slug: FX.draftMonument }));
    expect(draft.status).toBe(404);
  });

  it("serves governorates and the timeline", async () => {
    const r = await (await regions.GET(get("/api/v1/regions"))).json();
    expect(r.meta.total).toBe(4);
    expect(r.data.find((x: { code: string }) => x.code === "sfax")).toEqual({ code: "sfax", name: { ar: "صفاقس", fr: "Sfax", en: "Sfax" }, latitude: 34.7406, longitude: 10.7603 });
    const e = await (await events.GET(get("/api/v1/events"))).json();
    expect(e.data.map((x: { date: string }) => x.date)).toEqual(["2010-12-17", "2011-01-14"]);
    expect(e.data[0]).toMatchObject({ title: { ar: "حدث أوّل", fr: "Premier événement", en: "First event" }, region: "sidi-bouzid" });
    expect(e.data[1].region).toBeNull();
  });

  it("gives aggregated statistics and masks small age bands", async () => {
    const { data, meta } = await (await stats.GET(get("/api/v1/stats"))).json();
    expect(meta.k_anonymity).toBe(3);
    expect(data.totals).toEqual({ martyrs: FX.total, memorials: 1, testimonies: 2, candles: 1 });
    expect(data.by_region.find((r: { code: string }) => r.code === "sfax").count).toBe(15);
    expect(data.by_region.reduce((s: number, r: { count: number }) => s + r.count, 0)).toBe(FX.total);
    const band = (b: string) => data.by_age.find((a: { band: string }) => a.band === b).count;
    expect(band("18-24")).toBe(16); // 15 + one more, a group large enough to publish
    expect(band("<18")).toBeNull(); // one person only: masked
    expect(band("25-34")).toBeNull();
    expect(band("35-49")).toBeNull();
    expect(band("50+")).toBe(0);
  });

  it("exports a CSV with a BOM, a header row and no names by default", async () => {
    const res = await csv.GET(get("/api/v1/export/martyrs.csv"));
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="athar-martyrs.csv"');
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder().decode(bytes);
    const lines = text.trim().split("\r\n");
    expect(lines[0].replace("﻿", "")).toBe("id,birth_year,age,death_date,death_place_ar,death_place_fr,region_code,region_ar,region_fr,latitude,longitude,is_demo,permalink");
    expect(lines).toHaveLength(FX.total + 1);
    expect(text).toContain("القصرين");
    expect(text).not.toContain("Wassim");
    expect(text).not.toContain("وسيم");
    expect(text).not.toContain(FX.draft);
    for (const s of SECRETS) expect(text).not.toContain(s);
  });

  it("includes names in the export only when the foundation switches them on", async () => {
    process.env.OPEN_DATA_INCLUDE_NAMES = "true";
    try {
      const body = JSON.parse(await (await jsonExport.GET(get("/api/v1/export/martyrs.json"))).text());
      expect(body.includes_names).toBe(true);
      expect(body.data.find((r: { id: string }) => r.id === FX.wassim)).toMatchObject({ name_ar: "وسيم التليلي", name_fr: "Wassim Tlili" });
    } finally {
      delete process.env.OPEN_DATA_INCLUDE_NAMES;
    }
    const body = JSON.parse(await (await jsonExport.GET(get("/api/v1/export/martyrs.json"))).text());
    expect(body.includes_names).toBe(false);
    expect(body.count).toBe(FX.total);
    const row = body.data.find((r: { id: string }) => r.id === FX.wassim);
    expect(row).not.toHaveProperty("name_ar");
    expect(row).toMatchObject({ birth_year: 1990, age: 20, death_date: "2011-01-09", region_code: "kasserine", latitude: 35.17, longitude: 8.84 });
    expectClean(body);
  });

  it("exports GeoJSON points and the memorials CSV", async () => {
    const g = JSON.parse(await (await geo.GET(get("/api/v1/export/martyrs.geojson"))).text());
    expect(g.type).toBe("FeatureCollection");
    expect(g.features).toHaveLength(FX.total);
    expect(g.features[0].geometry.type).toBe("Point");
    expect(g.features[0].geometry.coordinates).toHaveLength(2);
    expect(g.features[0].properties).not.toHaveProperty("latitude");
    const m = await (await monCsv.GET(get("/api/v1/export/monuments.csv"))).text();
    expect(m.trim().split("\r\n")).toHaveLength(2);
    expect(m).toContain("test-memorial");
    expect(m).not.toContain("draft-memorial");
    expect(m).not.toContain("TESTQR");
  });

  it("escapes CSV cells and neutralises spreadsheet formulas", () => {
    const out = toCsv([{ a: 'say "hi", twice', b: "=HYPERLINK(\"http://x\")", c: "line\nbreak", d: null, e: -5 }]);
    expect(out).toBe('﻿a,b,c,d,e\r\n"say ""hi"", twice","\'=HYPERLINK(""http://x"")","line\nbreak",,\'-5\r\n');
  });

  it("describes itself: every route of the API is in the OpenAPI document", async () => {
    const doc = await (await openapi.GET(get("/api/v1/openapi.json"))).json();
    expect(doc.openapi).toBe("3.1.0");
    expect(doc.servers[0].url).toBe(`${ORIGIN}/api/v1`);
    expect(Object.keys(doc.paths).sort()).toEqual([
      "/events", "/export/martyrs.csv", "/export/martyrs.geojson", "/export/martyrs.json", "/export/monuments.csv",
      "/martyrs", "/martyrs/{publicId}", "/monuments", "/monuments/{slug}", "/openapi.json", "/regions", "/stats",
    ]);
    // every $ref points to a schema that exists
    const refs = JSON.stringify(doc).match(/#\/components\/schemas\/\w+/g) ?? [];
    for (const r of refs) expect(doc.components.schemas).toHaveProperty(r.split("/").pop()!);
  });

  it("the documented fields of a record are exactly the fields the API returns", async () => {
    const doc = await (await openapi.GET(get("/api/v1/openapi.json"))).json();
    const { data } = await (await one.GET(get(`/api/v1/martyrs/${FX.wassim}`), params({ publicId: FX.wassim }))).json();
    expect(Object.keys(data).sort()).toEqual(Object.keys(doc.components.schemas.Martyr.properties).sort());
    const listBody = await (await list.GET(get("/api/v1/martyrs?page_size=1"))).json();
    expect(Object.keys(listBody.data[0]).sort()).toEqual(Object.keys(doc.components.schemas.MartyrSummary.properties).sort());
    const mo = await (await monument.GET(get(`/api/v1/monuments/${FX.monument}`), params({ slug: FX.monument }))).json();
    expect(Object.keys(mo.data).sort()).toEqual(Object.keys(doc.components.schemas.Monument.properties).sort());
  });

  it("answers CORS preflight", () => {
    const res = list.OPTIONS();
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-methods")).toBe("GET, OPTIONS");
  });

  it("limits each client to 120 requests a minute, then answers 429 with Retry-After", async () => {
    const ip = `192.0.2.${Math.floor(Math.random() * 200) + 1}-${Date.now()}`;
    for (let i = 0; i < API_RATE_MAX; i++) expect(await guard(get("/api/v1/regions", ip))).toBeNull();
    const blocked = await regions.GET(get("/api/v1/regions", ip));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect((await blocked.json()).error.code).toBe("rate_limited");
    // another client is not affected
    expect((await regions.GET(get("/api/v1/regions", `${ip}-other`))).status).toBe(200);
  });

  it("health check reports the database", async () => {
    const res = await health.GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", db: true });
  });
});
