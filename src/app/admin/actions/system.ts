"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { events, sessions, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { ROLE_LABEL } from "@/lib/perms";
import { diffFields } from "@/lib/admin-data";
import { parseDate } from "@/lib/importer";
import { fail, formObject, zodFail, type FormState } from "@/components/admin/form-state";

function refresh() {
  revalidatePath("/admin", "layout");
}

/* ------------------------------------------------------------------- events */

const eventSchema = z.object({
  date: z.string().transform((v, ctx) => {
    const r = parseDate(v);
    if (!r) { ctx.addIssue({ code: "custom", message: "تاريخ إجباري وصالح" }); return z.NEVER; }
    return r;
  }),
  titleAr: z.string().min(1, "حقل إجباري").max(240),
  titleFr: z.string().max(240),
  titleEn: z.string().max(240),
  bodyAr: z.string().max(5000),
  bodyFr: z.string().max(5000),
  bodyEn: z.string().max(5000),
  regionId: z.string().transform((v) => (v ? Number(v) : null)).refine((v) => v === null || Number.isInteger(v), "جهة غير صالحة"),
});

export async function saveEvent(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("records.write");
  const parsed = eventSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodFail(fd, parsed.error);
  const d = parsed.data;
  const id = z.coerce.number().int().min(0).catch(0).parse(fd.get("id") ?? 0);
  if (!id) {
    const [row] = await db.insert(events).values({ ...d, isDemo: false }).returning({ id: events.id });
    await logAudit({ actor: user, action: "event.create", entity: "event", entityId: row.id, summary: `إضافة حدث إلى الخط الزمني: ${d.date} — ${d.titleAr}` });
    refresh();
    redirect("/admin/events?saved=1");
  }
  const [before] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!before) return fail(fd, "الحدث غير موجود.");
  const changes = diffFields(before, d);
  if (!Object.keys(changes).length) return { ok: "لا تغيير للحفظ." };
  await db.update(events).set(d).where(eq(events.id, id));
  await logAudit({ actor: user, action: "event.update", entity: "event", entityId: id, summary: `تعديل حدث: ${d.date} — ${d.titleAr}`, details: { changes } });
  refresh();
  return { ok: "تمّ حفظ التعديلات." };
}

export async function deleteEvent(fd: FormData): Promise<void> {
  const user = await requireUser("records.write");
  const id = z.coerce.number().int().positive().parse(fd.get("id"));
  if (fd.get("sure") !== "on") return;
  const [before] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!before) return;
  await db.delete(events).where(eq(events.id, id));
  await logAudit({ actor: user, action: "event.delete", entity: "event", entityId: id, summary: `حذف حدث: ${before.date} — ${before.titleAr}`, details: { before: { date: before.date, titleAr: before.titleAr, titleFr: before.titleFr } } });
  refresh();
  redirect("/admin/events?deleted=1");
}

/* -------------------------------------------------------------------- users */

const ROLES = ["admin", "editor", "reviewer"] as const;

/** At least 12 characters, three of the four character classes, and not built on the e-mail or the site name. */
function passwordProblem(pw: string, email: string): string | null {
  if (pw.length < 12) return "كلمة السرّ يجب ألّا تقلّ عن 12 حرفاً.";
  if (pw.length > 200) return "كلمة السرّ طويلة جداً.";
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (classes < 3) return "كلمة السرّ ضعيفة: استعمل ثلاثة أصناف على الأقل من بين الحروف الصغيرة والكبيرة والأرقام والرموز.";
  const lower = pw.toLowerCase();
  const local = email.split("@")[0]?.toLowerCase() ?? "";
  if ((local.length >= 4 && lower.includes(local)) || lower.includes("athar") || lower.includes("password") || /(.)\1{4,}/.test(pw) || /12345|azerty|qwerty/.test(lower)) {
    return "كلمة السرّ سهلة التخمين: تجنّب اسم الحساب واسم الموقع والتسلسلات الشائعة.";
  }
  return null;
}

export async function createUser(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser("users.manage");
  const parsed = z.object({
    name: z.string().trim().min(2, "حقل إجباري").max(120),
    email: z.string().trim().toLowerCase().email("بريد إلكتروني غير صالح").max(200),
    role: z.enum(ROLES),
    password: z.string(),
  }).safeParse({ name: fd.get("name"), email: fd.get("email"), role: fd.get("role"), password: fd.get("password") ?? "" });
  if (!parsed.success) return zodFail(fd, parsed.error);
  const d = parsed.data;
  const weak = passwordProblem(d.password, d.email);
  if (weak) return fail(fd, weak, { password: weak });
  const [dup] = await db.select({ id: users.id }).from(users).where(eq(users.email, d.email)).limit(1);
  if (dup) return fail(fd, "يوجد حساب بهذا البريد الإلكتروني.", { email: "مستعمل" });
  const [row] = await db.insert(users).values({ name: d.name, email: d.email, role: d.role, passwordHash: await hashPassword(d.password) }).returning({ id: users.id });
  await logAudit({ actor, action: "user.create", entity: "user", entityId: row.id, summary: `إنشاء حساب ${d.email} بدور «${ROLE_LABEL[d.role]}»`, details: { email: d.email, role: d.role } });
  refresh();
  return { ok: `تمّ إنشاء حساب ${d.email}. بلّغ كلمة السرّ لصاحبه عبر قناة آمنة واطلب منه تغييرها.` };
}

