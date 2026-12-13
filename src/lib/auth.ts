import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, loginAttempts, type User } from "@/db/schema";
import { hashIp, randomToken, sha256, verifyPassword } from "./crypto";
import { can, type Perm } from "./perms";
import { logAudit } from "./audit";

const COOKIE = "athar_session";
const SESSION_HOURS = 8;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, new Date()), eq(users.active, true)))
    .limit(1);
  return rows[0]?.user ?? null;
}

/** Every admin page and every admin server action starts with this call. */
export async function requireUser(perm?: Perm): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/admin/login");
  if (perm && !can(user.role, perm)) redirect("/admin?denied=1");
  return user;
}

export type LoginResult = { ok: true } | { ok: false; reason: "invalid" | "locked" };

export async function login(email: string, password: string): Promise<LoginResult> {
  email = email.trim().toLowerCase();
  const ipHash = hashIp(await clientIp());
  const since = new Date(Date.now() - LOCK_MINUTES * 60_000);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.email, email), eq(loginAttempts.success, false), gt(loginAttempts.at, since)));
  if (n >= MAX_FAILS) {
    await logAudit({ action: "login.locked", summary: `محاولة دخول على حساب مقفل مؤقتاً: ${email}`, ipHash });
    return { ok: false, reason: "locked" };
  }
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const ok = user ? await verifyPassword(password, user.passwordHash) : false;
  await db.insert(loginAttempts).values({ email, ipHash, success: !!(ok && user?.active) });
  if (!user || !ok || !user.active) {
    await logAudit({ action: "login.failed", summary: `فشل الدخول: ${email}`, ipHash });
    return { ok: false, reason: "invalid" };
  }
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600_000);
  await db.insert(sessions).values({ id: sha256(token), userId: user.id, expiresAt });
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
}
