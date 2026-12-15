import {
  pgTable, serial, text, integer, boolean, timestamp, date, doublePrecision,
  jsonb, primaryKey, index, uniqueIndex, pgEnum,
} from "drizzle-orm/pg-core";

export const recordStatus = pgEnum("record_status", ["draft", "published"]);
export const testimonyStatus = pgEnum("testimony_status", ["proposed", "in_review", "published", "rejected"]);
export const testimonyKind = pgEnum("testimony_kind", ["text", "photo", "audio", "video", "document"]);
export const consentScope = pgEnum("consent_scope", ["public", "researchers", "archive"]);
export const candleStatus = pgEnum("candle_status", ["pending", "approved", "rejected"]);
export const userRole = pgEnum("user_role", ["admin", "editor", "reviewer"]);

export const regions = pgTable("regions", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameFr: text("name_fr").notNull(),
  nameEn: text("name_en").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
});

export const martyrs = pgTable("martyrs", {
  id: serial("id").primaryKey(),
  publicId: text("public_id").notNull().unique(),
  firstNameAr: text("first_name_ar").notNull(),
  lastNameAr: text("last_name_ar").notNull(),
  firstNameFr: text("first_name_fr").notNull().default(""),
  lastNameFr: text("last_name_fr").notNull().default(""),
  fatherNameAr: text("father_name_ar").notNull().default(""),
  fatherNameFr: text("father_name_fr").notNull().default(""),
  officialNumber: integer("official_number"), // rank on the official list of martyrs
  maritalStatus: text("marital_status").notNull().default(""), // single | married | divorced | widowed; staff only
  birthDate: date("birth_date", { mode: "string" }),
  birthPlaceAr: text("birth_place_ar").notNull().default(""),
  birthPlaceFr: text("birth_place_fr").notNull().default(""),
  deathDate: date("death_date", { mode: "string" }),
  deathPlaceAr: text("death_place_ar").notNull().default(""),
  deathPlaceFr: text("death_place_fr").notNull().default(""),
  deathLat: doublePrecision("death_lat"),
  deathLng: doublePrecision("death_lng"),
  regionId: integer("region_id").references(() => regions.id),
  bioAr: text("bio_ar").notNull().default(""),
  bioFr: text("bio_fr").notNull().default(""),
  bioEn: text("bio_en").notNull().default(""),
  status: recordStatus("status").notNull().default("draft"),
  isDemo: boolean("is_demo").notNull().default(false),
  // search columns, maintained by src/lib/names.ts
  searchKey: text("search_key").notNull().default(""),
  searchKeyCompact: text("search_key_compact").notNull().default(""),
  searchText: text("search_text").notNull().default(""),
  recordHash: text("record_hash").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("martyrs_region_idx").on(t.regionId),
  index("martyrs_death_date_idx").on(t.deathDate),
  index("martyrs_status_idx").on(t.status),
]);

