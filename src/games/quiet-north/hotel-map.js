import { clamp as sat } from "./math.js";
import { hallX, hallY, hallZ } from "./geography.js";

const { abs, min, max, hypot, sin, cos, atan2, PI, sqrt } = Math;
const origin = (x, y, z = 1) => [hallX + x, hallY + y, hallZ + z];
const station = { x: 1.301, y: 4.513, z: 1.102 };
const supply = [
  { x: 2.31, y: 4.65, z: 1.07 },
  { x: -15.7, y: 18.54, z: 0.89 },
  { x: 13.81, y: 13.23, z: 0.92 },
];
const walls = [],
  props = [];
const rect = (kind, x, y, w, d, z, rotation = 0) => ({
  kind,
  x,
  y,
  w,
  d,
  z,
  rotation,
  x0: x - w * 0.5,
  y0: y - d * 0.5,
  x1: x + w * 0.5,
  y1: y + d * 0.5,
});
function wall(x, y, w, d, z = 4.1, kind = "wall") {
  walls.push(rect(kind, x, y, w, d, z));
}
function prop(kind, ...args) {
  props.push(rect(kind, ...args));
}
// Only the enclosed flights connect to the gallery, 4.254 m above
// reception. Both the solid foundations and the mezzanine have collision.
const lift = { x: -12.55, y: 14.174, z: 1.291 };
const rise = 4.254,
  end = 12.395,
  lip = 4.53;
const elevation = (x) => rise * sat((end - abs(x)) / (end - lip));
// These are the rendered treads. The walking surface is a ramp and the
// ground-floor navigation mesh blocks out the entire volume of each flight.
export const flight = Object.freeze({
  count: 24,
  top: lip,
  foot: 12.39,
  height: rise,
  centre: 15.4,
  width: 2.55,
});
const treads = Array.from({ length: flight.count }, (_, i) => {
  const pitch = (flight.foot - flight.top) / flight.count;
  return rect(
    "tread",
    flight.foot - (i + 0.5) * pitch,
    flight.centre,
    pitch,
    flight.width,
    (rise * (i + 1)) / flight.count,
  );
});
const landing = rect("landing", 0, flight.centre, lip * 2, flight.width, rise);
const sideWalls = [-1, 1].map((side) =>
  rect("wall", 8.403, flight.centre + side * 1.23, 8.074, 0.182, 7.375),
);

