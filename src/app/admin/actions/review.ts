"use server";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { candles, martyrs, notifications, testimonies } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { notifyFamily } from "@/lib/notify";
import { canTransition, diffFields, martyrLabel, T_STATUS_LABEL, type TStatus } from "@/lib/admin-data";
import { fail, type FormState } from "@/components/admin/form-state";

function refresh() {
  revalidatePath("/admin", "layout");
}

const FAMILY_MESSAGE: Record<TStatus, string> = {
  proposed: "",
  in_review: "شهادتكم الآن قيد المراجعة من قبل مؤسسة فداء.",
  published: "تمّ نشر شهادتكم في السجل الرقمي لذاكرة الثورة. شكراً لمساهمتكم في حفظ الذاكرة.",
  rejected: "تعذّر نشر شهادتكم في صيغتها الحالية.",
};

/** The single entry point for every status change of a testimony. */
export async function transitionTestimony(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("review");
  const parsed = z.object({
    id: z.coerce.number().int().positive(),
    to: z.enum(["in_review", "published", "rejected"]),
    note: z.string().trim().max(2000).default(""),
  }).safeParse({ id: fd.get("id"), to: fd.get("to"), note: fd.get("note") ?? "" });
  if (!parsed.success) return fail(fd, "طلب غير صالح.");
  const { id, to, note } = parsed.data;

  const [t] = await db.select().from(testimonies).where(eq(testimonies.id, id)).limit(1);
  if (!t) return fail(fd, "الشهادة غير موجودة.");
  const from = t.status as TStatus;
  if (!canTransition(from, to)) return fail(fd, `لا يمكن الانتقال من «${T_STATUS_LABEL[from]}» إلى «${T_STATUS_LABEL[to]}».`);
  if (to === "rejected" && note.length < 5) return fail(fd, "سبب الرفض إجباري.", { note: "اكتب سبب الرفض (يُبلَّغ للعائلة)." });
  if (to === "published") {
    if (!t.martyrId) return fail(fd, "لا يمكن النشر قبل ربط الشهادة بملف شهيد.");
    if (t.consentWithdrawnAt) return fail(fd, "سحبت العائلة موافقتها على النشر: لا يمكن نشر هذه الشهادة.");
    if (!t.consentAt) return fail(fd, "لا توجد موافقة صريحة مسجَّلة: لا يمكن النشر.");
  }

  // the status in the WHERE clause makes two simultaneous reviewers safe: only one update succeeds
  const updated = await db
    .update(testimonies)
    .set({ status: to, reviewNote: note || (to === "rejected" ? t.reviewNote : ""), reviewedBy: user.id, reviewedAt: new Date() })
    .where(and(eq(testimonies.id, id), eq(testimonies.status, from)))
    .returning({ id: testimonies.id });
  if (!updated.length) return fail(fd, "غيّر مراجع آخر حالة هذه الشهادة للتوّ. أعد تحميل الصفحة.");

  await logAudit({
    actor: user, action: `testimony.${to}`, entity: "testimony", entityId: t.id,
    summary: `شهادة ${t.trackingCode}: ${T_STATUS_LABEL[from]} ← ${T_STATUS_LABEL[to]}`,
    details: { changes: { status: { before: from, after: to } }, note: note || undefined, martyrId: t.martyrId },
  });
  if (t.contact) {
    const message = FAMILY_MESSAGE[to] + (to === "rejected" && note ? ` السبب: ${note}` : "") + ` رمز المتابعة: ${t.trackingCode}`;
    await notifyFamily(t.contact, `testimony.${to}`, message, `/ar/track?code=${t.trackingCode}`);
  }
  refresh();
  return { ok: `الحالة الجديدة: ${T_STATUS_LABEL[to]}.` };
}

