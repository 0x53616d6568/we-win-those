import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/testimonies/route";
import { rateLimit } from "@/lib/rate";

vi.mock("@/lib/rate", () => ({ rateLimit: vi.fn(async () => false) }));
beforeEach(() => { vi.clearAllMocks(); });

function submission() {
  const data = new FormData();
  const fields = {
    kind: "text", authorName: "Demo Family", relation: "relative",
    contact: "family@example.invalid", body: "Fictional testimony only",
    martyrNameHint: "Demo Record", consent: "yes", scope: "archive",
  };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

it("rejects unexpected attachments on text submissions", async () => {
  const data = submission();
  data.set("file", new File(["example"], "note.txt"));
  expect((await submit(data)).status).toBe(400);
  expect(rateLimit).not.toHaveBeenCalled();
});

function submit(body: FormData, origin = "https://athar.test") {
  return POST(new NextRequest("https://athar.test/api/testimonies", {
    method: "POST", headers: { host: "athar.test", origin }, body,
  }));
}

it.each(["consent", "scope", "contact"])("rejects repeated %s", async key => {
  const data = submission();
  data.append(key, key === "scope" ? "public" : data.get(key) as string);
  expect((await submit(data)).status).toBe(400);
  expect(rateLimit).not.toHaveBeenCalled();
});

it.each(["consent", "scope", "contact", "authorName"])("requires %s", async key => {
  const data = submission();
  data.delete(key);
  expect((await submit(data)).status).toBe(400);
  expect(rateLimit).not.toHaveBeenCalled();
});

it("rejects a different origin before processing the form", async () => {
  expect((await submit(submission(), "https://other.test")).status).toBe(403);
  expect(rateLimit).not.toHaveBeenCalled();
});

it("accepts a valid archive submission up to the mocked storage boundary", async () => {
  expect((await submit(submission())).status).toBe(429);
  expect(rateLimit).toHaveBeenCalledOnce();
});

it.each([
  ["authorName", "A   "],
  ["contact", "    x    "],
  ["martyrNameHint", " X "],
  ["body", "short\u0000\u0000\u0000\u0000\u0000"],
  ["scope", "unknown"],
  ["contact", "a".repeat(161)],
  ["body", "a".repeat(20001)],
])("rejects an invalid %s before storage", async (field, value) => {
  const data = submission();
  data.set(field, value);
  expect((await submit(data)).status).toBe(400);
  expect(rateLimit).not.toHaveBeenCalled();
});
