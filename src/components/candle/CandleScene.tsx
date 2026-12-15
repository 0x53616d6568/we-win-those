"use client";

/**
 * The memorial candle, ported from the phone app (`components/candle/CandleArt.tsx`,
 * 260 × 320 viewBox) so the web and the app show the same object: a horseshoe
 * arch of 29 beads (one per day), a crown of 17 jasmine blossoms with two buds
 * and seven leaves, a brass dish, and a layered flame with a 540 ms ignition.
 *
 * Everything is drawn in SVG and animated in CSS: no canvas, no JS loop. The
 * geometry is computed once at module load. The static drawing is the lit
 * resting state, so a visitor who asks for reduced motion gets a still, fully
 * lit candle instead of a mid-animation frame.
 */

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";

const WREATH = { cx: 130, cy: 292, rx: 92, ry: 15 };

const point = (theta: number) => {
  const rad = (theta * Math.PI) / 180;
  return {
    x: WREATH.cx + WREATH.rx * Math.cos(rad),
    y: WREATH.cy + WREATH.ry * Math.sin(rad),
  };
};

const tangent = (theta: number) => {
  const rad = (theta * Math.PI) / 180;
  return (Math.atan2(WREATH.ry * Math.cos(rad), -WREATH.rx * Math.sin(rad)) * 180) / Math.PI;
};

const BACK_ARC = `M ${WREATH.cx - WREATH.rx} ${WREATH.cy} A ${WREATH.rx} ${WREATH.ry} 0 0 1 ${WREATH.cx + WREATH.rx} ${WREATH.cy}`;
const FRONT_ARC = `M ${WREATH.cx + WREATH.rx} ${WREATH.cy} A ${WREATH.rx} ${WREATH.ry} 0 0 1 ${WREATH.cx - WREATH.rx} ${WREATH.cy}`;

/** One point on a cubic Bézier. */
const bezier = (
  t: number,
  start: { x: number; y: number },
  c1: { x: number; y: number },
  c2: { x: number; y: number },
  end: { x: number; y: number },
) => {
  const u = 1 - t;
  return {
    x: u * u * u * start.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * end.x,
    y: u * u * u * start.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * end.y,
  };
};

const ARCH_LEFT = {
  start: { x: 74, y: 168 },
  c1: { x: 74, y: 118 },
  c2: { x: 92, y: 82 },
  end: { x: 130, y: 50 },
};
const ARCH_RIGHT = {
  start: { x: 130, y: 50 },
  c1: { x: 168, y: 82 },
  c2: { x: 186, y: 118 },
  end: { x: 186, y: 168 },
};

/** Push a point away from the centre of the arch, so beads sit just outside the line. */
const outward = (p: { x: number; y: number }, distance = 7) => {
  const dx = p.x - 130;
  const dy = p.y - 230;
  const length = Math.hypot(dx, dy) || 1;
  return { x: p.x + (dx / length) * distance, y: p.y + (dy / length) * distance };
};

/** 29 beads hung along the arch: one per day of the revolution. */
const BEADS = Array.from({ length: 29 }, (_, index) => {
  const onLeft = index <= 14;
  const t = onLeft ? index / 14 : (index - 14) / 14;
  const base = onLeft
    ? bezier(t, ARCH_LEFT.start, ARCH_LEFT.c1, ARCH_LEFT.c2, ARCH_LEFT.end)
    : bezier(t, ARCH_RIGHT.start, ARCH_RIGHT.c1, ARCH_RIGHT.c2, ARCH_RIGHT.end);
  return { ...outward(base), last: index === 28 };
});

const GOLD = "var(--color-gold)";
const GOLD_INK = "var(--color-gold-ink)";
const GOLD_SOFT = "var(--color-gold-soft)";
const LINE = "var(--color-line)";
const INK_2 = "var(--color-ink-2)";
const MUTE = "var(--color-mute)";
const PANEL = "var(--color-panel)";
const PANEL_2 = "var(--color-panel-2)";
const LEAF = "#3f6b4f";

const OCHRE = "#d9a96f";
const LIGHT = "#f3dcb4";
const BRASS_DARK = "#8a5a3b";
const CREAM = "#fbf8f1";
const PETAL = "#fffdf8";

