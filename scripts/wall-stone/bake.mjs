/*
 * Bakes the wall's procedural stone into images: node scripts/wall-stone/bake.mjs
 * Runs stonegen.js in headless Chrome (it needs <canvas>), then encodes WebP
 * with sharp into public/wall/gl/stone/. Deterministic: same seeds, same maps.
 */
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, "../../public/wall/gl/stone");
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ channel: (process.env.BAKE_CHROME ?? "chrome") || undefined }); // installed Chrome; BAKE_CHROME="" uses Playwright's own
const page = await browser.newPage();
await page.addScriptTag({ content: await readFile(path.join(here, "stonegen.js"), "utf8") });

// colour maps get a little lossy compression; data maps (normal, occlusion/roughness) stay sharper
const QUALITY = { albedo: 88, normal: 90, orm: 90, flag: 90 };

async function save(name, kind, png) {
  const file = path.join(out, name === kind ? `${name}.webp` : `${name}_${kind}.webp`);
  const info = await sharp(png).webp({ quality: QUALITY[kind], effort: 6 }).toFile(file);
  console.log(`${path.relative(process.cwd(), file)}  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(0)} KB`);
}

for (const name of ["wall", "trim", "honed", "zellige"]) {
  const t0 = Date.now();
  const maps = await page.evaluate((name) => {
    const set = window.WallStone[name]();
    const png = (rgba) => {
      const c = document.createElement("canvas");
      c.width = set.W;
      c.height = set.H;
      c.getContext("2d").putImageData(new ImageData(rgba, set.W, set.H), 0, 0);
      return c.toDataURL("image/png").split(",")[1];
    };
    return { albedo: png(set.albedo), normal: png(set.normal), orm: png(set.orm) };
  }, name);
  console.log(`${name}: generated in ${Date.now() - t0} ms`);
  for (const kind of ["albedo", "normal", "orm"]) await save(name, kind, Buffer.from(maps[kind], "base64"));
}

const flag = await page.evaluate(() => window.WallStone.flag().toDataURL("image/png").split(",")[1]);
await save("flag", "flag", Buffer.from(flag, "base64"));

await browser.close();
