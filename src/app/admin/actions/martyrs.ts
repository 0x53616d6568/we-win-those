"use server";
import { unlink } from "node:fs/promises";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { martyrs, media } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { buildSearchColumns } from "@/lib/names";
import { resolveUpload, saveUpload } from "@/lib/uploads";
import { diffFields, formatPublicId, martyrLabel, martyrRecordHash, nextPublicNumber } from "@/lib/admin-data";
import { parseDate } from "@/lib/importer";
import { fail, formObject, uploadErrorMessage, zodFail, type FormState } from "@/components/admin/form-state";

const date = z.string().transform((v, ctx) => {
  const r = parseDate(v);
  if (r === undefined) { ctx.addIssue({ code: "custom", message: "تاريخ غير صالح" }); return z.NEVER; }
  return r;
});
const coord = (min: number, max: number) =>
  z.string().transform((v, ctx) => {
    if (!v.trim()) return null;
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || n < min || n > max) { ctx.addIssue({ code: "custom", message: `القيمة يجب أن تكون بين ${min} و ${max}` }); return z.NEVER; }
    return n;
  });

const schema = z.object({
  firstNameAr: z.string().min(1, "حقل إجباري").max(80),
  lastNameAr: z.string().min(1, "حقل إجباري").max(80),
  firstNameFr: z.string().max(80),
  lastNameFr: z.string().max(80),
  fatherNameAr: z.string().max(80),
  fatherNameFr: z.string().max(80),
  officialNumber: z.string().regex(/^\d{0,5}$/, "رقم غير صالح").transform((v) => Number(v) || null),
  maritalStatus: z.enum(["", "single", "married", "divorced", "widowed"]),
  birthDate: date,
  birthPlaceAr: z.string().max(120),
  birthPlaceFr: z.string().max(120),
  deathDate: date,
  deathPlaceAr: z.string().max(120),
  deathPlaceFr: z.string().max(120),
  deathLat: coord(30, 38),
  deathLng: coord(7, 12),
  regionId: z.string().transform((v) => (v ? Number(v) : null)).refine((v) => v === null || Number.isInteger(v), "جهة غير صالحة"),
  bioAr: z.string().max(20000),
  bioFr: z.string().max(20000),
  bioEn: z.string().max(20000),
  status: z.enum(["draft", "published"]),
}).superRefine((v, ctx) => {
  if (v.birthDate && v.deathDate && v.birthDate > v.deathDate) ctx.addIssue({ code: "custom", path: ["birthDate"], message: "تاريخ الميلاد بعد تاريخ الاستشهاد" });
  if ((v.deathLat === null) !== (v.deathLng === null)) ctx.addIssue({ code: "custom", path: ["deathLat"], message: "أدخل خط العرض وخط الطول معاً" });
});

const mediaMeta = z.object({
  captionAr: z.string().trim().max(300, "التعليق أطول من 300 حرف"),
  captionFr: z.string().trim().max(300, "التعليق أطول من 300 حرف"),
  captionEn: z.string().trim().max(300, "التعليق أطول من 300 حرف"),
  sort: z.coerce.number().int().min(-9999).max(9999).catch(0),
});

const readMediaMeta = (fd: FormData) => mediaMeta.safeParse({
  captionAr: fd.get("captionAr") ?? "", captionFr: fd.get("captionFr") ?? "", captionEn: fd.get("captionEn") ?? "", sort: fd.get("sort") ?? 0,
});

function refresh() {
  revalidatePath("/admin", "layout");
  revalidateTag("martyrs", { expire: 0 }); // the 3D wall's name list: a removed name must go at once
}

export async function saveMartyr(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("records.write");
  const parsed = schema.safeParse(formObject(fd));
  if (!parsed.success) return zodFail(fd, parsed.error);
  const d = parsed.data;
  const id = z.coerce.number().int().min(0).catch(0).parse(fd.get("id") ?? 0);

  if (!id) {
    const created = await db.transaction(async (tx) => {
      const publicId = formatPublicId(await nextPublicNumber(tx));
      const [row] = await tx
        .insert(martyrs)
        .values({ ...d, publicId, isDemo: false, ...buildSearchColumns(d), recordHash: martyrRecordHash({ publicId, ...d }) })
        .returning({ id: martyrs.id, publicId: martyrs.publicId });
      return row;
    });
    await logAudit({
      actor: user, action: "martyr.create", entity: "martyr", entityId: created.publicId,
      summary: `إنشاء ملف ${created.publicId}: ${martyrLabel(d)}`, details: { status: d.status },
    });
    refresh();
    redirect(`/admin/martyrs/${created.id}?saved=1`);
  }

  const [before] = await db.select().from(martyrs).where(eq(martyrs.id, id)).limit(1);
  if (!before) return fail(fd, "الملف غير موجود.");
  const changes = diffFields(before, d);
  if (!Object.keys(changes).length) return { ok: "لا تغيير للحفظ." };
  await db
    .update(martyrs)
    .set({ ...d, ...buildSearchColumns(d), recordHash: martyrRecordHash({ publicId: before.publicId, ...d }), updatedAt: new Date() })
    .where(eq(martyrs.id, id));
  await logAudit({
    actor: user, action: "martyr.update", entity: "martyr", entityId: before.publicId,
    summary: `تعديل ملف ${before.publicId}: ${martyrLabel(d)} (${Object.keys(changes).join("، ")})`, details: { changes },
  });
  refresh();
  return { ok: "تمّ حفظ التعديلات." };
}

