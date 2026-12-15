"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { familyCookie, familyFetch } from "@/lib/family-api";

export async function familyAction(locale: string, data: FormData) {
  if (!isLocale(locale)) return;
  const base = "/" + locale + "/family";
  const value = (name: string) => String(data.get(name) ?? "");
  const intent = value("intent");
  let res: Response;
  if (intent === "logout") {
    res = await familyFetch("/auth/logout", { body: {} });
    if (res.ok || res.status === 401) (await cookies()).delete(familyCookie);
  } else if (intent === "revoke-sessions") {
    res = await familyFetch("/auth/sessions/revoke-others", { body: {} });
  } else if (intent === "request" || intent === "information") {
    res = await familyFetch("/access/" + intent, { body: {
      relationshipType: value("relationship"), note: value("note"),
      memorialPublicId: value("memorial").trim() || undefined,
    } });
  } else if (intent === "memory") {
    res = await familyFetch("/memories", { body: { body: value("body") } });
  } else if (intent === "media") {
    const file = data.get("media");
    const kind = value("kind");
    const limit = kind === "video" ? 18_000_000 : 6 * 1024 * 1024;
    if (!(file instanceof File) || !file.size || file.size > limit || !["photo","voice","video"].includes(kind))
      redirect(base + "?status=failed");
    const upload = new FormData();
    upload.set("file", file, "upload");
    res = await familyFetch("/memories/media?kind=" + kind, { upload });
    if (res.status === 429 && (await res.json()).error?.code === "daily_upload_limit") redirect(base + "?status=upload-limit");
  } else if ((intent === "share" || intent === "unshare") && /^[0-9a-f-]{36}$/i.test(value("id"))) {
    res = await familyFetch("/memories/" + value("id") + "/share", { body: { shared: intent === "share" } });
  } else if (intent === "recover") {
    res = await familyFetch("/auth/recover", { body: { code: value("code"), password: value("password") } });
    if (res.ok) {
      (await cookies()).delete(familyCookie);
      redirect(base + "?status=recovered");
    }
    redirect(base + "?view=recover&status=failed");
  } else if (intent === "delete-memory" && /^[0-9a-f-]{36}$/i.test(value("id"))) {
    res = await familyFetch("/memories/" + value("id"), { method: "DELETE" });
  } else return;
  redirect(res.ok ? base : base + "?status=failed");
}

type SecurityState = { secret?: string; recovery?: string[]; status?: string };
export async function familySecurity(previous: SecurityState, form: FormData): Promise<SecurityState> {
  const confirm = form.get("intent") === "confirm";
  const res = await familyFetch(confirm ? "/auth/mfa/confirm" : "/auth/mfa/setup", {
    body: confirm ? { code: String(form.get("code") ?? "") } : { password: String(form.get("password") ?? "") },
  });
  if (!res.ok) return confirm ? { ...previous, status: "failed" } : { status: "failed" };
  if (confirm) return { status: "enabled" };
  const { data } = await res.json();
  return typeof data?.secret === "string" && Array.isArray(data.recovery)
    ? { secret: data.secret, recovery: data.recovery } : { status: "failed" };
}
