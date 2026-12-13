import { listEvents, listRegions } from "@/lib/data";
import { handle, json, options, serializeEvent } from "@/lib/api";

export const dynamic = "force-dynamic";
export const OPTIONS = options;

/** GET /api/v1/events — the timeline of the revolution, oldest first. */
export function GET(req: Request) {
  return handle(req, async () => {
    const [events, regions] = await Promise.all([listEvents(), listRegions()]);
    const code = new Map(regions.map((r) => [r.id, r.code]));
    return json({
      data: events.map((e) => serializeEvent(e, e.regionId != null ? code.get(e.regionId) ?? null : null)),
      meta: { total: events.length },
    });
  });
}
