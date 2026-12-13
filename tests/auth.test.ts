import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { dbUp } from "./helpers/db";

/* Next's request scope, replaced by an in-memory cookie jar and fixed request headers. */
const ctx = vi.hoisted(() => ({
  jar: new Map<string, { value: string; options?: Record<string, unknown> }>(),
  ip: "203.0.113.7",
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (ctx.jar.has(name) ? { name, value: ctx.jar.get(name)!.value } : undefined),
    set: (name: string, value: string, options?: Record<string, unknown>) => void ctx.jar.set(name, { value, options }),
    delete: (name: string) => void ctx.jar.delete(name),
  }),
  headers: async () => new Headers({ "x-forwarded-for": `${ctx.ip}, 10.0.0.1` }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(`REDIRECT:${url}`); },
}));

describe("passwords", async () => {
  const { hashPassword, verifyPassword, hashIp, randomCode, randomToken } = await import("@/lib/crypto");

  it("verifies the right password and rejects a wrong one", async () => {
    const h = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", h)).toBe(true);
    expect(await verifyPassword("correct horse batterY", h)).toBe(false);
    expect(await verifyPassword("", h)).toBe(false);
  });

  it("never stores the password and salts every hash", async () => {
    const a = await hashPassword("same-password-1");
    const b = await hashPassword("same-password-1");
    expect(a).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(a).not.toContain("same-password-1");
    expect(a).not.toBe(b);
  });

  it("rejects malformed stored hashes instead of throwing", async () => {
    for (const bad of ["", "plain-text", "md5$aa$bb", "scrypt$$", "scrypt$zz$zz"]) {
      expect(await verifyPassword("x", bad)).toBe(false);
    }
  });

  it("hashes IP addresses with the application secret", () => {
    expect(hashIp("203.0.113.7")).toMatch(/^[0-9a-f]{32}$/);
    expect(hashIp("203.0.113.7")).toBe(hashIp("203.0.113.7"));
    expect(hashIp("203.0.113.8")).not.toBe(hashIp("203.0.113.7"));
  });

  it("generates unambiguous codes and long random tokens", () => {
    expect(randomCode(8)).toMatch(/^[2-9A-HJ-NP-Z]{8}$/);
    expect(randomToken().length).toBeGreaterThanOrEqual(43);
    expect(randomToken()).not.toBe(randomToken());
  });
});

