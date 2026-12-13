"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Seal } from "@/components/Seal";
import { Loom } from "@/components/weave/Loom";
import { KNOT } from "@/lib/weave";
import { formatDate, formatNumber, REV_END, REV_START, type Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { tHome } from "@/lib/messages/home";

export type NightLight = {
  id: string;
  nameAr: string;
  nameFr: string;
  lat: number | null;
  lng: number | null;
  date: string | null;
  placeAr: string;
  placeFr: string;
  region: string | null;
  glow: number;
};
export type NightEvent = { date: string; title: string };

/* ---- hand projection: Tunisia is small enough for a simple equirectangular fit ---- */
const LNG0 = 7.4, LNG1 = 11.75, LAT0 = 30.1, LAT1 = 37.7;
const K = Math.cos((34 * Math.PI) / 180);
const S = 100;
const W = (LNG1 - LNG0) * K * S;
const H = (LAT1 - LAT0) * S;
const project = (lng: number, lat: number): [number, number] => [(lng - LNG0) * K * S, (LAT1 - lat) * S];

const DAY_MS = 86_400_000;
const T0 = Date.parse(`${REV_START}T00:00:00Z`);
const LAST = Math.round((Date.parse(`${REV_END}T00:00:00Z`) - T0) / DAY_MS); // 28
const dayIso = (i: number) => new Date(T0 + i * DAY_MS).toISOString().slice(0, 10);
const dayIndex = (iso: string | null) =>
  iso ? Math.min(LAST, Math.max(0, Math.round((Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) - T0) / DAY_MS))) : LAST;

const STEP_MS = 950; // 28 steps ≈ 27 s for the 29 days
const SCALE = [196, 220, 246.94, 293.66, 329.63, 392, 440, 493.88]; // soft pentatonic-like ladder

type Geo = { features: { geometry: { type: "Polygon" | "MultiPolygon"; coordinates: number[][][] | number[][][][] } }[] };

function geoToPaths(geo: Geo): string[] {
  const ring = (r: number[][]) =>
    "M" + r.map(([lng, lat]) => project(lng, lat).map((v) => v.toFixed(1)).join(",")).join("L") + "Z";
  return geo.features.map((f) =>
    f.geometry.type === "Polygon"
      ? (f.geometry.coordinates as number[][][]).map(ring).join("")
      : (f.geometry.coordinates as number[][][][]).map((p) => p.map(ring).join("")).join(""),
  );
}

/**
 * The 29-day map. It is the archive's one cartographic chapter, not a landing
 * hero: a day strip, the event of that day, and the lights that belong to it.
 * Sound is off until asked for. Everything is reachable by the day slider and
 * the previous/next controls, so the map is never the only way in.
 */
