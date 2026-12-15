/**
 * OpenAPI 3.1 description of the public API, written by hand so that it says exactly what
 * the handlers in src/app/api/v1 return. Every example value is fictional.
 */

type Schema = Record<string, unknown>;

const str = (description?: string, example?: unknown): Schema => ({ type: "string", ...(description && { description }), ...(example !== undefined && { example }) });
const nullable = (s: Schema): Schema => ({ ...s, type: [s.type as string, "null"] });
const ref = (name: string): Schema => ({ $ref: `#/components/schemas/${name}` });
const obj = (properties: Record<string, Schema>, description?: string): Schema => ({ type: "object", ...(description && { description }), properties });
const arr = (items: Schema): Schema => ({ type: "array", items });

const bi = (exAr: string, exFr: string): Schema => obj({ ar: str(undefined, exAr), fr: str(undefined, exFr) });
const tri = (exAr: string, exFr: string, exEn: string): Schema => obj({ ar: str(undefined, exAr), fr: str(undefined, exFr), en: str(undefined, exEn) });

const date = (description: string, example: string): Schema => ({ type: ["string", "null"], format: "date", description, example });
const coords: Schema = obj({ latitude: { type: "number", example: 35.17 }, longitude: { type: "number", example: 8.84 } });

const schemas: Record<string, Schema> = {
  Error: obj({ error: obj({ code: str("Stable machine-readable code", "not_found"), message: str("Human-readable explanation") }) }),
  RegionRef: obj({ code: str("Governorate code", "kasserine"), name: tri("القصرين", "Kasserine", "Kasserine") }),
  Region: obj({
    code: str("Governorate code, used by the `region` filters", "kasserine"),
    name: tri("القصرين", "Kasserine", "Kasserine"),
    latitude: { type: "number", example: 35.1676 },
    longitude: { type: "number", example: 8.8365 },
  }),
  MartyrSummary: obj({
    id: str("Permanent public identifier of the record", "ATH-0017"),
    name: bi("وسيم التليلي", "Wassim Tlili"),
    birth_date: date("Date of birth", "1989-04-12"),
    death_date: date("Date of martyrdom", "2011-01-09"),
    death_place: bi("القصرين", "Kasserine"),
    region: nullable(ref("RegionRef")),
    permalink: str("Permanent, shareable address of the record page", "https://example.tn/m/ATH-0017"),
    url: str("Address of the full record in this API", "https://example.tn/api/v1/martyrs/ATH-0017"),
  }, "Fictional example"),
  Martyr: obj({
    id: str("Permanent public identifier", "ATH-0017"),
    name: bi("وسيم التليلي", "Wassim Tlili"),
    first_name: bi("وسيم", "Wassim"),
    last_name: bi("التليلي", "Tlili"),
    father_name: bi("سالم", "Salem"),
    official_number: { type: ["integer", "null"], description: "Rank on the official list of martyrs", example: 17 },
    birth_date: date("Date of birth", "1989-04-12"),
    birth_place: bi("القصرين", "Kasserine"),
    death_date: date("Date of martyrdom", "2011-01-09"),
    death_place: bi("القصرين", "Kasserine"),
    coordinates: nullable(coords),
    region: nullable(ref("Region")),
    biography: tri("سيرة وجيزة…", "Courte biographie…", "Short biography…"),
    gallery: arr(obj({ kind: { type: "string", enum: ["portrait", "photo", "document"] }, url: str(undefined, "https://example.tn/media/m/2026/01/abc.webp"), caption: tri("صورة توضيحية", "Photo d'illustration", "Illustrative photo") })),
    testimonies: arr(obj({
      kind: { type: "string", enum: ["text", "photo", "audio", "video", "document"] },
      title: str(undefined, "شهادة الأخ"),
      relation: str("Relation of the witness to the martyr. The witness's name and contact are never published here.", "الأخ"),
      text: str("The testimony, or the text that accompanies an audio/video recording"),
      media_url: nullable(str()),
      media_type: nullable(str(undefined, "audio/mpeg")),
    }, "Only testimonies published with the family's consent for public display, and not withdrawn.")),
    memorials: arr(obj({ slug: str(undefined, "kasserine-martyrs-memorial"), name: tri("نصب شهداء القصرين", "Mémorial des martyrs de Kasserine", "Kasserine Martyrs Memorial"), url: str() })),
    candles: { type: "integer", description: "Memorial candles lit for this person", example: 12 },
    is_demo: { type: "boolean", description: "true for fictional demonstration data" },
    record_hash: str("SHA-256 fingerprint of the record, for citation and integrity checks"),
    updated_at: { type: "string", format: "date-time" },
    permalink: str(undefined, "https://example.tn/m/ATH-0017"),
  }, "Fictional example"),
  MonumentSummary: obj({
    slug: str(undefined, "kasserine-martyrs-memorial"),
    name: tri("نصب شهداء القصرين", "Mémorial des martyrs de Kasserine", "Kasserine Martyrs Memorial"),
    address: tri("ساحة الشهداء، وسط المدينة", "Place des Martyrs, centre-ville", "Martyrs' Square, city centre"),
    coordinates: coords,
    region: nullable(ref("RegionRef")),
    photo_url: nullable(str()),
    qr_url: str("Short address encoded in the QR plaque placed next to the memorial", "https://example.tn/q/7KQ2M9XA"),
    martyr_count: { type: "integer", example: 14 },
    page: str("Public page of the memorial"),
    url: str("Address of the memorial in this API"),
  }),
  Monument: obj({
    slug: str(undefined, "kasserine-martyrs-memorial"),
    name: tri("نصب شهداء القصرين", "Mémorial des martyrs de Kasserine", "Kasserine Martyrs Memorial"),
    story: tri("قصة النصب…", "Histoire du mémorial…", "Story of the memorial…"),
    address: tri("ساحة الشهداء، وسط المدينة", "Place des Martyrs, centre-ville", "Martyrs' Square, city centre"),
    coordinates: coords,
    region: nullable(ref("Region")),
    photo_url: nullable(str()),
    qr_url: str("Short address encoded in the QR plaque placed next to the memorial", "https://example.tn/q/7KQ2M9XA"),
    martyrs: arr(obj({ id: str(undefined, "ATH-0017"), name: bi("وسيم التليلي", "Wassim Tlili"), death_date: date("Date of martyrdom", "2011-01-09"), permalink: str(), url: str() })),
    is_demo: { type: "boolean" },
    page: str(),
  }),
  Event: obj({
    date: { type: "string", format: "date", example: "2010-12-17" },
    title: tri("اندلاع الاحتجاجات في سيدي بوزيد", "Début des protestations à Sidi Bouzid", "Protests begin in Sidi Bouzid"),
    body: tri("", "", ""),
    region: nullable(str("Governorate code", "sidi-bouzid")),
    is_demo: { type: "boolean" },
  }),
  Stats: obj({
    totals: obj({ martyrs: { type: "integer" }, memorials: { type: "integer" }, testimonies: { type: "integer" }, candles: { type: "integer" } }),
    by_region: arr(obj({ code: str(), name: tri("القصرين", "Kasserine", "Kasserine"), count: { type: "integer" } })),
    by_day: arr(obj({ date: { type: "string", format: "date" }, count: { type: "integer" } })),
    by_age: arr(obj({
      band: { type: "string", enum: ["<18", "18-24", "25-34", "35-49", "50+"] },
      count: { type: ["integer", "null"], description: "null when the band holds fewer people than meta.k_anonymity" },
    })),
  }),
  ExportRow: obj({
    id: str(undefined, "ATH-0017"),
    name_ar: str("Present only when the foundation enabled names in bulk exports"),
    name_fr: str("Present only when the foundation enabled names in bulk exports"),
    birth_year: { type: ["integer", "null"], example: 1989 },
    age: { type: ["integer", "null"], example: 21 },
    death_date: date("Date of martyrdom", "2011-01-09"),
    death_place_ar: str(undefined, "القصرين"),
    death_place_fr: str(undefined, "Kasserine"),
    region_code: nullable(str(undefined, "kasserine")),
    region_ar: nullable(str()),
    region_fr: nullable(str()),
    latitude: { type: ["number", "null"], description: "Rounded to two decimals (about 1 km)" },
    longitude: { type: ["number", "null"], description: "Rounded to two decimals (about 1 km)" },
    is_demo: { type: "boolean" },
    permalink: str(),
  }),
  PageMeta: obj({ total: { type: "integer", example: 109 }, page: { type: "integer", example: 1 }, page_size: { type: "integer", example: 20 }, pages: { type: "integer", example: 6 } }),
  PageLinks: obj({ self: str(), next: nullable(str()), prev: nullable(str()) }),
};

