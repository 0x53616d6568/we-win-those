import QRCode from "qrcode";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type QrFormat = "png" | "svg" | "pdf";
export const QR_FORMATS: QrFormat[] = ["png", "svg", "pdf"];
export const isQrFormat = (v: string | null | undefined): v is QrFormat => !!v && (QR_FORMATS as string[]).includes(v);

const siteUrl = () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** What the plaque next to a memorial points to: the short, language-neutral landing URL. */
export const qrTarget = (qrCode: string) => `${siteUrl()}/q/${qrCode}`;

// Level H keeps the code readable with up to ~30 % damage: plaques live outdoors.
const BASE = { errorCorrectionLevel: "H" as const, margin: 4 };

export function qrPng(qrCode: string, size = 1200): Promise<Buffer> {
  return QRCode.toBuffer(qrTarget(qrCode), { ...BASE, type: "png", width: size });
}

export function qrSvg(qrCode: string): Promise<string> {
  return QRCode.toString(qrTarget(qrCode), { ...BASE, type: "svg" });
}

/** pdf-lib's standard fonts only cover WinAnsi: keep what they can draw, drop the rest. */
function winAnsi(s: string): string {
  return s.replace(/[^\x20-\x7e -ÿ]/g, "").replace(/\s+/g, " ").trim();
}

/**
 * A5 portrait plaque: large centred QR, the memorial's Latin name and "ATHAR" underneath.
 * The standard PDF fonts cannot draw Arabic, so the PDF text is Latin only and the QR is embedded
 * as a PNG. For a plaque carrying the Arabic name, use the HTML print sheet (/admin/monuments/print):
 * the browser shapes and prints Arabic correctly.
 */
export async function qrPdf(qrCode: string, latinName: string): Promise<Uint8Array> {
  const W = 419.53, H = 595.28; // A5 in points
  const pdf = await PDFDocument.create();
  pdf.setTitle(`ATHAR - ${winAnsi(latinName) || qrCode}`);
  pdf.setCreator("Athar");
  const page = pdf.addPage([W, H]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const png = await pdf.embedPng(await qrPng(qrCode, 1200));

  const side = 300;
  const x = (W - side) / 2;
  const y = H - 70 - side;
  page.drawRectangle({ x: 18, y: 18, width: W - 36, height: H - 36, borderColor: rgb(0.2, 0.2, 0.2), borderWidth: 0.8 });
  page.drawImage(png, { x, y, width: side, height: side });

  const centre = (text: string, size: number, font: typeof bold, yy: number, color = rgb(0.08, 0.08, 0.08)) => {
    let s = size;
    while (s > 8 && font.widthOfTextAtSize(text, s) > W - 70) s -= 1;
    page.drawText(text, { x: (W - font.widthOfTextAtSize(text, s)) / 2, y: yy, size: s, font, color });
  };

  const name = winAnsi(latinName);
  if (name) centre(name, 20, bold, y - 42);
  centre("ATHAR", 30, bold, y - 96);
  centre("Digital register of the memory of the revolution", 10, regular, y - 116, rgb(0.3, 0.3, 0.3));
  centre(qrTarget(qrCode), 9, regular, 38, rgb(0.35, 0.35, 0.35));
  return pdf.save();
}

export async function qrFile(
  format: QrFormat,
  mo: { qrCode: string; nameEn: string; nameFr: string },
): Promise<{ body: Buffer | string | Uint8Array; contentType: string }> {
  if (format === "svg") return { body: await qrSvg(mo.qrCode), contentType: "image/svg+xml; charset=utf-8" };
  if (format === "pdf") return { body: await qrPdf(mo.qrCode, mo.nameFr || mo.nameEn), contentType: "application/pdf" };
  return { body: await qrPng(mo.qrCode), contentType: "image/png" };
}
