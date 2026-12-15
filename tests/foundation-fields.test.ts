import { rm } from "node:fs/promises";
import sharp from "sharp";
import { expect, it, vi } from "vitest";
import { martyrRecordHash } from "@/lib/admin-data";
import { sha256 } from "@/lib/crypto";
import { parseDate } from "@/lib/importer";
import { buildSearchColumns } from "@/lib/names";
import { dbUp } from "./helpers/db";

// The foundation's record sheets: Tunisian month names, full name with the father's name, official rank.
it.each([["12 ديسمبر 1980", "1980-12-12"], ["  9 جانفي  2011 ", "2011-01-09"], ["1 أفريل 1990", "1990-04-01"], ["3 جويلية 1979", "1979-07-03"], ["31 أوت 1982", "1982-08-31"]])(
  "reads the date %s", (raw, iso) => expect(parseDate(raw)).toBe(iso));

it.each(["31 فيفري 1985", "9 شيء 2011", "جانفي 2011"])("refuses the date %s", (raw) => expect(parseDate(raw)).toBeUndefined());

it("finds a record by the full name of the official list", () => {
  const { searchText } = buildSearchColumns({ firstNameAr: "سليم", lastNameAr: "الوهمي", fatherNameAr: "المثالي" });
  expect(searchText).toContain("سليم بن المثالي الوهمي");
});

it("keeps the fingerprint of records without the new fields, and covers the fields once filled in", () => {
  const m = {
    publicId: "ATH-0001", firstNameAr: "سليم", lastNameAr: "الوهمي", firstNameFr: "Slim", lastNameFr: "Elwahmi",
    birthDate: null, deathDate: "2011-01-09", deathPlaceAr: "", bioAr: "", fatherNameAr: "", fatherNameFr: "", officialNumber: null,
  };
  const names = { firstNameAr: "سليم", lastNameAr: "الوهمي", firstNameFr: "Slim", lastNameFr: "Elwahmi" };
  const before = sha256(JSON.stringify(["ATH-0001", names, null, "2011-01-09", "", ""]));
  expect(martyrRecordHash(m)).toBe(before);
  expect(martyrRecordHash({ ...m, officialNumber: 7 })).not.toBe(before);
});

vi.mock("@/lib/auth", () => ({ requireUser: async () => ({ id: null, email: "test" }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (f: unknown) => f }));
vi.mock("@/lib/clamav", () => ({ scanUpload: async () => "clean" }));

it.skipIf(!dbUp)("saves the new fields from the staff form and keeps a single portrait", async () => {
  const { pool } = await import("@/db");
  const { addMedia, saveMartyr } = await import("@/app/admin/actions/martyrs");
  const { rows: [{ id }] } = await pool.query("insert into martyrs (public_id, first_name_ar, last_name_ar) values ('ATH-TFIELDS', 'سليم', 'الوهمي') returning id");
  const form = (values: Record<string, string | File>) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(values)) fd.set(k, v);
    return fd;
  };
  const fields = {
    id: String(id), firstNameAr: "سليم", lastNameAr: "الوهمي", firstNameFr: "", lastNameFr: "", fatherNameAr: "المثالي", fatherNameFr: "",
    officialNumber: "07", maritalStatus: "married", birthDate: "", birthPlaceAr: "", birthPlaceFr: "", deathDate: "2011-01-09", deathPlaceAr: "",
    deathPlaceFr: "", deathLat: "", deathLng: "", regionId: "", bioAr: "", bioFr: "", bioEn: "", status: "draft",
  };
  const paths: string[] = [];
  try {
    expect((await saveMartyr({}, form({ ...fields, officialNumber: "-7" }))).fields).toHaveProperty("officialNumber");
    expect((await saveMartyr({}, form({ ...fields, maritalStatus: "x" }))).fields).toHaveProperty("maritalStatus");
    expect((await saveMartyr({}, form(fields))).ok).toBeTruthy();
    const { rows: [saved] } = await pool.query("select father_name_ar, official_number, marital_status from martyrs where id = $1", [id]);
    expect(saved).toEqual({ father_name_ar: "المثالي", official_number: 7, marital_status: "married" });

    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#888" } }).png().toBuffer();
    for (let i = 0; i < 2; i++) {
      const file = new File([new Uint8Array(png)], "p.png", { type: "image/png" });
      expect((await addMedia({}, form({ martyrId: String(id), portrait: "yes", sort: "0", captionAr: "", file }))).ok).toBeTruthy();
    }
    const { rows } = await pool.query("select kind, path from media where martyr_id = $1 order by id", [id]);
    paths.push(...rows.map((r: { path: string }) => r.path));
    expect(rows.map((r: { kind: string }) => r.kind)).toEqual(["photo", "portrait"]);
  } finally {
    await pool.query("delete from martyrs where id = $1", [id]);
    const { resolveUpload } = await import("@/lib/uploads");
    await Promise.all(paths.map((p) => rm(resolveUpload(p)!, { force: true })));
  }
});
