import { getMartyr } from "@/lib/data";
import { baseUrl, handle, json, notFound, options, serializeMartyr } from "@/lib/api";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

/** GET /api/v1/martyrs/{publicId} — one published record. */
export function GET(req: Request, ctx: { params: Promise<{ publicId: string }> }) {
  return handle(req, async () => {
    const { publicId } = await ctx.params;
    if (!/^[\w-]{1,40}$/.test(publicId)) return notFound("record");
    const m = await getMartyr(publicId);
    if (!m) return notFound("record");
    return json({ data: serializeMartyr(baseUrl(req), m) });
  });
}
