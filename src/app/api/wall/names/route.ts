import { unstable_cache } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { martyrs } from "@/db/schema";
import { handle, json } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Every published name for the 3D wall, in wall order. Refreshed by the staff actions that touch records. */
const wallNames = unstable_cache(
  () =>
    db
      .select({
        id: martyrs.publicId,
        firstAr: martyrs.firstNameAr, lastAr: martyrs.lastNameAr,
        firstFr: martyrs.firstNameFr, lastFr: martyrs.lastNameFr,
        date: martyrs.deathDate,
      })
      .from(martyrs)
      .where(eq(martyrs.status, "published"))
      .orderBy(asc(martyrs.deathDate), asc(martyrs.id)),
  ["wall-names"],
  // shortcut: scripts (seed, clear-demo) do not call revalidateTag, so the hour is their safety net
  { tags: ["martyrs"], revalidate: 3600 },
);

/** GET /api/wall/names — the monument page's name list (internal, not part of /api/v1). */
export function GET(req: Request) {
  return handle(req, async () => {
    const rows = await wallNames();
    return json({
      data: rows.map((r) => ({
        id: r.id,
        ar: `${r.firstAr} ${r.lastAr}`.trim(),
        latin: `${r.firstFr ?? ""} ${r.lastFr ?? ""}`.trim(),
        date: r.date,
      })),
    });
  });
}
