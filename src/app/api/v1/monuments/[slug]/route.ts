import { getMonument } from "@/lib/data";
import { baseUrl, handle, json, notFound, options, serializeMonument } from "@/lib/api";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

/** GET /api/v1/monuments/{slug} — one memorial with the martyrs it honours. */
export function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return handle(req, async () => {
    const { slug } = await ctx.params;
    if (!/^[\w-]{1,120}$/.test(slug)) return notFound("memorial");
    const mo = await getMonument({ slug });
    if (!mo) return notFound("memorial");
    return json({ data: serializeMonument(baseUrl(req), mo) });
  });
}
