/**
 * Creates the throwaway test database, applies the real migrations and loads a small fixture.
 * Every person in the fixture is fictional.
 */
import { encryptContact, testimonyContext } from "../src/lib/contact-crypto";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { buildSearchColumns } from "../src/lib/names";
import { baseDatabaseUrl, testDatabaseUrl } from "./helpers/urls";

type M = [id: string, fAr: string, lAr: string, fFr: string, lFr: string, region: string, death: string, placeAr: string, placeFr: string, birth: string | null, status?: string];

const MARTYRS: M[] = [
  ["ATH-T001", "وسيم", "التليلي", "Wassim", "Tlili", "kasserine", "2011-01-09", "القصرين", "Kasserine", "1990-03-02"],
  ["ATH-T002", "غسان", "البوغانمي", "Ghassen", "Boughanmi", "tunis", "2011-01-13", "تونس العاصمة", "Tunis", "1970-06-11"],
  ["ATH-T003", "صلاح الدين", "بن عمر", "Slaheddine", "Ben Amor", "sidi-bouzid", "2010-12-24", "منزل بوزيان", "Menzel Bouzaiane", "1984-09-20"],
  ["ATH-T004", "عبد القادر", "الطرابلسي", "Abdelkader", "Trabelsi", "kasserine", "2011-01-10", "تالة", "Thala", "1995-01-15"],
  ["ATH-T005", "منال", "الشابي", "Manel", "Chebbi", "tunis", "2011-01-14", "تونس العاصمة", "Tunis", null],
  ["ATH-T900", "خليل", "الدريدي", "Khalil", "Dridi", "tunis", "2011-01-12", "تونس العاصمة", "Tunis", "1991-02-02", "draft"],
];
const FIRST: [string, string][] = [["أنيس", "Anis"], ["هيثم", "Haythem"], ["بلال", "Bilel"], ["رمزي", "Ramzi"], ["مروان", "Marouane"]];
const LAST: [string, string][] = [["الزريبي", "Zribi"], ["المحمدي", "Mhamdi"], ["العكرمي", "Akermi"]];
let n = 0;
for (const f of FIRST) for (const l of LAST) {
  n++;
  MARTYRS.push([`ATH-F${String(n).padStart(3, "0")}`, f[0], l[0], f[1], l[1], "sfax", "2011-01-12", "صفاقس", "Sfax", "1988-05-05"]);
}

const REGIONS: [string, string, string, string, number, number][] = [
  ["tunis", "تونس", "Tunis", "Tunis", 36.8065, 10.1815],
  ["kasserine", "القصرين", "Kasserine", "Kasserine", 35.1676, 8.8365],
  ["sidi-bouzid", "سيدي بوزيد", "Sidi Bouzid", "Sidi Bouzid", 35.0382, 9.4849],
  ["sfax", "صفاقس", "Sfax", "Sfax", 34.7406, 10.7603],
];