type Param = { name: string; in: "query" | "path"; description: string; required?: boolean; schema: Schema; example?: unknown };
const q = (name: string, description: string, schema: Schema = { type: "string" }, example?: unknown): Param => ({ name, in: "query", description, schema, ...(example !== undefined && { example }) });

const okJson = (description: string, schema: Schema) => ({ description, content: { "application/json": { schema } } });
const errors = {
  "429": { description: "Rate limit exceeded (see the Retry-After header)", content: { "application/json": { schema: ref("Error") } } },
};
const notFound = { "404": { description: "No published record matches", content: { "application/json": { schema: ref("Error") } } } };
const file = (description: string, type: string) => ({ "200": { description, content: { [type]: { schema: { type: "string" } } } }, ...errors });

const paths = {
  "/martyrs": {
    get: {
      operationId: "listMartyrs",
      tags: ["Martyrs"],
      summary: "Search and list published records",
      description:
        "Free-text search tolerates spelling differences between Arabic and French (محمّد / Mohamed / Mhamed), diacritics, hamza forms and typos. All filters combine.",
      parameters: [
        q("q", "Name to search, in Arabic or Latin script", { type: "string", maxLength: 80 }, "wassim tlili"),
        q("region", "Governorate code (see /regions)", { type: "string" }, "kasserine"),
        q("from", "Martyred on or after this date", { type: "string", format: "date" }, "2011-01-08"),
        q("to", "Martyred on or before this date", { type: "string", format: "date" }, "2011-01-10"),
        q("place", "Place of martyrdom, Arabic or French"),
        q("sort", "Ordering. Defaults to relevance when q is given, otherwise date", { type: "string", enum: ["relevance", "name", "date", "date_desc"] }),
        q("page", "Page number, from 1", { type: "integer", minimum: 1, default: 1 }),
        q("page_size", "Records per page", { type: "integer", minimum: 1, maximum: 100, default: 20 }),
      ],
      responses: {
        "200": okJson("A page of records", obj({ data: arr(ref("MartyrSummary")), meta: ref("PageMeta"), links: ref("PageLinks") })),
        "400": { description: "Invalid parameter", content: { "application/json": { schema: ref("Error") } } },
        ...errors,
      },
    },
  },
  "/martyrs/{publicId}": {
    get: {
      operationId: "getMartyr",
      tags: ["Martyrs"],
      summary: "One published record",
      parameters: [{ name: "publicId", in: "path", required: true, description: "Permanent public identifier", schema: { type: "string" }, example: "ATH-0017" }],
      responses: { "200": okJson("The record", obj({ data: ref("Martyr") })), ...notFound, ...errors },
    },
  },
  "/monuments": {
    get: {
      operationId: "listMonuments",
      tags: ["Memorials"],
      summary: "Published memorials",
      parameters: [q("region", "Governorate code", { type: "string" }, "tunis")],
      responses: { "200": okJson("All memorials", obj({ data: arr(ref("MonumentSummary")), meta: obj({ total: { type: "integer" } }) })), ...errors },
    },
  },
  "/monuments/{slug}": {
    get: {
      operationId: "getMonument",
      tags: ["Memorials"],
      summary: "One memorial and the martyrs it honours",
      parameters: [{ name: "slug", in: "path", required: true, description: "Memorial slug", schema: { type: "string" }, example: "kasserine-martyrs-memorial" }],
      responses: { "200": okJson("The memorial", obj({ data: ref("Monument") })), ...notFound, ...errors },
    },
  },
  "/regions": {
    get: {
      operationId: "listRegions",
      tags: ["Reference"],
      summary: "The 24 governorates",
      parameters: [],
      responses: { "200": okJson("Governorates", obj({ data: arr(ref("Region")), meta: obj({ total: { type: "integer" } }) })), ...errors },
    },
  },
  "/events": {
    get: {
      operationId: "listEvents",
      tags: ["Reference"],
      summary: "Timeline of the revolution, oldest first",
      parameters: [],
      responses: { "200": okJson("Events", obj({ data: arr(ref("Event")), meta: obj({ total: { type: "integer" } }) })), ...errors },
    },
  },
  "/stats": {
    get: {
      operationId: "getStats",
      tags: ["Statistics"],
      summary: "Aggregated figures",
      description: "Counts by governorate, by day and by age band. Age bands holding fewer people than meta.k_anonymity are returned as null so that nobody can be singled out.",
      parameters: [],
      responses: { "200": okJson("Statistics", obj({ data: ref("Stats"), meta: obj({ k_anonymity: { type: "integer", example: 3 } }) })), ...errors },
    },
  },
  "/export/martyrs.csv": {
    get: { operationId: "exportMartyrsCsv", tags: ["Open data"], summary: "Bulk export, CSV (UTF-8 with BOM)", description: "Non-personal by default: no names, coordinates rounded to about one kilometre.", parameters: [], responses: file("CSV file", "text/csv") },
  },
  "/export/martyrs.json": {
    get: {
      operationId: "exportMartyrsJson", tags: ["Open data"], summary: "Bulk export, JSON", parameters: [],
      responses: { "200": okJson("JSON file", obj({ generated_at: { type: "string", format: "date-time" }, includes_names: { type: "boolean" }, count: { type: "integer" }, data: arr(ref("ExportRow")) })), ...errors },
    },
  },
  "/export/martyrs.geojson": {
    get: { operationId: "exportMartyrsGeoJson", tags: ["Open data"], summary: "Bulk export, GeoJSON points", parameters: [], responses: file("GeoJSON FeatureCollection", "application/geo+json") },
  },
  "/export/monuments.csv": {
    get: { operationId: "exportMonumentsCsv", tags: ["Open data"], summary: "Memorials, CSV (UTF-8 with BOM)", parameters: [], responses: file("CSV file", "text/csv") },
  },
  "/openapi.json": {
    get: { operationId: "getOpenApi", tags: ["Reference"], summary: "This document", parameters: [], responses: { "200": okJson("OpenAPI 3.1 document", { type: "object" }) } },
  },
} as const;

