import { readFile, writeFile } from "node:fs/promises";
import { format } from "prettier";
import sharp from "sharp";
import { SITE } from "../src/config/site.ts";

// The Portfolio Engine cover is a capture of the real English homepage.
const cover = await readFile("src/assets/images/projects/my-portfolio.webp");
const { width, height } = await sharp(cover).metadata();
const manifestPath = "public/site.webmanifest";
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
manifest.name = SITE.title;
manifest.short_name = SITE.name;
manifest.description = SITE.description;
const preview = manifest.screenshots.find(
  (item: { src: string }) => item.src === "/screenshot.webp",
);
if (!preview) throw new Error("Missing homepage screenshot in the manifest");
preview.sizes = `${width}x${height}`;
await Promise.all([
  writeFile("public/screenshot.webp", cover),
  writeFile(
    manifestPath,
    await format(JSON.stringify(manifest), { filepath: manifestPath }),
  ),
]);
console.log(`Updated the manifest and PWA screenshot (${preview.sizes}).`);
