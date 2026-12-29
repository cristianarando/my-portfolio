import sharp, { type Sharp } from "sharp";
import type { IllustratedCard } from "./og-data.ts";

const captionedCovers = new Set([
  "logical-fallacies",
  "seven-levels-of-logical-thinking",
  "strategic-pessimism",
  "notes-from-underground",
]);

function artwork(card: IllustratedCard) {
  if (card.slug === "kerr-spacetime-workstation") {
    return sharp("src/assets/images/black-hole.webp");
  }
  const image = sharp(card.image);
  if (card.section === "projects") {
    return image.extract({ left: 387, top: 62, width: 826, height: 778 });
  }
  // Crop out the English caption below the illustration on localized cards.
  if (
    card.section === "series" ||
    (card.slug && captionedCovers.has(card.slug))
  ) {
    return image.extract({ left: 172, top: 42, width: 680, height: 680 });
  }
  return image;
}

function embed(
  data: Buffer,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  return `<image x="${x}" y="${y}" width="${width}" height="${height}" xlink:href="data:image/png;base64,${data.toString("base64")}"/>`;
}

async function photo(
  image: Sharp,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const pixels = await image.resize(width, height).png().toBuffer();
  return embed(pixels, x, y, width, height);
}

const portrait = "src/assets/images/me.webp";
let avatar: Promise<string> | undefined;
export function bylinePhoto() {
  return (avatar ??= photo(sharp(portrait), 0, 0, 56, 56));
}

export async function homeArt() {
  const [sky, author] = await Promise.all([
    photo(sharp("src/assets/images/og/kerr-sky.webp"), 684, 0, 516, 630),
    photo(sharp(portrait).grayscale(), 89, 149, 95, 95),
  ]);
  return sky + author;
}

export function focusArt(card: IllustratedCard) {
  return photo(artwork(card), 524, 0, 676, 630);
}

export async function pressArt(card: IllustratedCard) {
  const screenshot =
    (card.section === "project" &&
      card.slug !== "kerr-spacetime-workstation") ||
    card.slug === "my-final-project";
  if (!screenshot) return photo(artwork(card).grayscale(), 612, 0, 588, 630);

  // Fit the full screenshot inside the diagonal opening over a blurred copy.
  const original = sharp(card.image).grayscale();
  const backdrop = await original
    .clone()
    .resize(295, 315)
    .blur(12)
    .linear(0.24, 19)
    .png()
    .toBuffer();
  const { data, info } = await original
    .resize({ width: 418, height: 270, fit: "inside" })
    .png()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  return (
    embed(backdrop, 610, 0, 590, 630) +
    `<g transform="translate(946 315)">
       <rect x="${-w / 2 - 7}" y="${-h / 2 - 7}" width="${w + 14}" height="${h + 14}" fill="#080b0e" stroke="#8d949d"/>
       ${embed(data, -w / 2, -h / 2, w, h)}
     </g>`
  );
}
