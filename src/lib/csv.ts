/**
 * Small RFC 4180 CSV reader: quoted fields, doubled quotes, newlines inside quotes,
 * UTF-8 BOM, CRLF or LF, and "," or ";" as delimiter (auto-detected on the header line,
 * because spreadsheets set to French locale export with ";").
 */

export type CsvRow = { line: number; values: Record<string, string> };

export function detectDelimiter(text: string): "," | ";" | "\t" {
  let inQuotes = false;
  const count: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') inQuotes = !inQuotes;
    else if (!inQuotes && (c === "\n" || c === "\r")) break;
    else if (!inQuotes && c in count) count[c]++;
  }
  if (count[";"] > count[","] && count[";"] >= count["\t"]) return ";";
  if (count["\t"] > count[","]) return "\t";
  return ",";
}

/** Raw matrix of cells, with the 1-based line number each record starts on. */
export function parseCsvMatrix(input: string, delimiter?: string): { cells: string[]; line: number }[] {
  let text = input;
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const d = delimiter ?? detectDelimiter(text);
  const out: { cells: string[]; line: number }[] = [];
  let cells: string[] = [];
  let field = "";
  let inQuotes = false;
  let line = 1;
  let recordLine = 1;
  let touched = false; // the current record has at least one character or delimiter

  const endRecord = () => {
    cells.push(field);
    if (touched || cells.length > 1) out.push({ cells, line: recordLine });
    cells = [];
    field = "";
    touched = false;
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        if (c === "\n") line++;
        field += c;
      }
      continue;
    }
    if (c === '"' && field === "") { inQuotes = true; touched = true; continue; }
    if (c === d) { cells.push(field); field = ""; touched = true; continue; }
    if (c === "\r") continue;
    if (c === "\n") { endRecord(); line++; recordLine = line; continue; }
    field += c;
    touched = true;
  }
  if (touched || field !== "" || cells.length) endRecord();
  return out;
}

const normHeader = (h: string) => h.trim().toLowerCase().replace(/[\s-]+/g, "_");

export function parseCsv(input: string): { headers: string[]; rows: CsvRow[] } {
  return keyedRows(parseCsvMatrix(input));
}

/** Records keyed by (normalised) header name. Fully empty lines are skipped. */
export function keyedRows(matrix: { cells: string[]; line: number }[]): { headers: string[]; rows: CsvRow[] } {
  if (!matrix.length) return { headers: [], rows: [] };
  const headers = matrix[0].cells.map(normHeader);
  const rows: CsvRow[] = [];
  for (const rec of matrix.slice(1)) {
    if (rec.cells.every((c) => c.trim() === "")) continue;
    const values: Record<string, string> = {};
    headers.forEach((h, i) => { if (h) values[h] = (rec.cells[i] ?? "").trim(); });
    rows.push({ line: rec.line, values });
  }
  return { headers, rows };
}

/** JSON input: an array of flat objects using the same keys as the CSV header. */
export function parseJsonRows(input: string): { headers: string[]; rows: CsvRow[] } {
  const data: unknown = JSON.parse(input.charCodeAt(0) === 0xfeff ? input.slice(1) : input);
  if (!Array.isArray(data)) throw new Error("JSON: an array of objects is expected");
  const headers = new Set<string>();
  const rows: CsvRow[] = data.map((item, i) => {
    const values: Record<string, string> = {};
    if (item && typeof item === "object" && !Array.isArray(item)) {
      for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
        const key = normHeader(k);
        headers.add(key);
        values[key] = v == null ? "" : Array.isArray(v) ? v.join("|") : String(v).trim();
      }
    }
    return { line: i + 1, values };
  });
  return { headers: [...headers], rows };
}

/** One CSV cell, quoted when needed. Leading = + - @ are neutralised (spreadsheet formula injection). */
export function csvCell(v: unknown): string {
  let s = v == null ? "" : typeof v === "string" ? v : v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  return "﻿" + [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
