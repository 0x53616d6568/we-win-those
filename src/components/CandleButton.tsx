"use client";
import { useId, useState, useTransition } from "react";
import type { Locale } from "@/lib/i18n";
import { formatNumber } from "@/lib/i18n";
import { tCandle } from "@/lib/messages/candle";
import { lightCandle } from "@/app/actions/candle";

export function Flame({ lit, size = 22 }: { lit: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 32" width={size} height={(size * 32) / 24} aria-hidden className={lit ? "flicker glow" : ""}>
      <path
        d="M12 1c1.2 4.6 6 7.4 6 13a6 6 0 0 1-12 0c0-2.6 1.3-4.3 2.6-6 .3 1.7 1 2.7 2 3.2C10 8 10.6 4.6 12 1Z"
        fill={lit ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M12 22v9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

/** Lights a memorial candle for one martyr (or for all when publicId is empty). */
export function CandleButton({ publicId, locale, count }: { publicId: string; locale: Locale; count: number }) {
  const t = tCandle(locale);
  const uid = useId();
  const [n, setN] = useState(count);
  const [lit, setLit] = useState(false);
  const [status, setStatus] = useState("");
  const [isError, setIsError] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [pending, start] = useTransition();

  function submit() {
    if (pending) return;
    const wasLit = lit;
    if (!wasLit) setN((v) => v + 1); // optimistic
    setLit(true);
    setIsError(false);
    setStatus("");
    start(async () => {
      let res: Awaited<ReturnType<typeof lightCandle>>;
      try {
        res = await lightCandle({ publicId: publicId || undefined, name, message, website, locale });
      } catch {
        res = { ok: false, reason: "invalid" };
      }
      if (res.ok) {
        setStatus(res.pending ? t("litPending") : t("lit"));
        setMessage("");
      } else {
        if (!wasLit) setN((v) => Math.max(0, v - 1));
        if (res.reason === "already") {
          setStatus(t("already")); // the earlier candle still burns: keep the flame lit
        } else {
          setLit(wasLit);
          setIsError(true);
          setStatus(res.reason === "too_many" ? t("tooMany") : res.reason === "not_found" ? t("notFound") : t("invalid"));
        }
      }
    });
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={submit} disabled={pending} aria-describedby={`${uid}-st`} className="btn btn-primary">
          <span className="text-gold-soft"><Flame lit={lit} /></span>
          {t("light")}
        </button>
        <span className="text-ink-2">
          <span className="text-flame-2">{t("count", { n: formatNumber(n, locale) })}</span>
        </span>
      </div>
      <p id={`${uid}-st`} role="status" aria-live="polite" className={`min-h-6 text-sm ${isError ? "error" : "text-flame-2"}`}>
        {status}
      </p>
      <details className="text-sm">
        <summary className="link cursor-pointer">{t("addMessage")}</summary>
        <div className="mt-3 grid max-w-md gap-3">
          <div className="field">
            <label className="label" htmlFor={`${uid}-n`}>{t("name")}</label>
            <input id={`${uid}-n`} className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
          <div className="field">
            <label className="label" htmlFor={`${uid}-m`}>{t("message")}</label>
            <textarea id={`${uid}-m`} className="input" maxLength={280} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} aria-describedby={`${uid}-mh`} />
            <p id={`${uid}-mh`} className="hint">{t("messageHint")}</p>
          </div>
          {/* honeypot: hidden from people and assistive technology */}
          <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
            <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
          </div>
        </div>
      </details>
    </div>
  );
}
