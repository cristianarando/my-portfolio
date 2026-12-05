import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const publicDir = new URL("../public/", import.meta.url);
const tileSvgText = await readFile(new URL("favicon.svg", publicDir), "utf8");
const pathMatch = tileSvgText.match(/<path\b[^>]*?(?:\/>|<\/path>)/s);
if (!pathMatch) {
  throw new Error("Could not extract glyph <path> from public/favicon.svg");
}
const glyphPath = pathMatch[0];

const createFullBleedSvg = (scale) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#111319"/>
  <g transform="translate(32 32) scale(${scale}) translate(-32 -32)">
    ${glyphPath}
  </g>
</svg>
`,
  );

const tileSvg = Buffer.from(tileSvgText);
const appleSvg = createFullBleedSvg(0.86);
const maskableSvg = createFullBleedSvg(0.8);

const render = (svgBuffer, size, opaque = false) => {
  const icon = sharp(svgBuffer, { density: 576 }).resize(size, size);
  return (opaque ? icon.flatten({ background: "#111319" }) : icon)
    .png()
    .toBuffer();
};

const pngs = [
  ["favicon-96.png", tileSvg, 96, false],
  ["icon-192.png", tileSvg, 192, false],
  ["icon-512.png", tileSvg, 512, false],
  ["apple-touch-icon.png", appleSvg, 180, true],
  ["icon-192-maskable.png", maskableSvg, 192, true],
  ["icon-512-maskable.png", maskableSvg, 512, true],
];
for (const [name, svgBuffer, size, opaque] of pngs) {
  await writeFile(
    new URL(name, publicDir),
    await render(svgBuffer, size, opaque),
  );
}

// ICO directory followed by full PNG frames. A native 16 px frame serves tabs.
const sizes = [16, 32, 48, 96];
const frames = await Promise.all(
  sizes.map((size) => render(tileSvg, size, false)),
);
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