// Raycast the torch in hotel space from the real eye height. Mirror the
// west wing to share all 24 steps. Never use these boxes for shots or AI.
export function stairFocus(x, y, z, direction, limit) {
  const dx = direction.x * (x < 0 ? -1 : 1) || 1e-10;
  const dy = direction.y || 1e-10,
    dz = direction.z || 1e-10;
  const u = abs(x);
  let distance = min(limit, dz < 0 ? -z / dz : Infinity);
  const hit = (o) => slab(u, y, z, dx, dy, dz, o);
  if (u - limit < lip) distance = min(distance, hit(landing));
  for (const wall of sideWalls) distance = min(distance, hit(wall));
  for (const tread of treads) distance = min(distance, hit(tread));
  return distance;
}
const entrance = rect("entrance", 0, 0.16, 3.16, 0.21, 4.6);
const grille = rect("service", 4.014, 6.6, 0.27, 2.62, 3.08);
function crossing(p, h, x, y) {
  const u = abs(x),
    v = abs(y - 15.4);
  if (h?.crushed && y < 21.51) return false;
  if (h?.sealed && y < 0.52) return false;
  if (
    h &&
    !p.loft &&
    !h.picked &&
    u < 3.63 &&
    y > 15.44 &&
    p.y - hallY <= 15.44
  )
    return false;
  if (p.loft) {
    if (v > 0.964) return false;
    if (u >= end) p.loft = false;
    return true;
  }
  if (h && x > 3.58 && x < 4.55 && y > 5 && y < 8.2 && h.returnDoor < 0.94)
    return false;
  if (
    h &&
    v < 0.964 &&
    u < end &&
    abs(p.x - hallX) >= end - 0.001 &&
    ((x < 0 && h.breaker >= 0.935) || (x > 0 && h.power && h.guards[2].death))
  ) {
    p.loft = true;
    return true;
  }
  return open(x, y);
}
const doors = [
  [5.32, 7.88],
  [14.12, 16.68],
];
const wing = 17.94;
// The drapes and timber sills project in front of the outer masonry.
const windowLine = 17.2;
for (const s of [-1, 1]) {
  for (const [a, b] of [
    [0, 5.32],
    [7.88, 14.12],
    [16.68, 22],
  ])
    wall(4.105 * s, (a + b) / 2, 0.71, b - a, 9, "gallery");
  for (const y of [0, 22]) wall(s * 9.82, y, 16.92, 0.44, 9, "front");
  wall(wing * s, 11, 0.42, 22, 9, "side");
  for (const [a, b] of [
    [4.43, 6.14],
    [8.48, 13.17],
    [15.49, 17.82],
  ])
    wall((s * (a + b)) / 2, 11, b - a, 0.38, 4.1, "partition");
  for (const y of [4.4, 8.8, 13.2, 17.6])
    wall(s * 3.69, y, 0.5, 0.61, 4.11, "post");
  wall(s * 2.79, 20.89, 2.75, 0.98, 6, "exit");
  wall(s * 8.324, 15.4, 7.645, 2.56, 4.21, "riser");
  wall(s * 4.105, 15.4, 0.71, 2.56, 4.1, "alcove");
  wall(s * 1.75, 0.51, 0.58, 0.6, 4.1, "post");
}
prop("reception", 2.17, 4.75, 2.52, 0.87, 1.04);
prop("pigeonholes", 3.52, 2.27, 0.56, 3.19, 2.72);
prop("cases", -2.99, 2.71, 1.32, 1.11, 0.84);
prop("bench", -3.22, 10.86, 0.72, 2.7, 1.02);
prop("bench", 3.22, 10.86, 0.72, 2.7, 1.02);
prop("urn", 2.81, 18.94, 0.92, 0.93, 1.54);
prop("urn", -2.81, 18.94, 0.92, 0.93, 1.54);
prop("console", -2.84, 17.51, 1.34, 0.68, 0.86);
// West wing: supper hall and the recital room.
prop("buffet", -10.5, 1.09, 5.28, 1.08, 1.18);
prop("table", -8.66, 4.08, 4.44, 1.93, 0.88);
prop("table", -13.44, 8.11, 4.79, 1.99, 0.88);
prop("piano", -10.52, 18.81, 3.55, 2.12, 1.34);
prop("bench", -5.714, 18.89, 0.79, 2.81, 1.03);
prop("bench", -16.89, 14.76, 0.84, 3.56, 1.12);
prop("supplies", -15.7, 18.54, 1.51, 0.89, 0.87);
prop("organ", -10.96, 21.1, 5.68, 0.98, 3.79);
// East wing: baggage office and the abandoned ward of room thirteen.
prop("supplies", 13.81, 13.23, 1.51, 0.89, 0.9);
prop("shelf", 10.15, 3.48, 1.19, 4.38, 2.44);
prop("shelf", 13.33, 7.61, 4.83, 1.01, 2.44);
prop("cases", 7.164, 8.64, 1.251, 1.05, 1.12);
prop("cases", 16.25, 6.99, 1.09, 1.11, 1.37);
prop("bed", 7.34, 18.98, 1.61, 2.56, 1.02);
prop("bed", 11.08, 18.98, 1.61, 2.56, 1.02);
wall(9.44, 17.435, 9.96, 0.18, 4.02, "suite");
wall(16.988, 17.435, 1.61, 0.18, 4.02, "suite");
wall(11.516, 9.658, 7.478, 0.177, 4.01, "suite");
wall(8.148, 7.616, 0.161, 4.19, 4.01, "suite");
wall(9.39, 5.63, 2.58, 0.18, 3.99, "suite");
prop("desk13", 6.38, 6.95, 1.16, 1.85, 1.09);
prop("bed", 6.145, 3.11, 1.68, 2.53, 1.02);
prop("crib", 13.89, 3.13, 2.11, 1.17, 0.96);
prop("trolley", -6.38, 8.881, 0.68, 1.42, 1.81);
prop("trolley", -14.89, 5.69, 1.77, 0.66, 1.96);
prop("wardrobe", 16.94, 14.07, 1.22, 3.91, 2.63);
const solid = [...walls, ...props];
const contains = (o, x, y, r) =>
  x > o.x0 - r && x < o.x1 + r && y > o.y0 - r && y < o.y1 + r;
