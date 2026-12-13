import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

/** Liveness + database check, used by the Docker health check. */
export async function GET() {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  try {
    await db.execute(sql`select 1`);
    return new Response(JSON.stringify({ status: "ok", db: true }), { headers });
  } catch {
    return new Response(JSON.stringify({ status: "error", db: false }), { status: 503, headers });
  }
}
