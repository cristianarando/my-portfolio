// Monotone cubic Hermite with weighted harmonic interior derivatives.
export const times = Object.freeze([
  0, 0.8, 1.7, 4, 6, 8, 10, 11.2, 12.6, 13.6, 14,
]);
export const radii = Object.freeze([
  0, 0.013, 0.024, 0.03, 0.06, 0.11, 0.19, 0.287, 0.485, 0.845, 1.03,
]);
const h = times.slice(1).map((t, i) => t - times[i]);
const delta = h.map((dt, i) => (radii[i + 1] - radii[i]) / dt);
const m = times.map((_, i) => {
  if (i === 0) return delta[0];
  if (i === times.length - 1) return delta[i - 1];
  if (delta[i - 1] * delta[i] <= 0) return 0;
  const a = 2 * h[i] + h[i - 1],
    b = h[i] + 2 * h[i - 1];
  return (a + b) / (a / delta[i - 1] + b / delta[i]);
});
export function radiusAt(t) {
  if (!Number.isFinite(t)) throw new RangeError("Use simulation seconds");
  if (t <= 0) return radii[0];
  if (t >= 14) return radii[radii.length - 1];
  let i = 0;
  while (t >= times[i + 1]) i++;
  const u = (t - times[i]) / h[i],
    v = 1 - u;
  return (
    v * v * (1 + 2 * u) * radii[i] +
    u * u * (1 + 2 * v) * radii[i + 1] +
    h[i] * u * v * (v * m[i] - u * m[i + 1])
  );
}
// Full-frame art-directed fade independent of the direction of gaze, including at t=14.
export function visibilityAt(t) {
  const u = Math.min(1, Math.max(0, (t - 13.53) / (14 - 13.53)));
  return 1 - u * u * (3 - 2 * u);
}
