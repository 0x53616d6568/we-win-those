"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { formatDate, type Locale } from "@/lib/i18n";
import { tTestify, type TestifyKey } from "@/lib/messages/testify";
import { MartyrPicker, type PickedMartyr } from "./MartyrPicker";

type Kind = "text" | "photo" | "audio" | "video" | "document";
const KINDS: Kind[] = ["text", "photo", "audio", "video", "document"];
const RELATIONS = ["mother", "father", "sibling", "spouse", "child", "relative", "friend", "other"] as const;
const SCOPES = ["public", "researchers", "archive"] as const;
const ACCEPT: Record<Kind, string> = {
  text: "",
  photo: "image/jpeg,image/png,image/webp",
  audio: "audio/*,.mp3,.m4a,.ogg,.wav,.webm",
  video: "video/mp4,video/webm,video/quicktime",
  document: "application/pdf,image/jpeg,image/png,image/webp",
};
const SERVER_ERRORS = ["invalid", "rate", "origin", "empty", "too_large", "type", "infected", "scanner_unavailable", "corrupt", "server"];

export function TestifyForm({ locale, initial }: { locale: Locale; initial: PickedMartyr | null }) {
  const t = tTestify(locale);
  const uid = useId();
  const [copyStatus, setCopyStatus] = useState<"copied" | "copyHelp" | null>(null);
  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState<PickedMartyr | null>(initial);
  const [hint, setHint] = useState("");
  const [kind, setKind] = useState<Kind>("text");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [recorded, setRecorded] = useState<{ blob: Blob; url: string } | null>(null);
  const [recState, setRecState] = useState<"idle" | "rec" | "unavailable">("idle");
  const [recSecs, setRecSecs] = useState(0);
  const [authorName, setAuthorName] = useState("");
  const [relation, setRelation] = useState<string>("");
  const [contact, setContact] = useState("");
  const [consent, setConsent] = useState(false);
  const [scope, setScope] = useState<(typeof SCOPES)[number]>("public");
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [done, setDone] = useState<{ code: string; at: string } | null>(null);

  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const form = useRef<HTMLFormElement>(null);
  const previousStep = useRef(step);
  useEffect(() => {
    if (done || previousStep.current !== step) heading.current?.focus();
    previousStep.current = step;
  }, [step, done]);
  useEffect(() => {
    if (Object.keys(errors).length) {
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [errors]);
  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    recorder.current?.stream.getTracks().forEach((tr) => tr.stop());
  }, []);

  function changeKind(k: Kind) {
    setKind(k);
    setFile(null);
    discardRecording();
    setErrors({});
  }

  async function startRecording() {
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        setRecorded({ blob, url: URL.createObjectURL(blob) });
        setFile(null);
        setRecState("idle");
      };
      recorder.current = rec;
      rec.start();
      setRecSecs(0);
      setRecState("rec");
      timer.current = setInterval(() => setRecSecs((s) => s + 1), 1000);
    } catch {
      setRecState("unavailable");
    }
  }
  function stopRecording() {
    if (timer.current) clearInterval(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  }
  function discardRecording() {
    if (recorded) URL.revokeObjectURL(recorded.url);
    setRecorded(null);
  }

  function validate(s: number): boolean {
    const e: Record<string, string> = {};
    if (s === 1 && !picked && hint.trim().length < 3) e.who = t("errWho");
    if (s === 2) {
      if (["text", "audio", "video"].includes(kind) && body.trim().length < 10) e.body = t("shortStory");
      if (kind !== "text" && !file && !recorded) e.file = t("errFile");
    }
    if (s === 3) {
      if (authorName.trim().length < 2) e.authorName = t("shortName");
      if (!relation) e.relation = t("required");
      if (contact.trim().length < 5) e.contact = t("shortContact");
      if (!consent) e.consent = t("errConsent");
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (progress !== null) return;
    for (const s of [1, 2, 3]) if (!validate(s)) { setStep(s); return; }
    setFormError("");
    const fd = new FormData();
    fd.set("martyrId", picked?.publicId ?? "");
    fd.set("martyrNameHint", picked ? "" : hint);
    fd.set("kind", kind);
    fd.set("title", title);
    fd.set("body", body);
    fd.set("authorName", authorName);
    fd.set("relation", relation);
    fd.set("contact", contact);
    fd.set("consent", "yes");
    fd.set("scope", scope);
    fd.set("locale", locale);
    fd.set("website", website);
    if (kind !== "text") {
      if (recorded) {
        fd.set("recorded", "1");
        fd.set("file", new File([recorded.blob], "recording.webm", { type: recorded.blob.type }));
      } else if (file) fd.set("file", file);
    }
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/testimonies");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onerror = () => { setProgress(null); setFormError(t("err_server")); };
    xhr.onload = () => {
      setProgress(null);
      const res = xhr.response as { ok?: boolean; trackingCode?: string; error?: string } | null;
      if (xhr.status < 300 && res?.ok && res.trackingCode) {
        setDone({ code: res.trackingCode, at: new Date().toISOString() });
      } else {
        const code = res?.error && SERVER_ERRORS.includes(res.error) ? res.error : xhr.status === 413 ? "too_large" : "server";
        setFormError(t(`err_${code}` as TestifyKey));
      }
    };
    setProgress(0);
    xhr.send(fd);
  }

  const err = (k: string) => errors[k] && <p id={`${uid}-${k}-e`} className="error" role="alert">{errors[k]}</p>;
  const describedBy = (k: string, extra = "") => [errors[k] ? `${uid}-${k}-e` : "", extra].filter(Boolean).join(" ") || undefined;

  if (done) {
    return (
      <section className="card p-6 md:p-8" aria-labelledby={`${uid}-done`}>
        <h2 id={`${uid}-done`} ref={heading} tabIndex={-1} className="display text-3xl text-ok outline-none">{t("doneTitle")}</h2>
        <p className="prose-quiet mt-3">{t("doneBody")}</p>
        <div className="mt-6 rounded-2xl border border-gold bg-gold-soft p-5 text-center">
          <p className="label text-gold-ink">{t("trackingCode")}</p>
          <p className="mt-1 font-mono text-xl font-semibold tracking-wider text-ink sm:text-4xl sm:tracking-[0.2em]" dir="ltr">{done.code}</p>
        </div>
        <div className="no-print mt-6 flex flex-wrap gap-3">
          <Link href={`/${locale}/track?code=${done.code}`} className="btn btn-primary">{t("goTrack")}</Link>
          <button type="button" className="btn btn-ghost" onClick={async () => {
            try { await navigator.clipboard.writeText(done.code); setCopyStatus("copied"); }
            catch { setCopyStatus("copyHelp"); }
          }}>{t("copyCode")}</button>
          <span role="status" className="self-center">{copyStatus && t(copyStatus)}</span>
          <button type="button" className="btn btn-ghost" onClick={() => window.print()}>{t("print")}</button>
        </div>
        <div className="mt-8 border-t border-line pt-6 text-sm" aria-label={t("receiptTitle")}>
          <h3 className="font-semibold">{t("receiptTitle")}</h3>
          <dl className="mt-3 grid gap-2 sm:grid-cols-[12rem_1fr]">
            <dt className="muted">{t("trackingCode")}</dt><dd dir="ltr" className="text-start font-mono">{done.code}</dd>
            <dt className="muted">{t("receiptDate")}</dt><dd>{formatDate(done.at, locale)} · <span dir="ltr">{done.at.slice(11, 16)} UTC</span></dd>
            <dt className="muted">{t("receiptAbout")}</dt><dd dir="auto">{picked?.label ?? hint}</dd>
            <dt className="muted">{t("receiptScope")}</dt><dd>{t(`scope_${scope}` as TestifyKey)}</dd>
            <dt className="muted">{t("receiptVersion")}</dt><dd dir="ltr" className="text-start">v1</dd>
          </dl>
          <p className="mt-4 text-ink-2">{t("consentText")}</p>
        </div>
      </section>
    );
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="card grid grid-cols-1 gap-6 p-5 md:p-8" aria-describedby={`${uid}-fe`}>
      <ol className="flex gap-2" aria-hidden>
        {[1, 2, 3].map((n) => (
          <li key={n} className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-flame" : "bg-gold-soft"}`} />
        ))}
      </ol>
      <div>
        <p id={`${uid}-step`} className="eyebrow">{t("step", { n: step })}</p>
        <h2 aria-describedby={`${uid}-step`} ref={heading} tabIndex={-1} className="display mt-1 text-2xl outline-none md:text-3xl">{t(`step${step}` as TestifyKey)}</h2>
      </div>

      {step === 1 && (
        <div className="grid grid-cols-1 gap-5">
          <MartyrPicker
            locale={locale}
            value={picked}
            onChange={setPicked}
            labels={{ search: t("searchName"), hint: t("searchHint"), noResult: t("noResult"), selected: t("selected"), remove: t("remove") }}
          />
          {!picked && (
            <div className="field">
              <label className="label" htmlFor={`${uid}-hint`}>{t("nameHint")}</label>
              <input id={`${uid}-hint`} className="input" maxLength={160} value={hint} onChange={(e) => setHint(e.target.value)} aria-describedby={describedBy("who", `${uid}-hint-h`)} aria-invalid={!!errors.who} />
              <p id={`${uid}-hint-h`} className="hint">{t("nameHintHelp")}</p>
            </div>
          )}
          {err("who")}
        </div>
      )}

      {step === 2 && (
        <div className="grid grid-cols-1 gap-5">
          <fieldset>
            <legend className="label">{t("kind")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {KINDS.map((k) => (
                <label key={k} className={`cursor-pointer rounded-full border px-4 py-2 text-sm ${kind === k ? "border-flame bg-panel-2 text-flame-2" : "border-line text-ink-2"}`}>
                  <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => changeKind(k)} className="sr-only" />
                  {t(`kind_${k}` as TestifyKey)}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label className="label" htmlFor={`${uid}-title`}>{t("titleField")}</label>
            <input id={`${uid}-title`} className="input" maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          {kind !== "text" && (
            <div className="field">
              <label className="label" htmlFor={`${uid}-file`}>{t("file")}</label>
              <input
                id={`${uid}-file`} type="file" aria-required={!recorded} accept={ACCEPT[kind]} className="input pt-2"
                onChange={(e) => { setFile(e.target.files?.[0] ?? null); if (e.target.files?.[0]) discardRecording(); }}
                aria-describedby={describedBy("file", `${uid}-file-h`)} aria-invalid={!!errors.file}
              />
              <p id={`${uid}-file-h`} className="hint">{t(`fileHelp_${kind}` as TestifyKey)}</p>
              {kind === "audio" && (
                <div className="mt-2 rounded-xl border border-line bg-night-2 p-4">
                  <p className="label">{t("recordNow")}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    {recState !== "rec" && !recorded && (
                      <button type="button" className="btn btn-ghost" onClick={startRecording}>{t("recStart")}</button>
                    )}
                    {recState === "rec" && (
                      <>
                        <button type="button" className="btn btn-primary" onClick={stopRecording}>{t("recStop")}</button>
                        <span role="status" className="text-flame-2">
                          {t("recording", { s: `${Math.floor(recSecs / 60)}:${String(recSecs % 60).padStart(2, "0")}` })}
                        </span>
                      </>
                    )}
                    {recorded && (
                      <>
                        <audio controls src={recorded.url} className="max-w-full" />
                        <button type="button" className="btn btn-ghost" onClick={discardRecording}>{t("recDiscard")}</button>
                      </>
                    )}
                  </div>
                  <p role="status" aria-live="polite" className="hint mt-2">
                    {recState === "unavailable" ? t("recUnavailable") : recorded ? t("recReady") : ""}
                  </p>
                </div>
              )}
              {err("file")}
            </div>
          )}

          <div className="field">
            <label className="label" htmlFor={`${uid}-body`}>
              {kind === "text" ? t("body") : kind === "audio" || kind === "video" ? t("bodyCompanion") : t("bodyCaption")}
            </label>
            <textarea
              id={`${uid}-body`} className="input" rows={kind === "text" ? 10 : 5} maxLength={20000} dir="auto"
              value={body} onChange={(e) => setBody(e.target.value)}
              aria-required={kind === "text" || kind === "audio" || kind === "video"}
              aria-describedby={describedBy("body", kind === "audio" || kind === "video" ? `${uid}-body-h` : "")} aria-invalid={!!errors.body}
            />
            {(kind === "audio" || kind === "video") && <p id={`${uid}-body-h`} className="hint">{t("bodyCompanionHelp")}</p>}
            {err("body")}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="grid grid-cols-1 gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="field">
              <label className="label" htmlFor={`${uid}-an`}>{t("authorName")}</label>
              <input id={`${uid}-an`} className="input" maxLength={120} autoComplete="name" value={authorName} onChange={(e) => setAuthorName(e.target.value)} aria-required aria-describedby={describedBy("authorName")} aria-invalid={!!errors.authorName} />
              {err("authorName")}
            </div>
            <div className="field">
              <label className="label" htmlFor={`${uid}-rel`}>{t("relation")}</label>
              <select id={`${uid}-rel`} className="input" value={relation} onChange={(e) => setRelation(e.target.value)} aria-required aria-describedby={describedBy("relation")} aria-invalid={!!errors.relation}>
                <option value="">—</option>
                {RELATIONS.map((r) => <option key={r} value={r}>{t(`rel_${r}` as TestifyKey)}</option>)}
              </select>
              {err("relation")}
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor={`${uid}-ct`}>{t("contact")}</label>
            <input id={`${uid}-ct`} className="input" maxLength={160} dir="ltr" value={contact} onChange={(e) => setContact(e.target.value)} aria-required aria-describedby={describedBy("contact", `${uid}-ct-h`)} aria-invalid={!!errors.contact} />
            <p id={`${uid}-ct-h`} className="hint">{t("contactHelp")}</p>
            {err("contact")}
          </div>

          <fieldset className="rounded-2xl border border-gold bg-gold-soft/50 p-5">
            <legend className="display px-2 text-xl">{t("consentTitle")}</legend>
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-2 h-5 w-5 shrink-0 accent-flame" aria-required aria-describedby={describedBy("consent")} aria-invalid={!!errors.consent} />
              <span className="text-ink">{t("consentText")}</span>
            </label>
            {err("consent")}
            <div className="mt-5" role="radiogroup" aria-labelledby={`${uid}-scope`}>
              <p id={`${uid}-scope`} className="label">{t("scope")}</p>
              <div className="mt-2 grid gap-2">
                {SCOPES.map((s) => (
                  <label key={s} className="flex cursor-pointer items-center gap-3">
                    <input type="radio" name="scope" value={s} checked={scope === s} onChange={() => setScope(s)} className="h-4 w-4 accent-flame" />
                    <span>{t(`scope_${s}` as TestifyKey)}</span>
                  </label>
                ))}
              </div>
            </div>
            <p className="mt-4 text-sm"><Link href={`/${locale}/privacy`} className="link" target="_blank">{t("privacyLink")}</Link></p>
          </fieldset>

          <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
            <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
          </div>
        </div>
      )}

      <p id={`${uid}-fe`} role="alert" className="error min-h-6">{formError}</p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {step > 1 ? (
          <button type="button" className="btn btn-ghost" onClick={() => setStep(step - 1)} disabled={progress !== null}>{t("prev")}</button>
        ) : <span />}
        {step < 3 ? (
          <button key="next" type="button" className="btn btn-primary" onClick={() => { if (validate(step)) setStep(step + 1); }}>{t(step === 1 ? "nextStory" : "nextConsent")}</button>
        ) : (
          <button key="submit" type="submit" className="btn btn-primary" disabled={progress !== null}>
            {progress !== null ? t("sending", { p: progress }) : t("submit")}
          </button>
        )}
      </div>
      {progress !== null && (
        <progress value={progress} max={100} className="h-2 w-full accent-flame" aria-label={t("sending", { p: progress })} />
      )}
    </form>
  );
}
