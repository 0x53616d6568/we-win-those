import { baseUrl, download, exportMartyrs, handle, options } from "@/lib/api";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

/** GET /api/v1/export/martyrs.geojson — one point per record that has coordinates (rounded to ~1 km). */
export function GET(req: Request) {
  return handle(req, async () => {
    const rows = await exportMartyrs(baseUrl(req));
    const features = rows
      .filter((r) => r.latitude != null && r.longitude != null)
      .map(({ latitude, longitude, ...properties }) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [longitude, latitude] },
        properties,
      }));
    return download(JSON.stringify({ type: "FeatureCollection", features }), "athar-martyrs.geojson", "application/geo+json; charset=utf-8");
  });
}