export const media = pgTable("media", {
  id: serial("id").primaryKey(),
  martyrId: integer("martyr_id").notNull().references(() => martyrs.id, { onDelete: "cascade" }),
  kind: text("kind").notNull().default("photo"), // portrait | photo | document
  path: text("path").notNull(),
  captionAr: text("caption_ar").notNull().default(""),
  captionFr: text("caption_fr").notNull().default(""),
  captionEn: text("caption_en").notNull().default(""),
  sort: integer("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("media_martyr_idx").on(t.martyrId)]);

export const monuments = pgTable("monuments", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  qrCode: text("qr_code").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameFr: text("name_fr").notNull().default(""),
  nameEn: text("name_en").notNull().default(""),
  storyAr: text("story_ar").notNull().default(""),
  storyFr: text("story_fr").notNull().default(""),
  storyEn: text("story_en").notNull().default(""),
  addressAr: text("address_ar").notNull().default(""),
  addressFr: text("address_fr").notNull().default(""),
  addressEn: text("address_en").notNull().default(""),
  regionId: integer("region_id").references(() => regions.id),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  photo: text("photo").notNull().default(""),
  status: recordStatus("status").notNull().default("draft"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const monumentMartyrs = pgTable("monument_martyrs", {
  monumentId: integer("monument_id").notNull().references(() => monuments.id, { onDelete: "cascade" }),
  martyrId: integer("martyr_id").notNull().references(() => martyrs.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.monumentId, t.martyrId] }), index("monument_martyrs_martyr_idx").on(t.martyrId)]);

export const testimonies = pgTable("testimonies", {
  id: serial("id").primaryKey(),
  mailLocale: text("mail_locale").notNull().default("ar"),
  trackingCode: text("tracking_code").notNull().unique(),
  martyrId: integer("martyr_id").references(() => martyrs.id, { onDelete: "set null" }),
  martyrNameHint: text("martyr_name_hint").notNull().default(""),
  authorName: text("author_name").notNull(),
  relation: text("relation").notNull().default(""),
  contact: text("contact").notNull().default(""), // never public
  kind: testimonyKind("kind").notNull().default("text"),
  title: text("title").notNull().default(""),
  body: text("body").notNull().default(""), // text, or the companion transcript of audio/video
  filePath: text("file_path").notNull().default(""),
  videoStatus: text("video_status").notNull().default("none"),
  videoAttempts: integer("video_attempts").notNull().default(0),
  videoDue: timestamp("video_due", { withTimezone: true }).notNull().defaultNow(),
  playbackPath: text("playback_path").notNull().default(""),
  fileMime: text("file_mime").notNull().default(""),
  consentScope: consentScope("consent_scope").notNull().default("public"),
  consentAt: timestamp("consent_at", { withTimezone: true }),
  consentVersion: text("consent_version").notNull().default("v1"),
  consentWithdrawnAt: timestamp("consent_withdrawn_at", { withTimezone: true }),
  status: testimonyStatus("status").notNull().default("proposed"),
  reviewNote: text("review_note").notNull().default(""),
  reviewedBy: integer("reviewed_by").references(() => users.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("testimonies_status_idx").on(t.status), index("testimonies_martyr_idx").on(t.martyrId)]);

export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  date: date("date", { mode: "string" }).notNull(),
  titleAr: text("title_ar").notNull(),
  titleFr: text("title_fr").notNull().default(""),
  titleEn: text("title_en").notNull().default(""),
  bodyAr: text("body_ar").notNull().default(""),
  bodyFr: text("body_fr").notNull().default(""),
  bodyEn: text("body_en").notNull().default(""),
  regionId: integer("region_id").references(() => regions.id),
  isDemo: boolean("is_demo").notNull().default(false),
});

export const candles = pgTable("candles", {
  id: serial("id").primaryKey(),
  martyrId: integer("martyr_id").references(() => martyrs.id, { onDelete: "cascade" }),
  name: text("name").notNull().default(""),
  message: text("message").notNull().default(""),
  status: candleStatus("status").notNull().default("pending"),
  ipHash: text("ip_hash").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("candles_martyr_idx").on(t.martyrId), index("candles_created_idx").on(t.createdAt)]);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: userRole("role").notNull().default("reviewer"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
});

export const adminChallenges = pgTable("admin_challenges", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  binding: text("binding").notNull(),
  setup: text("setup"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const adminFactors = pgTable("admin_factors", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  secret: text("secret").notNull(),
  lastStep: integer("last_step").notNull(),
  recovery: text("recovery").array().notNull(),
});

export const sessions = pgTable("sessions", {
  mfaVerified: boolean("mfa_verified").notNull().default(false),
  id: text("id").primaryKey(), // sha256 of the cookie token
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const loginAttempts = pgTable("login_attempts", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  ipHash: text("ip_hash").notNull(),
  success: boolean("success").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("login_attempts_idx").on(t.email, t.at), index("login_attempts_ip_idx").on(t.ipHash, t.at)]);

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  actorId: integer("actor_id"),
  actorEmail: text("actor_email").notNull().default(""),
  action: text("action").notNull(),
  entity: text("entity").notNull().default(""),
  entityId: text("entity_id").notNull().default(""),
  summary: text("summary").notNull().default(""),
  details: jsonb("details"),
  ipHash: text("ip_hash").notNull().default(""),
  prevHash: text("prev_hash").notNull().default(""),
  hash: text("hash").notNull(),
}, (t) => [uniqueIndex("audit_hash_idx").on(t.hash)]);

export const notifications = pgTable("notifications", {
  mailStatus: text("mail_status").notNull().default("stored"),
  mailAttempts: integer("mail_attempts").notNull().default(0),
  mailDue: timestamp("mail_due", { withTimezone: true }).notNull().defaultNow(),
  id: serial("id").primaryKey(),
  role: text("role").notNull().default(""), // staff role targeted ("" = family outbox)
  recipient: text("recipient").notNull().default(""), // family contact for outbox entries
  kind: text("kind").notNull(),
  message: text("message").notNull(),
  link: text("link").notNull().default(""),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rateHits = pgTable("rate_hits", {
  id: serial("id").primaryKey(),
  bucket: text("bucket").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("rate_hits_idx").on(t.bucket, t.at)]);

export type Martyr = typeof martyrs.$inferSelect;
export type Monument = typeof monuments.$inferSelect;
export type Testimony = typeof testimonies.$inferSelect;
export type Region = typeof regions.$inferSelect;
export type User = typeof users.$inferSelect;
export type EventRow = typeof events.$inferSelect;