export async function setMartyrStatus(fd: FormData): Promise<void> {
  const user = await requireUser("records.write");
  const id = z.coerce.number().int().positive().parse(fd.get("id"));
  const status = z.enum(["draft", "published"]).parse(fd.get("status"));
  const [before] = await db.select().from(martyrs).where(eq(martyrs.id, id)).limit(1);
  if (!before || before.status === status) return;
  await db.update(martyrs).set({ status, updatedAt: new Date() }).where(eq(martyrs.id, id));
  await logAudit({
    actor: user, action: status === "published" ? "martyr.publish" : "martyr.unpublish", entity: "martyr", entityId: before.publicId,
    summary: `${status === "published" ? "نشر" : "سحب نشر"} ملف ${before.publicId}: ${martyrLabel(before)}`,
    details: { changes: { status: { before: before.status, after: status } } },
  });
  refresh();
}

export async function deleteMartyr(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("records.write");
  const id = z.coerce.number().int().positive().catch(0).parse(fd.get("id"));
  const [before] = await db.select().from(martyrs).where(eq(martyrs.id, id)).limit(1);
  if (!before) return fail(fd, "الملف غير موجود.");
  if (String(fd.get("confirm") ?? "").trim() !== before.publicId) return fail(fd, "كلمة التأكيد غير مطابقة: لم يُحذف شيء.");
  const files = await db.select({ path: media.path }).from(media).where(eq(media.martyrId, id));
  await db.delete(martyrs).where(eq(martyrs.id, id)); // media rows, candles and memorial links cascade
  for (const f of files) {
    const abs = resolveUpload(f.path);
    if (abs) await unlink(abs).catch(() => {});
  }
  await logAudit({
    actor: user, action: "martyr.delete", entity: "martyr", entityId: before.publicId,
    summary: `حذف ملف ${before.publicId}: ${martyrLabel(before)}`,
    details: { status: before.status, isDemo: before.isDemo, recordHash: before.recordHash, mediaFiles: files.length },
  });
  refresh();
  redirect("/admin/martyrs?deleted=1");
}

/* ------------------------------------------------------------------ gallery */

export async function addMedia(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("records.write");
  const martyrId = z.coerce.number().int().positive().catch(0).parse(fd.get("martyrId"));
  const meta = readMediaMeta(fd);
  if (!meta.success) return zodFail(fd, meta.error);
  const [m] = await db.select({ publicId: martyrs.publicId }).from(martyrs).where(eq(martyrs.id, martyrId)).limit(1);
  if (!m) return fail(fd, "الملف غير موجود.");
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return fail(fd, uploadErrorMessage({ code: "empty" }));
  const { captionAr: caption } = meta.data;
  let saved;
  try {
    saved = await saveUpload(file, { allow: ["image", "pdf"], prefix: "m" });
  } catch (e) {
    return fail(fd, uploadErrorMessage(e));
  }
  const kind = saved.kind === "pdf" ? "document" : fd.get("portrait") === "yes" ? "portrait" : "photo";
  const row = await db.transaction(async (tx) => {
    // one portrait per record: the previous one goes back to the gallery
    if (kind === "portrait") await tx.update(media).set({ kind: "photo" }).where(and(eq(media.martyrId, martyrId), eq(media.kind, "portrait")));
    const [added] = await tx.insert(media).values({ martyrId, kind, path: saved.path, ...meta.data }).returning({ id: media.id });
    return added;
  });
  await logAudit({
    actor: user, action: "media.add", entity: "martyr", entityId: m.publicId,
    summary: `إضافة ${kind === "document" ? "وثيقة" : "صورة"} إلى ملف ${m.publicId}`, details: { mediaId: row.id, path: saved.path, caption },
  });
  refresh();
  return { ok: "تمّت إضافة الملف إلى المعرض." };
}

export async function updateMedia(fd: FormData): Promise<void> {
  const user = await requireUser("records.write");
  const id = z.coerce.number().int().positive().parse(fd.get("id"));
  const meta = readMediaMeta(fd);
  if (!meta.success) return;
  const [row] = await db
    .select({ me: media, publicId: martyrs.publicId })
    .from(media).innerJoin(martyrs, eq(martyrs.id, media.martyrId)).where(eq(media.id, id)).limit(1);
  if (!row) return;
  const changes = diffFields(row.me, meta.data);
  if (!Object.keys(changes).length) return;
  await db.update(media).set(meta.data).where(eq(media.id, id));
  await logAudit({ actor: user, action: "media.update", entity: "martyr", entityId: row.publicId, summary: `تعديل عنصر من معرض ${row.publicId}`, details: { mediaId: id, changes } });
  refresh();
}

export async function deleteMedia(fd: FormData): Promise<void> {
  const user = await requireUser("records.write");
  const id = z.coerce.number().int().positive().parse(fd.get("id"));
  if (fd.get("sure") !== "on") return; // the confirmation checkbox of the form
  const [row] = await db
    .select({ me: media, publicId: martyrs.publicId })
    .from(media).innerJoin(martyrs, eq(martyrs.id, media.martyrId)).where(eq(media.id, id)).limit(1);
  if (!row) return;
  await db.delete(media).where(eq(media.id, id));
  const abs = resolveUpload(row.me.path);
  if (abs) await unlink(abs).catch(() => {});
  await logAudit({ actor: user, action: "media.delete", entity: "martyr", entityId: row.publicId, summary: `حذف عنصر من معرض ${row.publicId}`, details: { mediaId: id, path: row.me.path, caption: row.me.captionAr } });
  refresh();
}
