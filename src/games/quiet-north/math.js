export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

export const mix = (a, b, t) => a + (b - a) * t;

export function smooth(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}

// Value-last range smoothstep: (min, max, x)
export const smoothRange = (a, b, x) => smooth((x - a) / (b - a));

// Value-first ramp smoothstep: (t, start, end)
export const ramp = (t, a, b) => smooth((t - a) / (b - a));

export const pulse = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));

export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function lcg32(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