function open(x, y, r = 0.245, h = null) {
  if (
    abs(x) > windowLine - r ||
    (abs(x) > 4.46 && (y < 0.601 + r || y > 21.399 - r)) ||
    (y < 0.12 + r && abs(x) > 1.34 - r) ||
    (y > 20.2 && abs(x) > 1.34 - r && abs(x) < 4.45)
  )
    return false;
  if ((y < 0.92 || y > 21.57) && abs(x) > 1.345 - r && abs(x) < 4.47)
    return false;
  for (const o of solid) if (contains(o, x, y, r)) return false;
  if (h && h.returnDoor < 0.94 && contains(grille, x, y, r)) return false;
  return true;
}
// Ray / AABB in metres. This also handles shots into the endgrain of a door jamb.
function slab(x, y, z, dx, dy, dz, o, r = 0) {
  const a = (o.x0 - r - x) / dx,
    b = (o.x1 + r - x) / dx,
    c = (o.y0 - r - y) / dy,
    d = (o.y1 + r - y) / dy;
  const e = -z / dz,
    f = (o.z - z) / dz;
  const t = max(0, min(a, b), min(c, d), min(e, f));
  return t <= min(max(a, b), max(c, d), max(e, f)) ? t : Infinity;
}
function trace(x, y, z, dx, dy, dz, gate, limit = 52, h = null) {
  dx = dx || 1e-10;
  dy = dy || 1e-10;
  dz = dz || 1e-10;
  let kind = "air",
    dist = limit;
  const roof = abs(x) > 3.7 ? 4.04 : 9;
  if (dz < 0 && -z / dz < dist) {
    dist = -z / dz;
    kind = "floor";
  }
  if (dz > 0 && (roof - z) / dz < dist) {
    dist = (roof - z) / dz;
    kind = "roof";
  }
  for (const o of solid) {
    const hit = slab(x, y, z, dx, dy, dz, o);
    if (hit < dist) {
      dist = hit;
      kind = o.kind;
    }
  }
  if (h?.sealed) {
    const hit = slab(x, y, z, dx, dy, dz, entrance);
    if (hit < dist) {
      dist = hit;
      kind = "entrance";
    }
  }
  if (h && h.returnDoor < 0.94) {
    const hit = slab(x, y, z, dx, dy, dz, grille);
    if (hit < dist) {
      dist = hit;
      kind = "service";
    }
  }
  const exit = (20.58 - y) / dy;
  if (
    exit > 0 &&
    exit < dist &&
    abs(x + exit * dx) < 1.5 &&
    (z + exit * dz > gate * 3.22 || z + exit * dz > 3.1)
  ) {
    kind = "gate";
    dist = exit;
  }
  return { dist, kind };
}
function clear(x, y, u, v, r = 0.33, h = null) {
  const dx = u - x || 1e-10,
    dy = v - y || 1e-10;
  for (const o of solid) {
    if (
      o.x1 + r < min(x, u) ||
      o.x0 - r > max(x, u) ||
      o.y1 + r < min(y, v) ||
      o.y0 - r > max(y, v)
    )
      continue;
    if (slab(x, y, 0.54, dx, dy, 1e-8, o, r) < 1) return false;
  }
  if (
    h &&
    h.returnDoor < 0.94 &&
    !(
      grille.x1 + r < min(x, u) ||
      grille.x0 - r > max(x, u) ||
      grille.y1 + r < min(y, v) ||
      grille.y0 - r > max(y, v)
    ) &&
    slab(x, y, 0.54, dx, dy, 1e-8, grille, r) < 1
  )
    return false;
  return true;
}
// Small shared navigation graph. No line-of-sight or route can cut across a wall.
const nodes = [];
for (const s of [-1, 1]) {
  for (const y of [6.6, 15.4]) {
    for (const a of [2, 5.35, 7.26, 9.72, 12.13, 14.38, 16.5])
      nodes.push([s * a, y]);
  }
  for (const y of [
    1.45, 2.35, 5.82, 6.6, 9.69, 12.07, 14.72, 16.97, 18.45, 20.78,
  ]) {
    for (const a of [
      1.53, 2.9, 5.3, 7.25, 8.92, 9.88, 12.4, 13.5, 14.34, 16.22, 17.03,
    ]) {
      if (open(s * a, y, 0.42)) nodes.push([s * a, y]);
    }
  }
  for (const a of [7.25, 14.34]) nodes.push([s * a, 11]);
  for (const [a, b] of [
    [1.67, 19.93],
    [2.85, 19.93],
    [4.9, 20.91],
    [4.9, 18.9],
    [4.9, 17.09],
    [6.09, 0.77],
    [17.31, 9.76],
    [17.31, 5.84],
  ])
    nodes.push([s * a, b]);
}
// Put visibility vertices on both sides of the narrowest passages.
// These inherit their positions from the same furniture layout as the renderer.
for (const { x0, x1, y0, y1 } of props) {
  for (const x of [x0 - 0.384, x1 + 0.384])
    for (const y of [y0 - 0.384, y1 + 0.384])
      if (
        open(x, y, 0.36) &&
        nodes.every(([a, b]) => hypot(x - a, y - b) > 0.168)
      )
        nodes.push([x, y]);
}
// The aisle behind the grand is just .74 m wide. The usual corner
// offsets lie inside the organ's clearance, so trace its actual centre.
const grand = props.find((o) => o.kind === "piano"),
  organ = props.find((o) => o.kind === "organ");
