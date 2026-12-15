import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/data", () => ({
  getMonument: async ({ qrCode }: { qrCode: string }) => (qrCode === "ABCD12" ? { slug: "place-test" } : null),
}));

import { GET as record } from "@/app/m/[id]/route";
import { GET as plaque } from "@/app/q/[code]/route";

// behind the reverse proxy the request carries the server's internal address
const req = (path: string) => new NextRequest(`http://localhost:3000${path}`, { headers: { "accept-language": "fr-TN,fr;q=0.9" } });

describe("permanent addresses", () => {
  it("never sends a visitor to the internal address", async () => {
    const m = await record(req("/m/ATH-0001"), { params: Promise.resolve({ id: "ATH-0001" }) });
    expect([m.status, m.headers.get("location")]).toEqual([307, "/fr/m/ATH-0001"]);
    const q = await plaque(req("/q/abcd12"), { params: Promise.resolve({ code: "abcd12" }) });
    expect([q.status, q.headers.get("location")]).toEqual([302, "/fr/monuments/place-test?src=qr"]);
  });

  it("falls back to the list for an unknown plaque, and cannot leave the site", async () => {
    const q = await plaque(req("/q/NOPE"), { params: Promise.resolve({ code: "NOPE" }) });
    expect(q.headers.get("location")).toBe("/fr/monuments");
    const m = await record(req("/m/x"), { params: Promise.resolve({ id: "//evil.example" }) });
    expect(m.headers.get("location")).toBe("/fr/m/%2F%2Fevil.example");
  });
});
