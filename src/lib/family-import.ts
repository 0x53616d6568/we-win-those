/**
 * The file that lists the people allowed to create a family in the Athar app.
 *
 * This module only reads the file and suggests martyrs. The family service owns
 * every rule about names, phones, e-mails and duplicates, for the preview and
 * the real import alike.
 */
import JSZip from "jszip";
import readSheet from "read-excel-file/node";
import { parseCsv } from "./csv";
import { normalizeArabic, normalizeLatin } from "./names";

export const MAX_FAMILY_ROWS = 500;
export const MAX_FAMILY_FILE = 2 * 1024 * 1024;

export type FamilyRow = { line: number; fullName: string; phone: string; email: string; martyrName: string; martyrId: string };
export class FamilyFileError extends Error {}

const COLUMNS = {
  fullName: ["full_name", "name", "nom_complet", "nom_et_prenom", "الاسم_الكامل", "الاسم_واللقب", "الاسم"],
  phone: ["phone", "phone_number", "telephone", "tel", "numero_de_telephone", "رقم_الهاتف", "الهاتف"],
  email: ["email", "gmail", "e_mail", "mail", "adresse_email", "البريد_الالكتروني", "البريد"],
  martyrName: ["martyr_name", "shahid_name", "shahid", "martyr", "nom_du_martyr", "اسم_الشهيد", "الشهيد"],
  martyrId: ["martyr_id", "public_id", "id_martyr", "معرف_الشهيد"],
} as const;
type Column = keyof typeof COLUMNS;
const LABELS: Record<Column, string> = {
  fullName: "الاسم الكامل", phone: "رقم الهاتف", email: "البريد الإلكتروني", martyrName: "اسم الشهيد", martyrId: "معرّف الشهيد",
};
const REQUIRED: Column[] = ["fullName", "phone", "email", "martyrName"];

const headerKey = (h: string) =>
  h.normalize("NFKD").replace(/\p{M}/gu, "").replace(/[أإآ]/g, "ا").trim().toLowerCase().replace(/[\s'’-]+/g, "_");

function decode(content: Buffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(content);
  } catch {
    return new TextDecoder("windows-1256").decode(content); // plain CSV saved by Excel on Arabic Windows
  }
}

export async function parseFamilyFile(fileName: string, content: Buffer): Promise<FamilyRow[]> {
  let csv: string;
  let offset = 0;
  if (/\.xlsx$/i.test(fileName)) {
    const sheets = await readSheet(content).catch(() => null);
    const rows = sheets?.[0]?.data;
    if (!rows) throw new FamilyFileError("تعذّرت قراءة ملف Excel.");
    // Blank leading rows are kept by the reader, so line numbers match the spreadsheet.
    while (rows[offset]?.every((c) => c == null || String(c).trim() === "")) offset++;
    csv = rows.slice(offset)
      .map((r) => r.map((c) => `"${(c == null ? "" : String(c)).replace(/[\r\n]+/g, " ").replace(/"/g, '""')}"`).join(",")).join("\n");
  } else if (/\.csv$/i.test(fileName)) {
    csv = decode(content);
  } else {
    throw new FamilyFileError("استعمل ملف xlsx أو csv. إن كان الملف بصيغة xls القديمة، افتحه في Excel واحفظه بصيغة xlsx.");
  }
  const { headers, rows } = parseCsv(csv);
  const column = (c: Column) => headers.find((h) => (COLUMNS[c] as readonly string[]).includes(headerKey(h)));
  const missing = REQUIRED.filter((c) => !column(c));
  if (missing.length) throw new FamilyFileError(`أعمدة ناقصة: ${missing.map((c) => LABELS[c]).join("، ")}.`);
  if (!rows.length) throw new FamilyFileError("لا يحتوي الملف على أيّ سطر بيانات.");
  if (rows.length > MAX_FAMILY_ROWS) throw new FamilyFileError(`أكثر من ${MAX_FAMILY_ROWS} سطر: قسّم الملف.`);
  return rows.map(({ line, values }) => {
    const v = (c: Column) => values[column(c) ?? ""] ?? "";
    return {
      line: line + offset, fullName: v("fullName").slice(0, 200), phone: v("phone").slice(0, 64), email: v("email").slice(0, 254),
      martyrName: v("martyrName").slice(0, 200), martyrId: v("martyrId").slice(0, 32),
    };
  });
}

type Named = { firstNameAr: string; lastNameAr: string; firstNameFr: string | null; lastNameFr: string | null };

/** Same name once vowels, accents and letter variants are ignored. A near match is only ever a suggestion. */
export function sameMartyrName(input: string, m: Named): boolean {
  const ar = normalizeArabic(input);
  const fr = normalizeLatin(input);
  return (!!ar && ar === normalizeArabic(`${m.firstNameAr} ${m.lastNameAr}`))
    || (!!fr && fr === normalizeLatin(`${m.firstNameFr ?? ""} ${m.lastNameFr ?? ""}`));
}

/** Empty workbook with the expected columns. The phone column is text, so Excel keeps "+" and zeros. */
export async function familyTemplate(): Promise<Buffer> {
  const ns = "http://schemas.openxmlformats.org/";
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const headers = [...REQUIRED, "martyrId" as const].map((c) => LABELS[c]);
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `${xml}<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/></Types>`);
  zip.file("_rels/.rels", `${xml}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  zip.file("xl/workbook.xml", `${xml}<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships"><sheets><sheet name="العائلات" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `${xml}<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${ns}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file("xl/styles.xml", `${xml}<styleSheet xmlns="${ns}spreadsheetml/2006/main"><fonts count="1"><font/></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf numFmtId="49" applyNumberFormat="1"/></cellXfs></styleSheet>`);
  zip.file("xl/worksheets/sheet1.xml", `${xml}<worksheet xmlns="${ns}spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><cols><col min="1" max="5" width="28" style="1" customWidth="1"/></cols><sheetData><row r="1">${headers.map((h, i) => `<c r="${"ABCDE"[i]}1" s="1" t="inlineStr"><is><t>${h}</t></is></c>`).join("")}</row></sheetData></worksheet>`);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
