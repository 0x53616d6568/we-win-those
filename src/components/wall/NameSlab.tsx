/* eslint-disable @next/next/no-img-element -- static decorative artwork, sized by CSS */
import type { CSSProperties } from "react";
import Link from "next/link";
import { formatDate, formatNumber, type Locale } from "@/lib/i18n";
import type { WallName } from "@/lib/data";
import { tWall } from "@/lib/messages/wall";
import { freshIds } from "./StoneWall";
import { WallGL } from "./WallGL";

/*
 * Geometry of the monument, in design units (u). One u is 1/1900 of the
 * scene's width (see --u in globals.css), so the monument scales as one object.
 */
const FACETS = 4; // two stone facets a wing
const COLS = 8; // two columns of names a facet
const FW = 396; // width of one facet
const PAV = 280; // width of the pavilion
const TURN = [12, 32]; // how far each facet of a wing turns toward the visitor, in degrees
const ENTRY = 36; // height of one engraved name (Arabic, Latin beneath)
const PLAQUE = 30; // height of one date plaque with its margin
const PANEL_PAD = 26; // padding and border of a panel, top and bottom together
const HEAD = 132; // cornice, tiles and frieze above the panel
const FOOT = 124; // plain course below the panel, behind the bench and its lanterns
const RISE = 150; // the pavilion rises this much above the wings

type Entry = { n: WallName; no: number };
type Block = { date: string | null; first: boolean; names: Entry[] };
type Day = { date: string | null; names: Entry[] };

/** Fill columns no taller than limit, in order; a day that does not fit goes on in the next column. */
function fill(days: Day[], limit: number) {
  const columns: Block[][] = [[]];
  const heights = [0];
  for (const day of days) {
    let first = true;
    let rest = day.names;
    while (rest.length) {
      const k = columns.length - 1;
      const room = Math.floor((limit - heights[k] - PLAQUE) / ENTRY);
      if (room < 1 && heights[k] > 0) {
        columns.push([]);
        heights.push(0);
        continue;
      }
      const take = rest.slice(0, Math.max(1, room));
      columns[k].push({ date: day.date, first, names: take });
      heights[k] += PLAQUE + take.length * ENTRY;
      rest = rest.slice(take.length);
      first = false;
    }
  }
  return { columns, heights };
}

/** Group by day (undated last), number in that order, and lay the days in eight columns as even as they go. */
function layColumns(names: WallName[]): { columns: Block[][]; tallest: number } {
  const sorted = [...names.filter((n) => n.date), ...names.filter((n) => !n.date)];
  const days: Day[] = [];
  sorted.forEach((n, i) => {
    const date = n.date ? n.date.slice(0, 10) : null;
    const last = days[days.length - 1];
    if (last && last.date === date) last.names.push({ n, no: i + 1 });
    else days.push({ date, names: [{ n, no: i + 1 }] });
  });
  const total = sorted.length * ENTRY + days.length * PLAQUE;
  // the lowest column height at which everything fits in eight columns
  let limit = Math.ceil(total / COLS);
  let laid = fill(days, limit);
  while (laid.columns.length > COLS) laid = fill(days, (limit += ENTRY / 4));
  const { columns, heights } = laid;
  while (columns.length < COLS) {
    columns.push([]);
    heights.push(0);
  }
  return { columns, tallest: Math.max(...heights) };
}

/** Centre and turn of each facet along the curve, from the pavilion outward, for the wing on the right. */
function arc() {
  const out: { x: number; z: number; deg: number }[] = [];
  let x = PAV / 2;
  let z = 0;
  for (let k = 0; k < FACETS / 2; k++) {
    const deg = TURN[k];
    const r = (deg * Math.PI) / 180;
    out.push({ x: x + (FW / 2) * Math.cos(r), z: z + (FW / 2) * Math.sin(r), deg });
    x += FW * Math.cos(r);
    z += FW * Math.sin(r);
  }
  return out;
}

const round = (v: number) => Math.round(v * 100) / 100;

/**
 * The wall of names as a Tunisian memorial in its garden, built in 3D: a
 * pavilion standing forward of two curved wings of limestone, each wing two
 * facets with thickness, a projecting cornice, cobalt tiles, a carved frieze,
 * an engraved panel between pilasters, and a bench in front; steps before the
 * pavilion, a paved ground, cypresses, lanterns, pots and wreaths. The names
 * are real text on the stone: links, read in order, every one engraved alike.
 * On narrow screens the monument is laid flat.
 */