async function adminCount(exceptId: number): Promise<number> {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(and(eq(users.role, "admin"), eq(users.active, true), ne(users.id, exceptId)));
  return n;
}

export async function updateUser(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser("users.manage");
  const parsed = z.object({
    id: z.coerce.number().int().positive(),
    role: z.enum(ROLES),
    active: z.enum(["1", "0"]),
  }).safeParse({ id: fd.get("id"), role: fd.get("role"), active: fd.get("active") });
  if (!parsed.success) return fail(fd, "طلب غير صالح.");
  const { id, role } = parsed.data;
  const active = parsed.data.active === "1";
  const [before] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!before) return fail(fd, "الحساب غير موجود.");
  if (id === actor.id && (role !== "admin" || !active)) return fail(fd, "لا يمكنك تخفيض صلاحياتك أو تعطيل حسابك بنفسك: اطلب ذلك من مدير آخر.");
  if (before.role === "admin" && before.active && (role !== "admin" || !active) && (await adminCount(id)) === 0) {
    return fail(fd, "يجب أن يبقى مدير منظومة واحد نشط على الأقل.");
  }
  const changes = diffFields({ role: before.role, active: before.active }, { role, active });
  if (!Object.keys(changes).length) return { ok: "لا تغيير." };
  await db.update(users).set({ role, active }).where(eq(users.id, id));
  // a deactivated account, or one whose role changed, must log in again with its new rights
  if (!active || role !== before.role) await db.delete(sessions).where(eq(sessions.userId, id));
  const action = changes.active ? (active ? "user.activate" : "user.deactivate") : "user.role";
  await logAudit({ actor, action, entity: "user", entityId: id, summary: `تعديل حساب ${before.email} (${Object.keys(changes).join("، ")})`, details: { changes } });
  refresh();
  return { ok: "تمّ التحديث." };
}

export async function resetUserPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireUser("users.manage");
  const parsed = z.object({ id: z.coerce.number().int().positive(), password: z.string().max(200) })
    .safeParse({ id: fd.get("id"), password: fd.get("password") ?? "" });
  if (!parsed.success) return fail(fd, "طلب غير صالح.");
  const { id, password } = parsed.data;
  const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!target) return fail(fd, "الحساب غير موجود.");
  const weak = passwordProblem(password, target.email);
  if (weak) return fail(fd, weak, { password: weak });
  await db.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, id));
  await db.delete(sessions).where(eq(sessions.userId, id));
  await logAudit({ actor, action: "user.password_reset", entity: "user", entityId: id, summary: `إعادة تعيين كلمة سرّ ${target.email}` });
  refresh();
  if (id === actor.id) redirect("/admin/login");
  return { ok: `تمّ تعيين كلمة سرّ جديدة لـ ${target.email} وأُغلقت جلساته.` };
}

export async function changeOwnPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const pw = z.object({ current: z.string().max(200), next: z.string().max(200), again: z.string().max(200) }).safeParse({
    current: fd.get("currentPassword") ?? "", next: fd.get("newPassword") ?? "", again: fd.get("newPasswordAgain") ?? "",
  });
  if (!pw.success) return fail(fd, "طلب غير صالح.");
  const { current, next, again } = pw.data;
  if (!(await verifyPassword(current, user.passwordHash))) {
    await logAudit({ actor: user, action: "user.password_change_failed", entity: "user", entityId: user.id, summary: `محاولة فاشلة لتغيير كلمة سرّ ${user.email}` });
    return fail(fd, "كلمة السرّ الحالية غير صحيحة.", { currentPassword: "غير صحيحة" });
  }
  if (next !== again) return fail(fd, "التأكيد لا يطابق كلمة السرّ الجديدة.", { newPasswordAgain: "غير مطابق" });
  if (next === current) return fail(fd, "اختر كلمة سرّ مختلفة عن الحالية.", { newPassword: "مطابقة للحالية" });
  const weak = passwordProblem(next, user.email);
  if (weak) return fail(fd, weak, { newPassword: weak });
  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, user.id));
  await db.delete(sessions).where(eq(sessions.userId, user.id)); // every device, this one included
  await logAudit({ actor: user, action: "user.password_change", entity: "user", entityId: user.id, summary: `تغيير كلمة سرّ ${user.email}` });
  redirect("/admin/login");
}
