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
  headers: async () => new Headers({ "x-athar-client-ip": ctx.ip, "x-forwarded-for": `${ctx.ip}, 10.0.0.1` }),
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
  const { login, challengeInfo, verifyFactor, logout, currentUser, requireUser, clientIp } = await import("@/lib/auth");
  const { hashPassword, sha256 } = await import("@/lib/crypto");
  const { db, pool } = await import("@/db");
  const { adminChallenges, users, sessions, loginAttempts, auditLog } = await import("@/db/schema");
  const { and, desc, eq, like } = await import("drizzle-orm");

  const { securityOverview } = await import("@/lib/security-center");
  it.each(["reviewer", "editor"] as const)("denies the security center to %s", async role => {
    await signIn((await makeUser("center-" + role, role)).email);
    await expect(securityOverview()).rejects.toThrow("REDIRECT:/admin?denied=1");
  });

  it("limits the timeline but counts all admin alerts in each window", async () => {
    await expect(securityOverview()).rejects.toThrow("REDIRECT:/admin/login");
    const admin = await makeUser("security", "admin");
    await login(admin.email, PW);
    await expect(securityOverview()).rejects.toThrow("REDIRECT:/admin/login");
    const info = (await challengeInfo())!;
    const { authenticator } = await import("@/lib/mfa");
    await verifyFactor(authenticator(admin.email, info.setup!.secret).generate());
    const { logAudit } = await import("@/lib/audit");
    vi.stubEnv("SECURITY_MAIL_DELIVERY", "mailpit");
    const prior = await securityOverview("1h");
    await Promise.all([
      logAudit({ action: "av.infected" }), logAudit({ action: "av.infected" }),
      logAudit({ action: "av.scanner_unavailable" }), logAudit({ action: "av.scanner_unavailable" }),
    ]);
    const baseline = await securityOverview("1h");
    expect(baseline.infected).toBe(prior.infected + 2);
    expect(baseline.unavailable).toBe(prior.unavailable + 2);
    expect(baseline.alerts).toBe(prior.alerts + 2);
    expect(baseline.rows.map(r => r.kind)).toEqual(expect.arrayContaining([
      "security.infected", "security.scanner_unavailable",
    ]));
    expect(baseline.rows.filter(r => r.kind === "security.infected").at(0)?.status).toBe("security_queued");
    const day = await securityOverview("unknown");
    expect(day.hours).toBe(24);
    const week = await securityOverview("7d");
    const { notifications } = await import("@/db/schema");
    const alert = { kind: "security.ip", role: "admin", message: mail("private") };
    try {
      await db.insert(notifications).values([
        ...Array.from({ length: 33 }, () => alert),
        { ...alert, role: "reviewer" },
        { ...alert, createdAt: new Date(Date.now() - 48 * 3600000) },
      ]);
      const current = await securityOverview("1h");
      expect(current.alerts).toBe(baseline.alerts + 33);
      expect(current.rows).toHaveLength(30);
      expect(JSON.stringify(current.rows)).not.toContain(alert.message);
      expect((await securityOverview()).alerts).toBe(day.alerts + 33);
      expect((await securityOverview("7d")).alerts).toBe(week.alerts + 34);
    } finally {
      await db.delete(notifications).where(eq(notifications.message, alert.message));
    }
  });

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

  /** Password, then the second factor on a first sign-in when the role needs one. */
  async function signIn(email: string) {
    const res = await login(email, PW);
    if (res.ok) return;
    expect(res.reason).toBe("challenge");
    expect(await currentUser()).toBeNull();
    const info = (await challengeInfo())!;
    const { authenticator } = await import("@/lib/mfa");
    expect((await verifyFactor(authenticator(email, info.setup!.secret).generate())).ok).toBe(true);
  }

  beforeAll(async () => {
    await makeUser("admin", "admin");
    await makeUser("reviewer", "reviewer");
    await makeUser("editor", "editor");
    await makeUser("inactive", "admin", false);
    await makeUser("locked", "reviewer");
  });
  afterEach(() => {
    ctx.jar.clear();
    ctx.ip = "203.0.113.7";
    vi.unstubAllEnvs();
  });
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
    expect(res).toEqual({ ok: false, reason: "challenge" });
    expect(await currentUser()).toBeNull();
    const info = (await challengeInfo())!;
    const { authenticator } = await import("@/lib/mfa");
    const token = authenticator(info.email, info.setup!.secret).generate();
    expect((await verifyFactor("invalid")).ok).toBe(false);
    expect((await verifyFactor(token)).ok).toBe(true);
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
    await login(mail("reviewer"), PW);
    const token = ctx.jar.get("athar_session")!.value;
    await db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(sessions.id, sha256(token)));
    expect(await currentUser()).toBeNull();
  });

  it("refuses a deactivated account even with the right password", async () => {
    expect(await login(mail("inactive"), PW)).toEqual({ ok: false, reason: "invalid" });
    expect(ctx.jar.size).toBe(0);
  });

  it("drops the session of an account deactivated after sign-in", async () => {
    const u = await makeUser("leaver", "reviewer");
    await login(u.email, PW);
    expect((await currentUser())?.id).toBe(u.id);
    await db.update(users).set({ active: false }).where(eq(users.id, u.id));
    expect(await currentUser()).toBeNull();
  });

  it("locks the account after 5 failures: the 6th attempt is refused even with the right password", async () => {
    const email = mail("locked");
    const { notifications } = await import("@/db/schema");
    const alerts = () => db.select().from(notifications).where(eq(notifications.kind, "security.account"));
    const before = (await alerts()).length;
    for (let i = 0; i < 5; i++) expect(await login(email, `bad-${i}`)).toEqual({ ok: false, reason: "invalid" });
    expect(await login(email, PW)).toEqual({ ok: false, reason: "locked" });
    expect(ctx.jar.size).toBe(0);
    expect(await alerts()).toHaveLength(before + 1);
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
    await signIn(mail("editor"));
    expect((await requireUser("family.accounts")).role).toBe("editor");
    expect((await requireUser("records.write")).role).toBe("editor");
    for (const perm of ["review", "users.manage", "audit.read", "import"] as const) {
      await expect(requireUser(perm)).rejects.toThrow("REDIRECT:/admin?denied=1");
    }
  });

  it("requireUser: the administrator passes every check", async () => {
    const admin = await makeUser("second", "admin");
    await login(admin.email, PW);
    const info = (await challengeInfo())!;
    const { authenticator } = await import("@/lib/mfa");
    const otp = authenticator(admin.email, info.setup!.secret);
    const token = otp.generate();
    expect((await verifyFactor(token)).ok).toBe(true);
    await logout();
    await login(admin.email, PW);
    expect((await challengeInfo())?.setup).toBeNull();
    expect((await verifyFactor(token)).ok).toBe(false);
    expect(await currentUser()).toBeNull();
    const recovery = info.setup!.codes[0];
    expect((await verifyFactor(recovery)).ok).toBe(true);
    await logout();
    await login(admin.email, PW);
    expect((await verifyFactor(recovery)).ok).toBe(false);
    expect((await verifyFactor(otp.generate({ timestamp: Date.now() + 30000 }))).ok).toBe(true);
    for (const perm of ["records.write", "review", "users.manage", "audit.read", "import", "stats.read"] as const) {
      expect((await requireUser(perm)).role).toBe("admin");
    }
  });

  it("isolates access denials by account, ignores expired hits and suppresses duplicate alerts", async () => {
    const { notifications, rateHits } = await import("@/db/schema");
    const { sha256 } = await import("@/lib/crypto");
    const alerts = () => db.select().from(notifications).where(eq(notifications.kind, "security.access"));
    const start = (await alerts()).length;
    vi.stubEnv("SECURITY_MAIL_DELIVERY", "gmail");
    const user = await makeUser("restricted", "reviewer");
    const other = await makeUser("another", "editor");
    const key = "security.access:" + sha256(String(user.id));
    const expired = new Date(Date.now() - 16 * 60_000);
    const denied = () => expect(requireUser("audit.read")).rejects.toThrow("REDIRECT:/admin?denied=1");
    await signIn(other.email);
    await denied();
    await logout();
    await login(user.email, PW);
    await db.insert(rateHits).values({ bucket: key, at: expired });
    await denied();
    await denied();
    expect(await alerts()).toHaveLength(start);
    await Promise.all([denied(), denied()]);
    const rows = await alerts();
    expect(rows).toHaveLength(start + 1);
    expect(rows.at(-1)).toMatchObject({ role: "admin", link: "/admin/security", mailStatus: "security_gmail_queued" });
    expect((await lastAudit("access.denied")).details).toEqual({ permission: "audit.read" });
    await db.update(rateHits).set({ at: expired }).where(like(rateHits.bucket, key + "%"));
    await denied();
    await denied();
    await denied();
    expect(await alerts()).toHaveLength(start + 2);
  });

  it("logout cancels pending admin verification on the server and in the browser", async () => {
    const u = await makeUser("cancelled", "admin");
    expect(await login(u.email, PW)).toEqual({ ok: false, reason: "challenge" });
    const pending = ctx.jar.get("athar_challenge")!;
    expect(await challengeInfo()).not.toBeNull();
    await logout();
    expect(ctx.jar.get("athar_challenge")).toMatchObject({
      value: "", options: { path: "/admin", maxAge: 0 },
    });
    ctx.jar.set("athar_challenge", pending);
    expect(await challengeInfo()).toBeNull();
    expect(await currentUser()).toBeNull();
  });

  it("expires pending setup and limits incorrect second factors", async () => {
    const { notifications } = await import("@/db/schema");
    const alerts = () => db.select().from(notifications).where(eq(notifications.kind, "security.mfa"));
    const before = (await alerts()).length;
    const u = await makeUser("expired", "admin");
    await login(u.email, PW);
    await db.update(adminChallenges).set({ expiresAt: new Date(0) }).where(eq(adminChallenges.userId, u.id));
    expect(await challengeInfo()).toBeNull();
    expect((await verifyFactor("123456")).ok).toBe(false);
    await login(u.email, PW);
    const info = (await challengeInfo())!;
    const { authenticator } = await import("@/lib/mfa");
    for (let i = 0; i < 5; i++) {
      expect(await verifyFactor("wrong")).toEqual({ ok: false, reason: "invalid" });
      expect(await alerts()).toHaveLength(before + Number(i >= 2));
    }
    expect(await verifyFactor(authenticator(u.email, info.setup!.secret).generate()))
      .toEqual({ ok: false, reason: "locked" });
    expect(await currentUser()).toBeNull();
  });

  it("stops an editor session that never passed the second factor", async () => {
    const u = await makeUser("old-session", "reviewer");
    await login(u.email, PW);
    expect((await currentUser())?.id).toBe(u.id);
    await db.update(users).set({ role: "editor" }).where(eq(users.id, u.id));
    expect(await currentUser()).toBeNull();
  });

  it("a role change takes effect on the very next request", async () => {
    const u = await makeUser("promoted", "reviewer");
    await login(u.email, PW);
    await expect(requireUser("users.manage")).rejects.toThrow("denied");
    await db.update(users).set({ role: "admin" }).where(eq(users.id, u.id));
    await expect(requireUser("users.manage")).rejects.toThrow("REDIRECT:/admin/login");
  });

  it("counts concurrent password and MFA failures together and alerts once per source", async () => {
    vi.stubEnv("TRUST_CADDY", "true");
    vi.stubEnv("MAILPIT_ENABLED", "true");
    const { hashIp } = await import("@/lib/crypto");
    const { notifications } = await import("@/db/schema");
    ctx.ip = "192.0.2.101";
    const source = hashIp(ctx.ip);
    const admin = await makeUser("ip-limit", "admin");
    await login(admin.email, PW);
    await db.insert(loginAttempts).values(Array.from({ length: 18 }, (_, i) => ({
      ipHash: source, email: mail("fixture" + i), success: false,
    })));
    expect(await verifyFactor("invalid")).toEqual({ ok: false, reason: "invalid" });
    const results = await Promise.all(["one", "two"].map(name => login(mail(name), "invalid")));
    expect(results).toContainEqual({ ok: false, reason: "invalid" });
    expect(results).toContainEqual({ ok: false, reason: "locked" });
    expect(await verifyFactor("invalid")).toEqual({ ok: false, reason: "locked" });
    expect(await login(mail("editor"), PW)).toEqual({ ok: false, reason: "locked" });
    expect(ctx.jar.has("athar_session")).toBe(false);
    const alerts = await db.select().from(notifications).where(eq(notifications.kind, "security.ip"));
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ role: "admin", mailStatus: "queued", link: "/admin/audit", recipient: "" });
    expect(alerts[0].message).not.toContain(ctx.ip);
    expect(alerts[0].message).not.toContain(admin.email);
    ctx.ip = "192.0.2.102";
    expect((await login(mail("reviewer"), PW)).ok).toBe(true);
    await logout();
    ctx.ip = "192.0.2.101";
    await db.update(loginAttempts).set({ at: new Date(Date.now() - 16 * 60000) }).where(eq(loginAttempts.ipHash, source));
    expect((await login(mail("reviewer"), PW)).ok).toBe(true);
  });

  it("ignores forwarding headers without a trusted proxy", async () => {
    vi.stubEnv("TRUST_CADDY", "false");
    const { hashIp } = await import("@/lib/crypto");
    await login(mail("local"), "invalid");
    expect((await lastAudit("login.failed")).ipHash).toBe(hashIp("local"));
  });

  it("the logout form redirects and removes the session on the server and the cookie", async () => {
    const { logoutAction } = await import("@/app/admin/actions/auth");
    await login(mail("reviewer"), PW);
    const token = ctx.jar.get("athar_session")!.value;
    const form = new FormData();
    await expect(logoutAction(form)).rejects.toThrow("Invalid logout form");
    expect(ctx.jar.get("athar_session")?.value).toBe(token);
    form.set("intent", "logout");
    await expect(logoutAction(form)).rejects.toThrow("REDIRECT:/admin/login");
    expect(ctx.jar.has("athar_session")).toBe(false);
    expect((await db.select().from(sessions).where(eq(sessions.id, sha256(token)))).length).toBe(0);
    // replaying the old cookie no longer works
    ctx.jar.set("athar_session", { value: token });
    expect(await currentUser()).toBeNull();
    expect((await lastAudit("logout")).actorEmail).toBe(mail("reviewer"));
  });
});
