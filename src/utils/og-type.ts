import { create, type Font } from "fontkit";
import { readFileSync } from "node:fs";
import path from "node:path";

const faces = {
  display: ["exo-2", 760],
  role: ["exo-2", 650],
  name: ["inter", 450],
  sans: ["inter", 480],
  bold: ["inter", 690],
  mono: ["jetbrains-mono", 520],
  address: ["jetbrains-mono", 420],
} as const;
type Face = keyof typeof faces;

const fonts = new Map<string, Font>();
function loadFace(family: string, subset: string, weight: number) {
  const file = `${family}-${subset}-wght-normal.woff2`;
  const key = file + weight;
  const cached = fonts.get(key);
  if (cached) return cached;
  const source = create(
    readFileSync(
      path.resolve("node_modules/@fontsource-variable", family, "files", file),
    ),
  );
  if (!("getVariation" in source))
    throw new Error(`Expected a variable font in ${file}`);
  const font = source.getVariation({ wght: weight });
  fonts.set(key, font);
  return font;
}

function resolveFont(ch: string, face: Face) {
  const [family, weight] = faces[face];
  const code = ch.codePointAt(0)!;
  const latin = loadFace(family, "latin", weight);
  if (latin.hasGlyphForCodePoint(code)) return latin;
  const extended = loadFace(
    family,
    /\p{Script=Cyrillic}/u.test(ch) ? "cyrillic" : "latin-ext",
    weight,
  );
  if (extended.hasGlyphForCodePoint(code)) return extended;
  const japanese = loadFace("noto-sans-jp", "japanese", weight);
  if (japanese.hasGlyphForCodePoint(code)) return japanese;
  throw new Error(`No social card glyph for ${ch} (U+${code.toString(16)})`);
}

// Shape complete runs so measurements and final outlines share kerning and
// fallback fonts, independently of the build host's installed fonts.
function typeset(value: string, face: Face, tracking: number, draw = false) {
  const runs: { font: Font; value: string }[] = [];
  for (const ch of value.normalize("NFC")) {
    const font = resolveFont(ch, face);
    const last = runs.at(-1);
    if (last?.font === font) last.value += ch;
    else runs.push({ font, value: ch });
  }
  let width = 0;
  let svg = "";
  for (const { font, value: text } of runs) {
    const { glyphs, positions } = font.layout(text);
    const em = font.unitsPerEm;
    for (const [i, glyph] of glyphs.entries()) {
      const pos = positions[i];
      if (draw && glyph.id) {
        const d = glyph.path.toSVG();
        if (d)
          svg += `<path transform="translate(${width + pos.xOffset / em} ${pos.yOffset / em}) scale(${1 / em})" d="${d}"/>`;
      }
      width += pos.xAdvance / em + tracking;
    }
  }
  return { width: width - tracking, svg };
}

const spacing = {
  display: -0.024,
  role: 0.008,
  name: 0.031,
  sans: -0.02,
  bold: -0.025,
  mono: 0.025,
  address: 0.03,
};

export function text(
  value: string,
  x: number,
  y: number,
  size: number,
  color: string,
  face: Face = "sans",
  maxWidth = Infinity,
) {
  if (!value) return "";
  const run = typeset(value, face, spacing[face], true);
  const scale = Math.min(size, maxWidth / run.width);
  return `<g fill="${color}" transform="translate(${x} ${y}) scale(${scale} ${-scale})">${run.svg}</g>`;
}

// Keep punctuation on its word, including Japanese line-end punctuation.
function words(value: string) {
  if (!/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u.test(value)) {
    return value.match(/\s*\S+/gu) || [];
  }
  const tokens: string[] = [];
  for (const { segment } of new Intl.Segmenter("ja", {
    granularity: "word",
  }).segment(value)) {
    if (
      tokens.length &&
      (/^[、。，：？！・」』）＆]/u.test(segment) ||
        /[「『（]$/u.test(tokens.at(-1)!))
    ) {
      tokens[tokens.length - 1] += segment;
    } else tokens.push(segment);
  }
  return tokens;
}

// Minimize the widest line for each possible line count. Prefer fewer lines
// when the size gain is marginal, and never ellipsize published titles.
export function fitLines(
  value: string,
  face: Face,
  width: number,
  maxSize: number,
  maxLines: number,
  maxHeight: number,
  leading = 1.04,
  wrap: "balance" | "normal" = "balance",
) {
  const parts = words(value.trim());
  const measure = (s: string) => typeset(s, face, spacing[face]).width;
  const lengths = parts.map((word) => measure(word));
  const indent = parts.map((word, i) =>
    word.trimStart() === word ? 0 : lengths[i] - measure(word.trimStart()),
  );
  let previous = new Map([[0, { widest: 0, lines: [] as string[] }]]);
  let result = { size: 0, lines: [] as string[], height: 0 };
  for (let n = 1; n <= Math.min(maxLines, parts.length); n++) {
    const next = new Map<number, { widest: number; lines: string[] }>();
    for (const [start, row] of previous) {
      let lineWidth = -indent[start];
      for (let end = start + 1; end <= parts.length; end++) {
        lineWidth += lengths[end - 1];
        const widest = Math.max(lineWidth, row.widest);
        // Normal wrapping prefers the latest break that still fits at full
        // size. If the type has to shrink, balance the lines as usual.
        const fits = wrap === "normal" && widest * maxSize <= width;
        if (!fits && (next.get(end)?.widest ?? Infinity) <= widest) continue;
        const line = parts.slice(start, end).join("").trim();
        if (line) next.set(end, { widest, lines: [...row.lines, line] });
      }
    }
    const row = next.get(parts.length);
    if (row) {
      const heightEm = 0.82 + (n - 1) * leading;
      const size = Math.min(maxSize, width / row.widest, maxHeight / heightEm);
      const orphan =
        n > 2 &&
        row.lines.some((line) =>
          /^[\p{Script=Latin}\p{Script=Cyrillic}]{1,3}$/u.test(line),
        );
      const threshold = orphan ? 1.55 : n === 3 ? 1.2 : 1.1;
      if (size > result.size * threshold)
        result = { size, lines: row.lines, height: size * heightEm };
      if (result.size === maxSize) break;
    }
    previous = next;
  }
  return result;
}
