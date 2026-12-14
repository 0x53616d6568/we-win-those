import { gmailSettings } from "../scripts/gmail";
import { describe, expect, it, vi, afterEach } from "vitest";
import { familyNotice, isEmail, mailContent, mailQueue, securityQueue, securitySubjects } from "@/lib/mail";

describe("Mailpit notifications", () => {
  it("accepts only a single mailbox", () => {
    expect(isEmail("family@athar.test")).toBe(true);
    for (const value of ["+216 12345678", "a@example.org,b@example.org", "a@example.org\r\nBcc: b@example.org"]) {
      expect(isEmail(value)).toBe(false);
    }
  });

  for (const [lang, label] of [["fr", "Code de suivi"], ["en", "Tracking code"], ["ar", "رمز المتابعة"]]) {
    it("keeps " + lang + " for every stage and excludes private notes", () => {
      for (const stage of ["received", "in_review", "published", "rejected"] as const) {
        const row = familyNotice(lang, stage, "ABC123", "reason test");
        const { text } = mailContent(row, "http://localhost:3210");
        expect(text).toContain(label);
        expect(text).toContain("http://localhost:3210/" + lang + "/track?code=ABC123");
        expect(text.includes("reason test")).toBe(stage === "rejected");
      }
    });
  }

  it("rejects external destinations", () => {
    expect(() => mailContent({ kind: "testimony.new", message: "", link: "//example.org" },
      "http://localhost:3210")).toThrow();
  });
});

describe("Security-only delivery", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("isolates security alerts from family and legacy queues", () => {
    vi.stubEnv("MAIL_DELIVERY", undefined);
    vi.stubEnv("MAILPIT_ENABLED", "true");
    vi.stubEnv("SECURITY_MAIL_DELIVERY", "gmail");
    expect(securityQueue()).toBe("security_gmail_queued");
    expect(mailQueue()).toBe("queued");
    vi.stubEnv("SECURITY_MAIL_DELIVERY", "mailpit");
    expect(securityQueue()).toBe("security_queued");
    vi.stubEnv("SECURITY_MAIL_DELIVERY", "off");
    expect(securityQueue()).toBe("stored");
  });
  it("gives each incident a distinct subject and keeps local links private", () => {
    const subjects = Object.keys(securitySubjects).map(kind => {
      const mail = mailContent({ kind, message: "alert", link: "/admin/security" }, "http://127.0.0.1:3212", true);
      expect(mail.text).toBe("alert");
      return mail.subject;
    });
    expect(new Set(subjects).size).toBe(6);
  });
});

describe("Gmail demo", () => {
  afterEach(() => vi.unstubAllEnvs());
  const config = {
    SMTP_USER: "example@gmail.com", SMTP_PASSWORD: "aaaa bbbb cccc dddd",
    SMTP_HOST: "smtp.gmail.com", SMTP_PORT: "587", ADMIN_ALERT_EMAIL: "alerts@athar.test",
  };
  it("requires verified TLS and the Gmail endpoint", () => {
    const { options } = gmailSettings(config);
    expect(options.requireTLS).toBe(true);
    expect(options.tls.rejectUnauthorized).toBe(true);
    expect(options.auth.pass).toHaveLength(16);
    expect(() => gmailSettings({ ...config, SMTP_HOST: "example.com" })).toThrow();
    expect(() => gmailSettings({ ...config, SMTP_PASSWORD: "" })).toThrow();
  });
  it("separates local, real and non-email notifications", () => {
    vi.stubEnv("MAIL_DELIVERY", undefined);
    vi.stubEnv("MAILPIT_ENABLED", "true");
    expect(mailQueue()).toBe("queued");
    vi.stubEnv("MAIL_DELIVERY", "gmail");
    expect(mailQueue()).toBe("gmail_queued");
    expect(mailQueue(false)).toBe("stored");
  });
  it("retains the tracking code and excludes local links from external messages", () => {
    const row = familyNotice("fr", "received", "TRACK123");
    const content = mailContent(row, "http://127.0.0.1:3210", true);
    expect(content.text).toContain("TRACK123");
    expect(content.text).not.toContain("127.0.0.1");
    expect(mailContent(row, "https://athar.example", true).text).toContain("https://athar.example/fr/track");
  });
});
