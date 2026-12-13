import { listRegions } from "@/lib/data";
import { handle, json, options, serializeRegion } from "@/lib/api";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

/** GET /api/v1/regions — the 24 governorates. */
export function GET(req: Request) {
  return handle(req, async () => {
    const rows = await listRegions();
    return json({ data: rows.map(serializeRegion), meta: { total: rows.length } }, { cache: "public, max-age=3600" });
  });
}
