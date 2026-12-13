"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { dirOf, type Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import { tGallery } from "@/lib/messages/gallery";
import type { GalleryCardItem } from "./GalleryClient";
import { Chevron, CloseGlyph } from "./glyphs";

const FOCUSABLE = 'a[href], button:not([disabled]), audio[controls], video[controls], [tabindex]:not([tabindex="-1"])';

/**
 * Modal viewer for photos, videos and audio recordings.
 * Keyboard: Esc closes, arrows browse (following the reading direction), Tab stays inside the dialog.
 */
export function Lightbox({ locale, items, index, onIndex, onClose }: {
  locale: Locale;
  items: GalleryCardItem[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const t = tGallery(locale);
  const tc = tCommon(locale);
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const item = items[index];
  const n = items.length;
  const rtl = dirOf(locale) === "rtl";

  const go = (delta: number) => onIndex((index + delta + n) % n);

  // latest callbacks for the single document listener
  const nav = useRef({ go, onClose });
  useEffect(() => {
    nav.current = { go, onClose };
  });

  useEffect(() => {
    closeBtn.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); nav.current.onClose(); return; }
      const target = e.target as HTMLElement | null;
      // let the media players use their own arrow keys (seek, volume)
      const inPlayer = target?.tagName === "VIDEO" || target?.tagName === "AUDIO";
      if (!inPlayer && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        const forward = e.key === (rtl ? "ArrowLeft" : "ArrowRight");
        nav.current.go(forward ? 1 : -1);
        return;
      }
      if (e.key === "Tab" && panel.current) {
        const nodes = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (!nodes.length) return;
        const first = nodes[0], last = nodes[nodes.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && (active === first || !panel.current.contains(active))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (active === last || !panel.current.contains(active))) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [rtl]);

  if (!item) return null;
  const caption = item.caption || t("untitled");
  const titleId = `lb-title-${item.key}`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgb(24_14_10/0.86)] p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="glass relative flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-[22px] bg-[rgb(255_253_249/0.92)]"
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-2.5">
          <p className="text-sm text-mute" aria-live="polite">
            {t("position", { i: index + 1, n })}
            <span className="sr-only"> — {t("keys")}</span>
          </p>
          <span className="ms-auto hidden text-xs text-mute sm:inline" aria-hidden>{t("keys")}</span>
          <button
            ref={closeBtn}
            type="button"
            onClick={onClose}
            className="btn btn-ghost h-10 min-h-10 w-10 p-0"
            aria-label={t("close")}
          >
            <CloseGlyph className="h-5 w-5" />
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-[#1c1310]">
          {item.type === "photo" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={item.key} src={item.src} alt={caption} decoding="async" className="fade-in max-h-[68vh] w-auto max-w-full object-contain" />
          )}
          {item.type === "video" && (
            <video key={item.key} src={item.src} aria-label={caption} controls preload="metadata" playsInline className="max-h-[68vh] w-full bg-black">
              {caption}
            </video>
          )}
          {item.type === "audio" && (
            <div key={item.key} className="w-full p-6 sm:p-10">
              <audio src={item.src} aria-label={caption} controls preload="metadata" className="w-full">{caption}</audio>
            </div>
          )}
          {n > 1 && (
            <>
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label={t("prev")}
                className="absolute start-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-[rgb(201_162_74/0.6)] bg-[rgb(255_253_249/0.85)] text-ink shadow-lg hover:bg-white"
              >
                <Chevron className="h-5 w-5 rtl:-scale-x-100" />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label={t("next")}
                className="absolute end-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-[rgb(201_162_74/0.6)] bg-[rgb(255_253_249/0.85)] text-ink shadow-lg hover:bg-white"
              >
                <Chevron className="h-5 w-5 -scale-x-100 rtl:scale-x-100" />
              </button>
            </>
          )}
        </div>

        <div className="max-h-[30vh] overflow-y-auto px-5 py-4">
          <h2 id={titleId} className="text-[1.02rem] text-ink" dir="auto" lang={item.caption ? "ar" : undefined}>{caption}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="display text-base text-ink-2">{item.ownerName}</span>
            {item.dateLabel && <span className="text-mute">{item.dateLabel}</span>}
            {item.isDemo && <span className="chip chip-flame">{tc("fictional")}</span>}
            <Link href={item.href} className="link ms-auto font-semibold">
              {item.owner === "memorial" ? t("openMemorial") : t("openRecord")}
            </Link>
          </div>
          {item.text && (
            <div className="mt-3 border-t border-line pt-3">
              <p className="eyebrow">{t("transcript")}</p>
              <p className="hand mt-1 whitespace-pre-line text-lg leading-loose text-ink-2" dir="auto">{item.text}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
