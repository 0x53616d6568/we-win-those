import { tidy } from "./moderation";

export const KINDS = ["text", "photo", "audio", "video", "document"] as const;
export type Kind = (typeof KINDS)[number];
export const RELATIONS = ["mother", "father", "sibling", "spouse", "child", "relative", "friend", "other"] as const;
export const SCOPES = ["public", "researchers", "archive"] as const;

export const limits = {
  hint: { min: 3, max: 160 },
  title: { max: 160 },
  body: { min: 10, max: 20_000 },
  authorName: { min: 2, max: 120 },
  contact: { min: 5, max: 160 },
} as const;

export function cleanLine(field: "authorName" | "contact" | "hint" | "title", value: string) {
  return tidy(value, limits[field].max);
}

export function cleanBody(value: string) {
  return value.replace(/\r\n/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

export function needsBody(kind: Kind) {
  return kind === "text" || kind === "audio" || kind === "video";
}
