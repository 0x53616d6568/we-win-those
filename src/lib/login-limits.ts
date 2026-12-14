import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import type { db } from "@/db";
import { loginAttempts, notifications, rateHits } from "@/db/schema";
import { securityQueue } from "./mail";
import { sha256 } from "./crypto";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const WINDOW = 15 * 60_000;
const ACCOUNT_LIMIT = 5;
const IP_LIMIT = 20;

// Always lock in the same order. The check, attempt and any alerts commit together.
export async function loginLimits(tx: Tx, email: string, ipHash: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(11, hashtext(${ipHash}))`);
  await tx.execute(sql`select pg_advisory_xact_lock(12, hashtext(${email}))`);
  const since = new Date(Date.now() - WINDOW);
  async function count(condition: ReturnType<typeof eq>) {
    const [row] = await tx.select({ n: sql<number>`count(*)::int` }).from(loginAttempts)
      .where(and(condition, eq(loginAttempts.success, false), gt(loginAttempts.at, since)));
    return row.n;
  }
  const byIp = await count(eq(loginAttempts.ipHash, ipHash));
  const byAccount = await count(eq(loginAttempts.email, email));

  async function alert(scope: "ip" | "account") {
    const bucket = "security:" + scope + ":" + (scope === "ip" ? ipHash : sha256(email));
    const [recent] = await tx.select({ id: rateHits.id }).from(rateHits)
      .where(and(eq(rateHits.bucket, bucket), gt(rateHits.at, since))).limit(1);
    if (recent) return;
    await tx.insert(rateHits).values({ bucket });
    const message = scope === "ip"
      ? "تنبيه أمني: 20 محاولة دخول فاشلة من نفس المصدر خلال 15 دقيقة. راجع سجل التدقيق."
      : "تنبيه أمني: 5 محاولات دخول فاشلة لحساب واحد خلال 15 دقيقة. راجع سجل التدقيق.";
    await tx.insert(notifications).values({
      role: "admin", kind: "security." + scope, message, link: "/admin/audit",
      mailStatus: securityQueue(),
    });
  }

  return {
    locked: byIp >= IP_LIMIT || byAccount >= ACCOUNT_LIMIT,
    async record(success: boolean) {
      await tx.insert(loginAttempts).values({ email, ipHash, success, at: new Date() });
      if (success) return;
      if (byAccount + 1 === ACCOUNT_LIMIT) await alert("account");
      if (byIp + 1 === IP_LIMIT) await alert("ip");
    },
  };
}
