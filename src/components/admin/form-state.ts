import type { z } from "zod";

/** What every back-office form action returns to its form. */
export type FormState = {
  error?: string;
  ok?: string;
  fields?: Record<string, string>; // per-field validation messages
  values?: Record<string, string>; // what the user typed, so a failed submit does not lose it
};

export type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

export function valuesOf(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v === "string" && !/password/i.test(k) && !k.startsWith("$")) out[k] = v;
  }
  return out;
}

export function fail(fd: FormData, error: string, fields?: Record<string, string>): FormState {
  return { error, fields, values: valuesOf(fd) };
}

export function zodFail(fd: FormData, err: z.ZodError): FormState {
  const fields: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "");
    if (k && !fields[k]) fields[k] = i.message;
  }
  return fail(fd, "تعذّر الحفظ: راجع الحقول المشار إليها.", fields);
}

/** FormData → plain object of trimmed strings (files are ignored). */
export function formObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") out[k] = v.trim();
  return out;
}

const UPLOAD_MSG: Record<string, string> = {
  empty: "لم يقع اختيار ملف.",
  too_large: "حجم الملف يتجاوز الحدّ المسموح به.",
  type: "نوع الملف غير مقبول (الصور: JPEG / PNG / WebP، الوثائق: PDF).",
  scanner_unavailable: "الفحص الأمني غير متاح حالياً. لم يُحفظ الملف. حاول مجدداً لاحقاً.",
  infected: "رفض مضادّ الفيروسات هذا الملف.",
  corrupt: "تعذّرت قراءة الصورة: الملف تالف.",
};

/** Arabic message for an UploadError thrown by src/lib/uploads.ts (matched on its `code`). */
export function uploadErrorMessage(e: unknown): string {
  const code = (e as { code?: string } | null)?.code;
  return (code && UPLOAD_MSG[code]) || "تعذّر رفع الملف.";
}
