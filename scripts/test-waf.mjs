// Offline traffic between two disposable containers. No app secrets or live records.
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";

const docker = (...args) => execFileSync("docker", args, { encoding: "utf8" }).trim();
const image = process.env.WAF_TEST_CADDY_IMAGE || "athar-caddy:waf";
for (const mode of ["DetectionOnly", "On"]) await check(mode);

async function check(mode) {
  const name = "athar-waf-test-" + randomUUID();
  const dir = mkdtempSync(join(tmpdir(), "athar-waf-"));
  const config = join(dir, "Caddyfile");
  const containers = [];
  const start = (...args) => containers.push(docker("run", "-d", ...args));
  const privateMarker = "athar-private-" + randomUUID();
  const backend = `
  require("node:http").createServer(async (r,s)=>{
    try {
      let bytes=0;
      for await (const b of r) bytes+=b.length;
      s.end(JSON.stringify({bytes,ip:r.headers["x-athar-client-ip"]}));
    } catch { s.destroy() }
  }).listen(3000)`;
  try {
    const original = readFileSync("Caddyfile", "utf8");
    docker("run", "--rm", "--entrypoint", "caddy", "-v",
      join(process.cwd(), "Caddyfile") + ":/etc/caddy/Caddyfile:ro", image,
      "validate", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile");
    // A deterministic harmless rule only in the test copy, plus smaller body
    // limits so that both branches can be checked without large fixtures.
    assert.ok(original.includes("SecRuleEngine {$ATHAR_WAF_MODE:DetectionOnly}"));
    assert.match(original, /read_header 20s/);
    writeFileSync(config, original.replace("25MB", "2MB").replace("200MB", "4MB")
      .replace("read_header 20s", "read_header 2s")
      .replace("Include @crs-setup.conf.example", [
        'SecRule REQUEST_HEADERS:X-Athar-Test "@streq yes" "id:10009,phase:1,deny,log,msg:\'Athar test\'"',
        "Include @crs-setup.conf.example",
      ].join("\n")));
    start("--name", name, "-p", "127.0.0.1::8080", "--entrypoint", "node",
      process.env.WAF_TEST_NODE_IMAGE || "node:22-alpine", "-e", backend);
    start("--network", "container:" + name, "-e", "SITE_DOMAIN=http://:8080", "-e", "ATHAR_WAF_MODE=" + mode,
      "-e", "ATHAR_UPSTREAM=127.0.0.1:3000", "-v", config + ":/etc/caddy/Caddyfile:ro", image);
    const base = "http://localhost:" + docker("port", name, "8080/tcp").split(":").at(-1);
    const request = (path, init, timeoutMs = 12000) => fetch(base + path, { signal: AbortSignal.timeout(timeoutMs), ...init });
    let ready = false;
    for (let i = 0; i < 50; i++) {
      if (docker("inspect", "-f", "{{.State.Running}}", containers[1]) !== "true") break;
      if (await request("/api/health").then(r => r.ok, () => false)) { ready = true; break; }
      await wait(350);
    }
    assert.ok(ready, "WAF did not start");
    function expectStatus(response, expected, step) {
      if (response.status !== expected) {
        const logs = docker("logs", containers[1]);
        const ids = logs.match(/rule_id=[0-9]+/g) ?? [];
        assert.fail(step + " failed HTTP " + response.status + " " + ids.slice(-8).join(", "));
      }
    }
    const home = await request("/ar?demo=" + privateMarker, {
      headers: { "X-Athar-Test": "yes", "X-Athar-Client-IP": "not-a-peer", Cookie: "demo=" + privateMarker },
    });
    assert.equal(home.status, mode === "On" ? 403 : 200);
    const asset = await request("/_next/static/chunks/%5Bturbopack%5D_browser_dev_hmr-client_hmr-client_ts_0e27i7-3y4qvy._.js",
      { headers: { "X-Athar-Client-IP": "not-a-peer" } });
    assert.equal(asset.status, 200);
    const { ip } = await asset.json();
    assert.ok(ip && ip !== "not-a-peer");
    for (const body of [JSON.stringify({ text: "ذاكرة تونس — témoignage" }), "text=" + "a".repeat(1200000)]) {
      // The 1.2 MB form exercises partial inspection and can exceed 12 s on Docker Desktop.
      const largeForm = body.length > 1048576;
      const started = performance.now();
      const r = await request("/demo", { method: "POST", body,
        headers: { "Content-Type": body.startsWith("{") ? "application/json" : "application/x-www-form-urlencoded" } },
        largeForm ? 45000 : undefined);
      expectStatus(r, 200, "body " + body.length);
      assert.equal((await r.json()).bytes, Buffer.byteLength(body));
      if (largeForm) {
        const ms = Math.round(performance.now() - started);
        console.log(`WAF ${mode}: 1.2 MB form took ${ms} ms`);
        if (ms > 12000) console.warn("Slow form inspection exceeded 12 seconds");
      }
    }
    // The test header deadline expires while a legitimate body is still arriving.
    async function* slowForm() {
      yield "text=";
      await wait(2500);
      yield "demo";
    }
    const delayed = await request("/demo", {
      method: "POST", duplex: "half", body: slowForm(),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    expectStatus(delayed, 200, "slow form");
    assert.equal((await delayed.json()).bytes, 9);
    const plain = await request("/demo", { method: "POST", body: "plain text fixture" });
    expectStatus(plain, mode === "On" ? 403 : 200, "CRS content-type policy");
    const data = new FormData();
    data.set("file", new Blob([new Uint8Array(2200000)]), "demo.bin");
    const upload = await request("/api/testimonies", { method: "POST", body: data });
    expectStatus(upload, 200, "multipart");
    assert.ok((await upload.json()).bytes > 2200000);
    const large = await request("/other", { method: "POST", body: data });
    expectStatus(large, 413, "limit");
    const result = spawnSync("docker", ["logs", containers[1]], { encoding: "utf8" });
    assert.equal(result.status, 0);
    const logs = result.stdout + result.stderr;
    assert.ok(logs.includes("rule_id=10009"), "Missing test rule event");
    assert.ok(!logs.includes(privateMarker), "Sensitive test value appeared in logs");
    console.log("WAF passed:", mode, "slow form, redaction, trusted peer, Arabic JSON, body integrity and limits");
  } finally {
    for (const id of containers.reverse()) docker("rm", "-f", id);
    rmSync(dir, { recursive: true, force: true });
  }
}
