"use server";
import { unlink } from "node:fs/promises";
import { revalidatePath, revalidateTag } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, martyrs, media, monuments, testimonies } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { resolveUpload } from "@/lib/uploads";
import { applyImport, blockingErrors, parseImportFile, planImport, type ImportError, type ImportKind, type ImportPlan } from "@/lib/importer";
import { fail, type FormState } from "@/components/admin/form-state";

const MAX_CHARS = 12_000_000;

export type ImportReport = {
  ok: boolean; // true when the plan can be applied
  fatal?: string; // the file itself could not be read
  kind?: ImportKind;
  total: number;
  create: number;
  update: number;
  errors: ImportError[];
  warnings: ImportError[];
  sample: { line: number; label: string; op: "create" | "update"; key?: string }[];
  applied?: { created: number; updated: number };
};

const empty = (fatal: string): ImportReport => ({ ok: false, fatal, total: 0, create: 0, update: 0, errors: [], warnings: [], sample: [] });

async function buildPlan(kind: string, fileName: string, content: string): Promise<ImportPlan | string> {
  if (kind !== "martyrs" && kind !== "monuments") return "نوع غير معروف.";
  if (typeof content !== "string" || !content.trim()) return "الملف فارغ.";
  if (content.length > MAX_CHARS) return "الملف أكبر من الحدّ المسموح به هنا (12 ميغابايت): استعمل أداة سطر الأوامر npm run import.";
  let parsed;
  try {
    parsed = parseImportFile(String(fileName).slice(0, 200), content);
  } catch {
    return "تعذّرت قراءة الملف: تأكّد من أنه CSV أو JSON سليم بترميز UTF-8.";
  }
  if (!parsed.rows.length) return "لا يحتوي الملف على أيّ سطر بيانات.";
  if (parsed.rows.length > 20_000) return "أكثر من 20000 سطر: قسّم الملف أو استعمل أداة سطر الأوامر.";
  return planImport(kind, parsed.rows, parsed.headers);
}

function report(plan: ImportPlan): ImportReport {
  const blocking = blockingErrors(plan);
  return {
    ok: blocking.length === 0 && plan.toCreate.length + plan.toUpdate.length > 0,
    kind: plan.kind,
    total: plan.total,
    create: plan.toCreate.length,
    update: plan.toUpdate.length,
    errors: blocking.slice(0, 500),
    warnings: plan.errors.filter((e) => !blocking.includes(e)).slice(0, 50),
    sample: [
      ...plan.toCreate.slice(0, 8).map((r) => ({ line: r.line, label: r.label, op: "create" as const })),
      ...plan.toUpdate.slice(0, 8).map((r) => ({ line: r.line, label: r.label, op: "update" as const, key: r.key })),
    ],
  };
}

/** Dry run: validates the file and describes what would happen. Writes nothing. */
export async function previewImport(kind: string, fileName: string, content: string): Promise<ImportReport> {
  await requireUser("import");
  const plan = await buildPlan(kind, fileName, content);
  return typeof plan === "string" ? empty(plan) : report(plan);
}

/** Re-validates the same file on the server (the preview is never trusted) and applies it in one transaction. */
export async function runImport(kind: string, fileName: string, content: string): Promise<ImportReport> {
  const user = await requireUser("import");
  const plan = await buildPlan(kind, fileName, content);
  if (typeof plan === "string") return empty(plan);
  const rep = report(plan);
  if (!rep.ok) return rep;
  const applied = await applyImport(plan, user, String(fileName).slice(0, 200));
  revalidatePath("/admin", "layout");
  revalidateTag("martyrs", { expire: 0 });
  return { ...rep, applied };
}

/** Removes every row flagged is_demo, before the foundation's real data is loaded. */
export async function removeDemoData(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("import");
  if (user.role !== "admin") return fail(fd, "هذه العملية خاصّة بمدير المنظومة.");
  if (String(fd.get("confirm") ?? "").trim() !== "DEMO") return fail(fd, "كلمة التأكيد غير مطابقة: لم يُحذف شيء.");
  // files of the demo galleries and memorial photos uploaded onto demo memorials, removed once the rows are gone
  const files = [
    ...(await db.select({ p: media.path }).from(media).innerJoin(martyrs, eq(martyrs.id, media.martyrId)).where(eq(martyrs.isDemo, true))).map((r) => r.p),
    ...(await db.select({ p: monuments.photo }).from(monuments).where(eq(monuments.isDemo, true)))
      .map((r) => r.p).filter((p) => p.startsWith("/media/")).map((p) => p.slice("/media/".length)),
    ...(await db.select({ p: testimonies.filePath }).from(testimonies).where(eq(testimonies.isDemo, true))).map((r) => r.p).filter(Boolean),
  ];
  const counts = await db.transaction(async (tx) => {
    const c = await tx.execute(sql`delete from candles where martyr_id in (select id from martyrs where is_demo)`);
    const t = await tx.delete(testimonies).where(eq(testimonies.isDemo, true)).returning({ id: testimonies.id });
    const e = await tx.delete(events).where(eq(events.isDemo, true)).returning({ id: events.id });
    const mo = await tx.delete(monuments).where(eq(monuments.isDemo, true)).returning({ id: monuments.id });
    const m = await tx.delete(martyrs).where(eq(martyrs.isDemo, true)).returning({ id: martyrs.id }); // gallery rows and memorial links cascade
    return { martyrs: m.length, monuments: mo.length, testimonies: t.length, events: e.length, candles: c.rowCount ?? 0 };
  });
  await logAudit({
    actor: user, action: "demo.remove", summary: `حذف البيانات التجريبية الوهميّة: ${counts.martyrs} ملفاً، ${counts.monuments} نصباً، ${counts.testimonies} شهادة، ${counts.events} حدثاً`,
    details: { ...counts, files: files.length },
  });
  for (const f of files) {
    const abs = resolveUpload(f);
    if (abs) await unlink(abs).catch(() => {});
  }
  revalidatePath("/admin", "layout");
  revalidateTag("martyrs", { expire: 0 });
  return { ok: `تمّ الحذف: ${counts.martyrs} ملفاً، ${counts.monuments} نصباً، ${counts.testimonies} شهادة، ${counts.events} حدثاً، ${counts.candles} شمعة.` };
}
