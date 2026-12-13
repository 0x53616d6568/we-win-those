// Generate static delivery variants from the existing artwork. Originals stay unchanged.
import sharp from "sharp";
const folder = new URL("../public/demo/", import.meta.url);
import { fileURLToPath } from "node:url";
const file = name => fileURLToPath(new URL(name + ".webp", folder));
await Promise.all([
  sharp(file("mosaic")).resize(440, 20).webp({ quality: 80 }).toFile(file("mosaic-strip")),
  sharp(file("mosaic")).resize(256).webp({ quality: 76 }).toFile(file("mosaic-small")),
  sharp(file("hero-stone")).resize(840, 1116, { fit: "cover", position: "centre" })
    .webp({ quality: 76 }).toFile(file("stone-portrait")),
  sharp(file("flag-crowd")).resize(960).webp({ quality: 75 }).toFile(file("flag-small")),
]);
