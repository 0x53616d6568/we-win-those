/*
 * Bakes the monument's stone and carved names into images: node scripts/wall-stone/bake-monument.mjs
 *
 * public/wall/monument/index.html normally carves every surface in the visitor's browser (8+ s on a PC,
 * about a minute on a phone). This runs that same generator once in Chrome (?generate), saves each map
 * as WebP in public/wall/monument/baked/, writes manifest.json, then photographs the finished monument
 * as the loading picture (poster.webp). Run it again after changing the names or the generator.
 */
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { readFile, mkdir, writeFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../public/wall/monument");
const out = path.join(root, "baked");

// Served from a throwaway local server: fonts do not load from file:// pages.
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".webp": "image/webp", ".json": "application/json" };
const server = createServer(async (req, res) => {
  const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
  const file = path.resolve(root, rel);
  if (!file.startsWith(root)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

// Output size of each map (width; height keeps the proportions). Colour maps keep the size the names
// need to stay legible up close; relief and roughness maps are halved where it does not show.
// The stele colour map must stay 1024 wide: the gold highlight is painted in that pixel grid.
const MAPS = {
  wall: { albedo: 2048, normal: 1024, orm: 1024 },
  trim: { albedo: 2048, normal: 1024, orm: 1024 },
  zellige: { albedo: 2048, normal: 1024, orm: 1024 },
  pediment: { albedo: 2048, normal: 1024, orm: 1024 },
  stele: { albedo: 1024, normal: 1024, orm: 512 },
};
const QUALITY = { albedo: 86, normal: 90, orm: 85 };

const browser = await chromium.launch({ channel: (process.env.BAKE_CHROME ?? "chrome") || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on("pageerror", e => console.error("page error:", e.message));
  console.log("Generating the stone in Chrome…");
  await page.goto(`${base}/index.html?generate`);
  await page.locator("#loader-overlay").waitFor({ state: "hidden", timeout: 300000 });

  const sources = await page.evaluate(() => {
    const png = c => c.toDataURL("image/png").split(",")[1];
    const set = (key, s) => ({ [`${key}-albedo`]: png(s.map.image), [`${key}-normal`]: png(s.normalMap.image), [`${key}-orm`]: png(s.ormMap.image) });
    const all = { ...set("wall", STONE_LIB.wall), ...set("trim", STONE_LIB.trim), ...set("zellige", ZELLIGE_SET), ...set("pediment", PEDIMENT_SET) };
    STELE_SURFACES.forEach((s, i) => {
      all[`stele-${i}-albedo`] = png(s.albedoBase);
      all[`stele-${i}-normal`] = png(s.normalMap.image);
      all[`stele-${i}-orm`] = png(s.ormBase);
    });
    return all;
  });

  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const hash = createHash("sha256");
  let total = 0;
  for (const [name, b64] of Object.entries(sources)) {
    const [group, kind] = [name.replace(/-\d+-/, "-").split("-")[0], name.split("-").pop()];
    const width = MAPS[group][kind];
    const buf = await sharp(Buffer.from(b64, "base64"))
      .resize({ width, withoutEnlargement: true, kernel: "lanczos3" })
      .webp({ quality: QUALITY[kind], effort: 6, smartSubsample: kind === "albedo" })
      .toBuffer({ resolveWithObject: true });
    await writeFile(path.join(out, `${name}.webp`), buf.data);
    hash.update(buf.data);
    total += buf.data.length;
    console.log(`${name}.webp  ${buf.info.width}x${buf.info.height}  ${(buf.data.length / 1024).toFixed(0)} KB`);
  }
  // names: which names the steles were carved for; the page carves them again when the register differs
  const manifest = { v: hash.digest("hex").slice(0, 12), names: await page.evaluate(() => namesSig()), files: Object.keys(sources) };
  await writeFile(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`${manifest.files.length} maps, ${(total / 1024 / 1024).toFixed(2)} MB`);

  // Loading picture: the finished monument from the opening viewpoint, without the controls
  console.log("Photographing the poster…");
  const shot = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await shot.goto(`${base}/index.html`);
  await shot.locator("#loader-overlay").waitFor({ state: "hidden", timeout: 120000 });
  await shot.addStyleTag({ content: ".hud, .demo-note, #namesPanel { display: none !important; }" });
  await shot.waitForTimeout(2500);
  const poster = await sharp(await shot.screenshot()).webp({ quality: 62, effort: 6 }).toBuffer();
  await writeFile(path.join(out, "poster.webp"), poster);
  console.log(`poster.webp  ${(poster.length / 1024).toFixed(0)} KB`);
} finally {
  await browser.close();
  server.close();
}
