import "server-only";
import { cookies, headers } from "next/headers";

export const familyCookie = "athar_family_session";
export const familyEnabled = Boolean(process.env.FAMILY_INTERNAL_URL);

export async function familyFetch(path: string, init: { body?: object; upload?: FormData; staff?: boolean; method?: string; range?: string | null } = {}) {
  const url = process.env.FAMILY_INTERNAL_URL;
  if (!url) return new Response(null, { status: 503 });
  const key = init.staff ? process.env.FAMILY_STAFF_KEY : (await cookies()).get(familyCookie)?.value;
  const peer = process.env.TRUST_CADDY === "true" ? (await headers()).get("x-athar-client-ip") : null;
  try {
    return await fetch(url + "/api/family/v1" + path, {
      method: init.method ?? (init.body || init.upload ? "POST" : "GET"),
      headers: {
        ...(key ? { Authorization: "Bearer " + key } : {}),
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(peer ? { "X-Athar-Client-IP": peer } : {}),
        ...(init.range ? { Range: init.range } : {}),
      },
      body: init.upload ?? (init.body ? JSON.stringify(init.body) : undefined),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(init.upload ? 100000 : 8000),
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
