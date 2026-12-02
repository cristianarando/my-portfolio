import {
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { format } from "prettier";
import sharp from "sharp";

const srcRoot =
  process.env.MONOLITH_ASSETS_SRC ||
  path.resolve(process.cwd(), "../../micro-systems/monolit/public/assets");
const publishedRoot = path.resolve("public/monolith");

async function ensureDir(dir) {
  await mkdir(dir, { recursive: true });
}

async function totalBytes(dir) {
  let sum = 0;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      sum += await totalBytes(full);
    } else {
      sum += (await stat(full)).size;
    }
  }
  return sum;
}

async function prepare(destRoot) {
  async function copyAsset(relative) {
    const dest = path.join(destRoot, relative);
    await ensureDir(path.dirname(dest));
    await copyFile(path.join(srcRoot, relative), dest);
  }

  // 1. Landscape binary heightmaps
  await copyAsset("landscape/balanced.bin");
  await copyAsset("landscape/light.bin");

  // 2. Monolith fracture & detail maps (lossless WebP preserves exact 12-bit R/G depth channels)
  await ensureDir(path.join(destRoot, "monolith"));
  await sharp(path.join(srcRoot, "monolith/front_a_preview.png"))
    .webp({ lossless: true, effort: 6 })
    .toFile(path.join(destRoot, "monolith/front_a_preview.webp"));
  await sharp(path.join(srcRoot, "monolith/front_a.png"))
    .webp({ lossless: true, effort: 6 })
    .toFile(path.join(destRoot, "monolith/front_a.webp"));
  await sharp(path.join(srcRoot, "monolith/front_b_preview.png"))
    .webp({ quality: 90 })
    .toFile(path.join(destRoot, "monolith/front_b_preview.webp"));
  await sharp(path.join(srcRoot, "monolith/front_b.png"))
    .webp({ nearLossless: true, quality: 85 })
    .toFile(path.join(destRoot, "monolith/front_b.webp"));
  for (const name of ["front_a", "front_b"]) {
    // The RGB channels encode independent material data. Linear filtering avoids
    // ringing at fracture edges and lossless encoding preserves the result.
    const info = await sharp(path.join(srcRoot, `monolith/${name}.png`))
      .resize(1024, 2304, { kernel: sharp.kernel.linear })
      .webp({ lossless: true, effort: 6 })
      .toFile(path.join(destRoot, `monolith/${name}_light.webp`));
    if (info.width !== 1024 || info.height !== 2304)
      throw new Error(`Unexpected dimensions for ${name}_light.webp`);
  }
  await sharp(path.join(srcRoot, "monolith/rock_detail.png"))
    .webp({ quality: 84 })
    .toFile(path.join(destRoot, "monolith/rock_detail.webp"));

  // 3. Terrain textures (moon_dusted_01 at 512x512, repeated 70x with procedural detail)
  await ensureDir(path.join(destRoot, "ph/moon_dusted_01"));
  await sharp(path.join(srcRoot, "ph/moon_dusted_01/diff.webp"))
    .resize(512, 512)
    .webp({ quality: 82 })
    .toFile(path.join(destRoot, "ph/moon_dusted_01/diff.webp"));
  await sharp(path.join(srcRoot, "ph/moon_dusted_01/rough.webp"))
    .resize(512, 512)
    .webp({ quality: 82 })
    .toFile(path.join(destRoot, "ph/moon_dusted_01/rough.webp"));
  await sharp(path.join(srcRoot, "ph/moon_dusted_01/nor.jpg"))
    .resize(512, 512)
    .webp({ quality: 86 })
    .toFile(path.join(destRoot, "ph/moon_dusted_01/nor.webp"));

  // 4. Mountain textures (rock_08)
  await ensureDir(path.join(destRoot, "ph/rock_08"));
  await sharp(path.join(srcRoot, "ph/rock_08/diff.webp"))
    .resize(768, 768)
    .webp({ quality: 82 })
    .toFile(path.join(destRoot, "ph/rock_08/diff.webp"));
  await sharp(path.join(srcRoot, "ph/rock_08/rough.jpg"))
    .resize(768, 768)
    .webp({ quality: 80 })
    .toFile(path.join(destRoot, "ph/rock_08/rough.webp"));

  // 5. Rock glTF models + 512x512 WebP textures (no blob: URLs)
  const rockModels = [
    { name: "moon_rock_01", suffix: "" },
    { name: "rock_09", suffix: "_lite" },
    { name: "namaqualand_boulder_02", suffix: "_lite" },
    { name: "boulder_01", suffix: "_lite" },
  ];

  for (const { name, suffix } of rockModels) {
    const baseName = `${name}${suffix}`;
    const srcDir = path.join(srcRoot, "ph", name);
    const outDir = path.join(destRoot, "ph", name);
    await ensureDir(path.join(outDir, "textures"));

    await copyAsset(`ph/${name}/${baseName}.bin`);

    const gltf = JSON.parse(
      await readFile(path.join(srcDir, `${baseName}.gltf`), "utf8"),
    );
    for (const buffer of gltf.buffers ?? []) {
      const stored = await stat(path.join(outDir, buffer.uri));
      if (stored.size < buffer.byteLength)
        throw new Error(`Incomplete buffer ${name}/${buffer.uri}`);
    }
    for (const image of gltf.images ?? []) {
      if (!image.uri) continue;
      const webpUri = image.uri.replace(/\.jpe?g$/i, ".webp");
      const isNormal = /nor_gl/i.test(image.uri);
      await sharp(path.join(srcDir, image.uri))
        .resize(512, 512)
        .webp({ quality: isNormal ? 86 : 80 })
        .toFile(path.join(outDir, webpUri));
      image.uri = webpUri;
      image.mimeType = "image/webp";
    }
    await writeFile(
      path.join(outDir, `${baseName}.gltf`),
      await format(JSON.stringify(gltf, null, 2), { parser: "json" }),
      "utf8",
    );
  }

  const total = await totalBytes(destRoot);
  const deferredFiles = [
    "landscape/light.bin",
    "monolith/front_a.webp",
    "monolith/front_b.webp",
    "monolith/front_a_light.webp",
    "monolith/front_b_light.webp",
  ];
  let deferred = 0;
  for (const rel of deferredFiles) {
    deferred += (await stat(path.join(destRoot, rel))).size;
  }
  const initialBalanced = total - deferred;
  if (initialBalanced >= 3.1 * 1024 ** 2 || total >= 4.3 * 1024 ** 2)
    throw new Error("Prepared monolith assets exceed the delivery budget");
  console.log(
    `Prepared monolith assets: initial balanced = ${(initialBalanced / (1024 * 1024)).toFixed(2)} MiB, total on disk = ${(total / (1024 * 1024)).toFixed(2)} MiB`,
  );
}

