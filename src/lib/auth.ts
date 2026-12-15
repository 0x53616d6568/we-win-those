import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isIP } from "node:net";
import { loginLimits } from "./login-limits";
import { and, eq, gt, lt } from "drizzle-orm";
import { db } from "@/db";
import { adminFactors, adminChallenges, sessions, users, type User } from "@/db/schema";
import { hashIp, randomToken, sha256, verifyPassword } from "./crypto";
import { can, needsSecondFactor, type Perm } from "./perms";
import { logAudit } from "./audit";

import { matchStep, newSetup, openSecret, seal } from "./mfa";

const CHALLENGE = "athar_challenge";
const COOKIE = "athar_session";
const SESSION_HOURS = 8;
// Direct local sessions share one bucket. Only the private Caddy deployment
// overwrites the dedicated header with the actual network peer.
async function loginIpHash() {
  const ip = process.env.TRUST_CADDY === "true" ? (await headers()).get("x-athar-client-ip") : null;
  return hashIp(ip && isIP(ip) ? ip : "local");
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({ user: users, verified: sessions.mfaVerified })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, new Date()), eq(users.active, true)))
    .limit(1);
  if (rows[0] && needsSecondFactor(rows[0].user.role) && !rows[0].verified) return null;
  return rows[0]?.user ?? null;
}

/** Every admin page and every admin server action starts with this call. */
export async function requireUser(perm?: Perm): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/admin/login");
  if (perm && !can(user.role, perm)) {
    await logAudit({
      actor: user, action: "access.denied", summary: "رفض الوصول إلى وظيفة مقيّدة",
      details: { permission: perm }, ipHash: await loginIpHash(),
    });
    redirect("/admin?denied=1");
  }
  return user;
}

export type LoginResult = { ok: true } | { ok: false; reason: "invalid" | "locked" | "challenge" };

export async function login(email: string, password: string): Promise<LoginResult> {
  email = email.trim().toLowerCase();
  const ipHash = await loginIpHash();
  const user = await db.transaction(async tx => {
    const limits = await loginLimits(tx, email, ipHash);
    if (limits.locked) return "locked" as const;
    const [candidate] = await tx.select().from(users).where(eq(users.email, email)).limit(1);
    const valid = !!candidate && await verifyPassword(password, candidate.passwordHash) && candidate.active;
    await limits.record(valid);
    return valid ? candidate : null;
  });
  if (user === "locked") {
    await logAudit({ action: "login.locked", summary: `تجاوز حدّ محاولات الدخول مؤقتاً: ${email}`, ipHash });
    return { ok: false, reason: "locked" };
  }
  if (!user) {
    await logAudit({ action: "login.failed", summary: `فشل الدخول: ${email}`, ipHash });
    return { ok: false, reason: "invalid" };
  }
  if (needsSecondFactor(user.role)) {
    const token = randomToken();
    const id = sha256(token);
    const [factor] = await db.select().from(adminFactors).where(eq(adminFactors.userId, user.id));
    await db.delete(adminChallenges).where(lt(adminChallenges.expiresAt, new Date()));
    await db.insert(adminChallenges).values({
      id, userId: user.id, binding: sha256(user.passwordHash),
      setup: factor ? null : seal(JSON.stringify(newSetup()), id),
      expiresAt: new Date(Date.now() + 300000),
    });
    (await cookies()).set(CHALLENGE, token, {
      httpOnly: true, sameSite: "strict", path: "/admin", maxAge: 300,
      secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false",
    });
    return { ok: false, reason: "challenge" };
  }
  return issueSession(user, ipHash);
}

async function pending() {
  const token = (await cookies()).get(CHALLENGE)?.value;
  if (!token) return null;
  const id = sha256(token);
  const [row] = await db.select({ challenge: adminChallenges, user: users }).from(adminChallenges)
    .innerJoin(users, eq(users.id, adminChallenges.userId))
    .where(and(eq(adminChallenges.id, id), gt(adminChallenges.expiresAt, new Date())));
  if (!row || !row.user.active || !needsSecondFactor(row.user.role) ||
      row.challenge.binding !== sha256(row.user.passwordHash)) return null;
  const setup: ReturnType<typeof newSetup> | null = row.challenge.setup
    ? JSON.parse(openSecret(row.challenge.setup, id)) : null;
  return { id, user: row.user, setup };
}

export async function challengeInfo() {
  const row = await pending();
  return row && { email: row.user.email, setup: row.setup };
}

export async function verifyFactor(input: string): Promise<LoginResult> {
  const row = await pending();
  if (!row) return { ok: false, reason: "invalid" };
  const { id, user, setup } = row;
  const ipHash = await loginIpHash();
  const code = input.trim().toUpperCase();
  const result = await db.transaction(async tx => {
    const limits = await loginLimits(tx, user.email, ipHash);
    if (limits.locked) return "locked";
    const [active] = await tx.select().from(users).where(and(eq(users.id, user.id),
      eq(users.active, true), eq(users.role, user.role), eq(users.passwordHash, user.passwordHash))).for("update");
    if (!active) return "invalid";
    const [live] = await tx.select().from(adminChallenges).where(and(eq(adminChallenges.id, id),
      gt(adminChallenges.expiresAt, new Date())));
    if (!live) return "invalid";
    const where = eq(adminFactors.userId, user.id);
    const [factor] = await tx.select().from(adminFactors).where(where);
    const context = "factor:" + user.id;
    let outcome = "invalid";
    if (setup && !factor) {
      const step = matchStep(user.email, setup.secret, code);
      if (step !== null) {
        await tx.insert(adminFactors).values({ userId: user.id, secret: seal(setup.secret, context),
          recovery: setup.codes.map(sha256), lastStep: step });
        outcome = "enrolled";
      }
    } else if (!setup && factor) {
      const hash = sha256(code);
      if (factor.recovery.includes(hash)) {
        await tx.update(adminFactors).set({ recovery: factor.recovery.filter(h => h !== hash) }).where(where);
        outcome = "recovered";
      } else {
        const step = matchStep(user.email, openSecret(factor.secret, context), code);
        if (step !== null && step > factor.lastStep) {
          await tx.update(adminFactors).set({ lastStep: step }).where(where);
          outcome = "verified";
        }
      }
    }
    if (outcome === "invalid") {
      await limits.record(false);
    } else {
      await tx.delete(adminChallenges).where(eq(adminChallenges.userId, user.id));
    }
    return outcome;
  });
  await logAudit({ actor: user, action: "mfa." + result, ipHash });
  if (result === "invalid" || result === "locked") return { ok: false, reason: result };
  (await cookies()).set(CHALLENGE, "", { path: "/admin", maxAge: 0 });
  return issueSession(user, ipHash, true);
}

async function issueSession(user: User, ipHash: string, mfaVerified = false): Promise<LoginResult> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600_000);
  await db.insert(sessions).values({ id: sha256(token), userId: user.id, mfaVerified, expiresAt });
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false",
    path: "/",
    expires: expiresAt,
  });
  await logAudit({ actor: user, action: "login.success", summary: `دخول: ${user.email}`, ipHash });
  return { ok: true };
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const user = await currentUser();
    await db.delete(sessions).where(eq(sessions.id, sha256(token)));
    if (user) await logAudit({ actor: user, action: "logout", summary: `خروج: ${user.email}` });
  }
  jar.delete(COOKIE);
  const challenge = jar.get(CHALLENGE)?.value;
  if (challenge) {
    await db.delete(adminChallenges).where(eq(adminChallenges.id, sha256(challenge)));
    jar.set(CHALLENGE, "", { path: "/admin", maxAge: 0 });
  }
}
