import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { makePlayback, probeVideo } from "@/lib/video";
import { dbUp } from "./helpers/db";

const session = vi.hoisted(() => ({ role: "" }));
vi.mock("@/lib/auth", () => ({ currentUser: async () => session.role ? { role: session.role } : null }));

it("refuses unexpected paths before opening a file", async () => {
  await expect(makePlayback(".", "t/../file.mp4")).rejects.toThrow("Invalid upload path");
});

it.skipIf(!dbUp || process.env.TEST_VIDEO !== "true")("processes a queued video and enforces consent on range requests", async () => {
  const { pool } = await import("@/db");
  const { GET } = await import("@/app/media/[...path]/route");
  const root = process.env.UPLOAD_DIR!;
  const code = randomUUID();
  const dir = "t/2026/12";
  const source = dir + "/" + code + ".mov";
  const original = path.join(root, source);
  const files = [original];
  const request = (rel: string, query = "") => GET(new NextRequest("http://localhost/media/" + rel + query,
    { headers: { range: "bytes=0-31" } }), { params: Promise.resolve({ path: rel.split("/") }) });
  try {
    await mkdir(path.dirname(original), { recursive: true });
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc2=size=1920x1080:rate=24",
      "-f", "lavfi", "-i", "sine=frequency=440", "-t", "2", "-c:v", "mpeg4", "-q:v", "2",
      "-c:a", "pcm_s16le", "-metadata", "title=PRIVATE-TEST", original]);
    const bytes = await readFile(original);
    await pool.query(`INSERT INTO testimonies
      (tracking_code,author_name,kind,file_path,file_mime,consent_at,video_status,consent_scope)
      VALUES ($1,'Test','video',$2,'video/quicktime',now(),'queued','public')`, [code, source]);
    execFileSync(process.execPath, ["--import", "tsx", "scripts/video-worker.ts", "--once"], {
      env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL, UPLOAD_DIR: root }, timeout: 30000,
    });
    const { rows: [row] } = await pool.query("SELECT playback_path, video_status FROM testimonies WHERE tracking_code=$1", [code]);
    expect(row.video_status).toBe("ready");
    const playback = path.join(root, row.playback_path);
    files.push(playback);
    const output = await readFile(playback);
    console.log("Video fixture, bytes before and after", bytes.length, output.length);
    expect(output.length).toBeLessThan(bytes.length);
    expect(output.includes("PRIVATE-TEST")).toBe(false);
    expect(output.indexOf("moov")).toBeGreaterThan(0);
    expect(output.indexOf("moov")).toBeLessThan(output.indexOf("mdat"));
    expect((await readFile(original)).equals(bytes)).toBe(true);
    const info = await probeVideo(playback);
    expect(info.video).toMatchObject({ width: 1280, height: 720, codec_name: "h264" });
    expect(info.audio?.codec_name).toBe("aac");
    expect((await request(source)).status).toBe(404);
    await pool.query("UPDATE testimonies SET status='published' WHERE tracking_code=$1", [code]);
    const response = await request(source);
    expect(response.status).toBe(206);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Content-Type")).toBe("video/mp4");
    expect(Buffer.from(await response.arrayBuffer()).equals(output.subarray(0, 32))).toBe(true);
    expect((await request(source, "?original=1")).status).toBe(404);
    expect((await request(row.playback_path)).status).toBe(404);
    session.role = "editor";
    expect((await request(source, "?original=1")).status).toBe(404);
    session.role = "reviewer";
    const download = await request(source, "?original=1");
    expect(download.status).toBe(206);
    expect(download.headers.get("Content-Disposition")).toContain("attachment");
    expect(Buffer.from(await download.arrayBuffer()).equals(bytes.subarray(0, 32))).toBe(true);
    session.role = "";
    await pool.query("UPDATE testimonies SET consent_withdrawn_at=now() WHERE tracking_code=$1", [code]);
    expect((await request(source)).status).toBe(404);
  } finally {
    await pool.query("DELETE FROM testimonies WHERE tracking_code=$1", [code]);
    await pool.end();
    await Promise.all(files.map(file => rm(file, { force: true })));
  }
}, 45000);

it.skipIf(process.env.TEST_VIDEO !== "true")("remuxes efficient MP4, converts portrait WebM and rejects corrupt data", async () => {
  const root = process.env.UPLOAD_DIR!;
  const file = "t/2026/12/" + randomUUID() + ".mp4";
  const abs = path.join(root, file);
  const files = [abs];
  try {
    await mkdir(path.dirname(abs), { recursive: true });
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=blue:size=320x480:rate=24",
      "-t", "1", "-c:v", "libx264", abs]);
    const result = await makePlayback(root, file);
    files.push(path.join(root, result.target));
    expect(result.remux).toBe(true);
    const webm = file.replace(".mp4", ".webm");
    const webmPath = path.join(root, webm);
    files.push(webmPath);
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=blue:size=900x1600:rate=15",
      "-t", "1", "-c:v", "libvpx-vp9", "-deadline", "realtime", webmPath]);
    const portrait = await makePlayback(root, webm);
    files.push(path.join(root, portrait.target));
    expect((await probeVideo(path.join(root, portrait.target))).video).toMatchObject({ width: 720, height: 1280 });
    await writeFile(abs, "invalid");
    await expect(makePlayback(root, file)).rejects.toThrow();
  } finally {
    await Promise.all(files.map(file => rm(file, { force: true })));
  }
});
