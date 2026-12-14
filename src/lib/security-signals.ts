import "server-only";
import { and, eq, gt } from "drizzle-orm";
import type { db } from "@/db";
import { notifications, rateHits } from "@/db/schema";
import { securityQueue } from "./mail";
import { sha256 } from "./crypto";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const rules = {
  "av.infected": {
    kind: "security.infected",
    message: "حظر مضاد الفيروسات ملفًا مشبوهًا. لم يُحفظ الملف. راجع مركز الأمن.",
  },
  "av.scanner_unavailable": {
    kind: "security.scanner_unavailable",
    message: "تعذّر فحص ملف ورُفض رفعه. تحقّق من خدمة ClamAV وتحديث التعريفات.",
  },
  "mfa.invalid": {
    kind: "security.mfa",
    message: "تعذّر التحقق بخطوتين لحساب واحد ثلاث مرات خلال 15 دقيقة.",
  },
  "access.denied": {
    kind: "security.access",
    message: "رُفض وصول حساب واحد إلى وظائف مقيّدة ثلاث مرات خلال 15 دقيقة.",
  },
};
const windowMs = 15 * 60_000;

// Called under the journal's transaction lock. A concurrent request cannot
// pass the cooldown check before this transaction commits.
export async function detectSignal(tx: Tx, action: string, actorId: number | null, at: Date) {
  if (!Object.hasOwn(rules, action)) return;
  const rule = rules[action as keyof typeof rules];
  const scanner = action === "av.infected" || action === "av.scanner_unavailable";
  if (!scanner && !actorId) return;
  const key = scanner ? rule.kind : rule.kind + ":" + sha256(String(actorId));
  const since = new Date(at.getTime() - windowMs);
  const recent = (bucket: string, limit: number) =>
    tx.select({ id: rateHits.id }).from(rateHits)
      .where(and(eq(rateHits.bucket, bucket), gt(rateHits.at, since))).limit(limit);

  if (!scanner) {
    await tx.insert(rateHits).values({ bucket: key, at });
    if ((await recent(key, 3)).length < 3) return;
  }
  const cooldown = key + ":alert";
  if ((await recent(cooldown, 1)).length) return;
  await tx.insert(rateHits).values({ bucket: cooldown, at });
  await tx.insert(notifications).values({
    role: "admin", kind: rule.kind, message: rule.message, createdAt: at,
    link: "/admin/security", mailStatus: securityQueue(),
  });
}
