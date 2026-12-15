import { afterEach, describe, expect, it, vi } from "vitest";
import { readPublicJson } from "@/lib/public-json";
import { relationLabel } from "@/lib/messages/record";

const post = (headers: Record<string, string>) =>
  readPublicJson(new Request("https://athar.example/api/candles", {
    method: "POST", body: "{}", headers: { "content-type": "application/json", "x-forwarded-host": "athar.example", ...headers },
  }));
const refused = (r: Awaited<ReturnType<typeof post>>) => r instanceof Response && r.status === 403;

describe("origin of public JSON submissions", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("follows SITE_URL when it is set", async () => {
    vi.stubEnv("SITE_URL", "https://memoire.example");
    expect(refused(await post({ origin: "https://memoire.example" }))).toBe(false);
    expect(refused(await post({ origin: "https://athar.example" }))).toBe(true);
  });

  it("accepts only the called host when SITE_URL is missing", async () => {
    vi.stubEnv("SITE_URL", "");
    expect(refused(await post({ origin: "https://athar.example" }))).toBe(false);
    for (const origin of ["https://evil.example", "null", "https://athar.example.evil.example"]) {
      expect(refused(await post({ origin })), origin).toBe(true);
    }
  });
});

describe("family link shown under a testimony", () => {
  it("is translated, and unknown values stay readable", () => {
    expect(relationLabel("الأم", "fr")).toBe("Mère");
    expect(relationLabel("الأم", "ar")).toBe("الأم");
    expect(relationLabel("عمّ", "en")).toBe("عمّ");
  });
});
