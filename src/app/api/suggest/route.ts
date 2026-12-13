import { NextResponse, type NextRequest } from "next/server";
import { suggest } from "@/lib/data";
import { hashIp } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate";

export const dynamic = "force-dynamic";

/** Search-as-you-type suggestions for the register. Public, read-only, rate-limited per client. */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json({ items: [] });
  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim();
  if (!(await rateLimit(`suggest:${hashIp(ip)}`, 90, 60))) {
    return NextResponse.json({ items: [], error: "rate_limited" }, { status: 429, headers: { "Retry-After": "30" } });
  }
  const rows = await suggest(q);
  return NextResponse.json(
    {
      items: rows.map((r) => ({
        id: r.publicId,
        nameAr: `${r.firstNameAr} ${r.lastNameAr}`.trim(),
        nameFr: `${r.firstNameFr ?? ""} ${r.lastNameFr ?? ""}`.trim(),
        placeAr: r.deathPlaceAr,
        placeFr: r.deathPlaceFr,
        date: r.deathDate,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
