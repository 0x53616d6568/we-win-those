"use server";

import { limits } from "@/lib/testimony-rules";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { decryptContact, testimonyContext } from "@/lib/contact-crypto";
import { db } from "@/db";
import { martyrs, testimonies } from "@/db/schema";
import { clientIp } from "@/lib/auth";
import { hashIp, sha256 } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate";
import { logAudit } from "@/lib/audit";
import { notifyStaff } from "@/lib/notify";

const Code = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6,16}$/);

export type TrackResult =
  | { ok: false; reason: "invalid" | "not_found" | "rate" }
  | {
      ok: true;
      code: string;
      status: "proposed" | "in_review" | "published" | "rejected";
      scope: "public" | "researchers" | "archive";
      submittedAt: string;
      reviewNote: string;
      withdrawnAt: string | null;
    };

/** Status of one testimony for the holder of its tracking code. Reveals nothing but the status. */
export async function trackTestimony(rawCode: string): Promise<TrackResult> {
  const code = Code.safeParse(rawCode);
  if (!code.success) return { ok: false, reason: "invalid" };
  const ipHash = hashIp(await clientIp());
  if (!(await rateLimit(`track:${ipHash}`, 20, 3600))) return { ok: false, reason: "rate" };
  const [t] = await db.select({
    trackingCode: testimonies.trackingCode, status: testimonies.status, consentScope: testimonies.consentScope,
    createdAt: testimonies.createdAt, reviewNote: testimonies.reviewNote, consentWithdrawnAt: testimonies.consentWithdrawnAt,
  }).from(testimonies).where(eq(testimonies.trackingCode, code.data)).limit(1);
  if (!t) return { ok: false, reason: "not_found" };
  return {
    ok: true,
    code: t.trackingCode,
    status: t.status,
    scope: t.consentScope,
    submittedAt: t.createdAt.toISOString(),
    reviewNote: t.status === "rejected" ? t.reviewNote : "",
    withdrawnAt: t.consentWithdrawnAt?.toISOString() ?? null,
  };
}

const normContact = (s: string) => s.toLowerCase().replace(/[\s.\-()]/g, "");

export type WithdrawState = { done: boolean; error: "" | "bad" | "rate" };

const WithdrawInput = z.object({
  code: Code,
  contact: z.string().trim().min(limits.contact.min).max(limits.contact.max),
  locale: z.enum(["ar", "fr", "en"]),
});

/**
 * Consent withdrawal by the family: tracking code + the contact given at submission.
 * Sets consent_withdrawn_at, which every public query and the /media handler honour immediately.
 */
export async function withdrawConsent(_prev: WithdrawState, formData: FormData): Promise<WithdrawState> {
  const parsed = WithdrawInput.safeParse({
    code: formData.get("code"), contact: formData.get("contact"), locale: formData.get("locale"),
  });
  if (!parsed.success) return { done: false, error: "bad" };
  const { code, contact, locale } = parsed.data;

  const ipHash = hashIp(await clientIp());
  if (!(await rateLimit(`withdraw:${ipHash}`, 6, 3600))) return { done: false, error: "rate" };

  const [t] = await db.select().from(testimonies).where(eq(testimonies.trackingCode, code)).limit(1);
  // compare digests so the check takes the same time whether or not the code exists
  const given = Buffer.from(sha256(normContact(contact)), "hex");
  const stored = Buffer.from(sha256(normContact(t?.contact ? decryptContact(t.contact, testimonyContext(code)) : `absent:${code}`)), "hex");
  const match = timingSafeEqual(given, stored);
  if (!t || !t.contact || !match) {
    await logAudit({ action: "consent.withdraw.failed", entity: "testimony", entityId: t?.id ?? "", ipHash, summary: "محاولة سحب موافقة غير مطابقة" });
    return { done: false, error: "bad" };
  }
  if (t.consentWithdrawnAt) return { done: true, error: "" };

  await db.update(testimonies).set({ consentWithdrawnAt: new Date() }).where(eq(testimonies.id, t.id));
  await logAudit({
    action: "consent.withdrawn", entity: "testimony", entityId: t.id, ipHash,
    summary: "سحبت العائلة موافقتها على الشهادة", details: { previousStatus: t.status, scope: t.consentScope },
  });
  await notifyStaff("reviewer", "consent.withdrawn", `سُحبت الموافقة على الشهادة رقم ${t.id}`, "/admin/testimonies");

  if (t.martyrId) {
    const [m] = await db.select({ publicId: martyrs.publicId }).from(martyrs).where(eq(martyrs.id, t.martyrId)).limit(1);
    if (m) for (const l of ["ar", "fr", "en"]) revalidatePath(`/${l}/m/${m.publicId}`);
  }
  revalidatePath(`/${locale}/track`);
  return { done: true, error: "" };
}
