import { baseUrl, json, options } from "@/lib/api";
import { buildOpenApi } from "@/lib/openapi";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

/** GET /api/v1/openapi.json — machine-readable description of this API (OpenAPI 3.1). */
export function GET(req: Request) {
  return json(buildOpenApi(baseUrl(req)), { cache: "public, max-age=3600" });
}
