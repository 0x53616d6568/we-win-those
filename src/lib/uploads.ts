import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import { logAudit } from "./audit";
import { scanUpload } from "./clamav";
import path from "node:path";
import sharp from "sharp";
import { fileTypeFromBuffer } from "file-type";
import { randomToken } from "./crypto";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? "./data/uploads");

export type UploadKind = "image" | "audio" | "video" | "pdf";

const MB = 1024 * 1024;
export function videoLimitBytes(value = "150"): number {
  const mb = Number(value);
  if (!Number.isFinite(mb) || mb <= 0 || mb > 200 || Math.floor(mb * MB) < 1) {
    throw Error("MAX_VIDEO_MB must be positive and at most 200");
  }
  return Math.floor(mb * MB);
}

export const LIMITS: Record<UploadKind, number> = {
  image: 12 * MB,
  pdf: 15 * MB,
  audio: 40 * MB,
  video: videoLimitBytes(process.env.MAX_VIDEO_MB),
};

/** Allow-list by *sniffed* content type: the browser-declared type and the file name are never trusted. */
const ALLOWED: Record<string, { kind: UploadKind; ext: string }> = {
  "image/jpeg": { kind: "image", ext: "webp" },
  "image/png": { kind: "image", ext: "webp" },
  "image/webp": { kind: "image", ext: "webp" },
  "application/pdf": { kind: "pdf", ext: "pdf" },
  "audio/mpeg": { kind: "audio", ext: "mp3" },
  "audio/mp4": { kind: "audio", ext: "m4a" },
  "audio/x-m4a": { kind: "audio", ext: "m4a" },
  "audio/ogg": { kind: "audio", ext: "ogg" },
  "audio/opus": { kind: "audio", ext: "ogg" },
  "audio/wav": { kind: "audio", ext: "wav" },
  "audio/webm": { kind: "audio", ext: "webm" },
  "video/mp4": { kind: "video", ext: "mp4" },
  "video/webm": { kind: "video", ext: "webm" },
  "video/quicktime": { kind: "video", ext: "mov" },
};

export const MIME_BY_EXT: Record<string, string> = {
  webp: "image/webp", pdf: "application/pdf", mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg",
  wav: "audio/wav", webm: "video/webm", mp4: "video/mp4", mov: "video/quicktime",
};

export class UploadError extends Error {
  constructor(public code: "empty" | "too_large" | "type" | "infected" | "scanner_unavailable" | "corrupt") {
    super(code);
  }
}

/**
 * Validates and stores one uploaded file.
 * - type is detected from magic bytes and checked against an allow-list
 * - images are re-encoded (auto-rotated, resized, ALL metadata incl. GPS EXIF dropped)
 * - mandatory ClamAV scan of the original file before conversion or storage
 * - stored under a random name; the original file name is discarded
 * `prefix` "t" marks testimony files, which /media only serves once published with consent.
 */
export async function saveUpload(
  file: File,
  opts: { allow: UploadKind[]; prefix: "t" | "m" | "mo"; expectAudio?: boolean },
): Promise<{ path: string; mime: string; kind: UploadKind }> {
  if (!file || file.size === 0) throw new UploadError("empty");
  const hardMax = Math.max(...opts.allow.map((k) => LIMITS[k]));
  if (file.size > hardMax) throw new UploadError("too_large");

  let buf: Buffer = Buffer.from(await file.arrayBuffer());
  const sniffed = await fileTypeFromBuffer(buf).catch(() => {
    throw new UploadError("corrupt");
  });
  let entry = sniffed ? ALLOWED[sniffed.mime] : undefined;
  // a .webm / .mp4 container holds audio or video; the form tells us which one was recorded
  if (entry?.kind === "video" && opts.expectAudio && opts.allow.includes("audio")) {
    entry = { kind: "audio", ext: entry.ext };
  }
  if (!entry || !opts.allow.includes(entry.kind)) throw new UploadError("type");
  if (file.size > LIMITS[entry.kind]) throw new UploadError("too_large");

  let mime = MIME_BY_EXT[entry.ext] ?? sniffed!.mime;
  if (entry.kind === "audio" && entry.ext === "webm") mime = "audio/webm";
  if (entry.kind === "audio" && entry.ext === "mp4") mime = "audio/mp4";

  const verdict = await scanUpload(buf);
  if (verdict !== "clean") {
    // Never retain the filename, signature, file contents or submitter details.
    try {
      await logAudit({
        action: "av." + verdict,
        summary: verdict === "infected" ? "حُظر ملف أبلغ عنه مضاد الفيروسات" : "تعذّر إتمام الفحص الأمني للملف",
      });
    } catch {
      // A logging failure must not change the rejection or reveal database errors.
      console.error("Unable to record antivirus incident", verdict);
    }
    throw new UploadError(verdict);
  }

  if (entry.kind === "image") {
    try {
      buf = await sharp(buf, { limitInputPixels: 60_000_000 })
        .rotate()
        .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
      mime = "image/webp";
    } catch {
      throw new UploadError("corrupt");
    }
  }

  const now = new Date();
  const rel = path.posix.join(
    opts.prefix,
    String(now.getUTCFullYear()),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    `${randomToken(18)}.${entry.ext}`,
  );
  const abs = path.join(UPLOAD_DIR, rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, buf, { mode: 0o640, flag: "wx" });
  return { path: rel, mime, kind: entry.kind };
}

/** Resolve a stored relative path safely (no traversal outside UPLOAD_DIR). */
export function resolveUpload(rel: string): string | null {
  if (!/^[a-z]{1,2}\/[\w\-/.]+$/.test(rel) || rel.includes("..")) return null;
  const abs = path.join(UPLOAD_DIR, rel);
  return abs.startsWith(UPLOAD_DIR + path.sep) ? abs : null;
}
