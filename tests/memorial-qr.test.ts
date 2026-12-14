import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import JSZip from "jszip";
import { dbUp } from "./helpers/db";
import { GET as redirect } from "@/app/q/[code]/route";
import { GET as bulk } from "@/app/admin/(panel)/monuments/qr-all/route";
import { GET as single } from "@/app/admin/(panel)/monuments/[id]/qr/route";
import { QR_FORMATS } from "@/lib/qr";

const state = vi.hoisted(() => ({ role: null as string | null }));
vi.mock("@/lib/auth", () => ({ currentUser: async () => state.role ? { role: state.role, email: "fixture@example.invalid", id: 1 } : null }));
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }));
afterEach(() => { state.role = null; vi.unstubAllEnvs(); });

describe.skipIf(!dbUp)("memorial plaques", () => {
  it.each(["ar", "fr", "en"])("routes printed codes in %s", async language => {
    const req = new NextRequest("https://demo.test/q/TESTQR01", { headers: { "accept-language": language } });
    const res = await redirect(req, { params: Promise.resolve({ code: "TESTQR01" }) });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`https://demo.test/${language}/monuments/test-memorial?src=qr`);
  });

  it.each(["TESTQR02", "UNKNOWN"])("does not disclose missing or draft sites (%s)", async code => {
    const req = new NextRequest("https://demo.test/q/" + code);
    const res = await redirect(req, { params: Promise.resolve({ code }) });
    expect(res.headers.get("location")).toBe("https://demo.test/ar/monuments");
  });

  it.each([null, "reviewer"])("restricts both export routes for %s", async role => {
    state.role = role;
    const req = new Request("https://demo.test/admin/monuments/qr-all");
    const status = role ? 403 : 401;
    expect((await bulk(req)).status).toBe(status);
    expect((await single(req, { params: Promise.resolve({ id: "1" }) })).status).toBe(status);
  });

  it.each(QR_FORMATS)("exports published sites and an index in the %s archive", async format => {
    state.role = "editor";
    vi.stubEnv("SITE_URL", "https://demo.test/");
    const res = await bulk(new Request("https://demo.test/admin/monuments/qr-all?format=" + format));
    expect(res.status).toBe(200);
    const zip = await JSZip.loadAsync(await res.arrayBuffer());
    expect(Object.keys(zip.files).sort()).toEqual(["index.csv", "test-memorial." + format]);
    const index = await zip.file("index.csv")!.async("string");
    expect(index).toContain("https://demo.test/q/TESTQR01");
    expect(index).not.toContain("TESTQR02");
  });
});