export function buildOpenApi(base: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: "Athar — open API of the digital register of the memory of the revolution",
      version: "1.0.0",
      description:
        "Read-only access to the published records of the register: martyrs, memorials, timeline and statistics. " +
        "No account or key is needed. Only published content is served; testimonies appear only with the family's consent " +
        "for public display, and contact details of families are never exposed. Limit: 120 requests per minute per client.",
    },
    servers: [{ url: `${base}/api/v1` }],
    tags: [{ name: "Martyrs" }, { name: "Memorials" }, { name: "Reference" }, { name: "Statistics" }, { name: "Open data" }],
    paths,
    components: { schemas },
  };
}

/* ------------------------------------------------ flat view for the docs page */

export type EndpointDoc = {
  path: string;
  tag: string;
  summary: string;
  description?: string;
  params: { name: string; in: string; description: string; type: string; example?: string }[];
};

function typeOf(s: Schema): string {
  const t = Array.isArray(s.type) ? (s.type as string[]).filter((x) => x !== "null").join(" | ") : String(s.type ?? "string");
  const extra: string[] = [];
  if (s.format) extra.push(String(s.format));
  if (Array.isArray(s.enum)) extra.push((s.enum as string[]).join(" | "));
  if (s.maximum != null) extra.push(`≤ ${s.maximum}`);
  return extra.length ? `${t} (${extra.join(", ")})` : t;
}

