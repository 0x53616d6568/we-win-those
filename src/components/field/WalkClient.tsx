"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { tWalk } from "@/lib/messages/walk";

export type WalkStop = { slug: string; name: string; region: string; regionCode: string; lat: number; lng: number; photo: string; martyrCount: number };
type Origin = { lat: number; lng: number; label: string; self: boolean };

const R = 6371;
function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const MAX_STOPS = 6;
const WALK_KMH = 4.5;

export function WalkClient({
  locale, stops, regions, fromSlug,
}: {
  locale: Locale; stops: WalkStop[]; regions: { code: string; name: string; lat: number; lng: number }[]; fromSlug?: string;
}) {
  const t = tWalk(locale);
  const initial = stops.find((s) => s.slug === fromSlug);
  const [origin, setOrigin] = useState<Origin | null>(initial ? { lat: initial.lat, lng: initial.lng, label: initial.name, self: false } : null);
  const [geo, setGeo] = useState<"idle" | "locating" | "denied">("idle");
  const [offline, setOffline] = useState("");

  const fmtDist = (km: number) => (km < 1 ? t("m", { n: Math.round((km * 1000) / 10) * 10 }) : t("km", { n: km < 10 ? km.toFixed(1) : Math.round(km) }));

  const { sorted, route, total } = useMemo(() => {
    if (!origin) return { sorted: [] as (WalkStop & { d: number })[], route: [] as (WalkStop & { leg: number })[], total: 0 };
    const sorted = stops.map((s) => ({ ...s, d: haversine(origin, s) })).sort((a, b) => a.d - b.d);
    // nearest-neighbour: always walk to the closest memorial not visited yet
    const pool = sorted.slice(0, 12);
    const route: (WalkStop & { leg: number })[] = [];
    let here: { lat: number; lng: number } = origin;
    let total = 0;
    while (pool.length && route.length < MAX_STOPS) {
      let best = 0;
      for (let i = 1; i < pool.length; i++) if (haversine(here, pool[i]) < haversine(here, pool[best])) best = i;
      const [next] = pool.splice(best, 1);
      const leg = haversine(here, next);
      // a walk stays local: stop extending once the next memorial is a journey away
      if (route.length > 0 && leg > 25) break;
      total += leg;
      route.push({ ...next, leg });
      here = next;
    }
    return { sorted, route, total };
  }, [origin, stops]);

  function locate() {
    if (!("geolocation" in navigator)) { setGeo("denied"); return; }
    setGeo("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => { setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: "", self: true }); setGeo("idle"); },
      () => setGeo("denied"),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  async function keepOffline() {
    try {
      if (!("serviceWorker" in navigator)) throw new Error("no sw");
      const reg = await navigator.serviceWorker.ready;
      if (!reg.active) throw new Error("inactive");
      const urls = [`/${locale}/walk`, `/${locale}/monuments`, ...route.flatMap((s) => [`/${locale}/monuments/${s.slug}`, s.photo].filter(Boolean))];
      reg.active.postMessage({ type: "CACHE_URLS", urls });
      setOffline(t("offlineDone"));
    } catch {
      setOffline(t("offlineUnavailable"));
    }
  }

  const minutes = Math.round((total / WALK_KMH) * 60);
  const time = minutes >= 60 ? t("hours", { h: Math.floor(minutes / 60), m: minutes % 60 }) : t("minutes", { m: Math.max(1, minutes) });
  const osmDir = (from: { lat: number; lng: number } | null, to: WalkStop) =>
    `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=${from ? `${from.lat.toFixed(5)}%2C${from.lng.toFixed(5)}` : ""}%3B${to.lat.toFixed(5)}%2C${to.lng.toFixed(5)}`;

  if (stops.length === 0) return <p className="card p-8 text-center text-ink-2">{t("empty")}</p>;

  if (!origin) {
    return (
      <div className="grid gap-6">
        <section className="card p-5 md:p-7">
          <p className="prose-quiet text-base">{t("why")}</p>
          <button type="button" className="btn btn-primary mt-4" onClick={locate} disabled={geo === "locating"}>
            {geo === "locating" ? t("locating") : t("locate")}
          </button>
          <p role="status" aria-live="polite" className="error mt-3 min-h-6">{geo === "denied" ? t("denied") : ""}</p>
        </section>
        <section className="card p-5 md:p-7" aria-labelledby="choose">
          <h2 id="choose" className="display text-xl">{t("orChoose")}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="field">
              <label className="label" htmlFor="w-region">{t("chooseRegion")}</label>
              <select id="w-region" className="input" defaultValue="" onChange={(e) => {
                const r = regions.find((x) => x.code === e.target.value);
                if (r) setOrigin({ lat: r.lat, lng: r.lng, label: r.name, self: false });
              }}>
                <option value="">{t("choosePlaceholder")}</option>
                {regions.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="w-mon">{t("chooseMonument")}</label>
              <select id="w-mon" className="input" defaultValue="" onChange={(e) => {
                const s = stops.find((x) => x.slug === e.target.value);
                if (s) setOrigin({ lat: s.lat, lng: s.lng, label: s.name, self: false });
              }}>
                <option value="">{t("choosePlaceholder")}</option>
                {stops.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
              </select>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-center gap-3">
        <span className="chip chip-flame">{origin.self ? t("startFromYou") : t("startFrom", { name: origin.label })}</span>
        <button type="button" className="link text-sm" onClick={() => { setOrigin(null); setGeo("idle"); setOffline(""); }}>{t("reset")}</button>
      </div>

      <section aria-labelledby="route">
        <h2 id="route" className="display text-3xl">{t("routeTitle")}</h2>
        <p className="mt-1 text-ink-2">{t("routeSummary", { stops: route.length, km: total < 10 ? total.toFixed(1) : Math.round(total), time })}</p>
        {total > 15 && <p className="hint mt-1">{t("tooFar")}</p>}
        <ol className="mt-5 grid gap-4">
          {route.map((s, i) => (
            <li key={s.slug} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              {s.photo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.photo} alt="" loading="lazy" width={320} height={240} className="aspect-[4/3] w-full rounded-[2px] border border-line object-cover sm:w-40" />
              )}
              <div className="min-w-0 flex-1">
                <p className="eyebrow">{t("stop", { n: i + 1 })} · {t("away", { d: fmtDist(s.leg) })}</p>
                <h3 className="display mt-1 text-xl">{s.name}</h3>
                <p className="mt-1 flex flex-wrap gap-2 text-sm">
                  <span className="chip">{s.region}</span>
                  <span className="chip">{t("martyrCount", { n: s.martyrCount })}</span>
                </p>
                <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  <Link href={`/${locale}/monuments/${s.slug}`} className="link">{t("open")}</Link>
                  <a href={osmDir(i === 0 ? (origin.self ? origin : null) : route[i - 1], s)} target="_blank" rel="noopener noreferrer" className="link">{t("directions")}</a>
                </p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-ghost" onClick={keepOffline}>{t("offlineBtn")}</button>
          <p role="status" aria-live="polite" className="text-sm text-ink-2">{offline}</p>
        </div>
      </section>

      <section aria-labelledby="near">
        <h2 id="near" className="display text-2xl">{t("nearbyTitle")}</h2>
        <ul className="mt-4 divide-y divide-line rounded-[2px] border border-line bg-panel">
          {sorted.map((s) => (
            <li key={s.slug}>
              <Link href={`/${locale}/monuments/${s.slug}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-panel-2">
                <span className="min-w-0">
                  <span className="block truncate text-ink">{s.name}</span>
                  <span className="block text-sm text-mute">{s.region}</span>
                </span>
                <span className="shrink-0 text-sm text-ink-2">{fmtDist(s.d)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
