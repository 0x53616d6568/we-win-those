import { beforeEach, expect, it, vi } from "vitest";
import { dbUp } from "./helpers/db";
import { requireUser } from "@/lib/auth";
import { securityOverview } from "@/lib/security-overview";
import { logAudit } from "@/lib/audit";

vi.mock("@/lib/auth", () => ({ requireUser: vi.fn() }));
beforeEach(() => { vi.resetAllMocks(); });

it("requires audit access before reading any counts", async () => {
  vi.mocked(requireUser).mockRejectedValueOnce(new Error("denied"));
  await expect(securityOverview()).rejects.toThrow("denied");
  expect(requireUser).toHaveBeenCalledWith("audit.read");
});

it.skipIf(!dbUp)("counts sign-ins, second factors and blocks without returning audit metadata", async () => {
  const before = await securityOverview();
  for (const action of ["login.success", "mfa.verified", "login.failed", "mfa.invalid", "mfa.locked", "login.locked", "mfa.recovered", "logout"]) {
    await logAudit({ action, summary: "Private fixture", ipHash: "test-only" });
  }
  const after = await securityOverview();
  expect(after).toHaveLength(7);
  expect(new Set(after.map(d => d.day)).size).toBe(7);
  expect(after.slice(0, 6)).toEqual(before.slice(0, 6));
  const prev = before[6];
  expect(after[6]).toEqual({
    day: prev.day, success: prev.success + 1, failed: prev.failed + 1,
    invalid: prev.invalid + 1, blocked: prev.blocked + 2, recovered: prev.recovered + 1,
  });
});