export default async function setup() {
  const admin = new Client({ connectionString: baseDatabaseUrl(), connectionTimeoutMillis: 3000 });
  try {
    await admin.connect();
  } catch {
    console.warn("! PostgreSQL unreachable: database-backed tests will be skipped");
    return;
  }
  const testUrl = testDatabaseUrl();
  const dbName = new URL(testUrl).pathname.slice(1);
  if (!/^[a-z0-9_]+_test$/.test(dbName)) throw new Error(`refusing to use "${dbName}" as a test database (name must end with _test)`);
  const exists = await admin.query("select 1 from pg_database where datname = $1", [dbName]);
  if (!exists.rowCount) await admin.query(`create database "${dbName}"`);
  await admin.end();

  const db = new Client({ connectionString: testUrl });
  await db.connect();
  await migrate(drizzle(db), { migrationsFolder: "./drizzle" });
  await db.query(`truncate regions, martyrs, media, monuments, monument_martyrs, testimonies, events, candles,
    users, sessions, login_attempts, audit_log, notifications, rate_hits restart identity cascade`);

  for (const r of REGIONS) {
    await db.query("insert into regions (code, name_ar, name_fr, name_en, lat, lng) values ($1,$2,$3,$4,$5,$6)", r);
  }
  const ids: Record<string, number> = {};
  for (const [pid, fAr, lAr, fFr, lFr, region, death, pAr, pFr, birth, status] of MARTYRS) {
    const s = buildSearchColumns({ firstNameAr: fAr, lastNameAr: lAr, firstNameFr: fFr, lastNameFr: lFr });
    const res = await db.query(
      `insert into martyrs (public_id, first_name_ar, last_name_ar, first_name_fr, last_name_fr, birth_date, death_date,
         death_place_ar, death_place_fr, death_lat, death_lng, region_id, bio_ar, bio_fr, bio_en, status, is_demo,
         search_key, search_key_compact, search_text, record_hash)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,
         (select lat from regions where code = $10), (select lng from regions where code = $10),
         (select id from regions where code = $10), $11, 'Biographie fictive.', 'Fictional biography.', $12, true, $13, $14, $15, 'hash-' || $1)
       returning id`,
      [pid, fAr, lAr, fFr, lFr, birth, death, pAr, pFr, region, status === "draft" ? "DRAFT-BIO" : "سيرة وهميّة.", status ?? "published",
        s.searchKey, s.searchKeyCompact, s.searchText],
    );
    ids[pid] = res.rows[0].id;
  }
  await db.query("update martyrs set father_name_ar = 'المثالي', official_number = 17, marital_status = 'widowed' where public_id = 'ATH-T001'");

  const mo = await db.query(
    `insert into monuments (slug, qr_code, name_ar, name_fr, name_en, story_ar, region_id, lat, lng, photo, status, is_demo) values
       ('test-memorial', 'TESTQR01', 'نصب تجريبي', 'Mémorial de test', 'Test memorial', 'قصة وهميّة.', (select id from regions where code = 'kasserine'), 35.17, 8.83, '/demo/monument-1.webp', 'published', true),
       ('draft-memorial', 'TESTQR02', 'نصب غير منشور', '', '', '', (select id from regions where code = 'tunis'), 36.8, 10.18, '', 'draft', true)
     returning id`,
  );
  await db.query("insert into monument_martyrs (monument_id, martyr_id) values ($1,$2), ($1,$3), ($1,$4)", [
    mo.rows[0].id, ids["ATH-T001"], ids["ATH-T004"], ids["ATH-T900"],
  ]);

  const t = (status: string, scope: string, body: string, withdrawn = false) => {
    const code = `TRK${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
    return db.query(
      `insert into testimonies (tracking_code, martyr_id, author_name, relation, contact, kind, title, body, consent_scope,
         consent_at, consent_withdrawn_at, status, is_demo)
       values ($1, $2, 'AUTHOR-PRIVATE', 'الأخ', $7, 'text', 'شهادة', $3, $4, now(), $5, $6, true)`,
      [code, ids["ATH-T001"], body, scope, withdrawn ? new Date() : null, status,
        encryptContact("SECRET-CONTACT-1", testimonyContext(code))],
    );
  };
  await t("published", "public", "PUBLIC-TESTIMONY");
  await t("published", "researchers", "RESEARCHERS-ONLY");
  await t("proposed", "public", "NOT-REVIEWED");
  await t("published", "public", "WITHDRAWN-TEXT", true);

  await db.query(
    `insert into events (date, title_ar, title_fr, title_en, region_id, is_demo) values
       ('2010-12-17', 'حدث أوّل', 'Premier événement', 'First event', (select id from regions where code = 'sidi-bouzid'), true),
       ('2011-01-14', 'حدث ثانٍ', 'Second événement', 'Second event', null, true)`,
  );
  await db.query("insert into candles (martyr_id, status, ip_hash) values ($1, 'approved', 'IPHASH-PRIVATE')", [ids["ATH-T001"]]);
  await db.end();
}
