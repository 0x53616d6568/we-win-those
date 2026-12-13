import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["ar", "fr", "en"];

/** Sends locale-less public URLs to /ar, /fr or /en (cookie, then Accept-Language, Arabic by default). */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (LOCALES.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`))) return NextResponse.next();
  const fromCookie = req.cookies.get("athar_locale")?.value;
  const accept = (req.headers.get("accept-language") ?? "").toLowerCase();
  const fromHeader = accept.split(",").map((p) => p.trim().slice(0, 2)).find((l) => LOCALES.includes(l));
  const locale = fromCookie && LOCALES.includes(fromCookie) ? fromCookie : fromHeader ?? "ar";
  const url = req.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // public pages only: admin, API, media, permalinks (/m, /q), Next internals and static files are untouched
  matcher: ["/((?!admin|api|media|m/|q/|_next|fonts|geo|demo|icons|.*\\..*).*)"],
};