export function NameSlab({ names, locale }: { names: WallName[]; locale: Locale }) {
  const t = tWall(locale);
  const otherLang = locale === "ar" ? "fr" : "ar";
  const other = tWall(otherLang);
  const rtl = locale === "ar";
  const fresh = freshIds(names);
  const { columns, tallest } = layColumns(names);
  const panels = Array.from({ length: FACETS }, (_, p) => columns.slice(p * 2, p * 2 + 2));
  const panelH = tallest + PANEL_PAD;
  const wallH = HEAD + panelH + FOOT;
  const curve = arc();

  /*
   * Panel p sits on facet k of a wing. The days start at the outer end of the
   * wing on the reading side, run in toward the pavilion, then out along the
   * other wing.
   */
  const place = (p: number) => {
    const firstWing = p < FACETS / 2;
    const k = firstWing ? FACETS / 2 - 1 - p : p - FACETS / 2;
    const onRight = firstWing === rtl;
    const c = curve[k];
    return { x: round(onRight ? c.x : -c.x), z: round(c.z), deg: onRight ? -c.deg : c.deg, k, onRight };
  };

  const block = (b: Block) => {
    const label = b.date ? formatDate(b.date, locale) : t("undated");
    const id = `day-${b.date ?? "undated"}`;
    return (
      <section key={`${b.date}-${b.names[0]?.no}`} className="m3-day" aria-labelledby={b.first ? id : undefined}>
        {b.first ? (
          <h2 id={id} className="m3-plaque">
            {b.date ? <time dateTime={b.date}>{label}</time> : label}
          </h2>
        ) : (
          <p className="m3-plaque" aria-hidden="true">{label}</p>
        )}
        <ol className="m3-names" start={b.names[0]?.no}>
          {b.names.map(({ n, no }) => {
            const where = locale === "ar" ? n.regionAr : n.regionFr || n.regionAr;
            const isFresh = fresh.has(n.id);
            return (
              <li key={n.id}>
                <Link href={`/${locale}/m/${n.id}`} id={`stone-${n.id}`} className={isFresh ? "m3-name m3-fresh" : "m3-name"}>
                  <span className="m3-no" aria-hidden="true">{formatNumber(no, locale)}</span>
                  <span className="m3-text">
                    <span className="m3-ar" lang="ar" dir="rtl" translate="no">{n.nameAr}</span>
                    {n.nameFr && <span className="m3-latin" lang="fr" dir="ltr" translate="no">{n.nameFr}</span>}
                  </span>
                  {(where || isFresh) && (
                    <span className="sr-only">
                      {where ? `${locale === "ar" ? "، " : ", "}${where}` : ""}
                      {isFresh ? ` (${t("fresh")})` : ""}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      </section>
    );
  };

  const facet = (cols: Block[][], p: number) => {
    const { x, z, deg, k, onRight } = place(p);
    const outer = k === FACETS / 2 - 1;
    const style = { "--x": x, "--z": z, "--r": `${deg}deg` } as CSSProperties;
    return (
      <li key={p} className={`m3-facet ${onRight ? "m3-right" : "m3-left"}${outer ? " m3-outer" : ""} m3-k${k}`} style={style}>
        <div className="m3-cap" aria-hidden="true" />
        {outer && <div className="m3-end" aria-hidden="true" />}
        <div className="m3-front">
          <div className="m3-cornice" aria-hidden="true"><i /></div>
          <div className="m3-tiles" aria-hidden="true" />
          <div className="m3-frieze" aria-hidden="true" />
          <div className="m3-panel">
            {cols.map((blocks, c) => (
              <div key={c} className="m3-col">{blocks.map(block)}</div>
            ))}
          </div>
        </div>
        <div className="m3-pilaster" aria-hidden="true" />
        <div className="m3-bench" aria-hidden="true">
          <i />
          {k === 0 ? (
            <img className="m3-wreath" src="/wall/wreath.webp" alt="" width={360} height={360} />
          ) : (
            <img className="m3-lantern" src="/wall/lantern.svg" alt="" width={60} height={120} />
          )}
        </div>
      </li>
    );
  };

  const vars = { "--wall-h": wallH, "--rise": RISE, "--fw": FW, "--pav": PAV } as CSSProperties;

  return (
    <div className="m3-view" style={vars}>
      <WallGL />
      <div className="m3-stage">
        <div className="m3-ground" aria-hidden="true" />
        <img className="m3-cypress m3-cypress-l" src="/wall/cypress.webp" alt="" width={320} height={1440} />
        <img className="m3-cypress m3-cypress-r" src="/wall/cypress.webp" alt="" width={320} height={1440} />

        <header className="m3-pavilion">
          <div className="m3-pav-side m3-pav-side-l" aria-hidden="true" />
          <div className="m3-pav-side m3-pav-side-r" aria-hidden="true" />
          <div className="m3-pav-front">
            <img className="m3-crown" src="/wall/crown.svg" alt="" width={360} height={120} />
            <h1 id="wall-title" className="m3-title">{t("title")}</h1>
            <p className="m3-subtitle" aria-hidden="true" lang={otherLang}>{other("title")}</p>
            <p className="m3-years" dir="ltr">2010 – 2011</p>
            <p className="m3-demo">
              <span>{t("demoPlaque")}</span>
              <span aria-hidden="true" lang={otherLang}>{other("demoPlaque")}</span>
            </p>
            <div className="m3-niche" aria-hidden="true">
              <img src="/wall/jasmine-tree.svg" alt="" width={400} height={560} />
            </div>
            <div className="m3-dado" aria-hidden="true" />
          </div>
          <div className="m3-steps" aria-hidden="true">
            <div className="m3-step m3-step-1"><i /></div>
            <div className="m3-step m3-step-2"><i /></div>
          </div>
          <img className="m3-pot m3-pot-l" src="/wall/pot.webp" alt="" width={400} height={520} />
          <img className="m3-pot m3-pot-r" src="/wall/pot.webp" alt="" width={400} height={520} />
        </header>

        <ul className="m3-wall" role="list">{panels.map(facet)}</ul>

        <img className="m3-bush m3-bush-l" src="/wall/bougainvillea.webp" alt="" width={640} height={680} />
        <img className="m3-bush m3-bush-r" src="/wall/bougainvillea.webp" alt="" width={640} height={680} />
      </div>
    </div>
  );
}
