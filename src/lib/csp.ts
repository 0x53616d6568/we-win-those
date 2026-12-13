import { randomBytes } from "node:crypto";

function mapOrigin(template: string) {
  try {
    const url = new URL(template.replace("{s}", "a"));
    if (!["http:", "https:"].includes(url.protocol)) return "";
    return template.includes("{s}.") ? url.origin.replace("//a.", "//*.") : url.origin;
  } catch {
    return "";
  }
}

export function pagePolicy(dev = process.env.NODE_ENV !== "production") {
  const nonce = randomBytes(24).toString("base64");
  const tile = mapOrigin(process.env.NEXT_PUBLIC_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png");
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "script-src-attr 'none'",
    // React positioning and Leaflet markers use style attributes. Dev hot reload adds style tags.
    "style-src 'self'",
    `style-src-elem 'self' ${dev ? "'unsafe-inline'" : "'nonce-" + nonce + "'"}`,
    "style-src-attr 'unsafe-inline'",
    `img-src 'self' data: blob: ${tile}`.trim(),
    "media-src 'self' blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  return { policy, nonce };
}
