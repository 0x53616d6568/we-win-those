import { describe, expect, it } from "vitest";
import { buildSearchColumns, nameKey, nameKeyCompact, normalizeArabic, normalizeLatin } from "@/lib/names";

describe("normalizeArabic", () => {
  it("ignores tashkeel (vowel marks) and tatweel (stretching)", () => {
    expect(normalizeArabic("مُحَمَّد")).toBe("محمد");
    expect(normalizeArabic("محـــمد")).toBe("محمد");
    expect(normalizeArabic("وَسِيم التّلِيلي")).toBe(normalizeArabic("وسيم التليلي"));
  });

  it("folds every hamza form", () => {
    expect(normalizeArabic("أحمد")).toBe("احمد");
    expect(normalizeArabic("إبراهيم")).toBe("ابراهيم");
    expect(normalizeArabic("آمنة")).toBe("امنه");
    expect(normalizeArabic("رؤوف")).toBe("رووف");
    expect(normalizeArabic("رائد")).toBe("رايد");
    expect(normalizeArabic("علاء")).toBe("علا");
  });

  it("treats ة as ه and ى as ي", () => {
    expect(normalizeArabic("فاطمة")).toBe(normalizeArabic("فاطمه"));
    expect(normalizeArabic("يحيى")).toBe(normalizeArabic("يحيي"));
  });

  it("maps the Tunisian letters ڨ and ڤ", () => {
    expect(normalizeArabic("ڨفصة")).toBe(normalizeArabic("قفصة"));
    expect(normalizeArabic("ڤ")).toBe("ف");
  });

  it("drops punctuation and collapses spaces", () => {
    expect(normalizeArabic("  بن   صالح، ")).toBe("بن صالح");
  });
});

describe("normalizeLatin", () => {
  it("lowercases and removes accents", () => {
    expect(normalizeLatin("Béja")).toBe("beja");
    expect(normalizeLatin("GABÈS")).toBe("gabes");
    expect(normalizeLatin("Médenine")).toBe("medenine");
  });
  it("treats hyphens and apostrophes as spaces", () => {
    expect(normalizeLatin("Ben-Salah")).toBe("ben salah");
    expect(normalizeLatin("M'hamed")).toBe("m hamed");
  });
});