const aisle = (organ.y0 + grand.y1) * 0.5;
for (const x of [grand.x0 - 0.517, grand.x, grand.x1 + 0.517])
  nodes.push([x, aisle]);
for (let i = 0; i < nodes.length; i++)
  if (!open(...nodes[i], 0.35)) nodes.splice(i--, 1);
for (let y = 1.5; y <= 19.8; y += 2.5) nodes.push([0, y]);
for (const [x, y] of [
  [15.29, 17.44],
  [15.31, 16.54],
  [13.12, 15.4],
  [13.18, 14.09],
  [12.91, 17.02],
  [15.33, 12.51],
  [9.11, 20.88],
  [12.52, 20.89],
  [12.81, 18.25],
  [15.3, 18.19],
  [5.19, 8.43],
  [5.36, 9.94],
  [7.01, 9.974],
  [7.34, 10.42],
  [16.26, 9.95],
  [16.33, 8.31],
  [13.61, 20.65],
  [13.35, 19.44],
  [-13.05, 15.38],
  [-13.29, 17.62],
  [-13.25, 12.53],
])
  if (open(x, y, 0.35)) nodes.push([x, y]);
// The player can lean 52 mm closer to a prop than a keeper. Shorten
// the last leg by the length of its reach while still checking the
// remaining line to the player. This lets it reach the edge of a bed
// without attempting to occupy a spot inside its own collision hull.
function finishLeg(x, y, u, v, d, h = null) {
  if (d < 0.001) return true;
  const keep = Math.min(0.76, d * 0.58) / d;
  return (
    clear(x, y, u + (x - u) * keep, v + (y - v) * keep, 0.2968, h) &&
    clear(x, y, u, v, 0.021, h)
  );
}
const nodeCount = nodes.length,
  distances = new Float64Array(nodeCount);
const visited = new Uint8Array(nodeCount),
  starts = new Int32Array(nodeCount);
let links = null;
function graph() {
  links = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++)
    for (let j = i + 1; j < nodes.length; j++) {
      const [x, y] = nodes[i],
        [u, v] = nodes[j],
        d = hypot(u - x, v - y);
      if (d < 0.02 || d > 7.3 || !clear(x, y, u, v, 0.355)) continue;
      const service =
        slab(x, y, 0.54, u - x || 1e-10, v - y || 1e-10, 1e-8, grille, 0.355) <
        1;
      links[i].push([j, d, service]);
      links[j].push([i, d, service]);
    }
}
function route(x, y, u, v, h = null) {
  if (finishLeg(x, y, u, v, hypot(u - x, v - y), h)) return [u, v];
  if (!links) graph();
  const blocked = !!(h && h.returnDoor < 0.94);
  const n = nodeCount,
    cost = distances.fill(Infinity),
    done = visited.fill(0),
    start = starts;
  let best = Infinity,
    first = -1,
    alternative = Infinity,
    last = -1;
  for (let i = 0; i < n; i++) {
    const [a, b] = nodes[i],
      d = hypot(a - x, b - y);
    if (d > 0.111 && clear(x, y, a, b, 0.2968, h)) {
      cost[i] = d;
      start[i] = i;
    }
  }
  for (let k = 0; k < n; k++) {
    let i = -1,
      d = Infinity;
    for (let j = 0; j < n; j++)
      if (!done[j] && cost[j] < d) {
        i = j;
        d = cost[j];
      }
    if (i < 0 || d >= best) break;
    done[i] = 1;
    const [a, b] = nodes[i],
      end = hypot(a - u, b - v);
    if (end < alternative) {
      alternative = end;
      last = start[i];
    }
    if (d + end < best && finishLeg(a, b, u, v, end, h)) {
      best = d + end;
      first = start[i];
    }
    for (const [j, len, service] of links[i])
      if (!(blocked && service) && !done[j] && d + len < cost[j]) {
        cost[j] = d + len;
        start[j] = start[i];
      }
  }
  return nodes[first < 0 ? last : first] || [u, v];
}

export {
  origin,
  station,
  supply,
  walls,
  props,
  doors,
  wing,
  lift,
  rise,
  end,
  lip,
  elevation,
  entrance,
  grille,
  crossing,
  contains,
  open,
  slab,
  trace,
  clear,
  finishLeg,
  route,
};
