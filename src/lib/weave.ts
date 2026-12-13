/**
 * The loom: Athar's signature visual language.
 *
 * Every martyr is one stitch in a shared textile, woven row by row across the
 * 29 days. The vocabulary is borrowed from Tunisian flat weaving (mergoum,
 * klim): lozenges, hourglasses, chevrons and crosses, dyed with the natural
 * colours of the wool trade: madder, indigo, saffron, olive, henna, pomegranate.
 *
 * Each governorate gets one thread (a dye + a motif). The assignment is
 * deterministic so a person's thread is the same on every page and every visit.
 * Colour never carries meaning on its own: the region is always written in text.
 */

export type Motif = "lozenge" | "hourglass" | "chevron" | "cross";

export type Thread = { dye: string; motif: Motif };

/** Natural dyes, darkened enough to read as solid marks on undyed wool (≥ 3:1). */
export const DYES = [
  "#9c4a3a", // madder
  "#3f5670", // indigo
  "#a0702a", // saffron
  "#5d6b51", // olive
  "#7a4f33", // henna
  "#7d3a4a", // pomegranate
] as const;

export const MOTIFS: readonly Motif[] = ["lozenge", "hourglass", "chevron", "cross"];

/** Undyed wool: the ground of the weave. */
export const WOOL = "#efe5d4";
export const WOOL_LINE = "#e2d5c0";
/** Darker undyed wool for the borders and selvages. */
export const BORDER_WOOL = "#d3bf9c";
/** The ember knot tied when a candle was lit in the last day. */
export const KNOT = "#c08a3e";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The 24 governorates, in a fixed order: 6 dyes × 4 motifs gives each its own thread. */
const GOVERNORATES = [
  "sidi-bouzid", "kasserine", "tunis", "sfax", "gafsa", "kairouan",
  "sousse", "bizerte", "jendouba", "gabes", "medenine", "nabeul",
  "ariana", "ben-arous", "manouba", "beja", "kef", "siliana",
  "zaghouan", "monastir", "mahdia", "tozeur", "kebili", "tataouine",
];

export function threadFor(regionCode: string | null | undefined): Thread {
  if (!regionCode) return { dye: "#8a7f70", motif: "lozenge" };
  const known = GOVERNORATES.indexOf(regionCode);
  const i = known >= 0 ? known : hash(regionCode) % GOVERNORATES.length;
  return { dye: DYES[i % DYES.length], motif: MOTIFS[Math.floor(i / DYES.length) % MOTIFS.length] };
}

/**
 * The path of one motif, drawn in a w×h cell whose origin is (0,0).
 * Shapes stay inside the cell so neighbouring stitches read as a woven row.
 */
export function motifPath(motif: Motif, w: number, h: number): string {
  const cx = w / 2, cy = h / 2, p = 1;
  switch (motif) {
    case "lozenge":
      return `M${cx} ${p}L${w - p} ${cy}L${cx} ${h - p}L${p} ${cy}Z`;
    case "hourglass":
      return `M${p} ${p}L${w - p} ${p}L${cx} ${cy}Z M${p} ${h - p}L${w - p} ${h - p}L${cx} ${cy}Z`;
    case "chevron":
      return `M${p} ${p}L${cx} ${cy - 1}L${w - p} ${p}L${w - p} ${cy + 2}L${cx} ${h - p}L${p} ${cy + 2}Z`;
    case "cross":
      return `M${cx} ${p}L${cx + 2.2} ${cy - 2.2}L${w - p} ${cy}L${cx + 2.2} ${cy + 2.2}L${cx} ${h - p}L${cx - 2.2} ${cy + 2.2}L${p} ${cy}L${cx - 2.2} ${cy - 2.2}Z`;
  }
}

/** Every ISO day of the revolution window, inclusive. */
export function revolutionDays(start: string, end: string): string[] {
  const out: string[] = [];
  const d = new Date(`${start}T12:00:00Z`);
  const last = new Date(`${end}T12:00:00Z`).getTime();
  while (d.getTime() <= last) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}
