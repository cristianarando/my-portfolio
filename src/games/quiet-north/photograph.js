import { hallX, hallY, hallZ } from "./geography.js";
import { origin, trace } from "./hotel-map.js";
import { clamp, smoothRange } from "./math.js";

const { sin, cos, hypot, max } = Math;
export const firstPlate = 2.364;
export const whiteout = 1;
const recovery = 2;
const period = 3.08,
  wind = 0.64;

// Sample the gaze at the instant the shutter closes. Moving afterwards
// can't undo the exposure, and a turn into the beam can't cause a late hit.
export function exposure(eye, face, ads = 0) {
  const dx = face[0] - eye.x,
    dy = face[1] - eye.y,
    dz = face[2] - eye.z;
  const d = hypot(dx, dy, dz);
  if (d < 0.001) return 0;
  const along =
    (dx * sin(eye.yaw) + dy * cos(eye.yaw)) * cos(eye.pitch) +
    dz * sin(eye.pitch);
  const angle = Math.acos(clamp(along / d, -1, 1));
  return 1 - smoothRange(0.104, 0.487, angle * (1 + 0.428 * ads));
}

export function photograph(w, g, face, insert = false) {
  const h = w.hall;
  const bulb = g.bulb ?? [
    g.x + 0.477 * cos(g.yaw) + 0.52 * sin(g.yaw),
    g.y - 0.477 * sin(g.yaw) + 0.52 * cos(g.yaw),
    1.72,
  ];
  const source = origin(...bulb);
  w.fx("shutter", source);
  g.firedAt = w.time;
  g.nextPhoto = w.time + period;
  g.charge = 0;
  h.photo = null;
  if (w.flashes || w.fall) return;
  const peak = w.assist ? 0.76 : 1;
  // In the cutaway the camera is inside arm's reach. The flash pan is
  // at the top left in both the film and the matching live shot.
  if (insert) {
    h.photo = { at: w.time, strength: peak, x: 0.076, y: 0.038, insert: true };
    return;
  }
  const e = w.eye();
  const strength = exposure(
    e,
    origin(face.headX, face.headY, face.headZ),
    h.ads,
  );
  if (!strength) return;
  const dx = source[0] - e.x,
    dy = source[1] - e.y,
    dz = source[2] - e.z;
  // Use the same three-dimensional obstruction test as a bullet, including
  // waist-high cover and the grille. The ray is measured in bulb distances.
  if (
    trace(e.x - hallX, e.y - hallY, e.z - hallZ, dx, dy, dz, h.gate, 1, h)
      .kind !== "air"
  )
    return;
  const f = dx * sin(e.yaw) + dy * cos(e.yaw);
  const depth = f * cos(e.pitch) + dz * sin(e.pitch);
  if (depth <= 0) return;
  const lens = ((e.lens || 19) * (1 + 0.428 * h.ads)) / (36 * depth);
  h.photo = {
    at: w.time,
    strength: strength * peak,
    x: 0.5 + lens * (dx * cos(e.yaw) - dy * sin(e.yaw)),
    y: 0.5 - lens * (dz * cos(e.pitch) - f * sin(e.pitch)),
  };
}

// Leave space for the wrist counter and a short recovery before melee.
// If he loses sight of the player he has to raise the reflector again.
export function raiseCamera(w, g, face, line, distance) {
  const t = w.time;
  g.nextPhoto ??= t + period;
  if (g.sprint) return false;
  if (!line || g.stagger || g.buckle || g.dodge) {
    g.charge = 0;
    g.nextPhoto = max(t + wind, g.nextPhoto);
    return false;
  }
  // Inside striking distance, the lock on his existing melee wind-up
  // is already a shutter cue. Never interrupt the lunge with a second one.
  if (g.attack || g.rest > 0 || (!g.charge && distance < 2.83)) return false;
  const left = g.nextPhoto - t;
  if (left > wind) return false;
  if (!g.charge) w.fx("plateWind", origin(g.x, g.y, 1.55));
  g.charge = clamp(1 - left / wind, 0.001, 1);
  if (left <= 0) {
    photograph(w, g, face);
    g.rest = max(g.rest, w.assist ? 0.48 : 0.32);
  }
  return true;
}

export function afterimage(w) {
  const h = w.hall,
    p = h.photo;
  if (!p || w.flashes || w.fall || w.ending) return 0;
  const age = w.time - p.at;
  if (age < 0) return 0;
  if (p.memory)
    return w.reel?.id === "unlock"
      ? p.strength * (1 - smoothRange(0.32, 0.86, age))
      : 0;
  if (h.guards[0].death || age >= whiteout + recovery) return 0;
  // One sustained exposure, never a pulse train. Off-axis shots retain
  // their partial opacity. Looking away after the click cannot undo it.
  return p.strength * (1 - smoothRange(whiteout, whiteout + recovery, age));
}
