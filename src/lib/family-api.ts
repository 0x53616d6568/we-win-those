import "server-only";
import { headers } from "next/headers";

export const familyEnabled = Boolean(process.env.FAMILY_INTERNAL_URL);

/** Calls the family service as staff. Every caller must check the person's permission first. */
export async function familyFetch(path: string, init: { body?: object; range?: string | null; timeout?: number } = {}) {
  const url = process.env.FAMILY_INTERNAL_URL;
  if (!url) return new Response(null, { status: 503 });
  const key = process.env.FAMILY_STAFF_KEY;
  const peer = process.env.TRUST_CADDY === "true" ? (await headers()).get("x-athar-client-ip") : null;
  try {
    return await fetch(url + "/api/family/v1" + path, {
      method: init.body ? "POST" : "GET",
      headers: {
        ...(key ? { Authorization: "Bearer " + key } : {}),
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(peer ? { "X-Athar-Client-IP": peer } : {}),
        ...(init.range ? { Range: init.range } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(init.timeout ?? 8000),
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
