import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { expect, it, describe, vi, afterEach } from "vitest";
import { decryptContact, encryptContact, notificationContext, testimonyContext } from "@/lib/contact-crypto";
import { migrateContacts } from "../scripts/encrypt-contacts";
import { dbUp } from "./helpers/db";

afterEach(() => vi.unstubAllEnvs());

const address = "family@example.test";
const context = testimonyContext("DEMO1234");
it("uses a fresh nonce and binds the value to its purpose and record", () => {
  for (const value of [address, "+216 00 000 000", "رقم تجريبي"]) {
    const sealed = encryptContact(value, context);
    expect(sealed).not.toContain(value);
    expect(sealed).not.toEqual(encryptContact(value, context));
    expect(decryptContact(sealed, context)).toEqual(value);
    expect(() => decryptContact(sealed, testimonyContext("OTHER"))).toThrow();
    expect(() => decryptContact(sealed, notificationContext("", "testimony.received"))).toThrow();
    expect(() => decryptContact(sealed.slice(0, -5) + "!!!!!", context)).toThrow();
  }
  expect(decryptContact("", context)).toBe("");
  expect(() => decryptContact(address, context)).toThrow();
});

it("fails closed on a missing, malformed or different key", () => {
  const sealed = encryptContact(address, context);
  vi.stubEnv("CONTACT_ENCRYPTION_KEY", randomBytes(32).toString("hex"));
  expect(() => decryptContact(sealed, context)).toThrow();
  for (const key of [undefined, "bad-key"]) {
    vi.stubEnv("CONTACT_ENCRYPTION_KEY", key);
    expect(() => encryptContact(address, context)).toThrow();
  }
});

describe.skipIf(!dbUp)("legacy contacts", () => {
  it("migrates both tables, validates constraints and safely repeats", async () => {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      await client.query(`
        CREATE TEMP TABLE testimonies (id serial, tracking_code text, contact text);
        CREATE TEMP TABLE notifications (id serial, kind text, link text, recipient text);
        INSERT INTO testimonies (tracking_code, contact) VALUES ('DEMO1234', 'family@example.test'), ('EMPTY', '');
        INSERT INTO notifications (link, kind, recipient) VALUES ('/fr/track', 'testimony.received', 'family@example.test');
      `);
      await client.query(readFileSync("drizzle/0004_contacts.sql", "utf8"));
      expect(await migrateContacts(client)).toBe(2);
      expect(await migrateContacts(client)).toBe(0);
      const { rows: [row] } = await client.query("SELECT contact, recipient FROM testimonies, notifications WHERE contact <> ''");
      expect(decryptContact(row.contact, context)).toBe(address);
      expect(decryptContact(row.recipient, notificationContext("/fr/track", "testimony.received"))).toBe(address);
      await expect(client.query("UPDATE testimonies SET contact = 'plaintext'")).rejects.toThrow();
      vi.stubEnv("CONTACT_ENCRYPTION_KEY", randomBytes(32).toString("hex"));
      await expect(migrateContacts(client)).rejects.toThrow();
      expect((await client.query("SELECT recipient FROM notifications")).rows[0].recipient).toBe(row.recipient);
    } finally {
      // The temp tables must not outlive the client: a pooler (Neon) keeps the
      // server session alive and would leak them into later suites.
      await client.query("DROP TABLE IF EXISTS testimonies, notifications").catch(() => {});
      await client.end();
    }
  });
});

vi.mock("@/lib/auth", () => ({ clientIp: async () => "192.0.2.44" }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

it.skipIf(!dbUp)("keeps tracking private and verifies the contact before consent withdrawal", async () => {
  const { trackTestimony, withdrawConsent } = await import("@/app/actions/testimony");
  const { pool } = await import("@/db");
  try {
    const { rows: [fixture] } = await pool.query("SELECT tracking_code FROM testimonies WHERE body = 'NOT-REVIEWED'");
    const code = fixture.tracking_code;
    const result = await trackTestimony(code);
    expect(result.ok).toBe(true);
    expect(result).not.toHaveProperty("contact");
    const form = new FormData();
    form.set("locale", "fr");
    form.set("code", code);
    form.set("contact", "incorrect");
    const prev = { done: false, error: "" } as const;
    expect((await withdrawConsent(prev, form)).done).toBe(false);
    form.set("contact", "SECRET-CONTACT-1");
    expect((await withdrawConsent(prev, form)).done).toBe(true);
  } finally {
    await pool.end();
  }
});
