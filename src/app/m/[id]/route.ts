import { NextResponse, type NextRequest } from "next/server";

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
  const url = req.nextUrl.clone();
  url.pathname = `/${locale}/m/${encodeURIComponent(id)}`;
  url.search = "";
  return NextResponse.redirect(url, 307);
}
