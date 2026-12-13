import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { pagePolicy } from "@/lib/csp";
import { proxy } from "@/proxy";

describe("Content Security Policy", () => {
  it("uses fresh nonces and keeps debugging permissions out of production scripts", () => {
    const { nonce, policy } = pagePolicy(false);
    expect(pagePolicy(false).nonce).not.toBe(nonce);
    const scripts = policy.split("; ").find(d => d.startsWith("script-src "))!;
    expect(scripts).toContain("'nonce-" + nonce + "'");
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain("unsafe-inline");
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).toContain("script-src-attr 'none'");
    expect(policy).toContain("base-uri 'none'");
    expect(pagePolicy(true).policy).toContain("unsafe-eval");
  });

  it.each(["/ar", "/fr/map", "/en/offline", "/admin/login", "/admin"])("protects %s", path => {
    const req = new NextRequest("https://athar.test" + path);
    const first = proxy(req);
    const policy = first.headers.get("content-security-policy");
    expect(policy).toContain("'nonce-");
    expect(proxy(req).headers.get("content-security-policy")).not.toBe(policy);
    expect(first.headers.get("cache-control")).toContain("no-store");
  });

  it("preserves language redirects and query strings", () => {
    const req = new NextRequest("https://athar.test/map?from=2011", { headers: { "accept-language": "fr" } });
    expect(proxy(req).headers.get("location")).toBe("https://athar.test/fr/map?from=2011");
  });
});
