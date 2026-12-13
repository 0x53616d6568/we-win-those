import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import type { NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { testimonies } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { MIME_BY_EXT, resolveUpload } from "@/lib/uploads";

export const dynamic = "force-dynamic";

const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

/**
 * Serves uploaded files.
 * - m/ and mo/ (record and memorial media) are public and cached for a long time.
 * - t/ (testimony files) are public only once the testimony is published, with public consent that has not been
 *   withdrawn. Otherwise only signed-in staff can read them; everyone else gets a 404, never a 403,
 *   so the existence of an unpublished file is not revealed.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const rel = parts.join("/");
  const abs = resolveUpload(rel);
  if (!abs) return notFound();

  let isPrivate = false;
  if (rel.startsWith("t/")) {
    const [pub] = await db
      .select({ id: testimonies.id })
      .from(testimonies)
      .where(and(
        eq(testimonies.filePath, rel), eq(testimonies.status, "published"),
        eq(testimonies.consentScope, "public"), isNull(testimonies.consentWithdrawnAt),
      ))
      .limit(1);
    if (!pub) {
      if (!(await currentUser())) return notFound();
      isPrivate = true;
    }
  }

  let size: number;
  try {
    const s = await stat(abs);
    if (!s.isFile()) return notFound();
    size = s.size;
  } catch {
    return notFound();
  }

  const ext = rel.split(".").pop()?.toLowerCase() ?? "";
  let type = MIME_BY_EXT[ext];
  if (!type) return notFound();
  // audio recorded in the browser is stored in a webm container
  if (ext === "webm" && rel.startsWith("t/")) {
    const [row] = await db.select({ mime: testimonies.fileMime }).from(testimonies).where(eq(testimonies.filePath, rel)).limit(1);
    if (row?.mime) type = row.mime;
  }

  const headers = new Headers({
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": ext === "pdf" ? `attachment; filename="athar-${parts[parts.length - 1]}"` : "inline",
    "Accept-Ranges": "bytes",
    "Cache-Control": isPrivate
      ? "private, no-store"
      : rel.startsWith("t/")
        ? "public, max-age=300" // consent can be withdrawn: keep public testimony files short-lived in caches
        : "public, max-age=31536000, immutable",
  });

  const range = req.headers.get("range");
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
  if (m && (m[1] || m[2])) {
    let start: number, end: number;
    if (m[1] === "") {
      const suffix = Number(m[2]);
      start = Math.max(0, size - suffix);
      end = size - 1;
    } else {
      start = Number(m[1]);
      end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    headers.set("Content-Length", String(end - start + 1));
    const stream = Readable.toWeb(createReadStream(abs, { start, end })) as unknown as ReadableStream;
    return new Response(stream, { status: 206, headers });
  }

  headers.set("Content-Length", String(size));
  const stream = Readable.toWeb(createReadStream(abs)) as unknown as ReadableStream;
  return new Response(stream, { status: 200, headers });
}
