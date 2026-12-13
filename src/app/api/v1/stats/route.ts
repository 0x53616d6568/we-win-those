import { getStats, K_ANON } from "@/lib/data";
import { handle, json, options } from "@/lib/api";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

/** GET /api/v1/stats — aggregated figures only. Small age bands are masked (k-anonymity). */
export function GET(req: Request) {
  return handle(req, async () => {
    const s = await getStats();
    return json({
      data: {
        totals: {
          martyrs: s.totals.martyrs,
          memorials: s.totals.monuments,
          testimonies: s.totals.testimonies,
          candles: s.totals.candles,
        },
        by_region: s.byRegion.map((r) => ({ code: r.code, name: { ar: r.nameAr, fr: r.nameFr, en: r.nameEn }, count: r.n })),
        by_day: s.byDay.map((d) => ({ date: d.day, count: d.n })),
        // count is null when the band holds fewer than `k` people
        by_age: s.ageBands.map((a) => ({ band: a.band, count: a.n })),
      },
      meta: { k_anonymity: K_ANON },
    });
  });
}
