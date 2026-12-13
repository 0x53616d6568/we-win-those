import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chmod, rename, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const options = { windowsHide: true, timeout: 30 * 60_000, killSignal: "SIGKILL" as const, maxBuffer: 256 * 1024 };
type Probe = {
  format: { duration: string };
  streams: { codec_type: string; codec_name: string; width?: number; height?: number; pix_fmt?: string }[];
};

function inputArgs(file: string) {
  const format = file.endsWith(".webm") ? "matroska" : "mov";
  return ["-protocol_whitelist", "file", "-f", format, "-i", file];
}

export async function probeVideo(file: string) {
  const { stdout } = await run("ffprobe", [
    "-v", "error", "-show_entries", "format=duration:stream=codec_type,codec_name,width,height,pix_fmt",
    "-of", "json", ...inputArgs(file),
  ], { ...options, timeout: 30000 });
  const data: Probe = JSON.parse(stdout);
  const video = data.streams.find(s => s.codec_type === "video");
  const audio = data.streams.find(s => s.codec_type === "audio");
  if (!video?.width || !video.height || video.width * video.height > 34000000) throw Error("Invalid video");
  return { video, audio, duration: Number(data.format?.duration) };
}

export async function makePlayback(root: string, relative: string) {
  if (!/^t\/[0-9]{4}\/[0-9]{2}\/[a-zA-Z0-9_-]+\.(mp4|mov|webm)$/.test(relative)) throw Error("Invalid upload path");
  const source = path.join(root, relative);
  const target = path.posix.join(path.posix.dirname(relative), randomUUID() + ".mp4");
  const temp = path.join(root, target + ".part");
  const before = await probeVideo(source);
  const originalSize = (await stat(source)).size;
  const longest = Math.max(before.video.width!, before.video.height!);
  const shortest = Math.min(before.video.width!, before.video.height!);
  const remux = before.video.codec_name === "h264" && before.video.pix_fmt === "yuv420p" &&
    (!before.audio || before.audio.codec_name === "aac") && longest <= 1280 && shortest <= 720 &&
    before.duration > 0 && originalSize * 8 / before.duration <= 1800000;
  const codec = remux ? ["-c", "copy"] : [
    "-vf", "scale=w='min(iw,if(gte(iw,ih),1280,720))':h='min(ih,if(gte(iw,ih),720,1280))':force_original_aspect_ratio=decrease:force_divisible_by=2",
    "-c:v", "libx264", "-threads", "2", "-preset", "veryfast", "-crf", "24",
    "-maxrate", "2500k", "-bufsize", "5000k", "-pix_fmt", "yuv420p", "-fpsmax", "30",
    "-c:a", "aac", "-b:a", "96k", "-ac", "2",
  ];
  try {
    await run("ffmpeg", [
      "-nostdin", "-v", "error", "-xerror", "-n", "-threads", "2", ...inputArgs(source),
      "-map", "0:V:0", "-map", "0:a:0?", "-map_metadata", "-1", "-map_chapters", "-1",
      ...codec, "-movflags", "+faststart", "-fs", "268435456", "-f", "mp4", temp,
    ], options);
    const after = await probeVideo(temp);
    const size = (await stat(temp)).size;
    if (size >= 268435456 || after.video.codec_name !== "h264" || !(after.duration > 0) ||
        (before.audio && after.audio?.codec_name !== "aac") ||
        (before.duration > 0 && Math.abs(before.duration - after.duration) > 1)) {
      throw Error("Playback verification failed");
    }
    await chmod(temp, 0o640);
    await rename(temp, path.join(root, target));
    return { target, originalSize, size, remux };
  } finally {
    await unlink(temp).catch(() => {});
  }
}
