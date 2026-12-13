"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import type { GalleryItem } from "@/lib/gallery";
import type { Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { tGallery } from "@/lib/messages/gallery";
import { DocGlyph, PlayGlyph, Wave } from "./glyphs";
import { Lightbox } from "./Lightbox";

export type GalleryCardItem = GalleryItem & { dateLabel: string };
export type GalleryFilter = "all" | "photo" | "video" | "audio" | "document" | "memorial";

const FILTERS: { id: GalleryFilter; label: "fAll" | "fPhotos" | "fVideos" | "fAudio" | "fDocuments" | "fMemorials" }[] = [
  { id: "all", label: "fAll" },
  { id: "photo", label: "fPhotos" },
  { id: "video", label: "fVideos" },
  { id: "audio", label: "fAudio" },
  { id: "document", label: "fDocuments" },
  { id: "memorial", label: "fMemorials" },
];

/** Categories are disjoint: "photos" are the records' photos, "memorials" the memorials' photos. */
function matches(i: GalleryCardItem, f: GalleryFilter): boolean {
  if (f === "all") return true;
  if (f === "memorial") return i.owner === "memorial";
  if (f === "photo") return i.type === "photo" && i.owner === "record";
  return i.type === f;
}

export function GalleryClient({ locale, items, initial }: { locale: Locale; items: GalleryCardItem[]; initial: GalleryFilter }) {
  const t = tGallery(locale);
  const tc = tCommon(locale);
  const [filter, setFilter] = useState<GalleryFilter>(initial);
  const [open, setOpen] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const counts = useMemo(() => {
    const c = {} as Record<GalleryFilter, number>;
    for (const f of FILTERS) c[f.id] = items.filter((i) => matches(i, f.id)).length;
    return c;
  }, [items]);
  const shown = useMemo(() => items.filter((i) => matches(i, filter)), [items, filter]);
  // documents are PDF files opened in their own tab: the viewer only walks through what it can show
  const viewable = useMemo(() => shown.filter((i) => i.type !== "document"), [shown]);

  const choose = (f: GalleryFilter) => {
    setFilter(f);
    const url = new URL(window.location.href);
    if (f === "all") url.searchParams.delete("type");
    else url.searchParams.set("type", f);
    window.history.replaceState(null, "", url);
  };

  const show = (key: string, el: HTMLElement) => {
    opener.current = el;
    setOpen(viewable.findIndex((v) => v.key === key));
  };
  const close = useCallback(() => {
    setOpen(null);
    // give the focus back to the card that opened the viewer
    requestAnimationFrame(() => opener.current?.focus());
  }, []);

  const typeLabel = (i: GalleryCardItem) =>
    i.owner === "memorial" ? t("typeMemorial")
      : i.type === "video" ? t("typeVideo") : i.type === "audio" ? t("typeAudio") : i.type === "document" ? t("typeDocument") : t("typePhoto");

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-2" role="group" aria-label={t("filters")}>
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={active}
              onClick={() => choose(f.id)}
              className={`chip min-h-10 cursor-pointer px-4 text-[0.9rem] transition-colors ${active ? "chip-flame font-semibold" : "bg-[rgb(255_255_255/0.55)] hover:border-gold hover:text-ink"}`}
            >
              {t(f.label)}
              <span className="tabular-nums text-mute" aria-hidden>{counts[f.id]}</span>
              <span className="sr-only">({t("count", { n: counts[f.id] })})</span>
            </button>
          );
        })}
        <p className="muted ms-auto text-sm" aria-live="polite">{t("count", { n: shown.length })}</p>
      </div>

      {shown.length === 0 ? (
        <EmptyState locale={locale} filter={filter} />
      ) : (
        <ul className="mt-8 columns-1 gap-5 sm:columns-2 lg:columns-3" aria-label={t("title")}>
          {shown.map((i) => {
            const caption = i.caption || t("untitled");
            const isRecording = i.type === "video" || i.type === "audio";
            return (
              <li key={i.key} className="mb-5 break-inside-avoid">
                <article className="card card-hover overflow-hidden">
                  {i.type === "photo" && (
                    <button
                      type="button"
                      onClick={(e) => show(i.key, e.currentTarget)}
                      aria-label={t("open", { caption })}
                      className="group relative block w-full cursor-zoom-in overflow-hidden bg-night-2"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={i.src}
                        alt={caption}
                        loading="lazy"
                        decoding="async"
                        className="block h-auto w-full transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    </button>
                  )}
                  {isRecording && (
                    <button
                      type="button"
                      onClick={(e) => show(i.key, e.currentTarget)}
                      aria-label={t("play", { caption })}
                      className={`group relative flex w-full items-center justify-center overflow-hidden bg-[linear-gradient(160deg,#2a1d17,#4a2a22_60%,#6b1a24)] text-white ${i.type === "video" ? "aspect-video" : "aspect-[3/1]"}`}
                    >
                      <span className="absolute inset-0 bg-[url('/demo/mosaic-small.webp')] bg-[length:240px] opacity-[0.08]" aria-hidden />
                      {i.type === "audio" && <Wave className="absolute inset-x-6 top-1/2 h-10 -translate-y-1/2 text-gold opacity-40" />}
                      <span className="relative grid h-16 w-16 place-items-center rounded-full border border-[rgb(201_162_74/0.7)] bg-[rgb(255_255_255/0.14)] shadow-[0_10px_30px_-10px_rgb(0_0_0/0.6)] backdrop-blur-md transition-transform group-hover:scale-105">
                        <PlayGlyph className="h-6 w-6 translate-x-[2px]" />
                      </span>
                    </button>
                  )}
                  {i.type === "document" && (
                    <a
                      href={i.src}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 bg-[linear-gradient(160deg,#fffdf9,#f4e9cf)] text-gold-ink"
                    >
                      <DocGlyph className="h-16 w-16 transition-transform group-hover:-translate-y-0.5" />
                      <span className="text-sm font-semibold">{t("openDoc")}</span>
                    </a>
                  )}

                  <div className="p-4">
                    <p className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="eyebrow">{typeLabel(i)}</span>
                      {i.dateLabel && <span className="text-mute">{i.dateLabel}</span>}
                    </p>
                    {i.owner === "record" && (
                      <p className={`mt-1.5 text-ink ${isRecording ? "font-semibold" : "text-[0.95rem]"}`} lang={i.caption ? "ar" : undefined} dir="auto">
                        {caption}
                      </p>
                    )}
                    <p className="mt-2 flex flex-wrap items-center gap-2">
                      <Link href={i.href} className="link display text-lg text-ink">
                        {i.ownerName}
                      </Link>
                    </p>
                    {i.isDemo && (
                      <p className="mt-3 flex flex-wrap gap-2">
                        <span className="chip chip-flame">{tc("fictional")}</span>
                        {i.owner === "memorial" && <span className="chip">{t("demoPhoto")}</span>}
                      </p>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {open !== null && open >= 0 && viewable[open] && (
        <Lightbox
          locale={locale}
          items={viewable}
          index={open}
          onIndex={setOpen}
          onClose={close}
        />
      )}
    </>
  );
}

function EmptyState({ locale, filter }: { locale: Locale; filter: GalleryFilter }) {
  const t = tGallery(locale);
  const message = filter === "video" ? t("noVideo") : filter === "audio" ? t("noAudio") : t("noneOther");
  return (
    <div className="glass mt-8 rounded-[20px] p-8 text-center md:p-12">
      <span className="mosaic-medallion mx-auto block" aria-hidden />
      <p className="lede mx-auto mt-5 max-w-xl" role="status">{message}</p>
      {(filter === "video" || filter === "audio") && (
        <Link href={`/${locale}/testify`} className="btn btn-primary mt-6">{t("share")}</Link>
      )}
    </div>
  );
}
