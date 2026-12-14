"use server";

import { z } from "zod";
import { cookies } from "next/headers";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { candles, martyrs, rateHits } from "@/db/schema";
import { clientIp } from "@/lib/auth";
import { hashIp, randomToken, sha256 } from "@/lib/crypto";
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
  const jar = await cookies();
  const token = jar.get("athar_candle")?.value;
  const visitor = token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : randomToken();
  const target = `candle-browser:${sha256(visitor)}:${martyrId ?? "all"}`;
  const network = `candle-day:${ipHash}`;

  const hasWords = message.length > 0;
  const flags = hasWords || name ? moderate(`${name} ${message}`).flags : [];
  // a name alone is harmless only if it passes the filter; anything flagged waits for review
  const pending = hasWords || flags.length > 0;

  const result = await db.transaction(async tx => {
    // Always lock the network first, then the browser/target, even across IP changes.
    for (const key of [network, target]) {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
    }
    const now = Date.now();
    const count = async (key: string, hours: number) => {
      const [row] = await tx.select({ n: sql<number>`count(*)::int` }).from(rateHits)
        .where(and(eq(rateHits.bucket, key), gt(rateHits.at, new Date(now - hours * 3600_000))));
      return row.n;
    };
    if (await count(target, 12)) return "already" as const;
    if ((await count(network, 24)) >= 20) return "too_many" as const;
    await tx.insert(rateHits).values([{ bucket: target }, { bucket: network }]);
    if (Math.random() < 0.02) await tx.delete(rateHits).where(lt(rateHits.at, new Date(now - 86_400_000)));
    const [row] = await tx.insert(candles)
      .values({ martyrId, name, message, status: pending ? "pending" : "approved", ipHash })
      .returning({ id: candles.id });
    return row;
  });
  if (typeof result === "string") return { ok: false, reason: result };
  const row = result;
  jar.set("athar_candle", visitor, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 86400,
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false",
  });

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
