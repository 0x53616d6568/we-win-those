import { Client } from "pg";

// Run only in the one-shot setup service on the dedicated Athar cluster.
async function main() {
  const web = process.env.ATHAR_WEB_PASSWORD;
  const video = process.env.ATHAR_VIDEO_PASSWORD;
  if (!web || !video || ![web, video].every(p => /^[0-9a-f]{64}$/.test(p)) ||
      web === video || [web, video].includes(process.env.POSTGRES_PASSWORD ?? "")) {
    throw Error("Generate distinct ATHAR_WEB_PASSWORD and ATHAR_VIDEO_PASSWORD using openssl rand -hex 32.");
  }
  if (!process.env.DATABASE_URL) throw Error("Missing setup DATABASE_URL");
  if (process.argv.includes("--validate")) return;
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query("SELECT pg_advisory_xact_lock(424243)");
    for (const [role, password] of [["athar_web", web], ["athar_video", video]]) {
      const { rows } = await db.query(`
        SELECT shobj_description(oid, 'pg_authid') AS marker,
          rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls
          OR EXISTS (SELECT FROM pg_auth_members WHERE member = r.oid) AS elevated
        FROM pg_roles r WHERE rolname = $1`, [role]);
      if (!rows.length) {
        await db.query(`CREATE ROLE ${role} LOGIN NOINHERIT`);
        await db.query(`COMMENT ON ROLE ${role} IS 'athar-managed-v1'`);
      } else if (rows[0].marker !== "athar-managed-v1" || rows[0].elevated) {
        throw Error("Refusing to reuse an unrelated or privileged database role: " + role);
      }
      // PostgreSQL role DDL cannot use placeholders. Only fixed names and validated hex are allowed.
      await db.query(`ALTER ROLE ${role} LOGIN PASSWORD '${password}'`);
    }
    await db.query(`
      REVOKE CREATE ON SCHEMA public FROM PUBLIC, athar_web, athar_video;
      GRANT USAGE ON SCHEMA public TO athar_web, athar_video;
      REVOKE ALL ON ALL TABLES IN SCHEMA public FROM athar_web, athar_video;
      REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM athar_web, athar_video;

      GRANT SELECT ON regions TO athar_web;
      GRANT SELECT, INSERT ON audit_log, login_attempts TO athar_web;
      GRANT SELECT, INSERT, DELETE ON sessions, admin_challenges, rate_hits, monument_martyrs TO athar_web;
      GRANT SELECT, INSERT, UPDATE ON users, admin_factors, notifications TO athar_web;
      GRANT SELECT, INSERT, UPDATE, DELETE ON candles, events, martyrs, media, monuments, testimonies TO athar_web;
      GRANT USAGE ON SEQUENCE audit_log_id_seq, candles_id_seq, events_id_seq, login_attempts_id_seq,
        martyrs_id_seq, media_id_seq, monuments_id_seq, notifications_id_seq, rate_hits_id_seq,
        testimonies_id_seq, users_id_seq TO athar_web;

      GRANT SELECT (id, file_path, video_attempts, video_status, video_due, kind, consent_withdrawn_at, status),
        UPDATE (video_status, video_attempts, video_due, playback_path) ON testimonies TO athar_video;
    `);
    // Check effective privileges, including privileges inherited from PUBLIC.
    const check = await db.query(`
      SELECT
        has_schema_privilege('athar_web', 'public', 'CREATE')
        OR has_schema_privilege('athar_video', 'public', 'CREATE')
        OR has_database_privilege('athar_web', current_database(), 'CREATE')
        OR has_database_privilege('athar_video', current_database(), 'CREATE')
        OR has_table_privilege('athar_web', 'audit_log', 'UPDATE,DELETE,TRUNCATE')
        OR has_any_column_privilege('athar_web', 'audit_log', 'UPDATE')
        OR has_any_column_privilege('athar_video', 'users', 'SELECT,INSERT,UPDATE')
        OR has_column_privilege('athar_video', 'testimonies', 'contact', 'SELECT,UPDATE')
        OR has_column_privilege('athar_video', 'testimonies', 'body', 'SELECT,UPDATE')
        OR has_table_privilege('athar_video', 'testimonies', 'DELETE,TRUNCATE')
        AS excess
    `);
    if (check.rows[0].excess) throw Error("Unexpected database privileges. Review cluster defaults before deployment.");
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    await db.end();
  }
}

main().catch(error => {
  console.error("Database role setup failed:", error.message);
  process.exitCode = 1;
});
