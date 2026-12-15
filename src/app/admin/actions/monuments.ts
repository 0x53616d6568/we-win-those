"use server";
import { unlink } from "node:fs/promises";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { martyrs, monumentMartyrs, monuments } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { randomCode } from "@/lib/crypto";
import { resolveUpload, saveUpload } from "@/lib/uploads";
import { diffFields, uniqueSlug } from "@/lib/admin-data";
import { fail, formObject, uploadErrorMessage, zodFail, type FormState } from "@/components/admin/form-state";

const num = (min: number, max: number) =>
  z.string().min(1, "حقل إجباري").transform((v, ctx) => {
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || n < min || n > max) { ctx.addIssue({ code: "custom", message: `القيمة يجب أن تكون بين ${min} و ${max}` }); return z.NEVER; }
    return n;
  });

const schema = z.object({
  nameAr: z.string().min(1, "حقل إجباري").max(160),
  nameFr: z.string().max(160),
  nameEn: z.string().max(160),
  storyAr: z.string().max(20000),
  storyFr: z.string().max(20000),
  storyEn: z.string().max(20000),
  addressAr: z.string().max(240),
  addressFr: z.string().max(240),
  addressEn: z.string().max(240),
  regionId: z.string().transform((v) => (v ? Number(v) : null)).refine((v) => v === null || Number.isInteger(v), "جهة غير صالحة"),
  lat: num(30, 38),
  lng: num(7, 12),
  status: z.enum(["draft", "published"]),
});

/** Uploaded photos are stored as "/media/mo/…", demo photos as "/demo/…": both are usable directly as <img src>. */
const MEDIA_PREFIX = "/media/";

async function removePhotoFile(photo: string) {
  if (!photo.startsWith(MEDIA_PREFIX)) return; // never touch the bundled demo images
  const abs = resolveUpload(photo.slice(MEDIA_PREFIX.length));
  if (abs) await unlink(abs).catch(() => {});
}

function refresh() {
  revalidatePath("/admin", "layout");
}

export async function saveMonument(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("records.write");
  const parsed = schema.safeParse(formObject(fd));
  if (!parsed.success) return zodFail(fd, parsed.error);
  const d = parsed.data;
  const id = z.coerce.number().int().min(0).catch(0).parse(fd.get("id") ?? 0);

  const wanted = [...new Set(fd.getAll("martyrIds").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0))];
  const valid = wanted.length ? await db.select({ id: martyrs.id }).from(martyrs).where(inArray(martyrs.id, wanted)) : [];
  const martyrIds = valid.map((v) => v.id).sort((a, b) => a - b);

  let photo: string | undefined;
  const file = fd.get("photoFile");
  if (file instanceof File && file.size > 0) {
    try {
      photo = MEDIA_PREFIX + (await saveUpload(file, { allow: ["image"], prefix: "mo" })).path;
    } catch (e) {
      return fail(fd, uploadErrorMessage(e), { photoFile: uploadErrorMessage(e) });
    }
  }

  if (!id) {
    const created = await db.transaction(async (tx) => {
      const qrCode = randomCode(8);
      const slug = await uniqueSlug(tx, d.nameEn || d.nameFr, `memorial-${qrCode.toLowerCase()}`);
      const [row] = await tx.insert(monuments).values({ ...d, slug, qrCode, photo: photo ?? "", isDemo: false }).returning({ id: monuments.id, slug: monuments.slug });
      if (martyrIds.length) await tx.insert(monumentMartyrs).values(martyrIds.map((martyrId) => ({ monumentId: row.id, martyrId })));
      return row;
    });
    await logAudit({
      actor: user, action: "monument.create", entity: "monument", entityId: created.slug,
      summary: `إنشاء نصب تذكاري: ${d.nameAr}`, details: { status: d.status, martyrs: martyrIds.length },
    });
    refresh();
    redirect(`/admin/monuments/${created.id}?saved=1`);
  }

  const [before] = await db.select().from(monuments).where(eq(monuments.id, id)).limit(1);
  if (!before) return fail(fd, "النصب غير موجود.");
  const linkedBefore = (await db.select({ martyrId: monumentMartyrs.martyrId }).from(monumentMartyrs).where(eq(monumentMartyrs.monumentId, id)))
    .map((l) => l.martyrId).sort((a, b) => a - b);
  const removePhoto = fd.get("removePhoto") === "on";
  const next = { ...d, photo: photo ?? (removePhoto ? "" : before.photo) };
  const changes: Record<string, unknown> = diffFields(before, next);
  if (JSON.stringify(linkedBefore) !== JSON.stringify(martyrIds)) changes.martyrIds = { before: linkedBefore, after: martyrIds };
  if (!Object.keys(changes).length) return { ok: "لا تغيير للحفظ." };

  await db.transaction(async (tx) => {
    // slug and qrCode are never rewritten: the printed plaques keep working
    await tx.update(monuments).set({ ...next, updatedAt: new Date() }).where(eq(monuments.id, id));
    await tx.delete(monumentMartyrs).where(eq(monumentMartyrs.monumentId, id));
    if (martyrIds.length) await tx.insert(monumentMartyrs).values(martyrIds.map((martyrId) => ({ monumentId: id, martyrId })));
  });
  if (next.photo !== before.photo) await removePhotoFile(before.photo);
  await logAudit({
    actor: user, action: "monument.update", entity: "monument", entityId: before.slug,
    summary: `تعديل نصب تذكاري: ${d.nameAr} (${Object.keys(changes).join("، ")})`, details: { changes },
  });
  refresh();
  return { ok: "تمّ حفظ التعديلات." };
}

export async function setMonumentStatus(fd: FormData): Promise<void> {
  const user = await requireUser("records.write");
  const id = z.coerce.number().int().positive().parse(fd.get("id"));
  const status = z.enum(["draft", "published"]).parse(fd.get("status"));
  const [before] = await db.select().from(monuments).where(eq(monuments.id, id)).limit(1);
  if (!before || before.status === status) return;
  await db.update(monuments).set({ status, updatedAt: new Date() }).where(eq(monuments.id, id));
  await logAudit({
    actor: user, action: status === "published" ? "monument.publish" : "monument.unpublish", entity: "monument", entityId: before.slug,
    summary: `${status === "published" ? "نشر" : "سحب نشر"} نصب: ${before.nameAr}`, details: { changes: { status: { before: before.status, after: status } } },
  });
  refresh();
}

export async function deleteMonument(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("records.write");
  const id = z.coerce.number().int().positive().catch(0).parse(fd.get("id"));
  const [before] = await db.select().from(monuments).where(eq(monuments.id, id)).limit(1);
  if (!before) return fail(fd, "النصب غير موجود.");
  if (String(fd.get("confirm") ?? "").trim() !== before.slug) return fail(fd, "كلمة التأكيد غير مطابقة: لم يُحذف شيء.");
  await db.delete(monuments).where(eq(monuments.id, id));
  await removePhotoFile(before.photo);
  await logAudit({
    actor: user, action: "monument.delete", entity: "monument", entityId: before.slug,
    summary: `حذف نصب تذكاري: ${before.nameAr}`, details: { qrCode: before.qrCode, status: before.status, isDemo: before.isDemo },
  });
  refresh();
  redirect("/admin/monuments?deleted=1");
}
