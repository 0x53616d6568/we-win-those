import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, describe, expect, it, vi } from "vitest";

// the module reads UPLOAD_DIR when it is first imported
const dir = mkdtempSync(path.join(tmpdir(), "athar-uploads-"));
process.env.UPLOAD_DIR = dir;
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn(async () => {}) }));
const { logAudit } = await import("@/lib/audit");
vi.mock("@/lib/clamav", () => ({ scanUpload: vi.fn(async () => "clean") }));
const { scanUpload } = await import("@/lib/clamav");
const { saveUpload, resolveUpload, UploadError, UPLOAD_DIR, LIMITS, videoLimitBytes } = await import("@/lib/uploads");

afterAll(() => rmSync(dir, { recursive: true, force: true }));

const file = (bytes: Buffer | string, name: string, type: string) => new File([bytes as BlobPart], name, { type });
const codeOf = async (p: Promise<unknown>) => {
  try { await p; return "accepted"; } catch (e) { return e instanceof UploadError ? e.code : `unexpected: ${e}`; }
};

describe("video size configuration", () => {
  it("uses the default when omitted and respects smaller limits", () => {
    expect(videoLimitBytes()).toBe(150 * 1024 * 1024);
    expect(videoLimitBytes("2.5")).toBe(2621440);
  });

  it.each(["", "0", "-1", "invalid", "Infinity", "201"])("refuses invalid limit %s", limit => {
    expect(() => videoLimitBytes(limit)).toThrow("MAX_VIDEO_MB");
  });
});

