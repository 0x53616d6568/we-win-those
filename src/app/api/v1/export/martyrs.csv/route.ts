import { baseUrl, download, exportMartyrs, handle, options, toCsv } from "@/lib/api";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

/** GET /api/v1/export/martyrs.csv — open-data export (see exportMartyrs for what it contains). */
export function GET(req: Request) {
  return handle(req, async () =>
    download(toCsv(await exportMartyrs(baseUrl(req))), "athar-martyrs.csv", "text/csv; charset=utf-8"));
}
