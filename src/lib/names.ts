/**
 * Tunisian name matching.
 *
 * The same person is written محمّد بن صالح, Mohamed Ben Salah, Mhamed Bensalah…
 * We reduce every spelling, Arabic or Latin, to one consonant "skeleton" key
 * (mhmd bn slh) and let PostgreSQL trigram similarity absorb what is left.
 * No machine learning, no external service: plain, testable rules.
 */

const HARAKAT = /[ً-ٰٟۖ-ۭـ]/g; // tashkeel + tatweel

/** Arabic text normalised for display-independent comparison (keeps Arabic script). */
export function normalizeArabic(input: string): string {
  return input
    .normalize("NFKC")
    .replace(HARAKAT, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ء/g, "")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[ڨ]/g, "ق")
    .replace(/[ڤ]/g, "ف")
    .replace(/پ/g, "ب")
    .replace(/[^ء-ي0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Latin text lowercased with accents removed. */
export function normalizeLatin(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’'`\-_.]/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const AR_MAP: Record<string, string> = {
  ب: "b", ت: "t", ث: "t", ج: "j", ح: "h", خ: "5", د: "d", ذ: "d", ر: "r", ز: "z",
  س: "s", ش: "x", ص: "s", ض: "d", ط: "t", ظ: "d", غ: "g", ف: "f", ق: "k", ك: "k",
  ل: "l", م: "m", ن: "n", ه: "h",
  ا: "", ع: "", و: "", ي: "",
};

function arabicWordKey(w: string): string {
  if (w === "بن" || w === "ابن" || w === "بنت") return "bn";
  // definite article, also when glued to a particle (بالـ / والـ are rare in names)
  if (w.length > 3 && w.startsWith("ال")) w = w.slice(2);
  let out = "";
  for (let i = 0; i < w.length; i++) {
    const c = w[i];
    if (i === 0 && c === "ي") { out += "y"; continue; }
    if (i === 0 && c === "و") { out += "w"; continue; }
    out += AR_MAP[c] ?? "";
  }
  return collapse(out);
}

function latinWordKey(w: string): string {
  if (w === "ben" || w === "bin" || w === "ibn" || w === "bent" || w === "bint") return "bn";
  if (w === "el" || w === "al" || w === "el-" ) return "";
  let s = w;
  // glued article: elhaj, alhaj
  s = s.replace(/^(el|al)(?=[bcdfghjklmnpqrstvwxz]{1}[a-z]{2,})/, "");
  // Tunisian variants are word-specific: keep gh (غ) and consonantal ou (و) elsewhere.
  s = s
    .replace(/^ga(s+)m[iy]$/, "ka$1mi")
    .replace(/^marz(?:ou|u)gu?[iy]$/, "marzouki")
    .replace(/^ou(s+)ama$/, "o$1ama")
    .replace(/^ou/, "w")
    .replace(/^y/, "Y") // protect initial y
    .replace(/^w/, "W")
    .replace(/tch/g, "x")
    .replace(/sch/g, "x")
    .replace(/ch/g, "x")
    .replace(/sh/g, "x")
    .replace(/kh/g, "5")
    .replace(/gh/g, "g")
    .replace(/dh/g, "d")
    .replace(/th/g, "t")
    .replace(/dj/g, "j")
    .replace(/ph/g, "f")
    .replace(/ck/g, "k")
    .replace(/c(?=[eiy])/g, "s")
    .replace(/c/g, "k")
    .replace(/q/g, "k")
    .replace(/v/g, "f")
    .replace(/p/g, "b")
    .replace(/[aeiouyw]/g, "")
    .replace(/Y/g, "y")
    .replace(/W/g, "w");
  // a trailing silent h after a vowel ("Fatmah") never appears in the Arabic skeleton
  return collapse(s);
}

function collapse(s: string): string {
  return s.replace(/(.)\1+/g, "$1");
}

const isArabic = (s: string) => /[؀-ۿ]/.test(s);

/** Consonant skeleton shared by Arabic and Latin spellings. */
export function nameKey(input: string): string {
  if (!input) return "";
  const parts: string[] = [];
  for (const chunk of input.split(/\s+/)) {
    if (!chunk) continue;
    if (isArabic(chunk)) {
      // ta marbuta is the silent final "a" (فاطمة / Fatma): it never reaches the skeleton
      const words = normalizeArabic(chunk.replace(/ة/g, "")).replace(/^عبدال(?=.{2,})/, "عبد ال");
      for (const w of words.split(" ")) parts.push(arabicWordKey(w));
    } else {
      // Split the article in compounds before deriving keys, including Abdel-Kader.
      const words = normalizeLatin(chunk).replace(/\babd(?:el|al)(?=[bcdfghjkmnpqrstvwxz]| |$)/g, "abd ");
      for (const w of words.split(" ")) parts.push(latinWordKey(w));
    }
  }
  return parts.filter(Boolean).join(" ");
}

export function nameKeyCompact(input: string): string {
  return nameKey(input).replace(/\s+/g, "");
}

/** Values stored on a martyr row so the search never recomputes them. */
export function buildSearchColumns(m: {
  firstNameAr: string; lastNameAr: string; firstNameFr?: string | null; lastNameFr?: string | null; fatherNameAr?: string | null;
}) {
  const ar = `${m.firstNameAr} ${m.lastNameAr}`.trim();
  const fr = `${m.firstNameFr ?? ""} ${m.lastNameFr ?? ""}`.trim();
  const key = nameKey(ar) || nameKey(fr);
  return {
    searchKey: key,
    searchKeyCompact: key.replace(/\s+/g, ""),
    // the official lists write the full name: "first بن father last"
    searchText: [normalizeArabic(ar), normalizeLatin(fr),
      ...(m.fatherNameAr ? ["بن", "بنت"].map((w) => normalizeArabic(`${m.firstNameAr} ${w} ${m.fatherNameAr} ${m.lastNameAr}`)) : []),
    ].join(" | "),
  };
}
