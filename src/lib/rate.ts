import "server-only";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateHits } from "@/db/schema";

/** Sliding-window limiter stored in PostgreSQL (no extra service to host). */
export async function rateLimit(bucket: string, max: number, windowSeconds: number): Promise<boolean> {
  const since = new Date(Date.now() - windowSeconds * 1000);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(rateHits)
    .where(and(eq(rateHits.bucket, bucket), gt(rateHits.at, since)));
  if (n >= max) return false;
  await db.insert(rateHits).values({ bucket });
  if (Math.random() < 0.02) {
    await db.delete(rateHits).where(lt(rateHits.at, new Date(Date.now() - 86_400_000)));
  }
  return true;
}