async function moveIfPresent(source, destination) {
  try {
    await rename(source, destination);
    return true;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return false;
  }
}

async function main() {
  await ensureDir(path.dirname(publishedRoot));
  // Siblings on the same filesystem permit directory renames on Windows.
  // Only the process that created a transaction removes its files.
  const workRoot = path.resolve(".monolith-prepare");
  await ensureDir(workRoot);
  try {
    await stat(publishedRoot);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    for (const entry of await readdir(workRoot, { withFileTypes: true })) {
      if (
        entry.isDirectory() &&
        entry.name.startsWith("run-") &&
        (await moveIfPresent(
          path.join(workRoot, entry.name, "previous"),
          publishedRoot,
        ))
      )
        break;
    }
  }
  const run = await mkdtemp(path.join(workRoot, "run-"));
  const staged = path.join(run, "staged");
  const previous = path.join(run, "previous");
  let keepPrevious = false;
  try {
    await prepare(staged);
    const replaced = await moveIfPresent(publishedRoot, previous);
    try {
      // A concurrent publication wins if it already installed a nonempty tree.
      await rename(staged, publishedRoot);
    } catch (error) {
      if (replaced) {
        keepPrevious = true;
        await rename(previous, publishedRoot);
        keepPrevious = false;
      }
      throw error;
    }
  } finally {
    if (keepPrevious) {
      console.error("Previous monolith assets preserved at", previous);
    } else {
      await rm(run, { recursive: true, force: true });
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
