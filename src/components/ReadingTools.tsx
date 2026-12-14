"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import type { Locale } from "@/lib/i18n";
import { tCommon } from "@/lib/messages/common";

const key = "athar-large-text";

let memory: boolean | undefined;
function read() {
  if (memory !== undefined) return memory;
  try { return localStorage.getItem(key) === "1"; } catch { return false; }
}
function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(key, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(key, update);
  };
}

export function ReadingTools({ locale }: { locale: Locale }) {
  const t = tCommon(locale);
  const large = useSyncExternalStore(subscribe, read, () => false);

  function toggle() {
    try { memory = undefined; localStorage.setItem(key, large ? "0" : "1"); } catch { memory = !large; }
    window.dispatchEvent(new Event(key));
  }

  return (
    <div className="reading-tools no-print border-b border-line bg-panel">
      <div className="page flex flex-wrap items-center justify-between gap-x-2">
        <button type="button" aria-pressed={large} onClick={toggle}>
          <span aria-hidden="true" dir="ltr">{large ? "A−" : "A+"}</span>
          {t("largeText")}
        </button>
        <Link href={`/${locale}/track`}>{t("navTrack")}</Link>
      </div>
    </div>
  );
}
