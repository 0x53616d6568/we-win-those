import { z } from "zod";
import { publicReply as reply, readPublicJson } from "@/lib/public-json";
import { trackTestimony, withdrawConsent } from "@/app/actions/testimony";

const intent = z.discriminatedUnion("action", [
  z.object({ action: z.literal("track"), code: z.string().max(32) }).strict(),
  z.object({ action: z.literal("withdraw"), code: z.string().max(32),
    contact: z.string().max(254), locale: z.enum(["ar", "fr", "en"]) }).strict(),
]);

export async function POST(req: Request) {
  const payload = await readPublicJson(req);
  if (payload instanceof Response) return payload;
  const parsed = intent.safeParse(payload.body);
  if (!parsed.success) return reply({ error: "invalid" }, 400);
  const input = parsed.data;
  if (input.action === "track") {
    const result = await trackTestimony(input.code);
    if (!result.ok) return reply(result, { rate: 429, invalid: 400, not_found: 404 }[result.reason]);
    return reply({ ok: true, status: result.status, scope: result.scope, withdrawnAt: result.withdrawnAt }, 200);
  }
  const form = new FormData();
  form.set("code", input.code);
  form.set("contact", input.contact);
  form.set("locale", input.locale);
  const result = await withdrawConsent({ done: false, error: "" }, form);
  return reply(result, result.done ? 200 : result.error === "rate" ? 429 : 400);
}
