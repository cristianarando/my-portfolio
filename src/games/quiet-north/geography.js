import {
  clamp,
  mix,
  smooth,
  smoothRange as range,
  wrapAngle as short,
} from "./math.js";

const { sin, cos, hypot, atan2, abs, PI, min, max } = Math;
const SUMMIT = 409;
const winding = (y) =>
  -1.2 +
  0.92 * sin((y - 11) * 0.38) * range(9, 13, y) * (1 - range(23, 42, y)) +
  range(23, 48, y) *
    (3.66 * sin(y * 0.064) + 1.73 * cos(y * 0.117)) *
    (1 - range(68, 86, y) + range(220, 269, y));
const hallX = -1.2,
  hallY = 190,
  hallZ = 3.12;
const platform = (y) => range(175, 189, y) * (1 - range(213, 233, y));
const trail = winding;
// Measured in metres from the player's first step. Shared by the
// height field, the directed shot and the optional boot inspection.
const firstPair = [
  [-0.299, 32.58],
  [-0.077, 33.248],
];
// Each silhouette has one physical hiding place. Persist the retreat if the
// player doubles back. The eye can catch them before the lantern reaches them.
const sentries = [
  [28.7, 2.51],
  [51.4, -2.65],
  [79.2, 2.54],
].map(([y, d]) => ({ y, x: trail(y) + d, dir: -Math.sign(d) }));
const lake = (y) => range(108, 123, y) * (1 - range(172, 189, y));
// Taper the playable shore into the space between the lodge's stone walls.
// Keep enough clearance for the walker at the broad lamp bases (y = 180.2).
export function trailHalfWidth(y) {
  const half = 1.17 + 0.81 * range(20, 42, y) + 7.02 * lake(y);
  if (y < 171 || y > 189) return half;
  const drive =
    9 - 5.99 * range(171, 179.32, y) - 0.86 * range(180.65, 187.25, y);
  return min(half, drive);
}
// Both the surface shader and the simulation use these two pressure basins.
const icePatches = [
  [-1.2, 137, 3.44, 8.75],
  [-0.88, 158, 3.15, 8.54],
];
const safeTrail = (y) =>
  trail(y) - 5.35 * range(114, 127, y) * (1 - range(171, 184, y));
function iceDistance(x, y) {
  if (y < 117 || y > 179) return 8;
  let d = 8;
  for (const [cx, cy, a, b] of icePatches)
    d = min(d, hypot((x - cx) / a, (y - cy) / b));
  return d;
}
const altitude = (y) =>
  1.42 * range(26, 97, y) +
  1.7 * range(175, 189, y) +
  15.3 * range(213, 290, y) +
  10 * range(266, 342, y) +
  14 * range(314, 406, y);
function weather(y, t) {
  const burst = (centre, width) => Math.exp(-(((y - centre) / width) ** 2));
  const change =
    0.5 +
    0.25 * sin(t * 0.61 + y * 0.037) +
    0.15 * sin(t * 0.223 + 2.72) +
    0.1 * cos(t * 1.014);
  // One uninterrupted winter night. Gusts change the depth of the snowfall,
  // never the season or time of day.
  const storm = clamp(
    0.164 +
      0.17 * change +
      0.096 * burst(46, 14) +
      0.16 * burst(86, 21) +
      0.14 * burst(212, 28) +
      0.19 * burst(299, 34) -
      0.085 * range(333, 388, y),
    0.13,
    0.61,
  );
  const halo =
    0.52 +
    0.16 * sin(t * 0.19) +
    0.15 * sin(t * 0.071 + 1.2) +
    0.21 * burst(151, 13) +
    0.48 * range(342, 409, y);
  const still = burst(155, 6);
  return {
    storm,
    change,
    halo,
    still,
    ice: lake(y),
    top: range(345, 409, y),
    ridge: altitude(y),
  };
}
const slopeWaves = [3.34, 8.81];
// The carrier slips during the blackout. Integrate both speed ramps so
// wheel travel and the pane camera agree at any film or simulation rate.
const rail = (u) => [
  trail(294) + u,
  294 + 0.213 * u,
  altitude(294) +
    7.927 +
    0.091 * u +
    0.0068 * (u * u - max(0, -18 - u) ** 2) +
    0.81 * range(9.6, 14, u),
];
// Seconds from first movement, then offsets from the centre of the trail.
// The stone's second contact is 640 ms after it strikes the pine.
export const pineCues = [
  [0.016, "rockslide", -7.72, 69.98, 5.878],
  [1.08, "branch", -4.15, 70, 1.89],
  [1.32, "splinter", -4.11, 70, 1.6],
  [1.72, "rebound", -5.203, 69.14, 1.106],
  [2.84, "swingPine", -2, 70, 4.81],
  [3.34, "pineLand", 2.41, 70, 0],
  [3.83, "powder", 2.65, 70, 0.64],
];

const railYaw = atan2(0.213, 1);
function tramPose(t) {
  const dt = max(0, t - 2.12),
    release = max(0, t - 4.9);
  const accel = (v, d) => (v < d ? (0.5 * v * v) / d : v - 0.5 * d);
  const u =
    14.28 -
    6.34 * max(0, t) +
    5.96 * accel(dt, 0.776) -
    6.54 * accel(release, 1.477);
  const [x, y, z] = rail(u);
  const slope = min(1, max(0, (u - 9.6) / 4.4));
  const tilt = -atan2(
    0.091 + 0.0136 * max(-18, u) + (0.81 * 6 * slope * (1 - slope)) / 4.4,
    1.022,
  );
  const angle =
    0.033 * sin(max(0, t) * 1.94) * Math.exp(-dt * 0.8) +
    0.233 * sin(dt * 2.64) * Math.exp(-dt * 0.541) -
    0.154 * sin(release * 2.631) * Math.exp(-release * 0.736);
  const roll =
    0.019 * sin(max(0, t) * 2.32) * Math.exp(-dt * 0.39) +
    0.052 * sin(dt * 4.21) * Math.exp(-dt * 0.71) +
    0.043 * sin(release * 5.871) * Math.exp(-release * 1.594);
  function at(a, b, c) {
    const j = b * cos(roll) - c * sin(roll),
      k = b * sin(roll) + c * cos(roll);
    const i = a * cos(angle) + k * sin(angle);
    return [
      x + cos(railYaw) * i - sin(railYaw) * j,
      y + sin(railYaw) * i + cos(railYaw) * j,
      z - a * sin(angle) + k * cos(angle),
    ];
  }
  return { x, y, z, yaw: railYaw, u, angle, roll, tilt, at };
}

export {
  SUMMIT,
  hallX,
  hallY,
  hallZ,
  winding,
  trail,
  platform,
  firstPair,
  sentries,
  lake,
  icePatches,
  safeTrail,
  iceDistance,
  altitude,
  weather,
  rail,
  railYaw,
  slopeWaves,
  tramPose,
};
