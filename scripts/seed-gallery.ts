/**
 * Attaches FICTIONAL gallery items and two FICTIONAL recordings to about ten published demo records, so the public gallery
 * (/{locale}/gallery) and the record pages are not empty in the demonstration.
 *
 *   npm run db:gallery        (run automatically by scripts/entrypoint.sh when DEMO_MODE=true)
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
import { martyrs, media, testimonies } from "@/db/schema";
import { UPLOAD_DIR } from "@/lib/uploads";

const IMAGES = [
  "monument-1", "dawn", "candles", "monument-3", "flag-wall", "monument-5",
  "mosaic", "monument-2", "monument-7", "monument-8", "monument-4", "monument-6",
];
type Caption = { captionAr: string; captionFr: string; captionEn: string };
const cap = (captionAr: string, captionFr: string, captionEn: string): Caption => ({ captionAr, captionFr, captionEn });
const CAPTIONS = [
  cap("صورة توضيحية — بيانات وهميّة", "Image d'illustration — données fictives", "Illustrative image — fictional data"),
  cap("مكان الذكرى في الجهة — صورة توضيحية، بيانات وهميّة", "Lieu de mémoire — illustration, données fictives", "Place of remembrance — illustration, fictional data"),
  cap("شموع الذكرى — صورة توضيحية، بيانات وهميّة", "Bougies du souvenir — illustration, données fictives", "Memorial candles — illustration, fictional data"),
];

/** Six seconds of quiet computed tones (16-bit mono WAV): no voice, no person, no third-party sound. */
function demoWav(): Buffer {
  const rate = 16_000, length = rate * 6;
  const wav = Buffer.alloc(44 + length * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + length * 2, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write("data", 36); wav.writeUInt32LE(length * 2, 40);
  for (let i = 0; i < length; i++) {
    const s = i / rate, note = [220, 261.63, 329.63][Math.floor(s / 2)], fade = Math.sin(Math.PI * ((s % 2) / 2));
    wav.writeInt16LE(Math.round(Math.sin(2 * Math.PI * note * s) * fade * 4000), 44 + i * 2);
  }
  return wav;
}

const RECORDINGS = [
  {
    kind: "audio" as const, file: "t/demo/recording.wav", mime: "audio/wav", code: "DEMOAUDIO1", title: "تسجيل صوتي توضيحي",
    body: "نصّ مرافق وهميّ: هذا المقطع نغمات آلية بلا صوت أيّ شخص. هنا يُكتب نصّ ما تقوله العائلة في التسجيل، ليقرأه من لا يسمع.",
    write: (to: string) => writeFile(to, demoWav()),
  },
  {
    kind: "video" as const, file: "t/demo/recording.mp4", mime: "video/mp4", code: "DEMOVIDEO1", title: "تسجيل مصوّر توضيحي",
    body: "نصّ مرافق وهميّ: يظهر في المقطع رسم شمعة وعبارة «تسجيل توضيحي» بثلاث لغات، دون صوت ودون أيّ شخص. هنا يُكتب نصّ الشهادة المصوّرة.",
    write: (to: string) => copyFile(path.resolve("public/demo/testimony-demo.mp4"), to),
  },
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
    const items: { kind: "photo" | "document"; rel: string; caption: Caption; write: () => Promise<void> }[] = [];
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
        caption: cap("صورة توضيحية ثانية — بيانات وهميّة", "Seconde illustration — données fictives", "Second illustration — fictional data"),
        write: () => copyFile(path.resolve("public/demo", `${img2}.webp`), path.join(UPLOAD_DIR, `m/demo/${slug}-2.webp`)),
      });
    }
    if (i === 1 || i === 6) {
      items.push({
        kind: "document",
        rel: `m/demo/${slug}-doc.pdf`,
        caption: cap("وثيقة توضيحية — بيانات وهميّة", "Document d'illustration — données fictives", "Illustrative document — fictional data"),
        write: async () => writeFile(path.join(UPLOAD_DIR, `m/demo/${slug}-doc.pdf`), await demoPdf(m.publicId)),
      });
    }
    for (const [sort, it] of items.entries()) {
      await it.write(); // refresh the file even when the row exists, so a wiped upload dir is repaired
      const [exists] = await db.select({ id: media.id }).from(media).where(eq(media.path, it.rel)).limit(1);
      if (exists) {
        await db.update(media).set(it.caption).where(eq(media.id, exists.id));
        continue;
      }
      await db.insert(media).values({ martyrId: m.id, kind: it.kind, path: it.rel, ...it.caption, sort });
      added++;
    }
  }

  // one audio and one video testimony, so both players and their companion text can be seen
  await mkdir(path.join(UPLOAD_DIR, "t", "demo"), { recursive: true });
  for (const [i, r] of RECORDINGS.entries()) {
    const m = targets[i];
    if (!m) break;
    await r.write(path.join(UPLOAD_DIR, r.file));
    await db.insert(testimonies).values({
      trackingCode: r.code, martyrId: m.id, authorName: "اسم وهمي", relation: "صلة أخرى", contact: "", kind: r.kind,
      title: r.title, body: r.body, filePath: r.file, fileMime: r.mime,
      consentScope: "public", consentAt: new Date("2026-01-14T10:00:00Z"), status: "published", isDemo: true,
    }).onConflictDoNothing({ target: testimonies.trackingCode });
  }
  console.log(`seed-gallery: ${targets.length} demo records, ${added} media rows added (files in ${UPLOAD_DIR}/m/demo).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
