import type { NextRequest } from "next/server";
import { getMonument } from "@/lib/data";

export const dynamic = "force-dynamic";

const LOCALES = ["ar", "fr", "en"];

/** Short permanent target of the printed QR plaques: /q/{code} → the memorial page in the visitor's language. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const fromCookie = req.cookies.get("athar_locale")?.value;
  const accept = (req.headers.get("accept-language") ?? "").toLowerCase();
  const fromHeader = accept.split(",").map((p) => p.trim().slice(0, 2)).find((l) => LOCALES.includes(l));
  const locale = fromCookie && LOCALES.includes(fromCookie) ? fromCookie : fromHeader ?? "ar";

  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
  const mo = clean ? await getMonument({ qrCode: clean }) : null;
  const page = `/${locale}/monuments`;
  // Relative: behind the reverse proxy, the request only knows the server's internal address.
  return new Response(null, { status: 302, headers: { Location: mo ? `${page}/${mo.slug}?src=qr` : page } });
}
