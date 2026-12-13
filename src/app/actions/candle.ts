"use server";

import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { candles, martyrs } from "@/db/schema";
import { clientIp } from "@/lib/auth";
import { hashIp } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate";
import { logAudit } from "@/lib/audit";
import { notifyStaff } from "@/lib/notify";
import { moderate, tidy } from "@/lib/moderation";

const Input = z.object({
  publicId: z.string().trim().max(32).regex(/^[A-Za-z0-9-]*$/).optional(),
  name: z.string().max(200).optional(),
  message: z.string().max(2000).optional(),
  website: z.string().max(200).optional(), // honeypot: humans never see this field
  locale: z.enum(["ar", "fr", "en"]),
});

export type CandleResult =
  | { ok: true; pending: boolean }
  | { ok: false; reason: "invalid" | "already" | "too_many" | "not_found" };

/** Lights one candle. A bare candle is only a light; a candle with words waits for a human reviewer. */
export async function lightCandle(raw: z.input<typeof Input>): Promise<CandleResult> {
  const parsed = Input.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const input = parsed.data;
  // a filled honeypot is answered as a success so bots learn nothing
  if (input.website && input.website.trim() !== "") return { ok: true, pending: false };

  const name = tidy(input.name ?? "", 60);
  const message = tidy(input.message ?? "", 280);
  if ((input.message ?? "").trim().length > 280 || (input.name ?? "").trim().length > 60) {
    return { ok: false, reason: "invalid" };
  }

  let martyrId: number | null = null;
  if (input.publicId) {
    const [m] = await db
      .select({ id: martyrs.id })
      .from(martyrs)
      .where(and(eq(martyrs.publicId, input.publicId), eq(martyrs.status, "published")))
      .limit(1);
    if (!m) return { ok: false, reason: "not_found" };
    martyrId = m.id;
  }

  const ipHash = hashIp(await clientIp());
  if (!(await rateLimit(`candle:${ipHash}:${martyrId ?? "all"}`, 1, 12 * 3600))) return { ok: false, reason: "already" };
  if (!(await rateLimit(`candle-day:${ipHash}`, 20, 86_400))) return { ok: false, reason: "too_many" };

  const hasWords = message.length > 0;
  const flags = hasWords || name ? moderate(`${name} ${message}`).flags : [];
  // a name alone is harmless only if it passes the filter; anything flagged waits for review
  const pending = hasWords || flags.length > 0;

  const [row] = await db
    .insert(candles)
    .values({ martyrId, name: pending || name ? name : "", message, status: pending ? "pending" : "approved", ipHash })
    .returning({ id: candles.id });

  if (pending) {
    await logAudit({
      action: "candle.message.submitted", entity: "candle", entityId: row.id, ipHash,
      summary: "رسالة شمعة في انتظار المراجعة", details: { flags, martyr: input.publicId ?? null },
    });
    await notifyStaff("reviewer", "candle.pending", "رسالة جديدة في سجل الشموع في انتظار المراجعة", "/admin/candles");
  }

  revalidatePath(`/${input.locale}/candle`);
  return { ok: true, pending };
}
