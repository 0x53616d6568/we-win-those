import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Only the migration reads legacy plaintext. Web and mail processes fail closed.
export const prefix = "contact:v1:";
export function contactKey() {
  const hex = process.env.CONTACT_ENCRYPTION_KEY ?? "";
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw Error("CONTACT_ENCRYPTION_KEY must contain 32 random bytes in hex");
  return Buffer.from(hex, "hex");
}

export function encryptContact(value: string, context: string) {
  if (!value) return "";
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", contactKey(), nonce);
  cipher.setAAD(Buffer.from(prefix + context));
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return prefix + Buffer.concat([nonce, cipher.getAuthTag(), data]).toString("base64url");
}

export function decryptContact(value: string, context: string) {
  if (!value) return "";
  const bytes = Buffer.from(value.slice(prefix.length), "base64url");
  if (bytes.length <= 28 || prefix + bytes.toString("base64url") !== value) throw Error("Invalid encrypted contact");
  const decipher = createDecipheriv("aes-256-gcm", contactKey(), bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(prefix + context));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
}

export const testimonyContext = (code: string) => "testimony:" + code;
export const notificationContext = (link: string, kind: string) => "notification:" + kind + ":" + link;