describe("upload validation", () => {
  it.each(["infected", "scanner_unavailable"] as const)("blocks %s before image decoding", async verdict => {
    const bytes = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010802", "hex");
    const before = readdirSync(dir, { recursive: true });
    vi.mocked(scanUpload).mockResolvedValueOnce(verdict);
    expect(await codeOf(saveUpload(file(bytes, "x.png", "image/png"), { allow: ["image"], prefix: "t" }))).toBe(verdict);
    expect(scanUpload).toHaveBeenCalledWith(bytes);
    expect(readdirSync(dir, { recursive: true })).toEqual(before);
    expect(logAudit).toHaveBeenLastCalledWith({ action: "av." + verdict, summary: expect.any(String) });
  });

  it("still refuses a file when the incident cannot be recorded", async () => {
    const bytes = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010802", "hex");
    vi.mocked(scanUpload).mockResolvedValueOnce("scanner_unavailable");
    vi.mocked(logAudit).mockRejectedValueOnce(new Error("private failure"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await codeOf(saveUpload(file(bytes, "private.png", "image/png"), { allow: ["image"], prefix: "t" })))
        .toBe("scanner_unavailable");
      expect(error).toHaveBeenCalledWith("Unable to record antivirus incident", "scanner_unavailable");
    } finally {
      error.mockRestore();
    }
  });

  it("uses the temporary directory of this test run", () => {
    expect(UPLOAD_DIR).toBe(path.resolve(dir));
  });

  it("rejects a script renamed .jpg even when the browser says image/jpeg", async () => {
    const f = file("#!/bin/sh\necho pwned\n", "photo.jpg", "image/jpeg");
    expect(await codeOf(saveUpload(f, { allow: ["image"], prefix: "t" }))).toBe("type");
  });

  it("rejects HTML and SVG presented as images", async () => {
    const html = file("<html><script>alert(1)</script></html>", "x.png", "image/png");
    const svg = file('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', "x.webp", "image/webp");
    expect(await codeOf(saveUpload(html, { allow: ["image"], prefix: "t" }))).toBe("type");
    expect(await codeOf(saveUpload(svg, { allow: ["image"], prefix: "t" }))).toBe("type");
  });

  it("rejects a Windows executable whatever its name", async () => {
    const exe = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(200)]);
    expect(await codeOf(saveUpload(file(exe, "doc.pdf", "application/pdf"), { allow: ["image", "pdf", "audio", "video"], prefix: "t" }))).toBe("type");
  });

  it("rejects a real file of a type the form does not accept", async () => {
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");
    expect(await codeOf(saveUpload(file(pdf, "scan.jpg", "image/jpeg"), { allow: ["image"], prefix: "t" }))).toBe("type");
  });

  it("rejects an empty file", async () => {
    expect(await codeOf(saveUpload(file("", "a.jpg", "image/jpeg"), { allow: ["image"], prefix: "t" }))).toBe("empty");
  });

  it("rejects a file over the size limit", async () => {
    const big = file(Buffer.alloc(LIMITS.image + 1), "big.jpg", "image/jpeg");
    expect(await codeOf(saveUpload(big, { allow: ["image"], prefix: "t" }))).toBe("too_large");
  });

  it("rejects a corrupt image that only has a valid header", async () => {
    const png = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#888" } }).png().toBuffer();
    const cut = file(png.subarray(0, 40), "cut.png", "image/png");
    expect(await codeOf(saveUpload(cut, { allow: ["image"], prefix: "t" }))).toBe("corrupt");
  });

  it("accepts a real image, re-encodes it to WebP under a random name and drops its metadata", async () => {
    const jpeg = await sharp({ create: { width: 64, height: 48, channels: 3, background: "#b0a090" } })
      .withExif({ IFD0: { Copyright: "SECRET-EXIF-OWNER", ImageDescription: "home address" } })
      .jpeg()
      .toBuffer();
    expect(jpeg.includes("SECRET-EXIF-OWNER")).toBe(true); // the source really carries metadata

    const saved = await saveUpload(file(jpeg, "صورة العائلة ../../etc/passwd.jpg", "image/jpeg"), { allow: ["image"], prefix: "t" });
    expect(saved.kind).toBe("image");
    expect(saved.mime).toBe("image/webp");
    expect(saved.path).toMatch(/^t\/\d{4}\/\d{2}\/[\w-]{20,}\.webp$/);
    expect(saved.path).not.toContain("passwd");

    const abs = resolveUpload(saved.path)!;
    const stored = readFileSync(abs);
    expect(stored.includes("SECRET-EXIF-OWNER")).toBe(false);
    const meta = await sharp(stored).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    expect([meta.width, meta.height]).toEqual([64, 48]);
  });

  it("gives two uploads of the same file two different names", async () => {
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#fff" } }).png().toBuffer();
    const a = await saveUpload(file(png, "a.png", "image/png"), { allow: ["image"], prefix: "m" });
    const b = await saveUpload(file(png, "a.png", "image/png"), { allow: ["image"], prefix: "m" });
    expect(a.path).not.toBe(b.path);
    expect(a.path.startsWith("m/")).toBe(true);
  });

  it("downsizes very large images", async () => {
    const big = await sharp({ create: { width: 3200, height: 1600, channels: 3, background: "#456" } }).jpeg().toBuffer();
    const saved = await saveUpload(file(big, "big.jpg", "image/jpeg"), { allow: ["image"], prefix: "mo" });
    const meta = await sharp(readFileSync(resolveUpload(saved.path)!)).metadata();
    expect(meta.width).toBe(2000);
    expect(meta.height).toBe(1000);
  });

  it("accepts a PDF only where PDFs are allowed, and stores it unchanged", async () => {
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");
    const saved = await saveUpload(file(pdf, "acte.pdf", "application/pdf"), { allow: ["image", "pdf"], prefix: "t" });
    expect(saved.kind).toBe("pdf");
    expect(saved.mime).toBe("application/pdf");
    expect(readFileSync(resolveUpload(saved.path)!).equals(pdf)).toBe(true);
  });
});

describe("resolveUpload", () => {
  it("resolves a stored path inside the uploads directory", () => {
    expect(resolveUpload("t/2026/01/abcDEF-123_x.webp")).toBe(path.join(path.resolve(dir), "t/2026/01/abcDEF-123_x.webp"));
  });

  it.each([
    "../etc/passwd", "t/../../etc/passwd", "t/2026/../../../etc/passwd", "/etc/passwd", "t/..", "..",
    "", "t", "T/2026/a.webp", "abc/2026/a.webp", "t/2026/a b.webp", "t\\..\\x", "t/%2e%2e/x", "t/2026/a.webp\0.jpg",
  ])("refuses %j", (p) => {
    expect(resolveUpload(p)).toBeNull();
  });
});
