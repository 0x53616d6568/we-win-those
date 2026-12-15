import type { NextRequest } from "next/server";

const LOCALES = ["ar", "fr", "en"];

/**
 * Permanent, language-neutral link of a record: /m/ATH-0001.
 * This is the address printed, shared and cited; it redirects to the reader's language.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cookie = req.cookies.get("athar_locale")?.value;
  const accept = (req.headers.get("accept-language") ?? "").toLowerCase();
  const fromHeader = accept.split(",").map((p) => p.trim().slice(0, 2)).find((l) => LOCALES.includes(l));
  const locale = cookie && LOCALES.includes(cookie) ? cookie : fromHeader ?? "ar";
  // Relative: behind the reverse proxy, the request only knows the server's internal address.
  return new Response(null, { status: 307, headers: { Location: `/${locale}/m/${encodeURIComponent(id)}` } });
}
