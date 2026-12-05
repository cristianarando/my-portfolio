import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const publicDir = new URL("../public/", import.meta.url);
const source = await readFile(new URL("favicon.svg", publicDir));
const render = (size, opaque = false) => {
  const icon = sharp(source, { density: 576 }).resize(size, size);
  return (opaque ? icon.flatten({ background: "#111319" }) : icon)
    .png()
    .toBuffer();
};

const pngs = [
  ["favicon-96.png", 96, false],
  ["apple-touch-icon.png", 180, true],
  ["icon-192.png", 192, true],
  ["icon-512.png", 512, true],
];
for (const [name, size, opaque] of pngs) {
  await writeFile(new URL(name, publicDir), await render(size, opaque));
}

// ICO directory followed by full PNG frames. A native 16 px frame serves tabs.
const sizes = [16, 32, 48, 96];
const frames = await Promise.all(sizes.map((size) => render(size)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
for (const [index, size] of sizes.entries()) {
  const entry = 6 + 16 * index;
  const length = frames[index].length;
  header[entry] = size;
  header[entry + 1] = size;
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += length;
}
await writeFile(
  new URL("favicon.ico", publicDir),
  Buffer.concat([header, ...frames]),
);
