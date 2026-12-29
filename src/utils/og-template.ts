import sharp from "sharp";
import { ogDesignBySection } from "../config/og.ts";
import { SITE } from "../config/site.ts";
import { useTranslations, type Lang } from "../i18n/ui.ts";
import type { ContentCard, OGCardData } from "./og-data.ts";
import { bylinePhoto, focusArt, homeArt, pressArt } from "./og-photo.ts";
import { fitLines, text } from "./og-type.ts";

const domain = new URL(SITE.url).hostname;
const black = "#0a0b0d";
const white = "#f7f8fa";
const gray = "#424951";
const silver = "#b8c0ca";
const background = (color: string) =>
  `<rect width="1200" height="630" fill="${color}"/>`;

function codeMark(x: number, y: number, color: string, scale = 1) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" stroke="${color}" stroke-width="${4.125 / scale}" fill="none" stroke-linejoin="round" stroke-linecap="round">
    <path d="M20.5 13 9.5 27.5l11 9M43.5 27.5 54.5 36.5l-11 14.5M36.5 12 27.5 52"/>
  </g>`;
}

async function home(lang: Lang) {
  const leading = lang === "ja" ? 1.17 : 1.01;
  const { size, lines } = fitLines(
    useTranslations(lang)("home.subtitle"),
    "role",
    572,
    54.5,
    2,
    114,
    leading,
    "normal",
  );
  return (
    background("#0c0c0c") +
    (await homeArt()) +
    text(SITE.name, 208, 206, 40, "#ebebeb", "name", 455) +
    lines
      .map((line, i) =>
        text(line, 87, 325 + i * size * leading, size, "#ededed", "role"),
      )
      .join("") +
    codeMark(82, 415, "#a8a8a8") +
    text(domain, 161, 454, 25.3, "#acacac", "address")
  );
}

// The search artwork is a technical drawing, kept in the SVG until rasterization.
function atlas() {
  const ticks = Array.from(
    { length: 60 },
    (_, i) =>
      `<path d="M0-256v${i % 5 ? 4 : 15}" opacity="${i % 5 ? 0.28 : 0.8}" transform="rotate(${i * 6})"/>`,
  ).join("");
  return `<defs>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0H0V48" fill="none" stroke="currentColor" stroke-width="1"/>
    </pattern>
    <linearGradient id="slab" x2=".84" y2="1">
      <stop stop-color="#b8c4cf"/>
      <stop offset=".43" stop-color="#fcfcfa"/>
      <stop offset="1" stop-color="#eef0f2"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#eff2f4"/>
  <rect width="1200" height="630" color="#455363" fill="url(#grid)" opacity=".16"/>
  <g transform="translate(306 316) scale(.91)" color="#151b21">
    <g fill="none" stroke="currentColor" stroke-width=".9">
      <circle r="247" opacity=".36" stroke-dasharray="2 6"/>
      <circle r="223" opacity=".21"/>
      <path d="M-285 0H285M0-285V285" opacity=".23"/>
      ${ticks}
      <ellipse rx="310" ry="108" transform="rotate(-38)" opacity=".31"/>
      <circle cx="223" r="4" fill="currentColor"/>
      <circle cy="-223" r="3" fill="currentColor"/>
    </g>
    <g transform="translate(-31 -34)" stroke="currentColor" fill="none">
      <path d="M94 94 213 213" stroke-width="27" stroke-linecap="round"/>
      <circle r="139" stroke-width="8" fill="url(#slab)"/>
      <circle r="32" opacity=".52"/><circle r="61" opacity=".52" stroke-dasharray="2 4"/>
      <circle r="90" opacity=".52"/><circle r="119" opacity=".52" stroke-dasharray="2 4"/>
      <path d="M-106 0H106M0-106V106M-27-27 27 27M-27 27 27-27"/>
      <circle r="9" fill="currentColor"/>
    </g>
  </g>
  <path d="M623 114h507M623 405h507" stroke="${black}" opacity=".4"/>`;
}

const columns = {
  press: {
    x: 88,
    width: 482,
    maxSize: 132,
    maxHeight: 268,
    ink: black,
    detail: gray,
  },
  focus: {
    x: 88,
    width: 568,
    maxSize: 132,
    maxHeight: 268,
    ink: white,
    detail: silver,
  },
  atlas: {
    x: 625,
    width: 512,
    maxSize: 112,
    maxHeight: 244,
    ink: black,
    detail: gray,
  },
};

function titleBlock(card: ContentCard) {
  const { x, width, maxSize, maxHeight, ink, detail } =
    columns[ogDesignBySection[card.section]];
  const leading =
    /[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u.test(card.title)
      ? 1.15
      : 0.99;
  const sub = fitLines(card.subtitle, "sans", width, 32, 2, 74, 1.2);
  const gap = card.subtitle ? 25 : 0;
  const title = fitLines(
    card.title,
    "display",
    width,
    maxSize,
    3,
    maxHeight - sub.height - gap,
    leading,
  );
  const top = 260 - (title.height + gap + sub.height) / 2;
  const lines = title.lines.map((line, i) =>
    text(
      line,
      x,
      top + title.size * (0.74 + leading * i),
      title.size,
      ink,
      "display",
      width,
    ),
  );
  const subtitle = sub.lines.map((line, i) =>
    text(
      line,
      x,
      top + title.height + gap + sub.size * (0.74 + i * 1.2),
      sub.size,
      detail,
      "sans",
      width,
    ),
  );
  return lines.join("") + subtitle.join("");
}

async function content(card: ContentCard) {
  const design = ogDesignBySection[card.section];
  const { x, width, ink, detail } = columns[design];
  const t = useTranslations(card.lang);
  const section =
    card.section === "article"
      ? t("blog.title")
      : card.section === "project"
        ? t("projects.title")
        : "";
  const label = section ? `${domain} / ${section}` : domain;
  let art;
  if (card.section === "search") {
    art = atlas();
  } else if (design === "focus") {
    art =
      background(black) +
      (await focusArt(card)) +
      `<defs><linearGradient id="shade">
        <stop offset=".44" stop-color="${black}"/><stop offset=".55" stop-color="${black}" stop-opacity=".78"/><stop offset=".72" stop-color="${black}" stop-opacity="0"/>
      </linearGradient></defs>` +
      background("url(#shade)");
  } else {
    art =
      background("#f3f4f2") +
      `<defs><clipPath id="blade"><path d="M756 0H1200V630H610Z"/></clipPath></defs>
       <g clip-path="url(#blade)">${await pressArt(card)}</g>
       <path d="M710 0H728L580 630H562Z" fill="${black}"/>`;
  }

  // Keep the byline above the link label in compact feeds.
  return (
    art +
    codeMark(x - 7, 55, ink, 0.75) +
    text(label, x + 55, 86, 21, ink, "mono", 480) +
    titleBlock(card) +
    `<g transform="translate(${x} 422)">
      <clipPath id="portrait"><circle cx="28" cy="28" r="28"/></clipPath>
      <g clip-path="url(#portrait)">${await bylinePhoto()}</g>
      ${text(SITE.name, 73, 21, 23, ink, "bold")}
      ${text(card.meta, 73, 51, 18, detail, "mono", Math.min(width, 550) - 73)}
    </g>`
  );
}

export async function renderOGPng(card: OGCardData): Promise<Buffer> {
  if (card.section === "quiet-north") {
    return sharp("src/games/quiet-north/assets/cover.webp")
      .resize(1200, 630)
      .removeAlpha()
      .png({ compressionLevel: 7 })
      .toBuffer();
  }
  const body =
    card.section === "home" ? await home(card.lang) : await content(card);
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630">${body}</svg>`,
  );
  const draw = () =>
    sharp(svg).removeAlpha().png({ compressionLevel: 7 }).toBuffer();
  try {
    return await draw();
  } catch (error) {
    // libvips can fail transiently during concurrent SVG rasterization.
    if (
      !(error instanceof Error) ||
      !error.message.includes("svgload_buffer: SVG rendering failed")
    )
      throw error;
    console.warn(
      `Retrying Open Graph preview for ${card.lang} / ${card.section}`,
    );
    return draw();
  }
}
