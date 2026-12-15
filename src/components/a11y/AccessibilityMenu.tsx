"use client";

import { useEffect, useId, useRef, useState } from "react";
import { announceMenuOpen, onOtherMenuOpen } from "@/lib/menus";
import type { Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";
import {
  A11Y_DEFAULTS,
  applyA11y,
  normalizeA11y,
  readA11y,
  saveA11y,
  type A11ySettings,
  type A11yTextSize,
} from "@/lib/a11y";

const SIZES: A11yTextSize[] = ["normal", "large", "larger", "largest"];

/**
 * Persistent, labelled reading-preferences control. It is a plain disclosure —
 * not an overlay, not a third-party widget — and it never replaces the default
 * accessible experience. Keyboard: Enter/Space opens, Escape closes and focus
 * returns to the trigger.
 */
export function AccessibilityMenu({ locale }: { locale: Locale }) {
  const t = tCommon(locale);
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<A11ySettings>(() => readA11y());
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const titleId = `${uid}-title`;

  useEffect(() => {
    applyA11y(settings);
    saveA11y(settings);
  }, [settings]);

  useEffect(() => onOtherMenuOpen(uid, () => setOpen(false)), [uid]);
  useEffect(() => {
    if (open) announceMenuOpen(uid);
  }, [open, uid]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (panel.current && !panel.current.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLInputElement>("input:checked, input")?.focus();
  }, [open]);

  const set = <K extends keyof A11ySettings>(key: K, value: A11ySettings[K]) =>
    setSettings((current) => normalizeA11y({ ...current, [key]: value }));

  const reset = () => setSettings(A11Y_DEFAULTS);
  const changed =
    settings.textSize !== A11Y_DEFAULTS.textSize ||
    settings.contrast !== A11Y_DEFAULTS.contrast ||
    settings.spacing !== A11Y_DEFAULTS.spacing ||
    settings.links !== A11Y_DEFAULTS.links ||
    settings.motion !== A11Y_DEFAULTS.motion;

  const sizeLabel: Record<A11yTextSize, string> = {
    normal: t("a11ySizeNormal"),
    large: t("a11ySizeLarge"),
    larger: t("a11ySizeLarger"),
    largest: t("a11ySizeLargest"),
  };

  const radioRow = "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-[0.95rem]";
  const checkRow = "flex min-h-11 cursor-pointer items-center gap-3";

  return (
    <div className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={`${uid}-panel`}
        onClick={() => setOpen((value) => !value)}
        className="btn btn-ghost min-h-11 gap-2 px-3 text-[0.93rem]"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="M4 18 9.5 6 15 18M6.2 14h6.6M17 9v9M15 11h4" />
        </svg>
        <span className="hidden sm:inline">{t("a11yLabel")}</span>
        <span className="sr-only sm:hidden">{t("a11yLabel")}</span>
      </button>

      {open && (
        <div
          ref={panel}
          id={`${uid}-panel`}
          role="dialog"
          aria-labelledby={titleId}
          className="card absolute end-0 top-full z-50 mt-2 w-[min(94vw,24rem)] p-4 shadow-[var(--shadow-lift)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id={titleId} className="display display-s">{t("a11yLabel")}</h2>
              <p className="mt-1 text-sm text-ink-2">{t("a11yIntro")}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
              }}
              className="btn btn-ghost min-h-10 px-2.5"
              aria-label={t("close")}
            >
              <span aria-hidden="true">✕</span>
            </button>
          </div>

          <fieldset className="mt-4">
            <legend className="label">{t("a11yTextSize")}</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {SIZES.map((size) => (
                <label key={size} className={`${radioRow} ${settings.textSize === size ? "border-flame bg-panel-2 font-semibold" : ""}`}>
                  <input
                    type="radio"
                    name={`${uid}-size`}
                    value={size}
                    checked={settings.textSize === size}
                    onChange={() => set("textSize", size)}
                    className="h-4 w-4 accent-[var(--color-flame)]"
                  />
                  <span style={{ fontSize: size === "largest" ? "1.1em" : undefined }}>{sizeLabel[size]}</span>
                </label>
              ))}
            </div>
            <p className="mt-2 rounded-lg border border-line bg-panel-2 px-3 py-2 text-ink" aria-hidden="true">
              {t("a11ySample")}
            </p>
          </fieldset>

          <fieldset className="mt-4">
            <legend className="label">{t("a11yContrast")}</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(["normal", "high"] as const).map((contrast) => (
                <label key={contrast} className={`${radioRow} ${settings.contrast === contrast ? "border-flame bg-panel-2 font-semibold" : ""}`}>
                  <input
                    type="radio"
                    name={`${uid}-contrast`}
                    value={contrast}
                    checked={settings.contrast === contrast}
                    onChange={() => set("contrast", contrast)}
                    className="h-4 w-4 accent-[var(--color-flame)]"
                  />
                  <span>{contrast === "high" ? t("a11yContrastHigh") : t("a11yContrastNormal")}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-4 grid gap-2 border-t border-line pt-3">
            <label className={checkRow}>
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--color-flame)]"
                checked={settings.spacing === "comfortable"}
                onChange={(event) => set("spacing", event.target.checked ? "comfortable" : "normal")}
              />
              <span>
                <span className="block font-semibold">{t("a11ySpacing")}</span>
                <span className="block text-sm text-mute">{t("a11ySpacingHint")}</span>
              </span>
            </label>
            <label className={checkRow}>
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--color-flame)]"
                checked={settings.links === "always"}
                onChange={(event) => set("links", event.target.checked ? "always" : "normal")}
              />
              <span>
                <span className="block font-semibold">{t("a11yLinks")}</span>
                <span className="block text-sm text-mute">{t("a11yLinksHint")}</span>
              </span>
            </label>
            <label className={checkRow}>
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--color-flame)]"
                checked={settings.motion === "reduce"}
                onChange={(event) => set("motion", event.target.checked ? "reduce" : "system")}
              />
              <span>
                <span className="block font-semibold">{t("a11yMotion")}</span>
                <span className="block text-sm text-mute">{t("a11yMotionHint")}</span>
              </span>
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <button type="button" onClick={reset} disabled={!changed} className="btn btn-ghost min-h-10 px-3 text-sm">
              {t("a11yReset")}
            </button>
            <p className="max-w-[15rem] text-xs text-mute">{t("a11yStored")}</p>
          </div>
        </div>
      )}
    </div>
  );
}
