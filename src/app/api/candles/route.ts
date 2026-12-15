import { z } from "zod";
import { lightCandle } from "@/app/actions/candle";
import { guard } from "@/lib/api";
import { publicReply, readPublicJson } from "@/lib/public-json";

const schema = z.object({
  publicId: z.string().regex(/^[A-Za-z0-9-]{1,32}$/).optional(),
  locale: z.enum(["ar", "fr", "en"]),
  message: z.string().max(280).optional(),
}).strict();

export async function POST(req: Request) {
  const payload = await readPublicJson(req);
  if (payload instanceof Response) return payload;
  const input = schema.safeParse(payload.body);
  if (!input.success) return publicReply({ error: "invalid" }, 400);
  if (await guard(req)) return publicReply({ error: "too_many" }, 429);
  const result = await lightCandle(input.data);
  if (result.ok) return publicReply(result, 201);
  return publicReply(result, { invalid: 400, already: 409, too_many: 429, not_found: 404 }[result.reason]);
}
