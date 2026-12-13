import { useId } from "react";
import { REV_END, REV_START, formatDate, type Locale } from "@/lib/i18n";
import { BORDER_WOOL, KNOT, WOOL, WOOL_LINE, motifPath, revolutionDays, threadFor } from "@/lib/weave";

export type Stitch = { id: string; date: string | null; region: string | null; glow?: number };

type Props = {
  locale: Locale;
  stitches: Stitch[];
  /** A short accessible summary of what the weave shows. */
  label: string;
  /** Draw this person's stitch in full and let the rest of the textile recede. */
  highlightId?: string;
  /** Rows after this day index are not woven yet (used while the 29 days play). */
  upTo?: number;
  /** Ring this stitch without dimming the others (the person selected on the map). */
  ringId?: string | null;
  /** Make stitches pickable; keyboard access stays with the caller's own controls. */
  onPick?: (id: string) => void;
  className?: string;
};

const CELL_W = 13;
const CELL_H = 15;
const LABEL_W = 58;
const ROD_H = 26;
const FRINGE = 18;
const BORDER = 8;

/**
 * The loom: one woven hanging made of every published name.
 * Rows are the 29 days (17 December 2010 → 14 January 2011), stitches are people,
 * the dye and motif of a stitch are the governorate's thread. A small ember knot
 * marks a person for whom a candle was lit during the last day.
 *
 * Plain SVG: it renders on the server, and inside the 29-day player it weaves
 * itself row by row as the days advance. Readable without motion.
 */
