import { listMonuments } from "@/lib/data";
import { baseUrl, handle, json, options, serializeMonumentSummary } from "@/lib/api";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

/** GET /api/v1/monuments — published memorials, optionally filtered by governorate code. */
export function GET(req: Request) {
  return handle(req, async () => {
    const region = new URL(req.url).searchParams.get("region");
    const base = baseUrl(req);
    const rows = (await listMonuments()).filter((m) => !region || m.regionCode === region);
    return json({ data: rows.map((m) => serializeMonumentSummary(base, m)), meta: { total: rows.length } });
  });
}
