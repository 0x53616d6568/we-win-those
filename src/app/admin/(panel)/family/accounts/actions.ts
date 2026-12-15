"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { sha256 } from "@/lib/crypto";
import { getPublishedMartyrName, searchMartyrs } from "@/lib/data";
import { familyFetch } from "@/lib/family-api";
import { FamilyFileError, MAX_FAMILY_FILE, parseFamilyFile, sameMartyrName, type FamilyRow } from "@/lib/family-import";
import type { FamilyIssue } from "@/lib/family-issues";
import type { FormState } from "@/components/admin/form-state";

export type MartyrOption = { id: string; name: string };
export type ReportRow = {
  line: number; fullName: string; martyrName: string; create: boolean; issues: FamilyIssue[];
  martyr: MartyrOption | null; options: MartyrOption[];
};
export type FamilyReport = { fatal?: string; applied?: boolean; create: number; skip: number; rows: ReportRow[] };

const publicId = z.string().regex(/^[A-Za-z0-9-]{1,32}$/);
const linksSchema = z.record(z.string().regex(/^\d{1,6}$/), publicId);
const answer = z.object({
  create: z.number(), skip: z.number(), applied: z.boolean(),
  rows: z.array(z.object({ line: z.number(), create: z.boolean(), issues: z.array(z.custom<FamilyIssue>((v) => typeof v === "string")) })),
});
const fatal = (message: string): FamilyReport => ({ fatal: message, create: 0, skip: 0, rows: [] });

async function byId(id: string): Promise<MartyrOption | null> {
  if (!publicId.safeParse(id).success) return null;
  const name = await getPublishedMartyrName(id);
  return name && { id, name: name.ar || name.fr };
}

/** Links alone only when exactly one published record has this name. Otherwise a person chooses. */
async function matchMartyr(row: FamilyRow, chosen?: string): Promise<{ martyr: MartyrOption | null; options: MartyrOption[] }> {
  const explicit = chosen ?? row.martyrId;
  const known = explicit ? await byId(explicit) : null;
  if (!row.martyrName) return { martyr: known, options: known ? [known] : [] };
  const { rows } = await searchMartyrs({ q: row.martyrName, pageSize: 10 });
  const option = (m: (typeof rows)[number]) => ({ id: m.publicId, name: `${m.firstNameAr} ${m.lastNameAr}`.trim() });
  const exact = rows.filter((m) => sameMartyrName(row.martyrName, m));
  const options = (exact.length > 1 ? exact : rows).map(option);
  const martyr = explicit ? known : exact.length === 1 ? option(exact[0]) : null;
  return { martyr, options: martyr && !options.some((o) => o.id === martyr.id) ? [martyr, ...options] : options };
}

async function submit(fd: FormData, apply: boolean): Promise<FamilyReport> {
  const user = await requireUser("family.accounts");
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return fatal("اختر ملفاً أولاً.");
  if (file.size > MAX_FAMILY_FILE) return fatal("الملف أكبر من 2 ميغابايت.");
  let chosen: Record<string, string>;
  try {
    chosen = linksSchema.parse(JSON.parse(String(fd.get("links") ?? "{}")));
  } catch {
    return fatal("اختيار الشهيد غير صالح. أعد المعاينة.");
  }
  const content = Buffer.from(await file.arrayBuffer());
  let parsed: FamilyRow[];
  try {
    parsed = await parseFamilyFile(file.name, content);
  } catch (e) {
    return fatal(e instanceof FamilyFileError ? e.message : "تعذّرت قراءة الملف.");
  }
  const matches: Awaited<ReturnType<typeof matchMartyr>>[] = [];
  for (let i = 0; i < parsed.length; i += 5) { // small batches: the database pool is shared with the public site
    matches.push(...await Promise.all(parsed.slice(i, i + 5).map((r) => matchMartyr(r, chosen[r.line]))));
  }
  const res = await familyFetch("/internal/founders/import", { timeout: 60_000, body: {
    actor: String(user.id), fileHash: sha256(content.toString("base64")), dryRun: !apply, acceptIssues: fd.get("acceptIssues") === "yes",
    rows: parsed.map((r, i) => ({ line: r.line, fullName: r.fullName, phone: r.phone, email: r.email, memorialPublicId: matches[i].martyr?.id ?? null })),
  } });
  if (res.status === 409) return fatal("تغيّرت نتيجة التحقّق منذ المعاينة. أعد المعاينة.");
  if (res.status === 422) return fatal("لا يوجد سطر يمكن إنشاء حساب له.");
  const result = res.ok ? answer.safeParse((await res.json()).data) : null;
  if (!result?.success) {
    return fatal(apply ? "لم يصل ردّ خدمة العائلات. راجع قائمة الحسابات قبل إعادة المحاولة." : "تعذّر الاتصال بخدمة العائلات.");
  }
  if (apply) {
    await logAudit({ actor: user, action: "family.import", summary: `استيراد حسابات العائلات. المنشأة: ${result.data.create}، المتروكة: ${result.data.skip}`,
      details: { rows: parsed.length, created: result.data.create, skipped: result.data.skip } });
    revalidatePath("/admin/family/accounts");
  }
  return {
    applied: result.data.applied, create: result.data.create, skip: result.data.skip,
    rows: result.data.rows.map((r, i) => ({ ...r, fullName: parsed[i].fullName, martyrName: parsed[i].martyrName, ...matches[i] })),
  };
}

