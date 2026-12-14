"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

export type CurvedWallItem = {
  id: string;
  href: string;
  nameAr: string;
  nameFr?: string | null;
  /** Date and place, read out to screen readers only. */
  srText: string;
  fresh: boolean;
};

/** Width of one column of stones, in px, before the wall decides how many columns it holds. */
const COLUMN = 224;
/**
 * How the wall bends: -1 = convex (the middle faces the visitor and both sides
 * turn away into the distance, like the face of a great round tower),
 * 1 = concave (the wall wraps around the visitor).
 */
const BEND = -1;

type Geometry = { cols: number; transforms: string[]; shades: string[]; perspective: number };

/** Lays the columns on a cylinder: each column is a flat stone panel, turned and set back to meet its neighbours. */
function geometry(width: number, rtl: boolean): Geometry {
  const cols = Math.max(2, Math.min(8, Math.floor(width / COLUMN)));
  const arc = ((cols <= 2 ? 40 : 68) * Math.PI) / 180;
  const radius = width / arc;
  const step = arc / cols;
  const colWidth = width / cols;
  // The chord of one segment is a hair shorter than its arc: scale each panel so neighbours meet exactly.
  const fit = (2 * radius * Math.sin(step / 2)) / colWidth;
  // Darkening of the stone as it turns from the light: 0 facing the visitor, at most 0.16 at the far edge.
  const shadeAt = (t: number) => (0.16 * Math.pow(Math.min(1, Math.abs(t) * 2), 1.6)).toFixed(3);
  const transforms: string[] = [];
  const shades: string[] = [];
  for (let c = 0; c < cols; c++) {
    const pos = rtl ? cols - 1 - c : c; // grid columns run right-to-left in Arabic
    const t = (pos + 0.5) / cols - 0.5; // -0.5 … 0.5 across the wall
    const theta = t * arc;
    const dx = radius * Math.sin(theta) - t * width;
    const dz = BEND * radius * (1 - Math.cos(theta));
    transforms.push(`translate3d(${dx.toFixed(2)}px,0,${dz.toFixed(2)}px) rotateY(${(-BEND * theta).toFixed(4)}rad) scaleX(${fit.toFixed(4)})`);
    const left = pos / cols - 0.5;
    const right = (pos + 1) / cols - 0.5;
    shades.push(`linear-gradient(to right, rgb(60 40 12 / ${shadeAt(left)}), rgb(60 40 12 / ${shadeAt(right)}))`);
  }
  return { cols, transforms, shades, perspective: Math.max(900, width * 1.15) };
}

/**
 * The wall of names, bent into a curve in true 3D. Every row is its own small
 * scene with its own perspective, so the curve reads the same from the top of
 * the wall to the bottom. Static: nothing moves, so it is painted once.
 */
export function CurvedWall({ items, labelledBy }: { items: CurvedWallItem[]; labelledBy: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geometry | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setGeo(geometry(el.clientWidth, getComputedStyle(el).direction === "rtl"));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cols = geo?.cols ?? 6;
  const rows: CurvedWallItem[][] = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));

  const rowStyle: CSSProperties = {
    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
    perspective: geo ? `${geo.perspective}px` : undefined,
  };
  const stoneStyle = (c: number): CSSProperties | undefined =>
    geo ? ({ transform: geo.transforms[c], "--shade": geo.shades[c] } as CSSProperties) : undefined;

  /** A course without names (the frieze on top, the plinth below), bent like the rest. */
  const band = (kind: "frieze" | "plinth") => (
    <div className={`curve-row curve-${kind}`} style={rowStyle} aria-hidden="true">
      {Array.from({ length: cols }, (_, c) => <div key={c} className="curve-stone" style={stoneStyle(c)} />)}
    </div>
  );

  return (
    <div ref={ref} className={`curve ${geo ? "curve-ready" : ""}`}>
      {band("frieze")}
      <div role="list" aria-labelledby={labelledBy}>
        {rows.map((row, r) => {
          // A short last row is centred on the wall.
          const offset = Math.floor((cols - row.length) / 2);
          return (
            <div key={r} className="curve-row" style={rowStyle} role="none">
              {row.map((n, j) => {
                const c = j + offset;
                return (
                  <div key={n.id} role="listitem" className="curve-stone" style={{ gridColumnStart: c + 1, ...stoneStyle(c) }}>
                    <Link href={n.href} id={`stone-${n.id}`} className={`relief ${n.fresh ? "relief-fresh" : ""}`}>
                      <span className="relief-name" lang="ar" dir="rtl" translate="no">{n.nameAr}</span>
                      {n.nameFr && <span className="relief-latin" translate="no">{n.nameFr}</span>}
                      <span className="sr-only">{n.srText}</span>
                    </Link>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      {band("plinth")}
    </div>
  );
}
