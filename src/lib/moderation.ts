/**
 * First line of defence for the condolence book. It never publishes anything by itself:
 * every message is reviewed by staff. Its only job is to flag the obvious (links, contact details, spam,
 * insults) so reviewers see the reason at a glance. Political judgement is left to the human reviewers.
 */

const INSULTS = [
  // Arabic / Tunisian
  "كلب", "حمار", "خنزير", "حقير", "وسخ", "لعنة", "ملعون", "خائن", "عاهر", "قحب", "زبي", "نيك", "طحان", "ميبون",
  // French
  "connard", "salope", "pute", "merde", "encule", "batard", "fils de pute", "ta gueule", "nique",
  // English
  "fuck", "shit", "bitch", "bastard", "asshole", "whore",
  // Latin-script Tunisian
  "zebi", "nayek", "9a7ba", "kahba", "ta7an",
];

const strip = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ًͯ-ٰٟـ]/g, "")
    .toLowerCase();

export type ModerationFlag = "link" | "phone" | "email" | "repeat" | "insult" | "caps";

export function moderate(text: string): { flags: ModerationFlag[]; clean: boolean } {
  const flags: ModerationFlag[] = [];
  const s = strip(text);
  if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|tn|fr|io|ru|xyz|info|me|co)\b)/i.test(s)) flags.push("link");
  if (/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(s)) flags.push("email");
  if (/(?:\+?\d[\s.-]?){8,}/.test(s)) flags.push("phone");
  if (/(.)\1{5,}/.test(s) || /(\S{2,})(?:\s*\1){4,}/.test(s)) flags.push("repeat");
  if (INSULTS.some((w) => s.includes(strip(w)))) flags.push("insult");
  const letters = text.replace(/[^A-Za-z]/g, "");
  if (letters.length > 12 && letters === letters.toUpperCase()) flags.push("caps");
  return { flags, clean: flags.length === 0 };
}

/** Trims, collapses whitespace and removes control characters. Output is always rendered as text by React. */
export function tidy(input: string, max: number): string {
  return input
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