function Jasmine({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g className="candle-jasmine" transform={`translate(${x} ${y}) scale(${scale})`}>
      {[36, 108, 180, 252, 324].map((angle) => (
        <g key={`b-${angle}`} transform={`rotate(${angle}) scale(0.82)`}>
          <path
            d="M 0 0 C -5 -6 -4 -15 0 -19 C 4 -15 5 -6 0 0 Z"
            fill={GOLD_SOFT}
            stroke={GOLD_INK}
            strokeWidth={1.2}
          />
        </g>
      ))}
      {[0, 72, 144, 216, 288].map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path
            d="M 0 0 C -5 -6 -4 -15 0 -19 C 4 -15 5 -6 0 0 Z"
            fill={PETAL}
            stroke={GOLD_INK}
            strokeWidth={1.2}
          />
          <path d="M 0 -2 L 0 -15" stroke={GOLD_INK} strokeWidth={0.6} opacity={0.5} />
        </g>
      ))}
      <circle cx={0} cy={0} r={3} fill={GOLD} />
      <circle cx={0} cy={0} r={1.3} fill={GOLD_INK} opacity={0.85} />
    </g>
  );
}

function Bud({ x, y, angle = 0 }: { x: number; y: number; angle?: number }) {
  return (
    <g className="candle-bud" transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path
        d="M 0 0 C -3.5 -2 -3.5 -7 0 -9 C 3.5 -7 3.5 -2 0 0 Z"
        fill={PETAL}
        stroke={GOLD_INK}
        strokeWidth={1}
      />
      <path d="M 0 0 L 0 -7" stroke={GOLD_INK} strokeWidth={0.5} opacity={0.6} />
    </g>
  );
}

function Leaf({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <g className="candle-leaf" transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path d="M 0 0 C -4 -5 -3 -12 0 -15 C 3 -12 4 -5 0 0 Z" fill={LEAF} stroke={LINE} strokeWidth={0.5} />
      <path d="M 0 -1.5 L 0 -12" stroke={PANEL} strokeWidth={0.7} opacity={0.55} fill="none" />
    </g>
  );
}

