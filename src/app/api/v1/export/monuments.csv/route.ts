import { baseUrl, download, exportMonuments, handle, options, toCsv } from "@/lib/api";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

/** GET /api/v1/export/monuments.csv — every published memorial with its coordinates. */
export function GET(req: Request) {
  return handle(req, async () =>
    download(toCsv(await exportMonuments(baseUrl(req))), "athar-monuments.csv", "text/csv; charset=utf-8"));
}
