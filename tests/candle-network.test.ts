import { describe, expect, it, vi } from "vitest";
import { dbUp, FX } from "./helpers/db";
import { lightCandle } from "@/app/actions/candle";
import { db } from "@/db";
import { rateHits } from "@/db/schema";
import { hashIp } from "@/lib/crypto";
import { eq } from "drizzle-orm";

const ctx = vi.hoisted(() => ({ token: "", ip: "192.0.2.51" }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => ({ value: ctx.token }),
    set: (_: string, value: string) => { ctx.token = value; },
  }),
}));
vi.mock("@/lib/auth", () => ({ clientIp: async () => ctx.ip }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

describe.skipIf(!dbUp)("shared network candles", () => {
  const light = (publicId?: string) => lightCandle({ locale: "ar", publicId });
  it("allows two browsers on one network and preserves each dedication limit", async () => {
    expect((await light()).ok).toBe(true);
    const first = ctx.token;
    ctx.token = "";
    expect((await light()).ok).toBe(true);
    expect(ctx.token).not.toBe(first);
    ctx.token = first;
    expect(await light()).toEqual({ ok: false, reason: "already" });
    const results = await Promise.all([light(FX.wassim), light(FX.wassim)]);
    expect(results.filter(r => r.ok)).toHaveLength(1);
    expect(results).toContainEqual({ ok: false, reason: "already" });
  });

  it("enforces the shared 24-hour limit without consuming a rejected dedication", async () => {
    ctx.ip = "192.0.2.52";
    ctx.token = "";
    const bucket = "candle-day:" + hashIp(ctx.ip);
    await db.insert(rateHits).values(Array.from({ length: 19 }, () => ({ bucket })));
    expect((await light()).ok).toBe(true);
    expect(await light(FX.wassim)).toEqual({ ok: false, reason: "too_many" });
    await db.update(rateHits).set({ at: new Date(0) }).where(eq(rateHits.bucket, bucket));
    expect((await light(FX.wassim)).ok).toBe(true);
  });
});