export function NightMap({ lights, events, locale }: { lights: NightLight[]; events: NightEvent[]; locale: Locale }) {
  const t = tHome(locale);
  const tc = tCommon(locale);

  /* lights positioned once: same-town lights fan out on a small spiral so each one stays visible */
  const points = useMemo(() => {
    const perPlace = new Map<string, number>();
    const perDay = new Map<number, number>();
    const list = lights
      .filter((l) => l.lat != null && l.lng != null)
      .map((l) => {
        const key = l.placeFr || l.placeAr;
        const i = perPlace.get(key) ?? 0;
        perPlace.set(key, i + 1);
        const [x0, y0] = project(l.lng as number, l.lat as number);
        const a = i * 2.399963; // golden angle
        const r = i === 0 ? 0 : 2.6 * Math.sqrt(i);
        const day = dayIndex(l.date);
        const order = perDay.get(day) ?? 0;
        perDay.set(day, order + 1);
        return { ...l, x: x0 + r * Math.cos(a), y: y0 + r * Math.sin(a), day, order };
      });
    return { list, perDay };
  }, [lights]);

  const [geo, setGeo] = useState<string[] | null>(null);
  const [day, setDayState] = useState(LAST);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const dayRef = useRef(LAST);
  const soundRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);

  const setDay = useCallback((n: number) => {
    dayRef.current = n;
    setDayState(n);
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/geo/tunisia.json")
      .then((r) => r.json())
      .then((g: Geo) => alive && setGeo(geoToPaths(g)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  /* one soft sine tone: the building block of every sound */
  const tone = useCallback((freq: number, vol: number, dur: number, delay = 0) => {
    const ctx = audioRef.current;
    if (!ctx || !soundRef.current) return;
    const at = ctx.currentTime + 0.02 + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(vol, at + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + dur + 0.1);
  }, []);

  const chime = useCallback(
    (d: number) => {
      const ctx = audioRef.current;
      if (!ctx || !soundRef.current) return;
      // 17 December: no martyr yet, but the first spark of Sidi Bouzid sounds as a low bell
      if (d === 0) {
        tone(98, 0.09, 4.5);
        tone(196, 0.04, 3.5, 0.02);
        return;
      }
      const todays = points.list.filter((p) => p.day === d);
      // a day without a fallen martyr still passes: a faint low pulse, like a heartbeat
      if (todays.length === 0) {
        tone(110, 0.035, 0.6);
        return;
      }
      const span = Math.min(0.8, todays.length * 0.09);
      todays.forEach((p, i) => {
        const at = ctx.currentTime + 0.02 + (todays.length > 1 ? (i / (todays.length - 1)) * span : 0);
        const norm = Math.min(0.999, Math.max(0, ((p.lat as number) - LAT0) / (LAT1 - LAT0)));
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = SCALE[Math.floor(norm * SCALE.length)];
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.05, at + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.7);
        osc.connect(gain).connect(ctx.destination);
        osc.start(at);
        osc.stop(at + 1.8);
      });
    },
    [points, tone],
  );

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const next = dayRef.current + 1;
      if (next > LAST) {
        setPlaying(false);
        return;
      }
      setDay(next);
      chime(next);
      if (next >= LAST) setPlaying(false);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [playing, setDay, chime]);

  useEffect(() => () => void audioRef.current?.close().catch(() => {}), []);

  function togglePlay() {
    if (playing) return setPlaying(false);
    if (dayRef.current >= LAST) {
      setSelected(null);
      setDay(0);
    }
    if (dayRef.current === 0 || dayRef.current >= LAST) chime(0);
    setPlaying(true);
  }

  function toggleSound() {
    const on = !sound;
    if (on && !audioRef.current) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) audioRef.current = new Ctx();
    }
    if (on) void audioRef.current?.resume();
    soundRef.current = on;
    setSound(on);
    // immediate feedback so the visitor knows the sound works
    if (on) tone(392, 0.05, 1.2);
  }

  const visible = useMemo(() => points.list.filter((p) => p.day <= day), [points, day]);
  const current = selected ? visible.find((p) => p.id === selected) ?? null : null;
  const iso = dayIso(day);
  const caption = useMemo(() => {
    let found: NightEvent | null = null;
    for (const e of events) if (e.date <= iso) found = e;
    return found;
  }, [events, iso]);

  function step(dir: 1 | -1) {
    if (!visible.length) return;
    const i = current ? visible.findIndex((p) => p.id === current.id) : dir === 1 ? -1 : 0;
    setSelected(visible[(i + dir + visible.length) % visible.length].id);
  }

  const nameOf = (p: NightLight) => (locale === "ar" ? p.nameAr : p.nameFr || p.nameAr);
  const placeOf = (p: NightLight) => (locale === "ar" ? p.placeAr : p.placeFr || p.placeAr);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start">
      <div className="grid gap-5">
      {/* the day strip and its controls */}
      <div className="card p-5 sm:p-6">
        <p className="eyebrow">{t("daysTitle")} · {t("dayOf", { n: day + 1 })}</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <p className="display text-3xl text-ink">{formatDate(iso, locale)}</p>
          <p className="text-end">
            <span className="display block text-3xl text-flame-2">{formatNumber(visible.length, locale)}</span>
            <span className="text-xs text-mute">{t("lightsSoFar", { n: "" }).trim()}</span>
          </p>
        </div>
        <p className="mt-2 min-h-[1.9em] text-[0.95rem] text-ink-2" title={caption?.title}>
          {caption && (
            <>
              <span className="text-mute">{formatDate(caption.date, locale, { day: "numeric", month: "long", timeZone: "UTC" })} · </span>
              <span className={caption.date === iso ? "text-ink" : undefined}>{caption.title}</span>
            </>
          )}
        </p>

        <label className="label mt-4 block" htmlFor="night-day">{t("slider")}</label>
        <input
          id="night-day"
          type="range"
          min={0}
          max={LAST}
          step={1}
          value={day}
          onChange={(e) => {
            setPlaying(false);
            setDay(Number(e.target.value));
          }}
          aria-valuetext={formatDate(iso, locale)}
          className="mt-1 w-full accent-[var(--color-flame)]"
        />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-primary" onClick={togglePlay}>
            {playing ? t("pause") : day >= LAST ? t("replay") : t("play")}
          </button>
          <button type="button" className="btn btn-ghost min-h-10 text-sm" aria-pressed={sound} onClick={toggleSound}>
            {sound ? t("soundOn") : t("soundOff")}
          </button>
        </div>

        {/* the selected light */}
        <div className="mt-5 flex items-center gap-3 border-t border-line pt-4" aria-live="polite">
          {current ? (
            <>
              <Seal id={current.id} size={48} className="shrink-0 text-flame-2" />
              <div className="min-w-0 flex-1">
                <p className="display truncate text-lg text-ink">{nameOf(current)}</p>
                <p className="truncate text-xs text-ink-2">
                  {[placeOf(current), formatDate(current.date, locale)].filter(Boolean).join(" · ")}
                  {current.glow > 0 ? ` · ${t("candleLit")}` : ""}
                </p>
              </div>
              <Link href={`/${locale}/m/${current.id}`} className="link shrink-0 text-sm">{tc("openRecord")}</Link>
            </>
          ) : (
            <p className="flex-1 text-sm text-ink-2">{visible.length === 0 ? t("noLightYet") : t("pickLight")}</p>
          )}
          <div className="flex shrink-0 gap-1">
            <button type="button" className="btn btn-ghost min-h-10 px-3 text-sm" onClick={() => step(-1)} aria-label={t("prev")}>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={locale === "ar" ? "M6 3l5 5-5 5" : "M10 3L5 8l5 5"} />
              </svg>
            </button>
            <button type="button" className="btn btn-ghost min-h-10 px-3 text-sm" onClick={() => step(1)} aria-label={t("next")}>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={locale === "ar" ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"} />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* the mergoum: the same days, woven. It fills in row by row as the days play. */}
      <figure className="card grid gap-5 p-5 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:items-start sm:p-6" aria-labelledby="loom-title">
        <Loom
          locale={locale}
          stitches={lights.map((l) => ({ id: l.id, date: l.date, region: l.region, glow: l.glow }))}
          upTo={day}
          ringId={current?.id ?? null}
          onPick={(id) => {
            setPlaying(false);
            setSelected(id);
          }}
          label={t("loomLabel", { n: formatNumber(visible.length, locale) })}
        />
        <figcaption className="grid content-start gap-2 text-[0.95rem] leading-relaxed text-ink-2">
          <p className="eyebrow">{t("loomKicker")}</p>
          <h3 id="loom-title" className="display text-2xl leading-snug text-ink">{t("loomTitle")}</h3>
          <p>{t("loomRows")}</p>
          <p>{t("loomStitch")}</p>
          <p className="flex items-start gap-2">
            <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true" className="mt-2 shrink-0"><circle cx="5" cy="5" r="4" fill={KNOT} /></svg>
            {t("loomKnot")}
          </p>
        </figcaption>
      </figure>
      </div>

      {/* the map */}
      <div className="card p-4 sm:p-5">
        <svg
          viewBox={`-12 -12 ${W + 24} ${H + 24}`}
          className="mx-auto h-auto w-full max-w-[24rem] lg:max-w-none"
          role="img"
          aria-label={t("mapLabel")}
        >
          <defs>
            <radialGradient id="athar-halo">
              <stop offset="0%" style={{ stopColor: "var(--color-flame)" }} stopOpacity="0.55" />
              <stop offset="35%" style={{ stopColor: "var(--color-flame)" }} stopOpacity="0.22" />
              <stop offset="100%" style={{ stopColor: "var(--color-flame)" }} stopOpacity="0" />
            </radialGradient>
          </defs>
          <g aria-hidden="true">
            {geo?.map((d, i) => (
              <path key={i} d={d} style={{ fill: "var(--color-panel-2)", stroke: "var(--color-line)" }} strokeWidth="0.7" strokeLinejoin="round" fillRule="evenodd" />
            ))}
          </g>
          {(() => {
            const [sx, sy] = project(9.4849, 35.0382);
            return (
              <g transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})`} aria-hidden="true">
                <title>{t("spark")}</title>
                <circle r="16" fill="none" style={{ stroke: "var(--color-gold)" }} strokeWidth="0.8" className="spark-ring" />
                <circle r="9" fill="none" style={{ stroke: "var(--color-gold)" }} strokeWidth="1" opacity="0.8" />
                <circle r="3" style={{ fill: "var(--color-gold)" }} className="flicker" />
              </g>
            );
          })()}
          <g>
            {visible.map((p) => {
              const lit = p.glow > 0;
              const isSel = current?.id === p.id;
              return (
                <g
                  key={p.id}
                  transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}
                  className="cursor-pointer"
                  onClick={() => setSelected(p.id)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setSelected(p.id)}
                >
                  <title>{`${nameOf(p)} · ${placeOf(p)}`}</title>
                  <circle r={lit ? 13 : 8.5} fill="url(#athar-halo)" className={lit ? "flicker" : undefined} />
                  {lit && <circle r="5" fill="none" style={{ stroke: "var(--color-gold)" }} strokeWidth="1.3" className="flicker" />}
                  <circle r={lit ? 2.6 : 2} style={{ fill: "var(--color-flame)" }} />
                  {isSel && <circle r="8" fill="none" style={{ stroke: "var(--color-flame-2)" }} strokeWidth="1.2" />}
                  <circle r="8" fill="transparent" />
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
