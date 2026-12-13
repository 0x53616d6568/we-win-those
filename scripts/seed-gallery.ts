/**
 * Attaches FICTIONAL gallery items to about ten published demo records, so the public gallery
 * (/{locale}/gallery) and the record pages are not empty in the demonstration.
 *
 *   npx tsx --conditions=react-server scripts/seed-gallery.ts
 *
 * Only the bundled illustrative images of public/demo are used (memorials, landscapes, candles, flag,
 * mosaic): no image of any person. Files are copied to UPLOAD_DIR/m/demo/… so /media serves them, and
 * two small demonstration PDF documents are generated. Idempotent: running it again changes nothing.
 * Everything is attached to is_demo records only, so "remove demo data" removes it too.
 */
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, asc, eq } from "drizzle-orm";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db, pool } from "@/db";
import { martyrs, media } from "@/db/schema";
import { UPLOAD_DIR } from "@/lib/uploads";

const IMAGES = [
  "monument-1", "dawn", "candles", "monument-3", "flag-wall", "monument-5",
  "mosaic", "monument-2", "monument-7", "monument-8", "monument-4", "monument-6",
];
const CAPTIONS = [
  "صورة توضيحية — بيانات وهميّة",
  "مكان الذكرى في الجهة — صورة توضيحية، بيانات وهميّة",
  "شموع الذكرى — صورة توضيحية، بيانات وهميّة",
];

async function demoPdf(publicId: string): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  page.drawRectangle({ x: 0, y: 830, width: 595, height: 12, color: rgb(0.784, 0.063, 0.18) });
  page.drawText("ATHAR - Document de demonstration", { x: 60, y: 760, size: 20, font: bold, color: rgb(0.12, 0.09, 0.08) });
  page.drawText(`Dossier ${publicId}`, { x: 60, y: 725, size: 13, font, color: rgb(0.54, 0.39, 0.09) });
  const lines = [
    "Ce document est FICTIF. Il illustre l'emplacement des pieces d'archives",
    "(actes, coupures de presse, attestations) que la Fondation Fidaa",
    "rattachera aux dossiers. Aucune donnee reelle n'y figure.",
    "",
    "This document is FICTIONAL demonstration data.",
  ];
  lines.forEach((l, i) => page.drawText(l, { x: 60, y: 670 - i * 20, size: 12, font, color: rgb(0.3, 0.25, 0.23) }));
  return Buffer.from(await doc.save());
}

async function main() {
  const targets = await db
    .select({ id: martyrs.id, publicId: martyrs.publicId })
    .from(martyrs)
    .where(and(eq(martyrs.isDemo, true), eq(martyrs.status, "published")))
    .orderBy(asc(martyrs.id))
    .limit(10);
  await mkdir(path.join(UPLOAD_DIR, "m", "demo"), { recursive: true });

  let added = 0;
  for (const [i, m] of targets.entries()) {
    const slug = m.publicId.toLowerCase();
    const items: { kind: "photo" | "document"; rel: string; caption: string; write: () => Promise<void> }[] = [];
    const img = IMAGES[i % IMAGES.length];
    items.push({
      kind: "photo",
      rel: `m/demo/${slug}-1.webp`,
      caption: CAPTIONS[i % CAPTIONS.length],
      write: () => copyFile(path.resolve("public/demo", `${img}.webp`), path.join(UPLOAD_DIR, `m/demo/${slug}-1.webp`)),
    });
    if (i % 3 === 0) {
      const img2 = IMAGES[(i + 5) % IMAGES.length];
      items.push({
        kind: "photo",
        rel: `m/demo/${slug}-2.webp`,
        caption: "صورة توضيحية ثانية — بيانات وهميّة",
        write: () => copyFile(path.resolve("public/demo", `${img2}.webp`), path.join(UPLOAD_DIR, `m/demo/${slug}-2.webp`)),
      });
    }
    if (i === 1 || i === 6) {
      items.push({
        kind: "document",
        rel: `m/demo/${slug}-doc.pdf`,
        caption: "وثيقة توضيحية — بيانات وهميّة",
        write: async () => writeFile(path.join(UPLOAD_DIR, `m/demo/${slug}-doc.pdf`), await demoPdf(m.publicId)),
      });
    }
    for (const [sort, it] of items.entries()) {
      await it.write(); // refresh the file even when the row exists, so a wiped upload dir is repaired
      const [exists] = await db.select({ id: media.id }).from(media).where(eq(media.path, it.rel)).limit(1);
      if (exists) continue;
      await db.insert(media).values({ martyrId: m.id, kind: it.kind, path: it.rel, captionAr: it.caption, sort });
      added++;
    }
  }
  console.log(`seed-gallery: ${targets.length} demo records, ${added} media rows added (files in ${UPLOAD_DIR}/m/demo).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
