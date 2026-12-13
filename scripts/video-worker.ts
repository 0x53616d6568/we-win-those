import { setTimeout as sleep } from "node:timers/promises";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { pool } from "../src/db";
import { makePlayback } from "../src/lib/video";

const root = path.resolve(process.env.UPLOAD_DIR || "./data/uploads");

async function processNext() {
  // A lease outlives FFmpeg's timeout, so a stopped worker leaves a recoverable job.
  const { rows: [job] } = await pool.query(`
    UPDATE testimonies SET video_status='processing', video_attempts=video_attempts+1,
      video_due=now()+interval '35 minutes'
    WHERE id = (SELECT id FROM testimonies
      WHERE video_status IN ('queued','processing') AND video_due <= now()
        AND kind='video' AND consent_withdrawn_at IS NULL AND status <> 'rejected'
      ORDER BY video_due, id LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING id, file_path, video_attempts`);
  if (!job) return false;
  const args = [job.id, job.video_attempts];
  try {
    const result = await makePlayback(root, job.file_path);
    const updated = await pool.query(`UPDATE testimonies SET video_status='ready', playback_path=$3
      WHERE id=$1 AND video_attempts=$2 AND video_status='processing'
        AND consent_withdrawn_at IS NULL AND status <> 'rejected'`, [...args, result.target]);
    if (!updated.rowCount) await unlink(path.join(root, result.target));
    else console.log("Video ready", job.id, result.originalSize, result.size);
  } catch {
    await pool.query(`UPDATE testimonies SET video_status=CASE WHEN video_attempts >= 3 THEN 'failed' ELSE 'queued' END,
      video_due=now()+interval '1 minute' WHERE id=$1 AND video_attempts=$2 AND video_status='processing'`, args);
    console.warn("Video conversion failed", job.id, job.video_attempts);
  }
  return true;
}

async function run() {
  if (process.argv.includes("--once")) return processNext();
  for (;;) {
    try {
      if (await processNext()) continue;
    } catch {
      console.warn("Video queue unavailable");
    }
    await sleep(5000);
  }
}
void run().finally(() => pool.end());