/** Checks the file and writes nothing. */
export async function previewFamilyImport(fd: FormData): Promise<FamilyReport> { return submit(fd, false); }
/** Checks the same file again, then creates the accounts. The preview is never trusted. */
export async function applyFamilyImport(fd: FormData): Promise<FamilyReport> { return submit(fd, true); }

const failed = (status: number): FormState => ({
  error: status === 409 ? "تغيّرت حالة الحساب. حدّث الصفحة." : status === 404 ? "الحساب غير موجود." : "تعذّر تنفيذ العملية.",
});
const target = (fd: FormData) => z.uuid().safeParse(fd.get("memberId"));

export async function resendCode(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("family.accounts");
  const id = target(fd);
  if (!id.success) return failed(404);
  const res = await familyFetch("/internal/founders/activation", { body: { actor: String(user.id), memberId: id.data, mode: "send" } });
  if (!res.ok) return failed(res.status);
  await logAudit({ actor: user, action: "family.code_sent", entity: "family_member", entityId: id.data, summary: "إرسال رمز تفعيل جديد" });
  revalidatePath("/admin/family/accounts");
  return { ok: "وُضع رمز جديد في قائمة الإرسال. الرمز السابق لم يعد صالحاً." };
}

/** Shows the code once, to hand over in person. Whoever holds it controls the account: administrators only. */
export async function handCode(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("users.manage");
  const id = target(fd);
  if (!id.success || fd.get("identityChecked") !== "yes") return { error: "أكّد التحقّق من الهوية أولاً." };
  const res = await familyFetch("/internal/founders/activation", { body: { actor: String(user.id), memberId: id.data, mode: "hand" } });
  if (!res.ok) return failed(res.status);
  const code = z.string().safeParse((await res.json()).data?.code);
  if (!code.success) return failed(500);
  await logAudit({ actor: user, action: "family.code_handed", entity: "family_member", entityId: id.data, summary: "عرض رمز تفعيل لتسليمه مباشرة" });
  return { ok: `الرمز: ${code.data} — يصلح مرة واحدة خلال 14 يوماً، ولن يظهر مجدداً.` };
}

export async function linkMartyr(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("family.accounts");
  const id = target(fd);
  const martyr = await byId(String(fd.get("martyr") ?? "").trim());
  if (!id.success) return failed(404);
  if (!martyr) return { error: "لا يوجد ملف شهيد منشور بهذا المعرّف." };
  const res = await familyFetch("/internal/founders/memorial", { body: { actor: String(user.id), memberId: id.data, memorialPublicId: martyr.id } });
  if (!res.ok) return failed(res.status);
  await logAudit({ actor: user, action: "family.martyr_linked", entity: "family_member", entityId: id.data, summary: `ربط حساب عائلة بالشهيد ${martyr.id}` });
  revalidatePath("/admin/family/accounts");
  return { ok: `رُبط الحساب بالشهيد ${martyr.name}.` };
}

export async function cancelAccount(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("family.accounts");
  const id = target(fd);
  if (!id.success) return failed(404);
  const res = await familyFetch("/internal/founders/cancel", { body: { actor: String(user.id), memberId: id.data } });
  if (!res.ok) return failed(res.status);
  await logAudit({ actor: user, action: "family.account_cancelled", entity: "family_member", entityId: id.data, summary: "إلغاء حساب عائلة لم يُفعَّل" });
  revalidatePath("/admin/family/accounts");
  return { ok: "أُلغي الحساب." };
}
