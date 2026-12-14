import { z } from "zod";

const copy = {
  ar: {
    received: "وصلتنا شهادتكم وستراجعها مؤسسة فداء قبل أي نشر.",
    in_review: "شهادتكم الآن قيد المراجعة من قبل مؤسسة فداء.",
    published: "نُشرت شهادتكم في السجل الرقمي. شكراً لمساهمتكم في حفظ الذاكرة.",
    rejected: "تعذّر نشر شهادتكم في صيغتها الحالية.",
    reason: "السبب", code: "رمز المتابعة", title: "متابعة شهادتكم",
  },
  fr: {
    received: "La Fondation Fidaa a reçu votre témoignage et l’examinera avant toute publication.",
    in_review: "La Fondation Fidaa examine votre témoignage.",
    published: "Votre témoignage a été publié. Merci de contribuer à la préservation de la mémoire.",
    rejected: "Votre témoignage ne peut pas être publié en l’état.",
    reason: "Motif", code: "Code de suivi", title: "Suivi de votre témoignage",
  },
  en: {
    received: "The Fidaa Foundation received your testimony and will review it before publication.",
    in_review: "The Fidaa Foundation is reviewing your testimony.",
    published: "Your testimony has been published. Thank you for helping preserve this history.",
    rejected: "Your testimony could not be published in its current form.",
    reason: "Reason", code: "Tracking code", title: "Your testimony update",
  },
};

type Stage = "received" | "in_review" | "published" | "rejected";
export const isEmail = (value: string) => z.string().email().safeParse(value).success;

// Pin the destination at enqueue time. Only the matching worker can claim a row.
export function mailQueue(eligible = true) {
  if (!eligible) return "stored";
  if (process.env.MAIL_DELIVERY === "gmail") return "gmail_queued";
  return process.env.MAILPIT_ENABLED === "true" ? "queued" : "stored";
}

export const securitySubjects: Record<string, string> = {
  "security.account": "محاولات دخول متكررة لحساب واحد",
  "security.ip": "محاولات دخول متكررة من مصدر واحد",
  "security.mfa": "تكرار فشل التحقق بخطوتين",
  "security.access": "تكرار رفض الوصول",
  "security.infected": "حظر ملف مشبوه",
  "security.scanner_unavailable": "تعذّر فحص ملف مرفوع",
};

export function securityQueue() {
  switch (process.env.SECURITY_MAIL_DELIVERY) {
    case "gmail": return "security_gmail_queued";
    case "mailpit": return "security_queued";
    case undefined: case "": return mailQueue();
    default: return "stored";
  }
}

export function familyNotice(locale: string, stage: Stage, code: string, note = "") {
  const lang = locale === "fr" || locale === "en" ? locale : "ar";
  const t = copy[lang];
  const reason = stage === "rejected" && note ? "\n" + t.reason + ": " + note : "";
  return {
    kind: "testimony." + stage,
    message: t[stage] + reason + "\n" + t.code + ": " + code,
    link: "/" + lang + "/track?code=" + encodeURIComponent(code),
  };
}

export function mailContent(row: { kind: string; message: string; link: string }, origin: string, external = false) {
  const lang = row.link.startsWith("/fr/") ? "fr" : row.link.startsWith("/en/") ? "en" : "ar";
  const subject = row.kind.startsWith("security.") ? "تنبيه أمني — " + (securitySubjects[row.kind] ?? "مركز الأمن") :
    row.kind === "testimony.new" ? "شهادة جديدة في انتظار المراجعة" : copy[lang].title;
  const url = new URL(row.link, origin);
  if (url.origin !== new URL(origin).origin) throw Error("Invalid notification link");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const includeLink = !external || (!local && url.protocol === "https:");
  return { subject: "Athar | " + subject, text: row.message + (includeLink ? "\n\n" + url.href : "") };
}
