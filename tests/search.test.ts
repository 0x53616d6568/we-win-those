import { afterAll, describe, expect, it } from "vitest";
import { dbUp, FX } from "./helpers/db";

describe.skipIf(!dbUp)("search engine (database)", async () => {
  const { searchMartyrs, suggest } = await import("@/lib/data");
  const { pool } = await import("@/db");
  afterAll(() => pool.end());

  const ids = async (p: Parameters<typeof searchMartyrs>[0]) => (await searchMartyrs({ pageSize: 100, ...p })).rows.map((r) => r.publicId);

  it("finds a record by its Arabic name, first in the list", async () => {
    expect((await ids({ q: "وسيم التليلي" }))[0]).toBe(FX.wassim);
  });

  it("finds the same record by its French name", async () => {
    expect((await ids({ q: "Wassim Tlili" }))[0]).toBe(FX.wassim);
    expect((await ids({ q: "tlili wassim" }))).toContain(FX.wassim);
  });

  it("tolerates typos in the French spelling", async () => {
    expect(await ids({ q: "Wasim Tlilli" })).toContain(FX.wassim);
    expect(await ids({ q: "Gassen Boughanmi" })).toContain(FX.ghassen);
    expect(await ids({ q: "Ghassen Bouganmi" })).toContain(FX.ghassen);
  });

  it("ignores tashkeel and hamza differences in the Arabic query", async () => {
    expect((await ids({ q: "وَسِيم التّلِيلي" }))[0]).toBe(FX.wassim);
    expect(await ids({ q: "غسّان البوغانمي" })).toContain(FX.ghassen);
  });

  it("matches across scripts and word splits", async () => {
    expect(await ids({ q: "Slaheddine Ben Amor" })).toContain(FX.slaheddine);
    expect(await ids({ q: "صلاح الدين بن عمر" })).toContain(FX.slaheddine);
    expect(await ids({ q: "Slah Eddine Benamor" })).toContain(FX.slaheddine);
    expect(await ids({ q: "Abdelkader Trabelsi" })).toContain(FX.abdelkader);
    expect(await ids({ q: "شابي" })).toContain(FX.manel);
  });

  it("ranks Arabic-only profiles first in search and autocomplete for French variants", async () => {
    const { db } = await import("@/db");
    const { martyrs } = await import("@/db/schema");
    const { buildSearchColumns } = await import("@/lib/names");
    const { inArray } = await import("drizzle-orm");
    const pairs = [
      ["عبد القادر", "القاسمي", "Abdelkader", "Gasmi"],
      ["أسامة", "المرزوقي", "Oussama", "Marzougui"],
    ];
    const fixtures = pairs.map(([firstNameAr, lastNameAr], i) => {
      const names = { firstNameAr, lastNameAr };
      return { ...names, ...buildSearchColumns(names), publicId: "ATH-VAR" + i, isDemo: true, status: "published" as const };
    });
    const inserted = await db.insert(martyrs).values(fixtures).returning({ id: martyrs.id });
    try {
      for (const [i, [first, last, frFirst, frLast]] of pairs.entries()) {
        for (const q of [frLast, frFirst + " " + frLast, first + " " + last]) {
          expect((await ids({ q }))[0], q).toBe(fixtures[i].publicId);
          expect((await suggest(q))[0]?.publicId, q).toBe(fixtures[i].publicId);
        }
      }
    } finally {
      await db.delete(martyrs).where(inArray(martyrs.id, inserted.map(r => r.id)));
    }
  });

  it("finds by a single name", async () => {
    expect(await ids({ q: "Tlili" })).toContain(FX.wassim);
    expect(await ids({ q: "الطرابلسي" })).toContain(FX.abdelkader);
  });

  it("drops loosely similar names once a name really matches", async () => {
    expect(await ids({ q: "وسيم التليلي" })).toEqual([FX.wassim]);
    expect(await ids({ q: "Ghassen" })).toEqual([FX.ghassen]);
  });

  it("returns nothing for text that matches nobody", async () => {
    expect(await ids({ q: "zzzz" })).toEqual([]);
    expect(await ids({ q: "qqqqqq xxxxxx" })).toEqual([]);
  });

  it("is not confused by SQL wildcards or quotes in the query", async () => {
    expect(await ids({ q: "%" })).toEqual([]);
    expect(await ids({ q: "_" })).toEqual([]);
    expect(await ids({ q: "'; drop table martyrs; --" })).toEqual([]);
    expect((await searchMartyrs({})).total).toBe(FX.total);
  });

  it("filters by governorate", async () => {
    expect((await ids({ region: "kasserine" })).sort()).toEqual([FX.wassim, FX.abdelkader].sort());
    expect(await ids({ region: "no-such-region" })).toEqual([]);
  });

  it("filters by date range, bounds included", async () => {
    expect((await ids({ from: "2011-01-13", to: "2011-01-14" })).sort()).toEqual([FX.ghassen, FX.manel].sort());
    expect(await ids({ to: "2010-12-31" })).toEqual([FX.slaheddine]);
    expect(await ids({ from: "2011-01-14" })).toEqual([FX.manel]);
  });

  it("ignores a malformed date instead of failing", async () => {
    expect((await searchMartyrs({ from: "14/01/2011" })).total).toBe(FX.total);
  });

  it("filters by place of martyrdom in Arabic or French", async () => {
    expect(await ids({ place: "Thala" })).toEqual([FX.abdelkader]);
    expect(await ids({ place: "تالة" })).toEqual([FX.abdelkader]);
    expect(await ids({ place: "menzel bouzaiane" })).toEqual([FX.slaheddine]);
  });

  it("combines the name with the filters", async () => {
    expect(await ids({ q: "Wassim", region: "kasserine" })).toContain(FX.wassim);
    expect(await ids({ q: "Wassim Tlili", region: "tunis" })).toEqual([]);
  });

  it("sorts by date and by name", async () => {
    const asc = await searchMartyrs({ sort: "date", pageSize: 100 });
    const dates = asc.rows.map((r) => r.deathDate!);
    expect(dates).toEqual([...dates].sort());
    expect(asc.rows[0].publicId).toBe(FX.slaheddine);
    const desc = await searchMartyrs({ sort: "date_desc", pageSize: 100 });
    expect(desc.rows[0].publicId).toBe(FX.manel);
    const byName = await searchMartyrs({ sort: "name", pageSize: 100 });
    const names = byName.rows.map((r) => r.lastNameAr);
    expect(names).toEqual([...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it("paginates without repeating or losing records", async () => {
    const p1 = await searchMartyrs({ pageSize: 8, page: 1 });
    const p2 = await searchMartyrs({ pageSize: 8, page: 2 });
    const p3 = await searchMartyrs({ pageSize: 8, page: 3 });
    expect(p1.total).toBe(FX.total);
    expect(p1.pages).toBe(3);
    expect([p1.rows.length, p2.rows.length, p3.rows.length]).toEqual([8, 8, 4]);
    const all = [...p1.rows, ...p2.rows, ...p3.rows].map((r) => r.publicId);
    expect(new Set(all).size).toBe(FX.total);
    expect((await searchMartyrs({ pageSize: 8, page: 9 })).rows).toEqual([]);
  });

  it("caps the page size at 100", async () => {
    expect((await searchMartyrs({ pageSize: 5000 })).pageSize).toBe(100);
    expect((await searchMartyrs({ pageSize: 0 })).pageSize).toBe(1);
  });

  it("never returns a draft, by name or in the full list", async () => {
    expect(await ids({ q: "خليل الدريدي" })).not.toContain(FX.draft);
    expect(await ids({ q: "Khalil Dridi" })).not.toContain(FX.draft);
    expect(await ids({})).not.toContain(FX.draft);
  });

  it("suggests while typing, from two characters on", async () => {
    expect(await suggest("W")).toEqual([]);
    const s = await suggest("Wass");
    expect(s.map((r) => r.publicId)).toContain(FX.wassim);
    expect(s.length).toBeLessThanOrEqual(6);
  });
});
