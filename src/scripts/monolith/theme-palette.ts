export interface MonolithThemePalette {
  skyTop: string;
  skyHorizon: string;
  skyGlow: string;
  fog: string;
  mist: string;
  fractureCore: string;
  fractureHot: string;
  fractureLight: string;
  warpAccent: readonly [number, number, number];
}

const THEME_ACCENTS: Record<
  string,
  {
    glowTint: string;
    fracture: string;
    warpRgb: readonly [number, number, number];
  }
> = {
  business: {
    glowTint: "#9fb5d6",
    fracture: "#8db8f0",
    warpRgb: [0.68, 0.78, 0.94],
  },
  light: {
    glowTint: "#a9bddb",
    fracture: "#8cb4ec",
    warpRgb: [0.72, 0.82, 0.96],
  },
  sunset: {
    glowTint: "#e2a278",
    fracture: "#e89a66",
    warpRgb: [0.94, 0.64, 0.45],
  },
  aurora: {
    glowTint: "#6fd1b4",
    fracture: "#5fd8b5",
    warpRgb: [0.42, 0.85, 0.72],
  },
  cyberslate: {
    glowTint: "#62bce8",
    fracture: "#5cc4f5",
    warpRgb: [0.38, 0.76, 0.95],
  },
};

function mixHex(baseHex: string, tintHex: string, ratio: number): string {
  const parse = (hex: string) => {
    const clean = hex.replace("#", "");
    const n = Number.parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [r1, g1, b1] = parse(baseHex);
  const [r2, g2, b2] = parse(tintHex);
  const mix = (a: number, b: number) =>
    Math.round(a + (b - a) * ratio)
      .toString(16)
      .padStart(2, "0");
  return `#${mix(r1, r2)}${mix(g1, g2)}${mix(b1, b2)}`;
}

/**
 * Returns a realistic mineral/astrophysical palette with deep obsidian skies
 * and a ~25% secondary accent shift tied to the portfolio's active theme.
 */
export function getMonolithThemePalette(
  themeName = typeof document !== "undefined"
    ? document.documentElement.dataset.theme || "business"
    : "business",
): MonolithThemePalette {
  const accent = THEME_ACCENTS[themeName] || THEME_ACCENTS.business;
  // Base stellar amber-silver glow blended 25% with the active theme accent
  const stellarAmber = "#e6c9a8";
  const skyGlow = mixHex(stellarAmber, accent.glowTint, 0.25);
  const fractureCore = mixHex("#e8b882", accent.fracture, 0.28);

  return {
    skyTop: "#04050a",
    skyHorizon: "#121624",
    skyGlow,
    fog: "#141724",
    mist: "#252b3d",
    fractureCore,
    fractureHot: "#fff5e8",
    fractureLight: mixHex("#f2c99b", accent.fracture, 0.25),
    warpAccent: accent.warpRgb,
  };
}
