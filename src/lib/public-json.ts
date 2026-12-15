export const publicReply = (data: object, status: number) => Response.json(data, {
  status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
});

export async function readPublicJson(req: Request, limit = 2048): Promise<{ body: unknown } | Response> {
  const origin = req.headers.get("origin");
  const canonical = process.env.SITE_URL;
  if (origin && (!canonical || new URL(canonical).origin !== origin)) return publicReply({ error: "origin" }, 403);
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return publicReply({ error: "invalid" }, 415);
  const reader = req.body?.getReader();
  if (!reader) return publicReply({ error: "invalid" }, 400);
  const bytes = new Uint8Array(limit);
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value.length + size > bytes.length) {
        await reader.cancel();
        return publicReply({ error: "invalid" }, 413);
      }
      bytes.set(value, size);
      size += value.length;
    }
    return { body: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size))) };
  } catch { return publicReply({ error: "invalid" }, 400); }
}
