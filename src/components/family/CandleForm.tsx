"use client";
import { useState } from "react";
import type { Locale } from "@/lib/i18n";
import { tCandle } from "@/lib/messages/candle";
import { CandleButton } from "@/components/CandleButton";
import { MartyrPicker, type PickedMartyr } from "./MartyrPicker";

/** Candle for all the martyrs, or for one chosen by name. */
export function CandleForm({ locale, total }: { locale: Locale; total: number }) {
  const t = tCandle(locale);
  const [mode, setMode] = useState<"all" | "one">("all");
  const [picked, setPicked] = useState<PickedMartyr | null>(null);
  const ready = mode === "all" || picked;

  return (
    <div className="card grid gap-5 p-5 md:p-7">
      <fieldset>
        <legend className="display text-xl">{t("forWhom")}</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {(["all", "one"] as const).map((m) => (
            <label key={m} className={`flex cursor-pointer items-center gap-3 rounded-[2px] border p-3 ${mode === m ? "border-flame bg-panel-2" : "border-line"}`}>
              <input type="radio" name="candle-for" value={m} checked={mode === m} onChange={() => setMode(m)} className="h-4 w-4 accent-flame" />
              <span>{m === "all" ? t("forAll") : t("forOne")}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {mode === "one" && (
        <MartyrPicker
          locale={locale}
          value={picked}
          onChange={setPicked}
          labels={{ search: t("searchName"), hint: t("searchHint"), noResult: t("noResult"), selected: t("selected"), remove: t("remove") }}
        />
      )}
      {ready && <CandleButton key={picked?.publicId ?? "all"} publicId={mode === "one" ? picked?.publicId ?? "" : ""} locale={locale} count={total} />}
    </div>
  );
}
