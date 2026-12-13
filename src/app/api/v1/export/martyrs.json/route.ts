import { baseUrl, download, exportIncludesNames, exportMartyrs, handle, options } from "@/lib/api";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

/** GET /api/v1/export/martyrs.json — the same export as the CSV, as one JSON document. */
export function GET(req: Request) {
  return handle(req, async () => {
    const rows = await exportMartyrs(baseUrl(req));
    const body = JSON.stringify(
      { generated_at: new Date().toISOString(), includes_names: exportIncludesNames(), count: rows.length, data: rows },
      null,
      1,
    );
    return download(body, "athar-martyrs.json", "application/json; charset=utf-8");
  });
}
