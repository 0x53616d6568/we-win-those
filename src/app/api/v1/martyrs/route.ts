import { searchMartyrs, type SearchParams } from "@/lib/data";
import { apiError, baseUrl, handle, json, options, serializeMartyrSummary } from "@/lib/api";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

const SORTS = ["relevance", "name", "date", "date_desc"] as const;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** GET /api/v1/martyrs — search and list published records. */
export function GET(req: Request) {
  return handle(req, async () => {
    const url = new URL(req.url);
    const p = url.searchParams;
    for (const k of ["from", "to"]) {
      const v = p.get(k);
      if (v && !ISO.test(v)) return apiError(400, "invalid_parameter", `"${k}" must be an ISO date (YYYY-MM-DD).`);
    }
    const sort = p.get("sort") ?? undefined;
    if (sort && !(SORTS as readonly string[]).includes(sort)) {
      return apiError(400, "invalid_parameter", `"sort" must be one of: ${SORTS.join(", ")}.`);
    }
    const int = (k: string, d: number) => {
      const n = Number.parseInt(p.get(k) ?? "", 10);
      return Number.isFinite(n) && n > 0 ? n : d;
    };
    const params: SearchParams = {
      q: p.get("q") ?? undefined,
      region: p.get("region") ?? undefined,
      from: p.get("from") ?? undefined,
      to: p.get("to") ?? undefined,
      place: p.get("place") ?? undefined,
      sort: sort as SearchParams["sort"],
      page: int("page", 1),
      pageSize: Math.min(int("page_size", 20), 100),
    };
    const res = await searchMartyrs(params);
    const base = baseUrl(req);
    const link = (page: number) => {
      const u = new URL(`${base}/api/v1/martyrs`);
      p.forEach((v, k) => { if (k !== "page") u.searchParams.set(k, v); });
      u.searchParams.set("page", String(page));
      return u.toString();
    };
    return json({
      data: res.rows.map((r) => serializeMartyrSummary(base, r)),
      meta: { total: res.total, page: res.page, page_size: res.pageSize, pages: res.pages },
      links: {
        self: link(res.page),
        next: res.page < res.pages ? link(res.page + 1) : null,
        prev: res.page > 1 ? link(res.page - 1) : null,
      },
    });
  });
}