describe.skipIf(!dbUp)("login, sessions and permissions (database)", async () => {
  const { login, logout, currentUser, requireUser, clientIp } = await import("@/lib/auth");
  const { hashPassword, sha256 } = await import("@/lib/crypto");
  const { db, pool } = await import("@/db");
  const { users, sessions, loginAttempts, auditLog } = await import("@/db/schema");
  const { and, desc, eq, like } = await import("drizzle-orm");

  const run = `t${Date.now().toString(36)}`;
  const PW = "Test-Password-2011!";
  const mail = (name: string) => `${name}.${run}@test.invalid`;
  const made: string[] = [];

  async function makeUser(name: string, role: "admin" | "editor" | "reviewer", active = true) {
    const email = mail(name);
    made.push(email);
    const [u] = await db.insert(users).values({ email, name, role, active, passwordHash: await hashPassword(PW) }).returning();
    return u;
  }

  beforeAll(async () => {
    await makeUser("admin", "admin");
    await makeUser("reviewer", "reviewer");
    await makeUser("editor", "editor");
    await makeUser("inactive", "admin", false);
    await makeUser("locked", "editor");
  });
  afterEach(() => ctx.jar.clear());
  afterAll(async () => {
    await db.delete(loginAttempts).where(like(loginAttempts.email, `%.${run}@test.invalid`));
    await db.delete(users).where(like(users.email, `%.${run}@test.invalid`)); // sessions cascade
    await pool.end();
  });

  const lastAudit = async (action: string) =>
    (await db.select().from(auditLog).where(eq(auditLog.action, action)).orderBy(desc(auditLog.id)).limit(1))[0];

  it("takes the client address from the first forwarded hop", async () => {
    expect(await clientIp()).toBe("203.0.113.7");
  });

  it("refuses a wrong password, sets no cookie and writes it to the audit journal", async () => {
    const res = await login(mail("admin"), "wrong-password");
    expect(res).toEqual({ ok: false, reason: "invalid" });
    expect(ctx.jar.size).toBe(0);
    const a = await lastAudit("login.failed");
    expect(a.summary).toContain(mail("admin"));
    expect(a.ipHash).toMatch(/^[0-9a-f]{32}$/);
    expect(a.ipHash).not.toContain("203.0.113.7");
  });

  it("gives the same answer for an unknown account as for a wrong password", async () => {
    made.push(mail("nobody"));
    expect(await login(mail("nobody"), PW)).toEqual({ ok: false, reason: "invalid" });
    expect(ctx.jar.size).toBe(0);
  });

  it("signs in with the right password: session row, hardened cookie, audit entry", async () => {
    const res = await login(`  ${mail("admin").toUpperCase()} `, PW); // e-mail is trimmed and case-insensitive
    expect(res).toEqual({ ok: true });
    const cookie = ctx.jar.get("athar_session")!;
    expect(cookie.value.length).toBeGreaterThanOrEqual(43);
    expect(cookie.options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect((cookie.options!.expires as Date).getTime()).toBeGreaterThan(Date.now() + 7 * 3600_000);

    // the database holds only a hash of the token, never the token itself
    const [row] = await db.select().from(sessions).where(eq(sessions.id, sha256(cookie.value)));
    expect(row).toBeDefined();
    expect((await db.select().from(sessions).where(eq(sessions.id, cookie.value))).length).toBe(0);

    const me = await currentUser();
    expect(me?.email).toBe(mail("admin"));
    expect(me?.lastLoginAt).toBeInstanceOf(Date);
    expect((await lastAudit("login.success")).actorEmail).toBe(mail("admin"));
  });

  it("has no current user without a cookie or with a forged one", async () => {
    expect(await currentUser()).toBeNull();
    ctx.jar.set("athar_session", { value: "forged-token-value" });
    expect(await currentUser()).toBeNull();
  });

  it("ignores an expired session", async () => {
    await login(mail("editor"), PW);
    const token = ctx.jar.get("athar_session")!.value;
    await db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(sessions.id, sha256(token)));
    expect(await currentUser()).toBeNull();
  });

  it("refuses a deactivated account even with the right password", async () => {
    expect(await login(mail("inactive"), PW)).toEqual({ ok: false, reason: "invalid" });
    expect(ctx.jar.size).toBe(0);
  });

  it("drops the session of an account deactivated after sign-in", async () => {
    const u = await makeUser("leaver", "editor");
    await login(u.email, PW);
    expect((await currentUser())?.id).toBe(u.id);
    await db.update(users).set({ active: false }).where(eq(users.id, u.id));
    expect(await currentUser()).toBeNull();
  });

  it("locks the account after 5 failures: the 6th attempt is refused even with the right password", async () => {
    const email = mail("locked");
    for (let i = 0; i < 5; i++) expect(await login(email, `bad-${i}`)).toEqual({ ok: false, reason: "invalid" });
    expect(await login(email, PW)).toEqual({ ok: false, reason: "locked" });
    expect(ctx.jar.size).toBe(0);
    expect((await lastAudit("login.locked")).summary).toContain(email);

    // once the failures are older than the lock window, the account opens again
    await db.update(loginAttempts).set({ at: new Date(Date.now() - 16 * 60_000) })
      .where(and(eq(loginAttempts.email, email), eq(loginAttempts.success, false)));
    expect(await login(email, PW)).toEqual({ ok: true });
  });

  it("requireUser sends a visitor without a session to the login page", async () => {
    await expect(requireUser()).rejects.toThrow("REDIRECT:/admin/login");
    await expect(requireUser("review")).rejects.toThrow("REDIRECT:/admin/login");
  });

  it("requireUser lets a role through only for its own permissions", async () => {
    await login(mail("reviewer"), PW);
    expect((await requireUser()).email).toBe(mail("reviewer"));
    expect((await requireUser("review")).role).toBe("reviewer");
    expect((await requireUser("stats.read")).role).toBe("reviewer");
    for (const perm of ["records.write", "users.manage", "audit.read", "import"] as const) {
      await expect(requireUser(perm)).rejects.toThrow("REDIRECT:/admin?denied=1");
    }
  });

  it("requireUser: the editor edits records but cannot review, manage users or read the journal", async () => {
    await login(mail("editor"), PW);
    expect((await requireUser("records.write")).role).toBe("editor");
    for (const perm of ["review", "users.manage", "audit.read", "import"] as const) {
      await expect(requireUser(perm)).rejects.toThrow("REDIRECT:/admin?denied=1");
    }
  });

  it("requireUser: the administrator passes every check", async () => {
    await login(mail("admin"), PW);
    for (const perm of ["records.write", "review", "users.manage", "audit.read", "import", "stats.read"] as const) {
      expect((await requireUser(perm)).role).toBe("admin");
    }
  });

  it("a role change takes effect on the very next request", async () => {
    const u = await makeUser("promoted", "reviewer");
    await login(u.email, PW);
    await expect(requireUser("users.manage")).rejects.toThrow("denied");
    await db.update(users).set({ role: "admin" }).where(eq(users.id, u.id));
    expect((await requireUser("users.manage")).role).toBe("admin");
  });

  it("logout removes the session on the server and the cookie", async () => {
    await login(mail("admin"), PW);
    const token = ctx.jar.get("athar_session")!.value;
    await logout();
    expect(ctx.jar.has("athar_session")).toBe(false);
    expect((await db.select().from(sessions).where(eq(sessions.id, sha256(token)))).length).toBe(0);
    // replaying the old cookie no longer works
    ctx.jar.set("athar_session", { value: token });
    expect(await currentUser()).toBeNull();
    expect((await lastAudit("logout")).actorEmail).toBe(mail("admin"));
  });
});
