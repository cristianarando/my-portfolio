import { QN } from "./world.js";
import { BorealCut } from "./cuts.js";
import { NorthPower } from "./power.js";

// HOTEL BOREAL · 17 XII 1936. Fixed-step simulation. Local metres east / north / up.
// The movement solver, gun, sight checks, navigation and the room dressers share
// the same footprints. Nothing in this module depends on the renderer or frame rate.
const NightShift = (() => {
  const { abs, min, max, hypot, sin, cos, atan2, PI, sqrt, exp } = Math;
  const sat = (x) => max(0, min(1, x)),
    smooth = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
  const ease = (a, b, t) => a + (b - a) * (1 - exp(-t));
  const ang = (x) => atan2(sin(x), cos(x));
  const origin = (x, y, z = 1) => [QN.hallX + x, QN.hallY + y, QN.hallZ + z];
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
  const entrance = rect("entrance", 0, 0.16, 3.16, 0.21, 4.6);
  const grille = rect("service", 4.014, 6.6, 0.27, 2.62, 3.08);
  function crossing(p, h, x, y) {
    const u = abs(x),
      v = abs(y - 15.4);
    if (h?.sealed && y < 0.52) return false;
    if (
      h &&
      !p.loft &&
      !h.picked &&
      u < 3.63 &&
      y > 15.44 &&
      p.y - QN.hallY <= 15.44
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
      abs(p.x - QN.hallX) >= end - 0.001 &&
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
      abs(x) > wing - r ||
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
          slab(
            x,
            y,
            0.54,
            u - x || 1e-10,
            v - y || 1e-10,
            1e-8,
            grille,
            0.355,
          ) < 1;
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
  const roster = [
    // x, y, speed, height, vitality, strike wind-up, impact
    [0.32, 16.36, 2.046, 2.03, 178, 0.797, 38],
    [-14.77, 14.91, 1.556, 1.875, 234, 0.977, 51],
    [9.14, 19.49, 2.37, 2.16, 390, 0.658, 34],
  ];
  function spawn(i) {
    const [x, y, speed, size, hp, wind, force] = roster[i];
    return {
      i,
      x,
      y,
      speed,
      size,
      hp,
      wind,
      force,
      full: hp,
      yaw: PI + i * 0.46,
      clock: 0,
      walk: 0,
      step: 0,
      active: false,
      charge: 0,
      waitRun: 0,
      dodge: 0,
      flank: 1,
      path: null,
      think: 0,
      hit: 0,
      stagger: 0,
      bleach: 0,
      immune: 0,
      attack: 0,
      rest: 0,
      death: 0,
      alert: 0,
      phase: 0,
      stride: 0,
      seen: false,
    };
  }
  const capacity = 7,
    reloadTime = 1.49;
  function create() {
    return {
      sealed: false,
      unlocked: false,
      turnTime: 0,
      power: false,
      breaker: 0,
      returnDoor: 0,
      curtain: 0,
      picked: false,
      age: 0,
      gate: 0,
      raise: 0,
      ads: 0,
      heat: 0,
      fade: 0,
      mag: capacity,
      spare: 14,
      last: -100,
      reload: 0,
      kick: 0,
      hit: 0,
      hurt: 0,
      hurtAngle: 0,
      shield: 0,
      hp: 100,
      healthTime: 0,
      clearTime: 0,
      calm: 0,
      guards: roster.map((_, i) => spawn(i)),
      kills: 0,
      caches: [false, false, false],
      events: [],
      shots: 0,
      hits: 0,
      flash: 0,
      pulse: 0,
      cycle: 0,
    };
  }
  // The two staffed desks can replenish a last clip. The piano case
  // is a one-off. Keep pickup, world geometry and low-ammo guidance in sync.
  function stocked(h, i) {
    return !h.caches[i] || (i !== 1 && h.mag + h.spare < 5);
  }
  function nearbySupply(h, x, y) {
    const count = h.mag + h.spare;
    if (!h.picked || h.kills === 3 || count > 7 || h.reload) return -1;
    const east = x > 4.1 && h.power,
      west = x < -4.11;
    if (east && stocked(h, 2)) return 2;
    if (west && y > 10.8 && stocked(h, 1)) return 1;
    return !east && stocked(h, 0) ? 0 : -1;
  }
  function action(w) {
    const h = w.hall,
      p = w.player,
      x = p.x - QN.hallX,
      y = p.y - QN.hallY;
    if (w.gesture || y < 0.4 || y > 21.54) return "";
    const near = ({ x: a, y: b }, r, cosine = 0.12) =>
      hypot(x - a, y - b) < r && p.faces(QN.hallX + a, QN.hallY + b, cosine);
    if (p.loft) return "";
    if (
      !h.unlocked &&
      h.kills === 3 &&
      !h.reload &&
      y > 17.32 &&
      y < 20.54 &&
      abs(x) < 1.58 &&
      p.faces(QN.hallX, 210.6, 0.46)
    )
      return "unlock";
    if (
      h.guards[0].death &&
      h.guards[1].death &&
      !h.power &&
      !h.reload &&
      x < -12.35 &&
      near(lift, 1.92, 0.48)
    )
      return "breaker";
    if (
      !h.picked &&
      near(station, 1.96, 0.36) &&
      (y < 4.235 || (x < 0.8 && y < 5.13))
    )
      return "pistol";
    if (
      h.picked &&
      !h.reload &&
      h.kills < 3 &&
      h.spare < 28 &&
      (!h.ads || h.mag + h.spare < 4) &&
      supply.some(
        (v, i) =>
          stocked(h, i) &&
          near(v, 1.92, 0.82) &&
          (i !== 0 || p.pitch < -0.105 || h.mag + h.spare < 5),
      )
    )
      return "rounds";
    return "";
  }
  function use(w, a) {
    const h = w.hall,
      p = w.player;
    if (a === "unlock") {
      if (action(w) !== "unlock") return;
      if (w.directed) {
        BorealCut.begin(w, "unlock");
        return;
      }
      h.unlocked = true;
      h.turnTime = 3.2;
      w.fx("lockSlide", origin(0, 20.41, 1.39));
      return;
    }
    if (a === "breaker") {
      if (w.directed) {
        BorealCut.begin(w, "power");
        return;
      }
      throwLever(w);
      return;
    }
    if (a === "pistol") {
      const x = p.x - QN.hallX,
        y = p.y - QN.hallY;
      // Settle on the open side of the counter. The eye can then lean the
      // final few centimetres while the planted right wrist reaches the case.
      const atSide = x < 0.78,
        tx = atSide ? 0.584 : 1.214,
        ty = atSide ? min(4.61, max(4.014, y)) : 3.848;
      const d = hypot(x - tx, y - ty),
        step =
          d < 0.17
            ? 0
            : min(1, (hypot(station.x - x, station.y - y) - 0.737) / d);
      h.draw = {
        x,
        y,
        u: x + (tx - x) * max(0, step),
        v: y + (ty - y) * max(0, step),
      };
      p.vx = p.vy = 0;
      h.picked = h.sealed = true;
      h.started = w.time;
      if (step > 0.23) w.after(0.218, () => w.fx("wood", origin(tx, ty, 0.03)));
      w.after(0.53, () => w.fx("latch"));
      w.after(0.87, () => w.fx("slide"));
      if (w.directed) h.introPending = true;
      else {
        h.leaves = h.bolt = 0;
        w.fx("slamOak", origin(0, 0.19, 1.2));
        w.say("presence");
      }
      w.hand("pickup", 1.18, origin(station.x, station.y, station.z));
      return;
    }
    let n = -1,
      d = 1.92;
    for (let i = 0; i < supply.length; i++) {
      if (!stocked(h, i)) continue;
      const v = supply[i],
        l = hypot(v.x + QN.hallX - p.x, v.y + QN.hallY - p.y);
      if (
        l <= d &&
        p.faces(v.x + QN.hallX, v.y + QN.hallY, 0.82) &&
        (i !== 0 || p.pitch < -0.105 || h.mag + h.spare < 5)
      ) {
        n = i;
        d = l;
      }
    }
    if (n < 0) return;
    h.caches[n] = true;
    h.spare = min(28, h.spare + (n === 0 ? 7 : 10));
    w.fx("magazine");
    if (!h.mag) reload(w);
  }
  function throwLever(w) {
    const h = w.hall;
    if (h.power) return;
    h.power = true;
    h.breaker = 0.001;
    w.fx("switchgear", origin(lift.x, lift.y, lift.z));
    w.fx("winch", origin(-12.3, 15.4, 1.48));
    h.calm = 0;
  }
  function ready(w) {
    if (w.reel || w.player.loft) return false;
    const h = w.hall,
      y = w.player.y;
    return (
      h.picked &&
      h.raise > 0.81 &&
      y >= 190.32 &&
      y <= 211.74 &&
      !w.gesture &&
      !w.fall &&
      !w.ending &&
      w.collapse < 0
    );
  }
  function reload(w) {
    const h = w.hall;
    if (!ready(w) || h.mag === capacity || h.reload) return;
    if (!h.spare) {
      w.fx("empty");
      return;
    }
    h.reload = 0.001;
    w.fx("magazine");
  }
  function point(g) {
    return origin(g.x, g.y, 1.22);
  }
  function wake(w, g) {
    if (g.active || g.death) return;
    g.active = true;
    g.alert = 0.001;
    const pos = point(g);
    w.fx("strike13", pos);
    w.fx(["unfold", "organ", "ward"][g.i], pos);
    w.hall.pulse = 1;
  }
  function dispatch(w, g) {
    const h = w.hall;
    g.hp = 0;
    g.death = 0.001;
    g.charge = g.dodge = g.attack = g.stagger = 0;
    h.kills++;
    h.calm = 0;
    h.pulse = 0.87;
    h.cycle = 0.001;
    w.fx("unravel", point(g));
    w.after(0.62, () => w.fx("bell" + g.i, [QN.hallX, 210, QN.hallZ + 4.8]));
    w.after(0.93, () => w.fx("keyRing"));
    if (h.kills === 1)
      w.after(1.235, () => {
        if (h.kills === 1) w.say("firstBell");
      });
    if (g.i === 1) {
      w.after(1.61, () => {
        if (!h.power) w.fx("relayHum", origin(lift.x, lift.y, lift.z));
      });
      w.after(2.24, () => {
        if (!h.power && h.guards[0].death) w.say("circuit");
      });
    }
    if (h.kills === 3) {
      w.fx("winch", origin(4.15, 6.6, 1.73));
      w.after(1.56, () => {
        if (!h.unlocked && !w.reel) w.say("threeKeys");
      });
    }
  }
  // Exact rays use the rendered triangles. Scaled estimates are also used
  // by the aim assist and deterministic simulation without a GPU.
  function pose(g) {
    const s = g.size / 2.03,
      a = sat(g.attack / g.wind),
      swing = smooth((a - 0.51) * 2) * (1 - smooth((g.attack - g.wind) * 3.6));
    const hood = g.i === 1,
      high = g.i === 2;
    // The salon guard straightens as the piano rings. The fallback follows
    // the same motion as the rig when no rendered landmarks are available.
    const folded = hood ? 1 - smooth((g.alert - 0.2) / 0.97) : 0,
      charge = hood ? smooth(g.charge / 0.64) : 0;
    const lean = hood
      ? 0.064 +
        0.347 * folded +
        0.045 * g.stride +
        0.146 * charge +
        0.44 * swing
      : high
        ? 0.092 + 0.34 * swing
        : 0.058 + 0.39 * swing;
    const bow = hood
      ? 0.28 * folded +
        0.05 * g.stride +
        0.105 * charge +
        0.132 * swing +
        0.074 * smooth(g.stagger / 0.46)
      : high
        ? 0.09 + 0.044 * cos(g.clock * 2)
        : 0.155 * (1 - smooth(g.alert)) + 0.039 * g.stride;
    return {
      headX: g.focus?.[0] ?? g.x + lean * sin(g.yaw),
      headY: g.focus?.[1] ?? g.y + lean * cos(g.yaw),
      headZ: g.focus?.[2] ?? (hood ? 1.755 : 1.8 * s) - bow,
      scale: s,
      bow,
      swing,
    };
  }
  function shoot(w) {
    const h = w.hall;
    if (!ready(w) || h.reload || w.time - h.last < 0.233) return false;
    if (h.mag < 1) {
      if (w.time - (h.dry ?? -5) > 0.25) {
        w.fx("empty");
        h.dry = w.time;
      }
      return false;
    }
    const p = w.player,
      e = w.eye(),
      x = e.x - QN.hallX,
      y = e.y - QN.hallY,
      z = e.z - QN.hallZ;
    const u = sin(e.yaw) * cos(e.pitch),
      v = cos(e.yaw) * cos(e.pitch),
      j = sin(e.pitch);
    h.last = w.time;
    h.kick = h.flash = 1;
    h.mag--;
    h.shots++;
    h.calm = 0;
    const wall = trace(x, y, z, u, v, j, h.gate, 52, h);
    let range = wall.dist,
      target = null,
      zone = "",
      contact = null;
    for (const g of h.guards) {
      if (
        g.death ||
        (w.directed && g.i > 0 && !g.active) ||
        (g.i === 2 && !h.power)
      )
        continue;
      if (g.cast) {
        const hit = g.cast(x, y, z, u, v, j, range);
        if (hit) {
          range = hit.range;
          target = g;
          zone = hit.kind;
          contact = hit.vertex;
        }
        if (hit || !w.assist) continue;
      }
      const r = pose(g),
        s = r.scale;
      // Intersection with an ellipsoid in ray space, not a screen radius.
      function test(a, b, c, width, height, id) {
        width *= w.assist ? 1.38 : 1;
        const f = width / height,
          J = j * f,
          C = (z - c) * f;
        const X = x - a,
          Y = y - b,
          A = u * u + v * v + J * J,
          B = X * u + Y * v + C * J,
          D = B * B - A * (X * X + Y * Y + C * C - width * width);
        if (D < 0) return;
        const t = (-B - sqrt(D)) / A;
        if (t > 0 && t < range) {
          range = t;
          target = g;
          zone = id;
          contact = null;
        }
      }
      test(
        r.headX,
        r.headY,
        r.headZ,
        g.i === 1 ? 0.126 : 0.156 * s,
        g.i === 1 ? 0.166 : 0.221 * s,
        "head",
      );
      if (g.i === 1) {
        const forward = sin(g.yaw),
          across = cos(g.yaw);
        test(
          g.x + (r.headX - g.x) * 0.54,
          g.y + (r.headY - g.y) * 0.54,
          1.11 - r.bow * 0.58,
          0.211,
          0.45,
          "coat",
        );
        for (const sign of [-1, 1]) {
          const lead = (g.sting || 1) === sign ? r.swing : 0;
          const lateral = -sign * (0.324 - 0.177 * lead);
          const reach = 0.119 + 0.799 * lead;
          test(
            g.x + sign * 0.109 * across,
            g.y - sign * 0.109 * forward,
            0.342,
            0.089,
            0.365,
            "legs",
          );
          test(
            g.x + lateral * across + reach * forward,
            g.y - lateral * forward + reach * across,
            1.094 - r.bow * 0.47 + 0.201 * lead,
            0.098,
            0.357,
            "arm",
          );
        }
        continue;
      }
      const k = (1.28 - r.bow * 0.6) * s;
      test(
        g.x + (r.headX - g.x) * 0.44,
        g.y + (r.headY - g.y) * 0.44,
        k,
        0.294 * s,
        0.432 * s,
        "coat",
      );
      for (const sign of [-1, 1]) {
        const l = sign * 0.126 * s;
        test(
          g.x + cos(g.yaw) * l,
          g.y - sin(g.yaw) * l,
          s * 0.592,
          0.15 * s,
          0.51 * s,
          "legs",
        );
        const t = sign * 0.311 * s,
          o = (0.15 + r.swing * 0.61) * s;
        test(
          g.x + t * cos(g.yaw) + o * sin(g.yaw),
          g.y - t * sin(g.yaw) + o * cos(g.yaw),
          k - 0.065,
          0.116 * s,
          0.303 * s,
          "arm",
        );
      }
    }
    const pos = [x + u * range, y + v * range, z + j * range];
    const hit = !!target,
      crit = zone === "head";
    h.events.push({
      t: w.time,
      from: [x, y, z],
      to: pos,
      hit,
      crit,
      kind: hit ? zone : wall.kind,
      u,
      v,
      j,
    });
    if (h.events.length > 16) h.events.shift();
    if (hit) {
      const g = target;
      wake(w, g);
      h.hits++;
      const amount = crit
        ? 53
        : zone === "coat"
          ? 29
          : zone === "arm"
            ? 17
            : 21;
      g.hp -= amount * (w.assist ? 2.04 : 1);
      g.hit = 1;
      g.contact = contact;
      g.impact = [pos[0] - g.x, pos[1] - g.y, pos[2]];
      g.side = sin(e.yaw - g.yaw + 0.49) > 0 ? 1 : -1;
      if (crit || (zone === "legs" && g.dodge)) {
        if (g.charge) breakRun(g);
        g.dodge = 0;
      }
      // Don't let a rapid series of hits stunlock the enemy.
      const stagger = crit && (!g.armour || w.assist);
      if (!g.charge)
        g.stagger = max(
          g.stagger,
          w.assist ? (crit ? 0.69 : 0.18) : stagger ? 0.394 : 0.057,
        );
      if (stagger || (w.assist && g.attack < g.wind * 0.52)) {
        g.attack = 0;
        g.rest = 0.25;
        g.armour = 1.79;
      }
      if (g.hp <= g.full * 0.51 && g.hp > 0 && !g.enraged) {
        g.enraged = true;
        g.waitRun = 0;
        g.flank *= -1;
        w.fx(["breach", "bellow", "hinge"][g.i], point(g));
      }
      h.hit = 0.153;
      h.crit = crit;
      w.fx(crit ? "brassHit" : "coat", origin(...pos));
      if (g.hp <= 0) dispatch(w, g);
    } else if (wall.kind !== "air") w.fx("ricochet", origin(...pos));
    w.fx("report");
    // Unseen staff hear the report along their own corridor, never through
    // both walls from opposite ends of the hotel.
    for (const g of h.guards)
      if (!g.active && !g.death) {
        if (
          g.i === 0 ||
          (!w.directed &&
            (g.i === 1 ? x < -4.45 : h.power && x > 4.45) &&
            hypot(x - g.x, y - g.y) < 13.6)
        )
          wake(w, g);
      }
    if (!w.reduced) {
      p.elevation = min(1.31, p.elevation + 0.016 - 0.006 * h.ads);
      p.aim += 0.005 * sin(h.shots * 4.81);
    }
    return true;
  }
  function hurt(w, g, x, y) {
    const h = w.hall;
    if (h.shield > 0 || w.fall) return;
    h.hp = max(0, h.hp - g.force * (w.assist ? 0.48 : 1));
    h.hurt = 1;
    h.shield = 1.17;
    h.healthTime = w.time;
    h.hurtAngle = atan2(g.x - x, g.y - y);
    w.fx("wound");
    w.fx("breath");
    if (!h.hp) w.fail("hall");
  }
  // The organist drops a shoulder and fixes a straight line before charging.
  // Walls, beds, furniture and even a missed charge end the run in a stagger.
  function breakRun(g, rest = 0.64) {
    g.charge = 0;
    g.waitRun = g.enraged ? 3.31 : 4.41;
    g.rest = max(g.rest, rest);
    g.think = 0;
    g.path = null;
  }
  function ram(w, g, dt, x, y, front, d) {
    const h = w.hall;
    if (!g.charge) {
      if (
        g.waitRun > 0 ||
        g.rest ||
        g.alert < 1.37 ||
        d < 3.18 ||
        d > 6.83 ||
        !clear(x, y, g.x, g.y, 0.315, h)
      )
        return false;
      g.charge = 0.001;
      g.line = front;
      g.span = d + 0.98;
      g.hoof = 0;
      w.fx("bellow", point(g));
    }
    const brief = w.assist ? 1.29 : g.enraged ? 0.755 : 0.915;
    const before = g.charge;
    g.charge += dt;
    if (g.charge < brief) {
      g.yaw += ang(g.line - g.yaw) * min(1, 8.6 * dt);
      return true;
    }
    if (before < brief) w.fx("stride", point(g));
    const a = sin(g.line),
      b = cos(g.line),
      v = (w.assist ? 4.68 : 6.55) * min(1, 0.46 + (g.charge - brief) * 3.9);
    const step = min(g.span, v * dt),
      u = g.x + a * step,
      r = g.y + b * step;
    const stop = !open(u, r, 0.305, h) || r < 0.36 || r > 19.94;
    const hit =
      d < 1.019 &&
      a * (x - g.x) + b * (y - g.y) > 0 &&
      clear(g.x, g.y, x, y, 0.01, h);
    if (stop || hit || g.span <= 0) {
      if (hit) hurt(w, g, x, y);
      w.fx(stop || hit ? "slam" : "slash", point(g));
      breakRun(g, hit ? 1.016 : 1.54);
      g.stagger = hit ? 0.226 : 0.89;
      return true;
    }
    g.x = u;
    g.y = r;
    g.span -= step;
    g.stride = 0.99;
    g.walk += step * 3.11;
    if ((g.hoof -= step) < 0) {
      g.hoof = 0.97;
      w.fx("scrabble", point(g));
    }
    return true;
  }
  // The ward attendant darts laterally to the unlit edge of the beam.
  // Direction is committed for the whole sidestep and only on clear floor.
  function slip(g, dt, cone, d, front, px, py, h) {
    if (g.dodge > 0) {
      const u = g.dodge / 0.415,
        s = dt * 3.988 * sin(PI * u),
        x = g.x + s * g.dx,
        y = g.y + s * g.dy;
      g.dodge = max(0, g.dodge - dt);
      if (
        open(x, y, 0.31, h) &&
        y > 0.49 &&
        y < 19.93 &&
        hypot(x - px, y - py) > 0.72
      ) {
        g.x = x;
        g.y = y;
        g.stride = 1;
        g.walk += s * 4.91;
      } else g.dodge = 0;
      g.yaw += ang(front - g.yaw) * min(1, dt * 8);
      return true;
    }
    if (
      g.waitRun > 0 ||
      g.alert < 1.52 ||
      g.rest ||
      !cone ||
      d < 2.93 ||
      d > 8.6 ||
      g.bleach < 0.279
    )
      return false;
    for (const dir of [g.flank, -g.flank]) {
      const u = cos(front) * dir + 0.27 * sin(front),
        v = -sin(front) * dir + 0.27 * cos(front);
      if (!clear(g.x, g.y, g.x + u * 1.21, g.y + v * 1.21, 0.35, h)) continue;
      g.flank = -dir;
      g.dx = u;
      g.dy = v;
      g.dodge = 0.415;
      g.think = 0;
      g.waitRun = 3.87;
      return true;
    }
    g.waitRun = 0.53;
    return false;
  }
  function pursue(w, g, dt, x, y) {
    const h = w.hall,
      p = w.player;
    if (g.death) {
      g.death += dt;
      g.hit = max(0, g.hit - 4 * dt);
      return;
    }
    g.clock += dt;
    const dx = x - g.x,
      dy = y - g.y,
      d = hypot(dx, dy);
    const front = atan2(dx, dy),
      delta = ang(front - g.yaw),
      side = g.i === 1 ? -1 : 1;
    const inWing = g.i > 0 && side * x > 4.44;
    if (!g.active) {
      if (!h.picked || h.introPending || w.time - h.started < 1.58) return;
      if (!g.i || (!w.directed && inWing && (g.i === 1 || h.power))) wake(w, g);
      else return;
    }
    g.alert += dt;
    g.armour = max(0, (g.armour || 0) - dt);
    g.think -= dt;
    g.waitRun = max(0, g.waitRun - dt);
    g.hit = max(0, g.hit - dt * 3.3);
    g.rest = max(0, g.rest - dt);
    g.stagger = max(0, g.stagger - dt);
    g.immune = max(0, g.immune - dt);
    g.stride = ease(g.stride, 0, dt * 4.2);
    g.burst = ease(g.burst || 0, 0, dt * 2.05);
    if (w.fall) return;
    if (g.alert < 1.17) {
      // Let the body turn towards the player as the first bell rings.
      g.yaw += delta * min(1, dt * 6.35) * smooth((g.alert - 0.11) * 3.1);
      return;
    }
    const line = clear(x, y, g.x, g.y, 0.02, h);
    const aim = pose(g),
      pitch = atan2(
        aim.headZ - 1.62 + 0.684 * w.crouch,
        hypot(aim.headX - x, aim.headY - y),
      );
    const bearing = atan2(aim.headX - x, aim.headY - y);
    const lamp =
      typeof NorthPower === "undefined"
        ? 1
        : NorthPower.circuit(w.time + (w.pictureOffset || 0), w.flashes).beam;
    const cone =
      lamp > 0.39 &&
      line &&
      (h.reload < 0.21 || h.reload > 1.3) &&
      w.light &&
      w.torchOwned &&
      d < 10.6 &&
      abs(ang(p.yaw - bearing)) < 0.119 + 0.13 / (d + 0.08) &&
      abs(p.pitch - pitch) < 0.171 + 0.15 / (d + 0.08);
    if (cone && !g.immune) {
      g.bleach += dt * (0.74 + 0.88 * h.ads);
      if (g.bleach > 0.97) {
        g.bleach = 0;
        g.stagger = w.assist ? 1.03 : 0.58;
        g.immune = w.assist ? 7.34 : 8.97;
        g.attack = 0;
        g.rest = w.assist ? 1.3 : 0.73;
        if (g.charge) breakRun(g);
        g.dodge = 0;
        w.fx("burn", point(g));
      }
    } else g.bleach = max(0, g.bleach - 2 * dt);
    if (g.stagger > 0.001) return;
    if (!g.attack && g.i === 1 && ram(w, g, dt, x, y, front, d)) return;
    if (!g.attack && g.i === 2 && slip(g, dt, cone, d, front, x, y, h)) return;
    if (g.attack) {
      const before = g.attack;
      g.attack += dt;
      if (g.attack < g.wind * 0.54) g.yaw += delta * min(1, dt * 5.8);
      if (before < g.wind && g.attack >= g.wind) {
        w.fx(["breach", "slash", "shear"][g.i], point(g));
        // The lunge is straight, the scythe sweeps wider. A lateral step
        // across the attack line should actually get the player clear.
        const radius = g.i === 0 ? 0.53 : g.i === 1 ? 0.693 : 0.915;
        if (
          d < (g.i === 0 ? 1.94 : g.i === 1 ? 1.893 : 1.86) &&
          line &&
          abs(delta) < 1.15 &&
          abs(sin(delta)) * d < radius
        )
          hurt(w, g, x, y);
      }
      if (g.attack >= g.wind + 0.43) {
        g.attack = 0;
        g.rest = w.assist ? 1.07 : g.i === 2 ? 0.588 : 0.895;
      }
      return;
    }
    if (d < (g.i === 1 ? 1.72 : 1.48) && line) {
      g.yaw += delta * min(1, dt * 9.7);
      if (g.rest <= 0 && abs(delta) < 0.76) {
        g.attack = 0.001;
        g.sting = -(g.sting || -1);
        w.fx(["windup", "scrabble", "hinge"][g.i], point(g));
      }
      return;
    }
    if (g.rest > 0.4) return;
    if (abs(x) < 1.5 && (y < 0.9 || y > 20.5)) y = max(0.97, min(20.2, y));
    if (
      g.think <= 0 ||
      !g.path ||
      hypot(g.x - g.path[0], g.y - g.path[1]) < 0.21
    ) {
      g.path = route(g.x, g.y, x, y, h);
      g.think = 0.29 + 0.02 * g.i;
    }
    const [a, b] = g.path;
    let u = a - g.x,
      v = b - g.y;
    let len = hypot(u, v);
    if (len < 0.026) return;
    u /= len;
    v /= len;
    // Avoid stacking in a doorway. A shot can only hit the first coat it meets.
    for (const other of h.guards)
      if (other !== g && !other.death) {
        const a = g.x - other.x,
          b = g.y - other.y,
          l = hypot(a, b);
        if (l < 0.94 && l > 0.0001) {
          const repulse = ((0.94 - l) * 1.83) / l;
          u += a * repulse;
          v += b * repulse;
        }
      }
    g.yaw += ang(atan2(u, v) - g.yaw) * min(1, dt * 7.1);
    const rush =
      line && d < 7.4 && d > 2 && g.i !== 0 && sin(g.clock * 1.93) > 0.31;
    const surge =
      g.i === 0 &&
      line &&
      d > 2.5 &&
      d < 8.7 &&
      g.alert > 1.81 &&
      g.alert < 4.67;
    if (surge && !g.lunged) {
      g.lunged = true;
      w.fx("windup", point(g));
    }
    // A passing brownout buys the pursuer just a few strides.
    if (
      !w.assist &&
      line &&
      d > 2.3 &&
      d < 9 &&
      lamp < 0.38 &&
      w.light &&
      !g.stagger
    )
      g.pitchDark = 0.61;
    g.pitchDark = max(0, (g.pitchDark || 0) - dt);
    const sp =
      g.speed *
      (1 + 0.29 * smooth(g.pitchDark / 0.42)) *
      (surge ? 1.775 : g.enraged && !w.assist ? 1.31 : 1) *
      (0.94 + 0.103 * sin(g.walk * 2)) *
      (rush ? 1.74 : 1) *
      (w.assist ? 0.65 : 1);
    const step = min(len, sp * dt) / max(1, hypot(u, v));
    const prevX = g.x,
      prevY = g.y;
    if (open(g.x + u * step, g.y, 0.297, h)) g.x += u * step;
    if (open(g.x, g.y + v * step, 0.297, h)) g.y += v * step;
    const moved = hypot(prevX - g.x, prevY - g.y);
    if (moved < 0.001) g.think = min(g.think, 0.055);
    g.stride = ease(g.stride, sat(moved / dt), dt * 18);
    g.walk += (moved * PI) / (g.i === 0 ? 0.624 : g.i === 1 ? 0.707 : 0.86);
    if (rush) g.burst = ease(g.burst, 1, dt * 17);
    if (g.walk > g.step) {
      g.step = g.walk + PI;
      w.fx(["dragHeel", "scrabble", "steel"][g.i], point(g));
    }
  }
  function step(w, dt, keys, wasY, wasX) {
    const h = w.hall,
      p = w.player;
    if (p.y < 168 || p.y > 229) return;
    if (p.y > 171 && !h.heard) {
      h.heard = true;
      const ring = origin(0, 0, 7);
      w.fx("tock", ring);
      w.after(w.knockDelay || 0.82, () => w.fx("tock", ring));
      w.after((w.knockDelay || 0.82) + 0.32, () =>
        w.say(w.wet ? "shoreWet" : w.echoed ? "shoreDry" : "shoreClock"),
      );
    }
    if (h.breaker > 0) h.breaker = min(1, h.breaker + dt / 2.12);
    if (h.kills === 3) h.returnDoor = min(1, h.returnDoor + dt * 0.6);
    const gallery = !!p.loft;
    const ox = p.x - QN.hallX;
    if (gallery) {
      h.crossed = true;
      if (ox > -2.71 && !h.onBalcony) {
        h.onBalcony = true;
        w.fx("lineRings", origin(6.38, 6.95, 1.3));
        w.say("balcony");
      }
    }
    if (h.draw) {
      const d = h.draw,
        a = smooth((w.time - h.started) / 0.546);
      const u = d.x + (d.u - d.x) * a,
        v = d.y + (d.v - d.y) * a;
      if (open(u, v)) {
        p.x = u + QN.hallX;
        p.y = v + QN.hallY;
      }
      if (a >= 1) h.draw = null;
    }
    if (
      h.gate < 0.89 &&
      wasY <= 210.02 &&
      p.y > 210.02 &&
      abs(p.x - QN.hallX) < 4.45
    ) {
      p.y = 210.02;
      p.vy = 0;
    }
    const x = p.x - QN.hallX,
      y = p.y - QN.hallY;
    const inside = y > 0.32 && y < 21.75 && !gallery;
    h.fade = smooth((y + 1) / 3.68) * (1 - smooth((y - 19.43) / 2.88));
    h.raise = sat(
      h.raise +
        dt *
          (inside && h.picked && !h.unlocked && w.time - h.started > 0.445
            ? 2.83
            : -2.26),
    );
    h.kick = max(0, h.kick - 4.41 * dt);
    h.flash = max(0, h.flash - 13 * dt);
    h.hit = max(0, h.hit - dt);
    h.pulse = max(0, h.pulse - dt * 0.75);
    h.hurt = max(0, h.hurt - dt * 0.78);
    h.shield = max(0, h.shield - dt);
    h.ads = ease(
      h.ads,
      ready(w) && !h.reload && (keys.has("aim") || keys.has("KeyZ")) ? 1 : 0,
      dt * 14.8,
    );
    if (h.ads < 0.0005) h.ads = 0;
    if (h.reload) {
      const prev = h.reload;
      h.reload += dt;
      if (h.reload >= 0.88 && prev < 0.88) w.fx("magazine");
      if (h.reload >= 1.23 && prev < 1.23) w.fx("slide");
      if (h.reload >= reloadTime) {
        const take = min(capacity - h.mag, h.spare);
        h.spare -= take;
        h.mag += take;
        h.reload = 0;
      }
    }
    if (h.cycle) h.cycle += dt;
    if (h.unlocked) {
      const prev = h.clearTime;
      h.clearTime += dt;
      h.gate = smooth((h.clearTime - 1.13) / 3.1);
      if (prev < 1.13 && h.clearTime >= 1.13)
        w.fx("winch", origin(0, 20.63, 1));
      // Prints only form once the player has a sightline to the gate.
      if (
        !h.heelStart &&
        h.gate > 0.86 &&
        y > 8.4 &&
        y < 20.9 &&
        abs(x) < 3.48 &&
        p.faces(QN.hallX, 211.42, 0.49)
      ) {
        h.heelStart = min(18.46, max(11.6, y + 0.71));
        h.heelTime = 0.001;
        h.printCount = 0;
      }
      if (h.heelTime && h.heelTime < 17) {
        h.heelTime += dt / (p.running ? 0.157 : 0.356);
        const q = h.printCount,
          where = h.heelStart + q * 0.669;
        if (where < 21.83 && h.heelTime > q) {
          w.fx("wood", origin(q % 2 ? 0.098 : -0.098, where, 0.035));
          h.printCount++;
        }
      }
    }
    if (!inside) return;
    if (!h.age) {
      w.fx("concierge", origin(2.792, 4.554, 1.131));
      h.chime = w.time;
      w.after(0.38, () => w.say("reception"));
    }
    h.age += dt;
    h.calm += dt;
    // A second ring once the player has turned towards the unattended desk.
    if (
      !h.answered &&
      h.age > 1.6 &&
      y > 1.12 &&
      y < 5.48 &&
      p.faces(QN.hallX + 2.792, 194.554, 0.728)
    ) {
      h.answered = true;
      h.chime = w.time;
      w.fx("concierge", origin(2.792, 4.554, 1.131));
    }
    if (
      !h.register &&
      h.age > 3.45 &&
      hypot(x - 1.94, y - 4.77) < 1.55 &&
      p.faces(QN.hallX + 1.94, 194.77, 0.941) &&
      p.pitch < -0.23
    ) {
      h.read = (h.read || 0) + dt;
      if (h.read > 0.65) {
        h.register = true;
        w.say("ledger");
      }
    } else h.read = 0;
    if (h.power && x > 4.21 && y < 12.36 && !h.phoneRang) {
      h.phoneRang = true;
      w.fx("lineRings", origin(6.38, 6.95, 1.2));
    }
    let studying = false;
    if (h.power) {
      const d = hypot(x - 5.85, y - 6.79),
        down = atan2(0.52 - 0.684 * w.crouch, d);
      // The cut end is on top of the desk. The far side and a glance at
      // the sign alone must not give away what is on the near edge.
      const visible =
        x < 6.29 &&
        d < 1.88 &&
        down > 0.095 &&
        p.pitch < -0.111 &&
        abs(p.pitch + down) < 0.428 &&
        p.faces(QN.hallX + 5.85, QN.hallY + 6.79, 0.851);
      if (!h.phoneNoticed) {
        h.phoneLook = visible ? (h.phoneLook || 0) + dt : 0;
        if (h.phoneLook > 0.21) {
          h.phoneNoticed = true;
          w.say("extension");
        }
      }
      studying = visible && h.kills === 3;
    }
    // Keep a clear sight line down to the cut wire once the corridor is safe.
    // Never subtract from readiness, alter the ray or delay a shot.
    const lower =
      studying && !h.reload && h.kick < 0.002 && h.ads < 0.02 && !p.running;
    h.lowReady = ease(h.lowReady || 0, lower ? 1 : 0, dt * (lower ? 7.8 : 16));
    if (h.lowReady < 0.0005) h.lowReady = 0;
    for (const g of h.guards)
      if (g.i && !g.active && !g.death && !g.seen && h.picked) {
        const side = g.i === 1 ? -1 : 1;
        if (
          !w.directed &&
          ((g.i === 1 && x < -3.13 && abs(y - 6.6) < 1.38) ||
            (g.i === 2 && h.power && x > 12.47))
        ) {
          g.seen = true;
          w.fx(g.i === 1 ? "chord" : "linen", point(g));
        }
      }
    if (
      h.kills < 3 &&
      Math.floor(h.age / 3.41) !== Math.floor((h.age - dt) / 3.41)
    )
      w.fx("tock", origin(0, 20, 5));
    if (h.hp > 0 && h.hp < 47 && w.time - h.healthTime > 8)
      h.hp = min(47, h.hp + dt * 5.4);
    for (const g of h.guards) {
      pursue(w, g, dt, x, y);
      if (
        !g.death &&
        hypot(x - g.x, y - g.y) < 0.64 &&
        hypot(wasX - QN.hallX - g.x, wasY - QN.hallY - g.y) > 0.629
      ) {
        p.x = wasX;
        p.y = wasY;
        p.vx = p.vy = 0;
      }
    }
    if (!h.picked && y > 14.04 && abs(x) < 3.48 && !h.atDrape) {
      h.atDrape = true;
      w.say("goDesk");
    }
    if (
      !w.directed &&
      h.picked &&
      !h.guards[0].death &&
      !w.once.has("lowkeys") &&
      p.faces(QN.hallX + h.guards[0].x, QN.hallY + h.guards[0].y, 0.72)
    )
      w.say("keys");
    if (h.picked && h.kills < 3 && y > 17.15 && abs(x) < 3.65 && !h.lockSeen) {
      h.lockSeen = true;
      w.say("locked");
    }
  }
  function retry(w) {
    const prev = w.hall,
      guards = prev.guards.map((g) => (g.death ? g : spawn(g.i)));
    w.hall = Object.assign(create(), {
      guards,
      kills: prev.kills,
      heard: true,
      answered: true,
      picked: true,
      sealed: true,
      leaves: 0,
      bolt: 0,
      started: w.time,
      shield: 2.45,
      power: prev.power,
      breaker: prev.power ? 1 : 0,
      onBalcony: prev.onBalcony,
      phoneNoticed: prev.phoneNoticed,
      phoneRang: prev.phoneRang,
      curtain: 1,
      seenII: prev.seenII,
      seenIII: prev.seenIII,
      age: 0.01,
      caches: prev.caches,
      mag: capacity,
      spare: max(14, prev.spare),
      shots: prev.shots,
      hits: prev.hits,
      raise: 1,
    });
  }
  return {
    stocked,
    nearbySupply,
    wake,
    lift,
    throwLever,
    crossing,
    elevation,
    walls,
    props,
    doors,
    station,
    supply,
    wing,
    capacity,
    reloadTime,
    pose,
    open,
    route,
    clear,
    trace,
    create,
    action,
    use,
    ready,
    shoot,
    reload,
    step,
    retry,
  };
})();
export { NightShift };
