import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, createHmac } from "node:crypto";
import { Secret, TOTP } from "otpauth";
import { appSecret, randomCode } from "./crypto";

function key() {
  const secret = appSecret();
  if (process.env.NODE_ENV === "production" && (secret.length < 32 || secret.startsWith("CHANGE_ME"))) throw Error("Use a strong APP_SECRET");
  return createHmac("sha256", secret).update("athar/admin/mfa/v1").digest();
}

export function seal(value: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

export function openSecret(value: string, context: string) {
  const data = Buffer.from(value, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString();
}

export function newSetup() {
  return { secret: new Secret({ size: 20 }).base32, codes: Array.from({ length: 8 }, () => randomCode(16)) };
}

export function authenticator(email: string, secret: string) {
  return new TOTP({ issuer: "Athar", label: email, secret, period: 30, digits: 6, algorithm: "SHA1" });
}

export function matchStep(email: string, secret: string, token: string, timestamp = Date.now()) {
  if (!/^[0-9]{6}$/.test(token)) return null;
  const delta = authenticator(email, secret).validate({ token, timestamp, window: 1 });
  return delta === null ? null : Math.floor(timestamp / 30000) + delta;
}
