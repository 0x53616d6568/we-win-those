import { NextResponse, type NextRequest } from "next/server";

import { pagePolicy } from "./lib/csp";

const LOCALES = ["ar", "fr", "en"];

/** Sends locale-less public URLs to /ar, /fr or /en (cookie, then Accept-Language, Arabic by default). */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (["admin", ...LOCALES].some(l => pathname === "/" + l || pathname.startsWith("/" + l + "/"))) {
    const { policy, nonce } = pagePolicy();
    const headers = new Headers(req.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", policy);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", policy);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  const fromCookie = req.cookies.get("athar_locale")?.value;
  const accept = (req.headers.get("accept-language") ?? "").toLowerCase();
  const fromHeader = accept.split(",").map((p) => p.trim().slice(0, 2)).find((l) => LOCALES.includes(l));
  const locale = fromCookie && LOCALES.includes(fromCookie) ? fromCookie : fromHeader ?? "ar";
  const url = req.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Include page paths containing dots. Leave uploads, API requests and static files alone.
  matcher: [
    "/admin/:path*", "/ar/:path*", "/fr/:path*", "/en/:path*",
    "/((?!api/|media/|m/|q/|_next/|fonts/|geo/|demo/|icons/|.*\\..*).*)",
  ],
};
