import { createServer } from "node:net";
import { once } from "node:events";
import { describe, expect, it, vi, afterEach } from "vitest";
import { scanUpload } from "@/lib/clamav";

afterEach(() => vi.unstubAllEnvs());

describe("ClamAV protocol", () => {
  it.each([
    ["stream: OK\0", "clean"],
    ["stream: Test FOUND\0", "infected"],
    ["stream: NOT OK\0", "scanner_unavailable"],
    ["INSTREAM size limit exceeded. ERROR\0", "scanner_unavailable"],
    ["stream: OK", "scanner_unavailable"],
  ])("handles %s", async (reply, verdict) => {
    const input = Buffer.alloc(131073, 97);
    const server = createServer(socket => {
      let size = 0;
      socket.on("data", data => {
        size += data.length;
        if (size === input.length + 10 + 3 * 4 + 4) socket.end(reply);
      });
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw Error("Missing test listener");
    vi.stubEnv("CLAMAV_HOST", "127.0.0.1");
    vi.stubEnv("CLAMAV_PORT", String(address.port));
    try {
      expect(await scanUpload(input)).toBe(verdict);
    } finally {
      server.close();
    }
    expect(await scanUpload(input)).toBe("scanner_unavailable");
  });
});

it.skipIf(process.env.TEST_CLAMAV !== "true")("checks the live scanner with clean data and the official EICAR test", async () => {
  expect(await scanUpload(Buffer.from("Athar local scan test"))).toBe("clean");
  const { saveUpload, resolveUpload } = await import("@/lib/uploads");
  const { default: sharp } = await import("sharp");
  const { unlink, readFile } = await import("node:fs/promises");
  const png = await sharp({ create: { width: 32, height: 32, channels: 3, background: "#655" } }).png().toBuffer();
  const saved = await saveUpload(new File([new Uint8Array(png)], "test.png"), { allow: ["image"], prefix: "t" });
  const path = resolveUpload(saved.path)!;
  try {
    expect((await sharp(await readFile(path)).metadata()).format).toBe("webp");
  } finally {
    await unlink(path);
  }
  const response = await fetch("https://secure.eicar.org/eicar.com.txt", { signal: AbortSignal.timeout(10000) });
  expect(response.ok).toBe(true);
  const sample = Buffer.from(await response.arrayBuffer());
  expect(sample.length).toBe(68);
  expect(await scanUpload(sample)).toBe("infected");
});
