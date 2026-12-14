import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireUser } from "./auth";

export type SecurityDay = {
  day: string;
  success: number;
  failed: number;
  invalid: number;
  blocked: number;
  recovered: number;
};

// Count completed sign-ins once, even when login required two factors.
// Aggregate before returning data so no user identifiers leave PostgreSQL.
export async function securityOverview() {
  await requireUser("audit.read");
  const { rows } = await db.execute<SecurityDay>(sql`
    WITH clock AS (
      SELECT (now() AT TIME ZONE 'Africa/Tunis')::date AS today
    ), days AS (
      SELECT today - n AS day FROM clock, generate_series(0, 6) AS n
    ), counts AS (
      SELECT (at AT TIME ZONE 'Africa/Tunis')::date AS day,
        count(*) FILTER (WHERE action = 'login.success')::int AS success,
        count(*) FILTER (WHERE action = 'login.failed')::int AS failed,
        count(*) FILTER (WHERE action = 'mfa.invalid')::int AS invalid,
        count(*) FILTER (WHERE action IN ('login.locked', 'mfa.locked'))::int AS blocked,
        count(*) FILTER (WHERE action = 'mfa.recovered')::int AS recovered
      FROM audit_log, clock
      WHERE at >= ((today - 6)::timestamp AT TIME ZONE 'Africa/Tunis') AND at <= now()
        AND action IN ('login.success','login.failed','mfa.invalid','login.locked','mfa.locked','mfa.recovered')
      GROUP BY 1
    )
    SELECT to_char(days.day, 'YYYY-MM-DD') AS day, coalesce(success,0) AS success,
      coalesce(failed,0) AS failed, coalesce(invalid,0) AS invalid,
      coalesce(blocked,0) AS blocked, coalesce(recovered,0) AS recovered
    FROM days LEFT JOIN counts USING (day) ORDER BY days.day
  `);
  return rows;
}