describe("nameKey: one key for every spelling", () => {
  it("is insensitive to case, accents, tashkeel and doubled letters", () => {
    expect(nameKey("MOHAMED")).toBe(nameKey("mohamed"));
    expect(nameKey("Mohammed")).toBe(nameKey("Mohamed"));
    expect(nameKey("مُحَمَّد")).toBe(nameKey("محمد"));
    expect(nameKey("Wassim")).toBe(nameKey("Wasim"));
    expect(nameKey("Tlilli")).toBe(nameKey("Tlili"));
  });

  it("reads بن / ابن / Ben / Bin / Ibn as the same particle", () => {
    for (const w of ["بن", "ابن", "Ben", "ben", "Bin", "Ibn"]) expect(nameKey(w)).toBe("bn");
  });

  it("drops the article ال / El / Al, separate or glued", () => {
    expect(nameKey("الحاجي")).toBe(nameKey("حاجي"));
    expect(nameKey("El Hajji")).toBe(nameKey("Hajji"));
    expect(nameKey("Elhajji")).toBe(nameKey("Hajji"));
    expect(nameKey("Al Hajji")).toBe(nameKey("Hajji"));
  });

  it("maps the French digraphs used in Tunisia", () => {
    expect(nameKey("Chokri")).toBe(nameKey("شكري")); // ch ↔ ش
    expect(nameKey("Shokri")).toBe(nameKey("شكري")); // sh ↔ ش
    expect(nameKey("Khalil")).toBe(nameKey("خليل")); // kh ↔ خ
    expect(nameKey("Ghassen")).toBe(nameKey("غسان")); // gh ↔ غ
    expect(nameKey("Oualid")).toBe(nameKey("وليد")); // ou ↔ و
    expect(nameKey("Walid")).toBe(nameKey("وليد"));
    expect(nameKey("Khadhraoui")).toBe(nameKey("الخضراوي")); // dh ↔ ض
    expect(nameKey("Haythem")).toBe(nameKey("هيثم")); // th ↔ ث
  });

  it("ignores the silent final ة", () => {
    expect(nameKey("فاطمة")).toBe(nameKey("Fatma"));
    expect(nameKey("بن علية")).toBe(nameKey("Ben Alaya"));
  });

  it("returns an empty key for empty or symbol-only input", () => {
    expect(nameKey("")).toBe("");
    expect(nameKey("   ")).toBe("");
    expect(nameKey("!!! ---")).toBe("");
  });

  // Fictional names: the Arabic and the French spelling must reduce to exactly the same key.
  const SAME: [string, string][] = [
    ["وسيم", "Wassim"], ["بن يحيى", "Ben Yahia"], ["الشابي", "Chebbi"], ["غسان", "Ghassen"], ["خليل", "Khalil"],
    ["يوسف", "Youssef"], ["التليلي", "Tlili"], ["الطرابلسي", "Trabelsi"], ["محمد", "Mohamed"], ["محمد", "Mhamed"],
    ["بن صالح", "Ben Salah"], ["الورغمي", "Ouerghemmi"], ["الفرشيشي", "Ferchichi"], ["أحمد", "Ahmed"], ["رؤوف", "Raouf"],
    ["الجلاصي", "Jlassi"], ["الصغيري", "Sghaier"], ["بن رمضان", "Ben Romdhane"], ["الهمامي", "Hammami"], ["قيس", "Kais"],
    ["عماد", "Imed"], ["مروان", "Marouane"], ["البوغانمي", "Boughanmi"], ["بن خليفة", "Ben Khalifa"], ["المباركي", "Mbarki"],
    ["سفيان", "Sofiene"], ["أيمن", "Aymen"], ["وسيم التليلي", "Wassim Tlili"],
  ];
  it.each(SAME)("%s = %s", (ar, fr) => {
    expect(nameKey(fr)).toBe(nameKey(ar));
  });

  // Names French writes as one word: the keys match once spaces are removed (the "compact" column).
  const COMPACT: [string, string][] = [["صلاح الدين", "Slaheddine"], ["بن صالح", "Bensalah"], ["عبد الله", "Abdallah"]];
  it.each(COMPACT)("%s = %s (compact form)", (ar, fr) => {
    expect(nameKeyCompact(fr)).toBe(nameKeyCompact(ar));
  });

  /*
   * Known gaps of the rule set, kept visible on purpose. `it.fails` passes while the gap exists and
   * turns red the day the normaliser is improved, so the case can then move to the table above.
   * The search still finds these people through trigram similarity (see search.test.ts).
   */
  it.fails("gap: the article glued inside a compound (عبد القادر / Abdelkader → bdkdr vs bdlkdr)", () => {
    expect(nameKeyCompact("Abdelkader")).toBe(nameKeyCompact("عبد القادر"));
  });
  it.fails("gap: ق pronounced and written g (القاسمي / Gasmi → ksm vs gsm)", () => {
    expect(nameKey("Gasmi")).toBe(nameKey("القاسمي"));
  });
  it.fails("gap: ق written gu (المرزوقي / Marzougui → mrzk vs mrzg)", () => {
    expect(nameKey("Marzougui")).toBe(nameKey("المرزوقي"));
  });
  it.fails("gap: initial Ou for أُ (أسامة / Oussama → sm vs wsm)", () => {
    expect(nameKey("Oussama")).toBe(nameKey("أسامة"));
  });
});

describe("buildSearchColumns", () => {
  const cols = buildSearchColumns({ firstNameAr: "صلاح الدين", lastNameAr: "بن عمر", firstNameFr: "Slaheddine", lastNameFr: "Ben Amor" });

  it("stores the key, its compact form and the normalised text of both scripts", () => {
    expect(cols.searchKey).toBe("slh dn bn mr");
    expect(cols.searchKeyCompact).toBe("slhdnbnmr");
    expect(cols.searchText).toBe("صلاح الدين بن عمر | slaheddine ben amor");
  });

  it("falls back to the French name when the Arabic one is missing", () => {
    const c = buildSearchColumns({ firstNameAr: "", lastNameAr: "", firstNameFr: "Wassim", lastNameFr: "Tlili" });
    expect(c.searchKey).toBe("wsm tl");
  });

  it("accepts null French names", () => {
    const c = buildSearchColumns({ firstNameAr: "وسيم", lastNameAr: "التليلي", firstNameFr: null, lastNameFr: null });
    expect(c.searchKey).toBe("wsm tl");
    expect(c.searchText.startsWith("وسيم التليلي")).toBe(true);
  });
});
