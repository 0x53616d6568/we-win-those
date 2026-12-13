"use client";

import { useState } from "react";
import type { Locale } from "@/lib/i18n";
import { tRecord } from "@/lib/messages/record";

/** Permanent link, ready citation, copy / share / print controls for one record. */
export function PermalinkBlock({ locale, url, citation, name }: { locale: Locale; url: string; citation: string; name: string }) {
  const t = tRecord(locale);
  const [copied, setCopied] = useState<"" | "url" | "cite">("");

  async function copy(text: string, which: "url" | "cite") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(which);
    window.setTimeout(() => setCopied(""), 2200);
  }

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: name, url });
      } catch {}
    } else {
      void copy(url, "url");
    }
  }

  return (
    <div>
      <p className="break-all rounded-[2px] border border-line bg-panel-2 px-3 py-2 font-mono text-sm text-flame-2" dir="ltr">{url}</p>
      <p className="mt-3 text-[0.95rem] text-ink-2">{citation}</p>
      <div className="no-print mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost min-h-10 px-4 text-sm" onClick={() => copy(url, "url")}>
          {copied === "url" ? t("copied") : t("copy")}
        </button>
        <button type="button" className="btn btn-ghost min-h-10 px-4 text-sm" onClick={() => copy(citation, "cite")}>
          {copied === "cite" ? t("copied") : t("copyCitation")}
        </button>
        <button type="button" className="btn btn-ghost min-h-10 px-4 text-sm" onClick={share}>{t("share")}</button>
        <button type="button" className="btn btn-ghost min-h-10 px-4 text-sm" onClick={() => window.print()}>{t("print")}</button>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{copied ? t("copied") : ""}</p>
    </div>
  );
}