export function CandleScene({ lit = true, label }: { lit?: boolean; label: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let visible = true;
    const sync = () => setActive(visible && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.01 },
    );
    observer.observe(node);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <figure
      ref={ref}
      className="candle-stage"
      data-lit={lit ? "true" : "false"}
      data-active={active ? "true" : "false"}
      role="img"
      aria-label={label}
    >
      <svg className="candle-art" viewBox="0 0 260 320" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`${uid}-wax`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#e9e0cf" />
            <stop offset="0.3" stopColor="#fbf8f1" />
            <stop offset="0.55" stopColor="#fffdf8" />
            <stop offset="1" stopColor="#e2d8c6" />
          </linearGradient>
          <linearGradient id={`${uid}-brass`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d2a67a" />
            <stop offset="0.6" stopColor="#b58a61" />
            <stop offset="1" stopColor={BRASS_DARK} />
          </linearGradient>
          <linearGradient id={`${uid}-niche`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: PANEL_2 }} stopOpacity={lit ? 0.95 : 0.75} />
            <stop offset="1" style={{ stopColor: PANEL }} stopOpacity={lit ? 0.5 : 0.3} />
          </linearGradient>
          <radialGradient id={`${uid}-halo-wide`} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor={LIGHT} stopOpacity={0.55} />
            <stop offset="0.5" stopColor={OCHRE} stopOpacity={0.2} />
            <stop offset="1" stopColor={OCHRE} stopOpacity={0} />
          </radialGradient>
          <radialGradient id={`${uid}-halo`} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor={LIGHT} stopOpacity={1} />
            <stop offset="0.4" stopColor={OCHRE} stopOpacity={0.45} />
            <stop offset="1" stopColor={OCHRE} stopOpacity={0} />
          </radialGradient>
          <linearGradient id={`${uid}-flame-outer`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor={GOLD} />
            <stop offset="0.55" stopColor={OCHRE} />
            <stop offset="1" stopColor={LIGHT} />
          </linearGradient>
          <linearGradient id={`${uid}-flame-mid`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#c98d58" />
            <stop offset="0.6" stopColor={OCHRE} />
            <stop offset="1" stopColor="#f7e3c0" />
          </linearGradient>
          <linearGradient id={`${uid}-flame-core`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor={LIGHT} />
            <stop offset="1" stopColor={CREAM} />
          </linearGradient>
        </defs>

        {/* the light: two concentric halos behind the niche */}
        {lit && (
          <g className="candle-halo-ignite">
            <g className="candle-halos">
              <circle cx={130} cy={150} r={110} fill={`url(#${uid}-halo-wide)`} />
              <circle cx={130} cy={150} r={75} fill={`url(#${uid}-halo)`} />
            </g>
          </g>
        )}

        {/* the niche: a horseshoe arch in double line */}
        <path
          d="M 74 302 L 74 168 C 74 118 92 82 130 50 C 168 82 186 118 186 168 L 186 302 Z"
          fill={`url(#${uid}-niche)`}
        />
        <path
          d="M 74 302 L 74 168 C 74 118 92 82 130 50 C 168 82 186 118 186 168 L 186 302"
          fill="none"
          stroke={GOLD}
          strokeWidth={1.4}
          strokeLinecap="round"
          opacity={0.85}
        />
        <path
          d="M 81 302 L 81 170 C 81 124 98 90 130 62 C 162 90 179 124 179 170 L 179 302"
          fill="none"
          stroke={GOLD}
          strokeWidth={0.8}
          strokeLinecap="round"
          opacity={0.45}
        />
        <path d="M 130 38 l 4 6 l -4 6 l -4 -6 Z" fill={GOLD} opacity={lit ? 1 : 0.7} />
        <path d="M 44 302 L 216 302" stroke={LINE} strokeWidth={1} />

        {/* 29 beads: one for each day of the revolution */}
        <g>
          {BEADS.map((bead, index) => (
            <circle
              className="candle-bead"
              key={index}
              cx={bead.x}
              cy={bead.y}
              r={bead.last ? 2.4 : 1.3}
              fill={bead.last ? GOLD_INK : GOLD}
              opacity={bead.last ? 0.95 : 0.5 + (index % 3) * 0.08}
            />
          ))}
        </g>

        {/* wreath, back half */}
        <path d={BACK_ARC} fill="none" stroke={GOLD} strokeWidth={1.4} />
        {[200, 225, 250, 275, 300, 325, 345].map((theta, index) => (
          <Jasmine
            key={theta}
            x={point(theta).x}
            y={point(theta).y - 2}
            scale={index === 3 ? 0.55 : 0.45}
          />
        ))}
        {[212, 237, 262, 287, 312, 335].map((theta) => (
          <circle key={`bb-${theta}`} cx={point(theta).x} cy={point(theta).y - 2} r={1.5} fill={GOLD} opacity={0.8} />
        ))}
        {[212, 262, 312].map((theta) => (
          <Leaf key={theta} x={point(theta).x} y={point(theta).y - 1} angle={tangent(theta) + 38} />
        ))}

        {/* brass dish */}
        <ellipse cx={130} cy={299} rx={48} ry={11} fill={`url(#${uid}-brass)`} />
        <ellipse cx={130} cy={295} rx={48} ry={9} fill="#c79a6f" stroke={GOLD} strokeWidth={1.4} />
        <ellipse cx={130} cy={295} rx={35} ry={5.4} fill={GOLD} opacity={0.35} />
        <g opacity={0.55}>
          {[103, 116.5, 130, 143.5, 157].map((x) => (
            <path className="candle-diamond" key={x} d={`M ${x} 292 l 3 3 l -3 3 l -3 -3 Z`} fill={CREAM} />
          ))}
        </g>

        {/* contact shadow, then the candle standing on the dish */}
        <ellipse cx={130} cy={290} rx={20} ry={4.2} fill={BRASS_DARK} opacity={0.38} />
        <path
          d="M 116 289 L 117 205 Q 118 196 130 196 Q 142 196 143 205 L 144 289 Z"
          fill={`url(#${uid}-wax)`}
          stroke={GOLD}
          strokeWidth={1}
        />
        <ellipse cx={130} cy={196} rx={13} ry={3.6} fill={CREAM} stroke={GOLD} strokeWidth={0.9} />
        <ellipse cx={130} cy={197} rx={8} ry={2.1} fill="#e9e0cf" />
        {lit && <ellipse cx={130} cy={198} rx={12} ry={3} fill={OCHRE} opacity={0.35} />}
        <path d="M 124 208 L 124 285" stroke={CREAM} strokeWidth={2} opacity={0.85} />
        <path d="M 139 210 L 139 283" stroke={LINE} strokeWidth={1.4} opacity={0.5} />
        <path d="M 119 205 C 117 215 118 223 121 227 C 123 221 122 213 123 205 Z" fill={CREAM} stroke={GOLD} strokeWidth={0.7} />
        <path d="M 141 204 C 143 212 143 218 140 222 C 138 216 139 209 137 204 Z" fill={CREAM} stroke={GOLD} strokeWidth={0.7} />
        <path d="M 130 196 L 130 183" stroke={INK_2} strokeWidth={2.2} strokeLinecap="round" />
        <path d="M 84 299 Q 130 313 176 299" fill="none" stroke={BRASS_DARK} strokeWidth={1.6} opacity={0.5} />
        {lit && <ellipse cx={130} cy={294} rx={26} ry={4} fill={LIGHT} opacity={0.28} />}

        {!lit && (
          <path
            d="M 130 177 C 124 168 136 162 130 152"
            fill="none"
            stroke={MUTE}
            strokeWidth={1}
            strokeLinecap="round"
            strokeDasharray="2 4"
            opacity={0.6}
          />
        )}

        {/* the fire: ignition on the outer group, sway, then the flicker */}
        {lit && (
          <g className="candle-flame-ignite">
            <g className="candle-flame-sway">
              <g className="candle-flame">
                <path
                  d="M 22 61 C 10 51 7 40 12 30 C 15 23 18 14 22 3 C 26 14 29 23 32 30 C 37 40 34 51 22 61 Z"
                  transform="translate(108 120)"
                  fill={`url(#${uid}-flame-outer)`}
                />
                <path
                  d="M 22 55 C 14 47 13 39 16 31 C 18 26 20 19 22 11 C 24 19 26 26 28 31 C 31 39 30 47 22 55 Z"
                  transform="translate(108 120)"
                  fill={`url(#${uid}-flame-mid)`}
                />
              </g>
            </g>
          </g>
        )}
        {lit && (
          <g className="candle-core">
            <path
              d="M 10 30 C 4 25 3 19 5 14 C 6.5 10 8.5 6 10 1 C 11.5 6 13.5 10 15 14 C 17 19 16 25 10 30 Z"
              transform="translate(120 146)"
              fill={`url(#${uid}-flame-core)`}
            />
          </g>
        )}

        {/* wreath, front half */}
        <path d={FRONT_ARC} fill="none" stroke={GOLD} strokeWidth={1.4} />
        {[0, 20, 45, 65, 85, 95, 115, 135, 160, 180].map((theta) => (
          <Jasmine
            key={theta}
            x={point(theta).x}
            y={point(theta).y}
            scale={theta <= 20 || theta >= 160 ? 0.5 : theta === 85 || theta === 95 ? 0.6 : 0.55}
          />
        ))}
        {[10, 32, 55, 75, 105, 125, 147, 170].map((theta) => (
          <circle key={`fb-${theta}`} cx={point(theta).x} cy={point(theta).y} r={1.6} fill={GOLD} opacity={0.85} />
        ))}
        {[12, 55, 105, 150].map((theta) => (
          <Leaf key={theta} x={point(theta).x} y={point(theta).y} angle={tangent(theta) - 38} />
        ))}
        <Bud x={point(58).x} y={point(58).y} angle={20} />
        <Bud x={point(122).x} y={point(122).y} angle={-20} />

        {/* the three embers: each rises for 2.5 s in a 4.2 s cycle */}
        {lit &&
          [0, 1, 2].map((index) => (
            <circle
              key={index}
              className="candle-spark"
              cx={122 + index * 6}
              cy={122}
              r={[2.5, 3.5, 2][index]}
              fill={OCHRE}
              style={
                {
                  "--rise": String(46 + index * 8),
                  "--delay": `${index * 850}ms`,
                } as CSSProperties
              }
            />
          ))}
      </svg>
    </figure>
  );
}
