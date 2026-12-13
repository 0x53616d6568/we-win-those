"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "./atlas.css";
import { formatDate, formatNumber, REV_END, REV_START, type Locale } from "@/lib/i18n";
import { tMap } from "@/lib/messages/map";

export type AtlasLight = {
  id: string; nameAr: string; nameFr: string; lat: number | null; lng: number | null;
  date: string | null; placeAr: string; placeFr: string; region: string | null; glow: number;
};
export type AtlasMonument = { slug: string; name: string; lat: number; lng: number; region: string | null; martyrCount: number };
export type AtlasRegion = { code: string; name: string };

const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const LIST_MAX = 50;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

type ClusterGroup = Leaflet.FeatureGroup & { clearLayers(): ClusterGroup; addLayers(layers: Leaflet.Layer[]): ClusterGroup };
type LWithCluster = typeof Leaflet & {
  markerClusterGroup(opts: Record<string, unknown>): ClusterGroup;
};

/**
 * The memory map. The list is the primary route — it works with the keyboard
 * alone and comes first on small screens — and the map is an optional, honest
 * view of the same records, with approximate coordinates clearly stated.
 */
export function AtlasMap({
  locale, lights, monuments, regions,
}: { locale: Locale; lights: AtlasLight[]; monuments: AtlasMonument[]; regions: AtlasRegion[] }) {
  const t = tMap(locale);
  const [region, setRegion] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [place, setPlace] = useState("");
  const [showMartyrs, setShowMartyrs] = useState(true);
  const [showMonuments, setShowMonuments] = useState(true);
  const [view, setView] = useState<"list" | "map">("list");
  const [ready, setReady] = useState(false);

  const el = useRef<HTMLDivElement>(null);
  const api = useRef<{ L: LWithCluster; map: Leaflet.Map; cluster: ClusterGroup; memorials: Leaflet.LayerGroup } | null>(null);

  const needle = place.trim().toLowerCase();
  const hasNeedle = (s: string) => !needle || s.toLowerCase().includes(needle);

  const shownLights = useMemo(
    () =>
      lights.filter(
        (l) =>
          l.lat != null && l.lng != null &&
          (!region || l.region === region) &&
          (!from || (l.date ?? "") >= from) &&
          (!to || (l.date ?? "9999") <= to) &&
          (!needle || hasNeedle(`${l.placeAr} ${l.placeFr} ${l.nameAr} ${l.nameFr}`)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lights, region, from, to, needle],
  );
  const shownMonuments = useMemo(
    () => monuments.filter((m) => (!region || m.region === region) && (!needle || hasNeedle(m.name))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [monuments, region, needle],
  );

  const nameOf = (l: AtlasLight) => (locale === "ar" ? l.nameAr : l.nameFr || l.nameAr);
  const placeOf = (l: AtlasLight) => (locale === "ar" ? l.placeAr : l.placeFr || l.placeAr);

  /* create the map once; Leaflet is loaded in the browser only */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default as unknown as LWithCluster;
      (window as unknown as { L: unknown }).L = L; // the cluster plugin extends the global L
      await import("leaflet.markercluster");
      if (cancelled || !el.current || api.current) return;
      const map = L.map(el.current, { center: [34.6, 9.6], zoom: 6, minZoom: 5, maxZoom: 17, scrollWheelZoom: false });
      map.fitBounds([[30.3, 7.6], [37.5, 11.6]], { padding: [8, 8] });
      map.attributionControl.setPrefix(false);
      L.tileLayer(TILE_URL, {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      map.on("click", () => map.scrollWheelZoom.enable());
      const cluster = L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 46,
        spiderfyOnMaxZoom: true,
        iconCreateFunction: (c: { getChildCount(): number }) => {
          const n = c.getChildCount();
          const size = n < 10 ? 34 : n < 30 ? 42 : 50;
          return L.divIcon({ html: `<span class="atlas-cluster">${n}</span>`, className: "atlas-icon", iconSize: [size, size] });
        },
      });
      const memorials = L.layerGroup();
      api.current = { L, map, cluster, memorials };
      setReady(true);
    })();
    return () => {
      cancelled = true;
      api.current?.map.remove();
      api.current = null;
    };
  }, []);

  /* a map created inside a hidden panel needs its size recomputed when shown */
  useEffect(() => {
    const map = api.current?.map;
    if (!map) return;
    const id = window.setTimeout(() => map.invalidateSize(), 120);
    return () => window.clearTimeout(id);
  }, [ready, view]);

  /* martyr layer follows the filters */
  useEffect(() => {
    const a = api.current;
    if (!ready || !a) return;
    const { L, map, cluster } = a;
    cluster.clearLayers();
    if (!showMartyrs) {
      map.removeLayer(cluster);
      return;
    }
    const dir = locale === "ar" ? "rtl" : "ltr";
    cluster.addLayers(
      shownLights.map((l) => {
        const name = locale === "ar" ? l.nameAr : l.nameFr || l.nameAr;
        const plc = locale === "ar" ? l.placeAr : l.placeFr || l.placeAr;
        const icon = L.divIcon({
          html: `<span class="atlas-light${l.glow > 0 ? " lit" : ""}"></span>`,
          className: "atlas-icon", iconSize: [14, 14], iconAnchor: [7, 7], popupAnchor: [0, -8],
        });
        return L.marker([l.lat as number, l.lng as number], { icon, title: name, alt: name, keyboard: true }).bindPopup(
          `<div dir="${dir}"><span class="atlas-name">${esc(name)}</span>` +
            `<span class="atlas-meta">${esc([plc, formatDate(l.date, locale)].filter(Boolean).join(" · "))}</span>` +
            `<a href="/${locale}/m/${encodeURIComponent(l.id)}">${esc(tMap(locale)("openRecord"))}</a></div>`,
        );
      }),
    );
    if (!map.hasLayer(cluster)) map.addLayer(cluster);
  }, [ready, shownLights, showMartyrs, locale]);

  /* memorial layer: independent toggle */
  useEffect(() => {
    const a = api.current;
    if (!ready || !a) return;
    const { L, map, memorials } = a;
    memorials.clearLayers();
    if (!showMonuments) {
      map.removeLayer(memorials);
      return;
    }
    const dir = locale === "ar" ? "rtl" : "ltr";
    const tt = tMap(locale);
    for (const m of shownMonuments) {
      const icon = L.divIcon({ html: '<span class="atlas-memorial"></span>', className: "atlas-icon", iconSize: [16, 16], iconAnchor: [8, 8], popupAnchor: [0, -10] });
      L.marker([m.lat, m.lng], { icon, title: m.name, alt: m.name, keyboard: true, zIndexOffset: 500 })
        .bindPopup(
          `<div dir="${dir}"><span class="atlas-name">${esc(m.name)}</span>` +
            `<span class="atlas-meta">${esc(tt("linked", { n: m.martyrCount }))}</span>` +
            `<a href="/${locale}/monuments/${encodeURIComponent(m.slug)}">${esc(tt("openMonument"))}</a></div>`,
        )
        .addTo(memorials);
    }
    if (!map.hasLayer(memorials)) map.addLayer(memorials);
  }, [ready, shownMonuments, showMonuments, locale]);

  const filtered = !!(region || from || to || place);
  const reset = () => { setRegion(""); setFrom(""); setTo(""); setPlace(""); };
  const countLabel = [showMartyrs && t("martyrsCount", { n: formatNumber(shownLights.length, locale) }), showMonuments && t("monumentsCount", { n: formatNumber(shownMonuments.length, locale) })]
    .filter(Boolean)
    .join(" · ");

  return (
    <div>
      <form className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-6 lg:items-end" onSubmit={(e) => e.preventDefault()}>
        <div className="field sm:col-span-2 lg:col-span-2">
          <label className="label" htmlFor="atlas-place">{t("placeFilter")}</label>
          <input id="atlas-place" type="search" className="input" placeholder={t("placeFilterPh")} value={place} onChange={(e) => setPlace(e.target.value)} />
        </div>
        <div className="field lg:col-span-1">
          <label className="label" htmlFor="atlas-region">{t("region")}</label>
          <select id="atlas-region" className="input" value={region} onChange={(e) => setRegion(e.target.value)}>
            <option value="">{t("allRegions")}</option>
            {regions.map((r) => (
              <option key={r.code} value={r.code}>{r.name}</option>
            ))}
          </select>
        </div>
        <div className="field lg:col-span-1">
          <label className="label" htmlFor="atlas-from">{t("from")}</label>
          <input id="atlas-from" type="date" className="input" min={REV_START} max={REV_END} value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="field lg:col-span-1">
          <label className="label" htmlFor="atlas-to">{t("to")}</label>
          <input id="atlas-to" type="date" className="input" min={REV_START} max={REV_END} value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="flex items-end lg:col-span-1">
          <button type="button" className="btn btn-ghost w-full" disabled={!filtered} onClick={reset}>
            {t("reset")}
          </button>
        </div>
        <fieldset className="flex flex-wrap gap-x-6 gap-y-2 sm:col-span-2 lg:col-span-6">
          <legend className="label mb-1">{t("layers")}</legend>
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input type="checkbox" className="h-5 w-5 accent-[var(--color-flame)]" checked={showMartyrs} onChange={(e) => setShowMartyrs(e.target.checked)} />
            <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full bg-flame" />
            {t("layerMartyrs")}
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input type="checkbox" className="h-5 w-5 accent-[var(--color-flame)]" checked={showMonuments} onChange={(e) => setShowMonuments(e.target.checked)} />
            <span aria-hidden="true" className="inline-block h-3 w-3 rotate-45 bg-gold" />
            {t("layerMonuments")}
          </label>
        </fieldset>
      </form>

      {/* list is the default on small screens; the switch is explicit and labelled */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 lg:hidden">
        <div role="group" aria-label={t("viewLabel")} className="inline-flex rounded-[2px] border border-line p-0.5">
          {(["list", "map"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`btn min-h-10 px-4 text-sm ${view === v ? "btn-primary" : "btn-ghost border-transparent"}`}
            >
              {v === "list" ? t("viewList") : t("viewMap")}
            </button>
          ))}
        </div>
        <p className="text-sm text-ink-2" role="status">{countLabel || t("none")}</p>
      </div>

      <div className="mt-4 lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start lg:gap-6">
        <div className={view === "map" ? "block" : "hidden lg:block"}>
          <div className="relative overflow-hidden rounded-[2px] border border-line">
            <div ref={el} dir="ltr" className="atlas h-[58dvh] min-h-[22rem] w-full" role="region" aria-label={t("mapLabel")} />
            {!ready && <p className="absolute inset-0 grid place-items-center bg-panel/90 text-mute">{t("loading")}</p>}
          </div>
          <p className="hint mt-2">{t("coordsNote")}</p>
        </div>

        <section className={view === "list" ? "mt-2 block lg:mt-0" : "hidden lg:mt-0 lg:block"} aria-labelledby="atlas-list-title">
          <h2 id="atlas-list-title" className="display text-2xl text-ink">{t("shown")}</h2>
          <p className="mt-1 text-ink-2" role="status">{countLabel || t("none")}</p>
          <p className="hint mt-1">{t("listHint")}</p>

          {showMonuments && shownMonuments.length > 0 && (
            <>
              <h3 className="eyebrow mt-5">{t("layerMonuments")}</h3>
              <ul className="mt-1 divide-y divide-line border-y border-line">
                {shownMonuments.map((m) => (
                  <li key={m.slug} className="py-2">
                    <Link href={`/${locale}/monuments/${m.slug}`} className="link">{m.name}</Link>
                    <span className="block text-sm text-mute">{t("linked", { n: m.martyrCount })}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {showMartyrs && shownLights.length > 0 && (
            <>
              <h3 className="eyebrow mt-5">{t("layerMartyrs")}</h3>
              <ul className="mt-1 divide-y divide-line border-y border-line">
                {shownLights.slice(0, LIST_MAX).map((l) => (
                  <li key={l.id} className="py-2">
                    <Link href={`/${locale}/m/${l.id}`} className="link">{nameOf(l)}</Link>
                    <span className="block text-sm text-mute">
                      {[placeOf(l), formatDate(l.date, locale, { day: "numeric", month: "short", timeZone: "UTC" })].filter(Boolean).join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
              {shownLights.length > LIST_MAX && (
                <p className="hint mt-3">
                  {t("first", { n: LIST_MAX })}{" "}
                  <Link className="link" href={`/${locale}/martyrs?${new URLSearchParams({ ...(region && { region }), ...(from && { from }), ...(to && { to }), ...(place && { place }) }).toString()}`}>
                    {t("register")}
                  </Link>
                </p>
              )}
            </>
          )}

          {((showMartyrs && shownLights.length === 0) || (!showMartyrs && !showMonuments)) && <p className="muted mt-4">{t("none")}</p>}
        </section>
      </div>
    </div>
  );
}