export function Loom({ locale, stitches, label, highlightId, upTo, ringId, onPick, className }: Props) {
  const uid = useId();
  const rtl = locale === "ar";
  const days = revolutionDays(REV_START, REV_END);

  const byDay = new Map<string, Stitch[]>(days.map((d) => [d, []]));
  for (const s of stitches) {
    const d = s.date?.slice(0, 10);
    if (d && byDay.has(d)) byDay.get(d)!.push(s);
  }
  const cols = Math.max(20, ...[...byDay.values()].map((r) => r.length));
  const weaveW = cols * CELL_W;
  const W = weaveW + LABEL_W + 16;
  const weaveH = days.length * CELL_H;
  const H = ROD_H + weaveH + 2 * BORDER + FRINGE + 10;

  // Inline-start is on the right in Arabic: compute x so rows begin where reading begins.
  const x0 = rtl ? 8 : LABEL_W + 8;
  const cellX = (i: number) => (rtl ? x0 + weaveW - (i + 1) * CELL_W : x0 + i * CELL_W);
  // The SVG is drawn with direction="ltr" so anchors are geometric, whatever the page language.
  const labelX = rtl ? x0 + weaveW + 10 : LABEL_W - 2;
  const anchor = rtl ? "start" : "end";
  const top = ROD_H + BORDER;

  const labelled = new Set([0, 7, 14, 21, days.length - 1]);
  const yearBreak = days.indexOf("2011-01-01");
  const short = (iso: string) => formatDate(iso, locale, { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-labelledby={`${uid}-t`}
      direction="ltr"
      className={`loom block h-auto w-full ${highlightId ? "loom-focus" : ""} ${className ?? ""}`}
    >
      <title id={`${uid}-t`}>{label}</title>

      {/* the rod and its hanging cord */}
      <path d={`M${x0 + weaveW / 2 - 34} 9 L${x0 + weaveW / 2} 1.5 L${x0 + weaveW / 2 + 34} 9`} fill="none" stroke="#7a4f33" strokeWidth="1.2" strokeLinecap="round" />
      <rect x={x0 - 9} y={9} width={weaveW + 18} height={8} rx={4} fill="#7a4f33" />
      <circle cx={x0 - 9} cy={13} r={4} fill="#5f3c26" />
      <circle cx={x0 + weaveW + 9} cy={13} r={4} fill="#5f3c26" />

      {/* undyed ground: alternating wool rows, framed by woven borders */}
      <rect x={x0} y={ROD_H - 4} width={weaveW} height={weaveH + 2 * BORDER + 6} rx={3} fill={WOOL} />
      {days.map((day, r) => (r % 2 ? <rect key={`g${day}`} x={x0} y={top + r * CELL_H} width={weaveW} height={CELL_H} fill={WOOL_LINE} opacity={0.45} /> : null))}
      {[ROD_H - 2, top + weaveH + 1].map((by) => (
        <g key={by} aria-hidden="true">
          {Array.from({ length: cols * 2 }, (_, i) => (
            <path key={i} d={`M${x0 + i * (CELL_W / 2)} ${by + 3.5}l${CELL_W / 4} -3l${CELL_W / 4} 3l${-CELL_W / 4} 3Z`} fill={BORDER_WOOL} />
          ))}
        </g>
      ))}
      <line x1={x0 + 1} x2={x0 + 1} y1={ROD_H - 4} y2={top + weaveH + BORDER + 2} stroke={BORDER_WOOL} strokeWidth="2" />
      <line x1={x0 + weaveW - 1} x2={x0 + weaveW - 1} y1={ROD_H - 4} y2={top + weaveH + BORDER + 2} stroke={BORDER_WOOL} strokeWidth="2" />

      {days.map((day, r) => {
        const y = top + r * CELL_H;
        const woven = upTo == null || r <= upTo;
        const row = woven ? byDay.get(day)! : [];
        return (
          <g key={day} className="loom-row" style={{ animationDelay: `${r * 32}ms` }}>
            {labelled.has(r) && (
              <text x={labelX} y={y + CELL_H - 3.5} textAnchor={anchor} className="fill-mute" style={{ fontSize: 10.5 }}>
                {short(day)}
              </text>
            )}
            {row.map((s, i) => {
              const t = threadFor(s.region);
              const on = s.id === highlightId;
              const ringed = on || s.id === ringId;
              return (
                <g
                  key={s.id}
                  transform={`translate(${cellX(i)} ${y})`}
                  className={`${on ? "loom-me" : "loom-stitch"} ${onPick ? "cursor-pointer" : ""}`}
                  onClick={onPick ? () => onPick(s.id) : undefined}
                >
                  {ringed && <rect x={-2.5} y={-2.5} width={CELL_W + 5} height={CELL_H + 5} rx={4} fill="none" stroke="var(--color-ink)" strokeWidth="1.6" />}
                  <path d={motifPath(t.motif, CELL_W, CELL_H)} fill={t.dye} />
                  {!!s.glow && <circle cx={CELL_W / 2} cy={CELL_H / 2} r={1.9} fill={KNOT} stroke={WOOL} strokeWidth="0.8" />}
                </g>
              );
            })}
          </g>
        );
      })}

      {/* the shuttle: where the weaving has reached */}
      {upTo != null && upTo < days.length && (
        <g aria-hidden="true" transform={`translate(${rtl ? x0 - 7 : x0 + weaveW + 7} ${top + upTo * CELL_H + CELL_H / 2})`}>
          <path d={rtl ? "M6 0L-4 -6L-4 6Z" : "M-6 0L4 -6L4 6Z"} fill="#7a4f33" />
        </g>
      )}

      {/* the turn of the year, woven in as a thin selvage band */}
      {yearBreak > 0 && (
        <g aria-hidden="true">
          <line x1={x0} x2={x0 + weaveW} y1={top + yearBreak * CELL_H} y2={top + yearBreak * CELL_H} stroke="#b89f7d" strokeWidth="1.4" strokeDasharray="3 2" />
        </g>
      )}

      {/* fringe */}
      {Array.from({ length: cols }, (_, i) => {
        const fx = x0 + i * CELL_W + CELL_W / 2;
        const len = FRINGE - ((i * 7) % 5);
        const fy = top + weaveH + BORDER + 2;
        return <line key={`f${i}`} x1={fx} x2={fx} y1={fy} y2={fy + len} stroke="#cdb995" strokeWidth="1.4" strokeLinecap="round" />;
      })}
    </svg>
  );
}