export async function linkTestimonyMartyr(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("review");
  const parsed = z.object({
    id: z.coerce.number().int().positive(),
    martyrId: z.union([z.literal("").transform(() => null), z.coerce.number().int().positive()]),
  }).safeParse({ id: fd.get("id"), martyrId: fd.get("martyrId") ?? "" });
  if (!parsed.success) return fail(fd, "طلب غير صالح.");
  const { id, martyrId } = parsed.data;
  const [t] = await db.select().from(testimonies).where(eq(testimonies.id, id)).limit(1);
  if (!t) return fail(fd, "الشهادة غير موجودة.");
  if (t.status === "published" && !martyrId) return fail(fd, "اسحب نشر الشهادة قبل إلغاء ربطها.");
  let label = "—";
  if (martyrId) {
    const [m] = await db.select().from(martyrs).where(eq(martyrs.id, martyrId)).limit(1);
    if (!m) return fail(fd, "ملف الشهيد غير موجود.");
    label = `${m.publicId} ${martyrLabel(m)}`;
  }
  if (t.martyrId === martyrId) return { ok: "لا تغيير." };
  await db.update(testimonies).set({ martyrId }).where(eq(testimonies.id, id));
  await logAudit({
    actor: user, action: "testimony.link", entity: "testimony", entityId: t.id,
    summary: `ربط الشهادة ${t.trackingCode} بالملف: ${label}`, details: { changes: { martyrId: { before: t.martyrId, after: martyrId } } },
  });
  refresh();
  return { ok: "تمّ تحديث الربط." };
}

/** Typo corrections only: the family's words stay theirs, and every edit is kept in the journal. */
export async function editTestimonyText(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("review");
  const parsed = z.object({
    id: z.coerce.number().int().positive(),
    title: z.string().trim().max(200),
    body: z.string().trim().max(20000),
  }).safeParse({ id: fd.get("id"), title: fd.get("title") ?? "", body: fd.get("body") ?? "" });
  if (!parsed.success) return fail(fd, "نص غير صالح أو أطول من الحدّ المسموح به.");
  const { id, title, body } = parsed.data;
  const [t] = await db.select().from(testimonies).where(eq(testimonies.id, id)).limit(1);
  if (!t) return fail(fd, "الشهادة غير موجودة.");
  const changes = diffFields(t, { title, body });
  if (!Object.keys(changes).length) return { ok: "لا تغيير." };
  await db.update(testimonies).set({ title, body }).where(eq(testimonies.id, id));
  await logAudit({
    actor: user, action: "testimony.edit", entity: "testimony", entityId: t.id,
    summary: `تصحيح نص الشهادة ${t.trackingCode} (${Object.keys(changes).join("، ")})`,
    // the full previous text is kept, so the family's original wording can always be restored
    details: { changes: { ...changes, ...(changes.body ? { body: { before: t.body, after: body } } : {}) } },
  });
  refresh();
  return { ok: "تمّ حفظ التصحيح." };
}

/* ------------------------------------------------------------------ candles */

export async function moderateCandle(fd: FormData): Promise<void> {
  const user = await requireUser("review");
  const id = z.coerce.number().int().positive().parse(fd.get("id"));
  const to = z.enum(["approved", "rejected"]).parse(fd.get("to"));
  const [c] = await db.select().from(candles).where(eq(candles.id, id)).limit(1);
  if (!c || c.status === to) return;
  await db.update(candles).set({ status: to }).where(eq(candles.id, id));
  await logAudit({
    actor: user, action: `candle.${to}`, entity: "candle", entityId: id,
    summary: `${to === "approved" ? "قبول" : "رفض"} رسالة شمعة`, details: { changes: { status: { before: c.status, after: to } }, message: c.message.slice(0, 300) },
  });
  refresh();
}

export async function approveAllCandles(fd: FormData): Promise<void> {
  const user = await requireUser("review");
  // only the ids that were on the reviewer's screen: nothing unseen is approved
  const ids = fd.getAll("ids").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0).slice(0, 500);
  if (!ids.length) return;
  const done = await db.update(candles).set({ status: "approved" }).where(and(inArray(candles.id, ids), eq(candles.status, "pending"))).returning({ id: candles.id });
  if (!done.length) return;
  await logAudit({ actor: user, action: "candle.approve_bulk", entity: "candle", summary: `قبول ${done.length} رسالة شمعة دفعة واحدة`, details: { ids: done.map((d) => d.id) } });
  refresh();
}

/* ------------------------------------------------------------ notifications */

export async function markNotificationsRead(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = z.coerce.number().int().min(0).catch(0).parse(fd.get("id") ?? 0);
  // staff notifications only (role <> ''), and only those addressed to this user's role (admins see all)
  const mine = user.role === "admin" ? or(eq(notifications.role, "admin"), eq(notifications.role, "editor"), eq(notifications.role, "reviewer")) : eq(notifications.role, user.role);
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(mine, isNull(notifications.readAt), id ? eq(notifications.id, id) : undefined));
  refresh();
}