export function listEndpoints(): EndpointDoc[] {
  return Object.entries(paths).map(([path, item]) => {
    const op = item.get as { tags: readonly string[]; summary: string; description?: string; parameters: readonly Param[] };
    return {
      path,
      tag: op.tags[0],
      summary: op.summary,
      description: op.description,
      params: op.parameters.map((p) => ({
        name: p.name,
        in: p.in,
        description: p.description,
        type: typeOf(p.schema),
        example: p.example != null ? String(p.example) : undefined,
      })),
    };
  });
}

export type SchemaDoc = { name: string; fields: { name: string; type: string; description: string }[] };

function describeType(s: Schema): string {
  if (s.$ref) return String(s.$ref).split("/").pop()!;
  if (s.type === "array" && s.items) return `${describeType(s.items as Schema)}[]`;
  if (s.type === "object" && s.properties) return `{ ${Object.keys(s.properties as object).join(", ")} }`;
  if (Array.isArray(s.type) && s.$ref === undefined && (s as Schema).properties) return "object | null";
  return typeOf(s);
}

export function listSchemas(): SchemaDoc[] {
  return Object.entries(schemas).map(([name, s]) => ({
    name,
    fields: Object.entries((s.properties ?? {}) as Record<string, Schema>).map(([field, fs]) => ({
      name: field,
      type: describeType(fs),
      description: String(fs.description ?? ""),
    })),
  }));
}
