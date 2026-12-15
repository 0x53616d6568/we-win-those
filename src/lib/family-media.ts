import "server-only";
import { familyFetch } from "./family-api";

export async function familyMediaResponse(id: string, range: string | null, staff = false) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const result = await familyFetch((staff ? "/internal" : "") + "/memories/" + id + "/media", { staff, range });
  const type = result.headers.get("content-type")?.split(";")[0];
  if (result.status === 416) return new Response(null, { status: 416, headers: {
    "Cache-Control": "private, no-store", "Content-Range": result.headers.get("content-range") ?? "bytes */0",
  } });
  if (!result.ok || (type !== "image/webp" && type !== "audio/mpeg" && type !== "video/mp4")) return new Response(null, {
    status: result.status === 503 ? 503 : 404, headers: { "Cache-Control": "no-store" },
  });
  const headers = new Headers({
    "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  for (const name of ["accept-ranges", "content-range", "content-length"]) {
    const value = result.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(result.body, { status: result.status, headers });
}
