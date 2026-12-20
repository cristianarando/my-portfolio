import { Chase } from "./chase.js";
import { mixDefaults } from "./mix.js";
import { Bridge04 } from "./bridge.js";
import { NightShift } from "./hotel.js";
import { BorealCut } from "./cuts.js";
import * as THREE from "three";

// Blender axes: metres from the southwest corner, +Y north, +X east.
const QN = (() => {
  const { sin, cos, hypot, atan2, abs, PI, min, max } = Math;
  const clamp = (x, lo, hi) => max(lo, min(hi, x));
  const smooth = (t) => {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  };
  const mix = (a, b, u) => a + (b - a) * u;
  const short = (a) => atan2(sin(a), cos(a));
  const ease = (v, t, dt, k) => mix(v, t, 1 - Math.exp(-dt * k));
  const SUMMIT = 409;
  const range = (a, b, y) => smooth((y - a) / (b - a));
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
  function ground(x, y) {
    if (y >= 90 && y <= 108) return Bridge04.height(y);
    const shoulder = smooth((abs(x - trail(y)) - 0.61) / 2.21);
    const uneven =
      0.008 * cos(3.12 * x + sin(y)) +
      0.007 * sin(y * 4.81 + x * 0.57) +
      0.013 * sin(2 * x) * cos(y * 0.86);
    const w =
      smooth((abs(x - trail(y)) - 1.55) / 2.72) * smooth((y - 5.12) / 1.9);
    const bank =
      w *
      (0.213 +
        0.172 * sin(x * 2.53 + y * 0.82) * cos(y * 1.2 - x * 0.735) +
        0.073 * cos(x * 2.7 - y * 3.32) +
        0.43 * sin(y * 0.39 + x * 0.14) ** 2);
    const initial =
      bank +
      (uneven +
        (0.305 + 0.11 * sin(1.72 * x + 0.5 * y) + 0.104 * cos(y * 1.41 - x)) *
          shoulder +
        0.022 * sin(y * 1.7) +
        0.096 * sin(0.46 * y) -
        0.01) *
        smooth((y - 4.5) / 2);
    if (y < 25) return initial;
    const d = abs(x - trail(y));
    const snow =
      initial +
      range(25, 42, y) *
        range(2, 16, d) *
        (1.49 +
          0.9 * cos(0.16 * y + x * 0.21) +
          1.17 * sin(y * 0.38 - x * 0.4));
    const fall =
      range(347, 404, y) * range(2.3, 25, d) * 12 + range(410, 431, y) * 20;
    const shore = lake(y) * (1 - range(16, 24, d));
    const result =
      altitude(y) + mix(snow, 0.0025 * sin(x * 1.5 + y * 1.11), shore) - fall;
    return y > 175 && y < 233
      ? mix(result, hallZ, platform(y) * (1 - range(19.4, 26, d)))
      : result;
  }
  const telephone = () => ({
    x: trail(245) - 1.89,
    y: 245,
    z: ground(trail(245) - 1.88, 245),
  });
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
  const blocks = [
    [0, 0, 1.8, 2.025],
    [1.85, 0, 2.335, 0.49],
    [2.26, 1.34, 3.96, 2.24],
    [2.7, 0.66, 3.34, 1.28],
    [3.49, 0, 4, 1.34],
    [3.55, 2.4, 4, 3.56],
    [0, 2.05, 0.674, 3.87],
    [1.244, 4.05, 2.755, 4.82],
    [-0.09, 0, 0, 4.064],
    [-0.095, 4.888, 0, 5.08],
    [0, 5, 4, 5.09],
    [-0.94, 3.98, 0, 4.12],
    [-2.82, 2.28, -1.82, 6.16],
  ];
  const reach = 0.161;
  function walkable(x, y, door) {
    if (x >= 0 && y <= 5.09) {
      if (x > 4 - reach || y < reach || y > 5 - reach) return false;
      if (x < reach && (door < 0.97 || y < 4.064 + reach || y > 4.888 - reach))
        return false;
    } else if (y < 5.24) {
      if (
        door < 0.97 ||
        y < 4.064 + reach ||
        x < -1.635 ||
        (x > -0.16 && y > 4.88)
      )
        return false;
    } else {
      if (y > 188.8 && y < 212.8) return NightShift.open(x - hallX, y - hallY);
      if (y > 244.435 && y < 245.565 && x < telephone().x + 0.632) return false;
      if (
        y > SUMMIT ||
        abs(x - trail(y)) > 1.17 + 0.81 * range(20, 42, y) + 7.02 * lake(y)
      )
        return false;
    }
    for (const [x0, y0, x1, y1] of blocks) {
      const dx = x - clamp(x, x0, x1),
        dy = y - clamp(y, y0, y1);
      if (dx * dx + dy * dy < reach * reach) return false;
    }
    return true;
  }
  class Walker {
    constructor() {
      this.x = 2.037;
      this.y = 1.03;
      this.yaw = 0;
      this.pitch = -0.193;
      this.aim = 0;
      this.elevation = this.pitch;
      this.running = false;
      this.runBlend = 0;
      this.gait = 0;
      this.pace = 0;
      this.vx = this.vy = 0;
      this.seated = "";
      this.sit = 0;
      this.destination = "";
      this.distance = 0;
      this.moving = false;
      this.contacts = [];
      this.nextStep = 0.36;
      this.foot = 1;
    }
    look(dx, dy) {
      this.aim += dx * 0.00264;
      this.elevation = clamp(this.elevation - dy * 0.00265, -1.355, 1.31);
    }
    faces(x, y, minCos) {
      const dx = x - this.x,
        dy = y - this.y;
      return sin(this.yaw) * dx + cos(this.yaw) * dy > minCos * hypot(dx, dy);
    }
    action(scene) {
      if (this.seated) return this.destination ? "stand" : "";
      if (
        !scene.doorStarted &&
        this.y > 3.4 &&
        this.x < 1.38 &&
        hypot(this.x, this.y - 4.54) < 1.41 &&
        this.faces(0.02, 4.54, 0.64)
      )
        return "door";
      if (
        !scene.drapeStarted &&
        abs(this.x - 2) < 1.09 &&
        this.y >= 2.78 &&
        this.y < 4.25 &&
        this.faces(2, 4.83, 0.65)
      )
        return "curtain";
      if (
        this.y < 1.53 &&
        this.x > 1.96 &&
        this.x < 2.78 &&
        this.faces(3.01, 0.968, 0.55)
      )
        return "desk";
      if (
        this.x >= 1.8 &&
        this.x < 2.29 &&
        this.y < 1.99 &&
        this.faces(1.43, this.y, 0.66)
      )
        return "bed";
      if (
        this.y > 2.02 &&
        this.y < 2.59 &&
        this.x > 0.76 &&
        this.x < 1.94 &&
        this.faces(this.x, 1.5, 0.55)
      )
        return "bed";
      return "";
    }
    settle(action) {
      if (action === "stand") {
        this.destination = "";
        this.aim = this.yaw + short(this.savedYaw - this.yaw);
        this.elevation = this.savedPitch;
      } else if (action === "desk" || action === "bed") {
        this.seated = this.destination = action;
        this.savedYaw = this.yaw;
        this.savedPitch = this.pitch;
        this.aim =
          this.yaw + short(-this.yaw + (action === "desk" ? 0.044 : 0.175));
        this.elevation = action === "desk" ? -0.179 : 0.064;
        this.vx = this.vy = 0;
      }
    }
    update(dt, keys, door, h, guideToRoof = false) {
      const forward = +keys.has("KeyW") - keys.has("KeyS");
      const side = +keys.has("KeyD") - keys.has("KeyA");
      const strength = hypot(side, forward);
      if (this.seated && this.destination && strength && this.sit > 0.89)
        this.settle("stand");
      this.aim += (+keys.has("ArrowRight") - keys.has("ArrowLeft")) * dt * 1.73;
      this.elevation = clamp(
        this.elevation +
          (+keys.has("ArrowUp") - keys.has("ArrowDown")) * dt * 1.29,
        -1.355,
        1.31,
      );
      this.yaw = ease(
        this.yaw,
        this.aim,
        dt,
        this.seated && this.sit < 0.98 ? 5.2 : 23,
      );
      this.pitch = ease(
        this.pitch,
        this.elevation,
        dt,
        this.seated && this.sit < 0.98 ? 5.2 : 21,
      );
      this.sit = clamp(this.sit + dt * (this.destination ? 1.12 : -1.52), 0, 1);
      if (this.seated && this.sit <= 0 && !this.destination) this.seated = "";
      let step = 0;
      if (!this.seated) {
        const sprint =
          !this.slow &&
          this.y > 5.34 &&
          strength > 0 &&
          (keys.has("ShiftLeft") || keys.has("ShiftRight"));
        const walk =
          this.y > 5.4
            ? 1.56 -
              0.08 * range(22, 60, this.y) -
              0.35 * lake(this.y) -
              0.19 * range(192, 310, this.y)
            : 1.22;
        const speed =
          ((this.rate ?? 1) *
            (sprint
              ? 3.85 - 0.63 * lake(this.y) - 0.36 * range(190, 340, this.y)
              : walk)) /
          max(1, strength);
        const vx = (sin(this.yaw) * forward + cos(this.yaw) * side) * speed;
        const vy = (cos(this.yaw) * forward - sin(this.yaw) * side) * speed;
        this.vx = ease(this.vx, vx, dt, strength ? 13 : 19);
        this.vy = ease(this.vy, vy, dt, strength ? 13 : 19);
        const count = Math.ceil(dt / 0.012);
        for (let j = 0; j < count; j++) {
          const px = this.x,
            py = this.y;
          let dx = (this.vx * dt) / count,
            dy = (this.vy * dt) / count;
          // Ease past a near miss at the corners of the three narrow passages.
          // Only steer during a step into a passage, and still test every displacement.
          if (abs(dy) > 1.6 * abs(dx)) {
            const sofa =
              (dy > 0 && py > 3.65 && py < 4.18) ||
              (dy < 0 && py > 3.76 && py < 4.29);
            const desk = dy < 0 && py > 1.92 && py < 2.56;
            const centre = sofa ? 0.956 : desk ? 2.03 : 0;
            if (
              centre &&
              abs(px - centre) < (sofa ? 0.316 : 0.264) &&
              abs(px - centre) > (sofa ? 0.088 : 0.038)
            )
              dx = clamp(centre - px, -abs(dy) * 0.74, abs(dy) * 0.74);
          } else if (
            door >= 0.97 &&
            abs(dx) > 1.65 * abs(dy) &&
            abs(py - 4.494) < 0.392 &&
            abs(py - 4.494) > 0.157 &&
            abs(px) < 0.63 &&
            px * dx < 0
          ) {
            dy = clamp(4.494 - py, -abs(dx) * 0.77, abs(dx) * 0.77);
          }
          if (
            (py < 190.3 || py > 211.88) &&
            py > 18 &&
            (py < 86 || py > 110) &&
            (py < 115 || py > 182) &&
            Math.abs(dy) > Math.abs(dx) * 1.33
          ) {
            // The compacted line underfoot curves. Looking and strafing remain independent.
            // Keep a walker in the covered track once they have stepped into it.
            // A+D / a deliberate turn can always cross between the lanes.
            if (
              guideToRoof &&
              py >= 332.57 &&
              py < 349.61 &&
              forward > 0 &&
              side === 0 &&
              dy > 0
            ) {
              // Assist follows the bend under the roof. Steering still wins.
              dx =
                trail(py + dy) -
                trail(py) +
                clamp(trail(py) - 1.337 - px, -dy * 0.39, dy * 0.39);
            } else if (
              py > 335.45 &&
              py < 349.62 &&
              px - trail(py) < -0.689 &&
              abs(dx) < 0.31 * abs(dy)
            ) {
              const offset = px - trail(py);
              dx +=
                trail(py + dy) -
                trail(py) +
                clamp(-1.337 - offset, -abs(dy) * 0.39, abs(dy) * 0.39);
            } else {
              const edge = trail(py + dy) - px;
              dx +=
                clamp(edge, -abs(dy) * 0.52, abs(dy) * 0.52) *
                smooth((abs(edge) - 0.64) / 0.85);
            }
          }
          const fits = (x, y) =>
            y > 188.8 && y < 212.8
              ? NightShift.crossing(this, h, x - hallX, y - hallY)
              : walkable(x, y, door);
          if (fits(px + dx, py)) this.x += dx;
          if (fits(this.x, py + dy)) this.y += dy;
          else if (py > 18 && (py < 188 || py > 213) && py + dy < SUMMIT) {
            const shift = trail(py + dy) - trail(py);
            const half =
              1.17 + 0.81 * range(20, 42, py + dy) + 7.02 * lake(py + dy);
            const target =
              trail(py + dy) +
              clamp(
                this.x + shift - trail(py + dy),
                -half + 0.001,
                half - 0.001,
              );
            if (
              abs(target - this.x) < 0.048 &&
              walkable(target, py + dy, door)
            ) {
              this.x = target;
              this.y += dy;
            }
          }
          step += hypot(this.x - px, this.y - py);
        }
      }
      this.running = step > dt * 2.12;
      this.runBlend = ease(this.runBlend, this.running ? 1 : 0, dt, 7.4);
      this.gait += (step * PI) / (0.675 + 0.41 * this.runBlend);
      // A new walk uses a half stride, even when the previous sprint ended mid-stride.
      if (!this.moving && step > dt * 0.09)
        this.nextStep = min(this.nextStep, this.distance + 0.34);
      this.distance += step;
      if (this.distance >= this.nextStep) {
        this.nextStep = this.distance + 0.646 + 0.39 * this.runBlend;
        this.foot *= -1;
        if (this.y > 5.29) {
          const side = 0.101 * this.foot;
          this.contacts.push({
            x: this.x + cos(this.yaw) * side,
            y: this.y - sin(this.yaw) * side,
            left: this.foot < 0,
            angle: PI / 2 - this.yaw,
          });
          if (this.contacts.length > 80) this.contacts.shift();
        }
      }
      this.moving = step > dt * 0.09;
      this.pace = ease(this.pace, this.moving ? 1 : 0, dt, 9);
    }
    eye(clock, reduced = false) {
      const phase = this.gait;
      const r = smooth(this.sit),
        chair = this.seated === "desk";
      const x = mix(this.x, chair ? 3.018 : 1.161, r);
      const y = mix(this.y, chair ? 0.967 : 0.481, r);
      const bob = reduced
        ? 0
        : this.pace * (0.015 + 0.017 * this.runBlend) * sin(phase * 2) +
          0.0036 * sin(clock * 2.061);
      const z =
        1.621 +
        ground(this.x, this.y) +
        (this.loft ? NightShift.elevation(this.x - hallX) : 0) +
        bob;
      return {
        x,
        y,
        z: mix(z, chair ? 1.213 : 0.904, r),
        yaw: this.yaw,
        pitch: this.pitch,
        lens: mix(
          19 - (reduced ? 0 : 1.15 * this.runBlend),
          chair ? 21.8 : 20.25,
          r,
        ),
      };
    }
  }
  const none = new Set(),
    at = (x, y, d = 0) => [x, y, ground(x, y) + d],
    vicinity = (p, x, y, r, c = 0.38) =>
      hypot(p.x - x, p.y - y) < r && p.faces(x, y, c);
  class World {
    constructor(lang = "en", copy) {
      this.copy = copy;
      this.lang = lang;
      this.player = new Walker();
      Object.assign(this, {
        time: 0,
        intro: 0,
        curtain: 0,
        drapeStarted: false,
        door: 0,
        doorGoal: 0,
        windowOpen: 0, // Only the curtains move. The pane stays shut.
        torchOwned: false,
        light: false,
        marks: [],
        ridge: 0,
        pine: 0,
        storm: 0,
        crouch: 0,
        low: false,
        crack: 0,
        danger: 0,
        wet: false,
        swim: 0,
        under: false,
        top: false,
        closeLens: 1,
        collapse: -1,
        ending: 0,
        gesture: "",
        gestureT: 0,
        reduced: false,
        flashes: false,
        assist: false,
        quality: "low",
        fpsCap: 30,
        qualityManual: false,
        volumes: { ...mixDefaults },
      });
      this.queue = [];
      this.once = new Set();
      this.fx = () => {};
      this.caption = () => {};
      this.play = () => {};
      this.tick = 0;
      this.hall = NightShift.create();
      this.line = {
        ringing: 0,
        nextRing: 0,
        answered: false,
        heard: false,
        raised: -10,
        passed: false,
        car: -1,
        hunt: null,
        swept: false,
        slide: -1,
        attempt: 0,
        shelter: false,
        hit: false,
      };
      this.sentries = sentries.map(() => ({ seen: 0, hide: 0 }));
      this.bridge = Bridge04.initialState();
      this.atTop = null;
    }
    get economy() {
      return this.quality === "low";
    }
    set economy(value) {
      this.quality = value ? "low" : "balanced";
    }
    after(t, f) {
      this.queue.push({ t: this.time + t, f });
    }
    say(id, pos = null, upper = false) {
      const k = (upper ? "high" : "low") + id;
      if (this.once.has(k)) return;
      this.once.add(k);
      this.play(id, pos);
    }
    hand(g, d = Infinity, point = null) {
      this.gesture = g;
      this.gestureT = 0;
      this.until = d;
      this.target = point ? new THREE.Vector3(...point) : null;
    }
    action() {
      const p = this.player,
        { x, y } = p;
      if (
        this.reel ||
        this.intro < 8.6 ||
        this.reach ||
        this.fall ||
        this.collapse >= 0 ||
        this.ending ||
        this.bridge.grip
      )
        return "";
      if (y > 188 && y < 213) return NightShift.action(this);
      if (this.top) return "";
      if (this.swim) return this.canGrab ? "grab" : "";
      if (this.gesture) return "";
      if (p.seated) return p.action(this);
      if (!this.line.answered && abs(p.y - 245) < 1.8) {
        const post = telephone();
        if (vicinity(p, post.x + 0.351, post.y, 1.89, 0.61)) return "phone";
      }
      if (y < 5.1 && x > 0) {
        if (
          !this.torchOwned &&
          vicinity(p, 0.1, 3.94, 1.14, 0.79) &&
          p.pitch < 0.01 &&
          y < 4.26
        )
          return "torch";
        if (!this.doorStarted && y > 3.35 && vicinity(p, 0, 4.55, 1.46, 0.58))
          return "door";
        if (
          !this.drapeStarted &&
          abs(x - 2) < 1.16 &&
          y > 2.75 &&
          p.faces(2, 4.99, 0.56)
        )
          return "curtain";
        return p.action(this);
      }
      if (Bridge04.active(this)) return "winch";
      if (
        y > 29 &&
        y < 48 &&
        !this.examined &&
        p.pitch < -0.31 &&
        this.marks.some(
          (m) => m.left && m.born != null && vicinity(p, m.x, m.y, 2.4, 0.62),
        )
      )
        return "heel";
      if (y > 114 && y < 130 && !this.crack && !this.echoed && p.pitch < -0.34)
        return "knock";
      return "";
    }
    use(keys = none) {
      const a = this.action(),
        p = this.player;
      if (!a) return;
      switch (a) {
        case "phone":
          BorealCut.begin(this, "phone");
          break;
        case "unlock":
        case "breaker":
        case "pistol":
        case "rounds":
          NightShift.use(this, a);
          break;
        case "curtain":
          this.drapeStarted = true;
          this.reach = { t: -0.44, yaw: p.yaw, pitch: p.pitch };
          this.fx("cloth");
          break;
        case "door": {
          if (this.directed) {
            BorealCut.begin(this, "threshold");
            break;
          }
          this.doorGoal = 1;
          this.doorStarted = true;
          if (!this.torchOwned) this.collect();
          this.hand("door", 1.35);
          this.fx("door");
          this.after(0.85, () => this.say("whoThere"));
          break;
        }
        case "torch":
          this.hand("torch", 0.8, [0.09, 3.94, 1.12]);
          this.after(0.44, () => this.collect());
          break;
        case "heel": {
          this.examined = true;
          this.hand("heel", 3.05);
          this.fx("cloth");
          this.after(1, () => this.say("heel"));
          break;
        }
        case "knock":
          this.hand("knock", 0.45, at(p.x + 0.11, p.y + 0.41, 0.03));
          this.after(0.2, () => this.tap());
          break;
        case "grab":
          this.grab();
          break;
        case "winch":
          this.panel(a);
          break;
        default:
          p.settle(a);
      }
    }
    shoot() {
      return NightShift.shoot(this);
    }
    reload() {
      return NightShift.reload(this);
    }
    collect() {
      this.torchOwned = this.light = true;
      this.fx("lampOn");
    }
    room(dt) {
      const p = this.player;
      if (this.reach) {
        this.reach.t += dt;
        this.curtain = clamp(this.reach.t, 0, 3.89);
        if (this.reach.t >= 4.3) this.reach = null;
      }
      if (
        !this.once.has("lowboard") &&
        vicinity(p, 3.94, 0.968, 1.95, 0.9) &&
        abs(p.pitch) < 0.44
      )
        this.say("board");
      if (p.x < -0.34 && p.y > 4.12 && p.y < 9.6)
        this.say(this.drapeStarted ? "outsideSeen" : "outside");
      if (p.y > 6.2 && this.doorGoal > 0) {
        this.doorGoal = 0;
        this.fx("door", [0, 4.54, 1]);
      }
      const gap = this.door;
      this.door += clamp(this.doorGoal - this.door, -dt * 0.74, dt * 0.74);
      if (this.doorStarted && gap > 0 && !this.door && !this.closedBehind) {
        this.closedBehind = true;
        this.fx("lockSlide", [0.01, 4.45, 1.08]);
        this.after(0.355, () => {
          if (p.y < 14.2) this.say("doorTime");
        });
      }
      if (this.gesture === "door") {
        const r = 1.611 * smooth(this.door),
          tx = 0.08 * cos(r) - 0.673 * sin(r),
          ty = 4.064 + 0.673 * cos(r) + 0.08 * sin(r);
        if (this.target?.set) this.target.set(tx, ty, 1.02);
        else this.target = new THREE.Vector3(tx, ty, 1.02);
      }
      if (
        !this.reach &&
        this.curtain > 3.6 &&
        this.doorGoal === 0 &&
        p.faces(2, 5, 0.88) &&
        p.y > 2.7 &&
        p.x > 0 &&
        !p.moving
      ) {
        this.watching = (this.watching || 0) + dt;
        if (this.watching > 1.22) this.say("skyline");
      } else this.watching = 0;
    }
    forest(dt, keys, prev) {
      const p = this.player,
        y = p.y;
      for (let i = 0; i < sentries.length; i++) {
        const { x, y: atY, dir } = sentries[i],
          v = this.sentries[i],
          away = atY - y;
        if (v.hide > 0) {
          v.hide = min(2, v.hide + dt);
          continue;
        }
        const d = hypot(x - p.x, away);
        if (away > 18) continue;
        const looking =
          p.faces(x + dir * 0.37, atY, 0.986) && abs(p.pitch) < 0.32;
        v.seen = clamp(v.seen + dt * (looking ? 1 : -0.65), 0, 2);
        if (away < 0 || d < 5.8 || v.seen > 0.66 + (this.light ? 0 : 0.36)) {
          v.hide = 0.001;
          if (away > 1 && d < 17) this.fx("watch", at(x, atY, 1.5));
        }
      }
      if (!this.directed && !this.trace && y > 31 && (!p.moving || y >= 40)) {
        this.trace = true;
        const gap = clamp(this.interval || 0.46, 0.245, 0.86),
          a = p.contacts.at(-1)?.angle ?? PI / 2;
        for (let i = 1; i <= 2; i++)
          this.after(gap * i, () => {
            const step = p.running ? 1.13 : 0.68,
              foot = (i === 1 ? -1 : 1) * this.traceFoot;
            const x = this.traceX + i * step * cos(a) + 0.101 * foot * sin(a),
              y = this.traceY + i * step * sin(a) - 0.101 * foot * cos(a);
            this.marks.push({
              x,
              y,
              angle: a,
              left: foot < 0,
              born: this.time,
            });
            this.fx("snow", at(x, y));
          });
        this.traceFoot = p.foot;
        this.traceX = p.x;
        this.traceY = y;
      }
      if (
        this.trace &&
        this.marks.length >= 2 &&
        y > 31 &&
        y < 47 &&
        !this.observed
      ) {
        this.observed = true;
        this.say(p.moving ? "pace" : "tracks");
      }
      if (y > 85.5 && !this.bridge.repaired && p.faces(-1.2, 89, 0.54))
        this.say("winch");
      if (!this.ridge && y >= 47.5) {
        this.ridge = 0.001;
        this.fx("wind");
      }
      if (this.ridge) this.ridge += dt;
      if (!this.pine && y >= 54.7 && (!this.directed || y >= 57)) {
        this.pine = 0.001;
        this.fx("rockslide", at(trail(70) - 9, 70, 6));
        this.after(1.08, () => this.fx("branch", at(trail(70) - 4.1, 70, 1.9)));
        this.after(3.34, () => this.fx("rumble", at(trail(70) + 2.41, 70)));
        if (!this.directed) this.after(3.9, () => this.say("timber"));
      }
      if (this.pine) this.pine += dt;
      if (y >= 69.24 && y <= 70.79 && this.crouch < 0.8) {
        p.y = prev;
        p.vy = 0;
      }
      if (y > 81 && !this.cableHeard) {
        this.cableHeard = true;
        this.fx("cable", at(-1, 91, 1));
      }
    }

    tap() {
      const p = this.player;
      this.fx("knock", at(p.x, p.y));
      if (!this.firstHit)
        this.firstHit = { t: this.time, at: at(p.x, p.y, -0.64) };
      else {
        this.echoed = true;
        this.after(0.73, () => this.fx("echo", this.firstHit.at));
        const interval = this.time - this.firstHit.t;
        this.knockDelay = clamp(interval, 0.33, 2.2);
        this.after(0.73 + this.knockDelay, () => {
          this.fx("echo", at(p.x + 1.3, p.y + 0.91, -0.82));
          if (!this.wet && p.y < 140) this.say("echo");
        });
      }
    }
    lakeStep(dt, keys) {
      const p = this.player;
      if (this.swim) {
        if (this.swim > 1.12 && !this.tookBreath) {
          this.tookBreath = true;
          p.pitch = p.elevation = clamp(p.pitch, -0.103, 0.437);
        }
        p.y = clamp(p.y, this.impact[1] - 3, 168.63);
        this.swim += dt;
        this.under = this.swim > 0.69;
        const d = hypot(p.x - this.hole[0], p.y - this.hole[1]);
        this.nearHole = 1 - range(0.99, 2.9, d);
        if (this.grabWait) {
          const a = this.haul,
            k = range(0, 0.653, this.gestureT);
          p.x = mix(a.x, this.hole[0] - 0.008, k);
          p.y = mix(a.y, this.hole[1] - 0.457, k);
          p.yaw = p.aim = a.yaw * (1 - k);
          p.pitch = p.elevation = mix(a.pitch, 0.227, k);
          return;
        }
        if (this.swim > 1.28) {
          this.handSwim();
          if (this.assist && d > 1) {
            p.x += ((this.hole[0] - p.x) * 1.81 * dt) / d;
            p.y += ((this.hole[1] - p.y) * 1.81 * dt) / d;
          }
          if (d < 1.23 && !this.grabWait) {
            this.canGrab = true;
            this.deadline ??= this.time + 3.7;
            if (this.time > this.deadline) this.miss();
          } else {
            this.canGrab = false;
            if (!this.grabNum) this.deadline = null;
          }
          if (this.swim > 34 && !this.grabWait) this.fail("lake");
        }
        return;
      }
      if (this.knee && this.knee < 4.08) {
        // Keep the wrists on the real lip. Hips, not an instantaneous
        // respawn, carry the eyes from below the waterline to firm ice.
        const t = this.knee,
          F = (a, b) => range(a, b, t),
          right = F(0.612, 1.251),
          left = F(1.237, 1.931);
        const drag = F(1.786, 2.873),
          up = F(2.91, 4.063);
        p.x =
          this.hole[0] -
          0.008 +
          0.077 * right -
          0.103 * left +
          0.081 * drag -
          0.042 * up;
        p.y =
          this.hole[1] -
          0.457 +
          0.295 * F(0.058, 0.609) -
          0.116 * F(0.599, 0.882) +
          0.336 * right +
          0.39 * left +
          0.717 * drag +
          0.229 * up;
        p.yaw = p.aim = 0.093 * right - 0.199 * left + 0.106 * up;
        p.pitch = p.elevation =
          0.227 -
          0.806 * F(0.041, 0.604) +
          0.106 * F(0.609, 0.816) -
          0.517 * F(0.844, 1.761) -
          0.134 * drag +
          1.041 * up;
        return;
      }
      if (
        this.bridge.broken &&
        p.y >= 110 &&
        p.y < 115 &&
        p.faces(-1.2, 89, 0.78)
      )
        this.say("otherbank");
      if (p.y > 134 && p.y < 156 && abs(p.x + 1.2) > 4.38 && !this.danger)
        this.say("detour");
      const d = iceDistance(p.x, p.y);
      if (d < 1.23 && !this.crack) {
        this.crack = this.time;
        this.fx("crack");
        this.caption("thin");
        if (!this.echoed && this.danger < 0.4) this.say("warning");
      }
      this.danger = clamp(
        this.danger +
          (d < 1 ? (p.running ? 0.89 : 0.56) : d < 1.14 ? -0.15 : -1.47) * dt,
        0,
        1,
      );
      if (d > 1.24 && !this.danger) this.crack = 0;
      if (this.danger >= 1) {
        this.changing?.("plunge");
        this.swim = 0.001;
        this.tookBreath = false;
        this.hand("plunge", 1.29);
        this.impact = [p.x, p.y];
        this.wet = true;
        this.hole = [p.x, 169];
        this.grabNum = 0;
        this.nearHole = 0;
        this.deadline = null;
        this.fx("splash");
        this.after(0.092, () => this.fx("shatterLip"));
        this.after(0.75, () => this.fx("water"));
        this.low = false;
      }
    }
    handSwim() {
      if (!this.gesture || (this.gesture !== "swim" && !this.grabWait))
        this.hand("swim");
    }
    miss() {
      if (!this.grabNum) {
        this.grabNum = 1;
        this.fx("crack");
        this.deadline = this.time + 4.25;
        this.hole[0] += 0.37;
        this.caption("rock");
      } else this.fail("lake");
    }
    grab() {
      // A new hold supersedes the warning for the ledge that broke away.
      if (this.grabNum) this.changing?.("haul");
      const p = this.player;
      this.haul = { x: p.x, y: p.y, yaw: short(p.yaw), pitch: p.pitch };
      p.vx = p.vy = p.pace = p.runBlend = 0;
      this.grabWait = true;
      this.canGrab = false;
      this.hand("grab", 0.891, [this.hole[0], this.hole[1] + 0.029, 1.438]);
      this.after(0.41, () => this.fx("grab"));
      this.after(0.718, () => {
        this.grabWait = false;
        if (!this.grabNum) {
          this.fx("shatterLip");
          this.hand("swim");
          this.miss();
          return;
        }
        this.target = null;
        this.swim = 0;
        this.under = false;
        this.knee = 0.001;
        this.danger = this.crack = 0;
        this.low = false;
        this.hand("knee", 4.066);
        this.fx("surface");
        this.after(0.58, () => this.fx("skidWet"));
        this.after(0.944, () => this.fx("grab"));
        this.after(1.434, () => this.fx("skidWet"));
        this.after(1.736, () => this.fx("cough"));
        this.after(2.322, () => this.fx("cloth"));
        this.after(2.643, () => this.fx("coughLow"));
        this.after(3.359, () => this.fx("breath"));
      });
    }
    // A single dark exit shot serves both lamp states. Tuck the prop
    // before the first frame and bring it back after control returns.
    stowed() {
      return this.reel?.id === "runout"
        ? range(-0.412, 0, this.reel.t)
        : 1 - range(0, 0.513, this.time - this.line.raised);
    }
    beamPose() {
      const p = this.player,
        eye = this.eye();
      this.beam ??= {
        position: new THREE.Vector3(),
        rotation: new THREE.Quaternion(),
        euler: new THREE.Euler(0, 0, 0, "ZXY"),
        lit: false,
      };
      const b = this.beam;
      b.euler.set(
        PI / 2 +
          eye.pitch -
          0.347 *
            range(0.06, 0.38, this.hall.reload) *
            (1 - range(1.15, 1.48, this.hall.reload)),
        0,
        -eye.yaw,
        "ZXY",
      );
      b.rotation.setFromEuler(b.euler);
      b.position.set(-0.214, -0.204, -0.548).applyQuaternion(b.rotation);
      b.position.x += eye.x;
      b.position.y += eye.y;
      b.position.z += eye.z;
      b.lit =
        this.light &&
        this.torchOwned &&
        !this.reach &&
        !this.swim &&
        (!this.knee || this.knee > 4.06);
      return b;
    }
    // The winding road and the moving avalanche share the same curvilinear
    // coordinate. Time zero is crossing the warning post, not a render frame.
    ridgeStep(dt, prev) {
      const a = this.line,
        p = this.player,
        y = p.y,
        x = p.x - trail(y);
      if (!this.hall.departed && !this.directed) return;
      const post = telephone();
      if (y > 234 && y < 252 && !a.answered && !a.passed) {
        a.ringing += dt;
        if (a.ringing > a.nextRing) {
          this.fx("lineRings", [post.x, post.y, post.z + 1.45]);
          this.caption("phoneBell", 1.72);
          a.nextRing += a.nextRing > 10 ? 6.9 : 4.42;
        }
      }
      if (y >= 252) a.passed = true;
      if (a.car >= 0 && a.car < 22) a.car += dt;
      if (y > 285.66 && y < 288 && prev <= 285.66 && a.car < 0 && !this.reel) {
        BorealCut.begin(this, "tram");
        return;
      }
      if (a.hunt) {
        Chase.advance(this, QN, dt);
        if (this.fall) return;
        if (y >= Chase.lip && !a.swept && !this.reel) {
          BorealCut.begin(this, "runout");
          return;
        }
      }
      if (y >= 332.57 && prev < 332.57 && a.slide < 0) {
        a.slide = 0;
        a.shelter = false;
        this.fx("fault", [trail(344) + 11.66, 344, altitude(344) + 10.8]);
        this.caption("slideWarn", 2.55);
        this.say("slope");
      }
      if (a.slide < 0 || a.slide >= 17) {
        a.shelter = false;
        return;
      }
      const t0 = a.slide,
        t = (a.slide += dt);
      const at = (s) => t0 < s && t >= s;
      const cover = x < -0.689 && y > 338 && y < 349.61;
      const inPath = y > 340.27 && y < 347.27;
      a.shelter = cover;
      if (at(6.01) && y < 347.47) {
        this.say("secondFall");
        this.fx("fault", [trail(345) + 9.724, 345, altitude(345) + 6.73]);
      }
      if (at(11.88) && y < 348.52 && y > 321 && !a.hunt) this.say("clearSlope");
      for (const wave of slopeWaves) {
        const rt = t - wave;
        if (at(wave - 1.48))
          this.fx("avalanche", [trail(344) + 4.86, 344, altitude(344) + 3.21]);
        if (at(wave - 0.11))
          this.fx("impactIce", [trail(344) + 0.631, 344, altitude(344) + 1.9]);
        if (at(wave + 0.465) && cover)
          this.fx("canopy", [p.x, 342.9, altitude(343) + 2.4]);
        if (
          rt >= 0 &&
          rt < 1.32 &&
          inPath &&
          !cover &&
          !a.hit &&
          !this.assist
        ) {
          a.hit = true;
          this.fx("burial");
          this.caption("slideHit", 1.24);
          this.fail("slide");
          return;
        }
      }
    }
    fail(kind) {
      if (this.fall) return;
      this.fall = { kind, t: 0.001 };
      this.queue = [];
      this.fx(kind === "hall" ? "breath" : "rumble");
    }
    retry() {
      const k = this.fall.kind,
        y = {
          bridge: 89,
          lake: 114,
          hall: 191.68,
          slide: 330.44,
          passenger: Chase.firstStep,
        }[k],
        p = this.player;
      Object.assign(p, {
        loft: false,
        x: trail(y),
        y,
        vx: 0,
        vy: 0,
        distance: 0,
        nextStep: 0.36,
        foot: 1,
        gait: 0,
        pace: 0,
        runBlend: 0,
        running: false,
        aim: 0,
        yaw: 0,
        pitch: 0,
        elevation: 0,
        contacts: [],
      });
      Object.assign(this, {
        fall: null,
        low: false,
        swim: 0,
        under: false,
        canGrab: false,
        crack: 0,
        danger: 0,
        impact: null,
        grabWait: false,
        knee: 0,
        haul: null,
        tookBreath: false,
      });
      this.hand("", 0);
      // A retry must keep held movement. Auto-repeat keydowns are ignored by
      // the input layer, so clearing a held sprint strands the player here.
      this.clean?.(k === "passenger" || k === "slide");
      if (k === "lake") this.wet = false;
      if (k === "hall") {
        NightShift.retry(this);
        if (this.hall.power && this.hall.seenIII) {
          Object.assign(p, {
            x: hallX + 12.977,
            y: 205.41,
            yaw: 1.49,
            aim: 1.49,
          });
          this.hall.reEntry = true;
        }
        this.light = true;
        this.after(0.48, () => this.say("secondTry"));
      }
      if (k === "passenger" || k === "slide") {
        if (this.line.hunt) Chase.start(this, QN, k === "slide");
        this.crouch = 0;
        for (const name of ["slope", "secondFall", "clearSlope"])
          this.once.delete("low" + name);
        if (k === "passenger") p.pitch = p.elevation = 0.054;
      }
      if (k === "slide") {
        Object.assign(this.line, {
          slide: -1,
          shelter: false,
          hit: false,
          attempt: this.line.attempt + 1,
        });
        p.elevation = p.pitch = 0.214;
      }
      if (k === "bridge")
        Object.assign(this.bridge, {
          grip: false,
          grace: 0,
          safeLip: false,
          settle: 0,
          snatch: 0,
          recover: 0,
          slip: 0,
        });
    }
    eye() {
      const p = this.player,
        e = p.eye(this.time, this.reduced);
      e.z -= 0.684 * this.crouch;
      if (this.gesture === "heel") {
        const r =
          range(0, 0.98, this.gestureT) *
          (1 - range(2.12, 3.05, this.gestureT));
        e.z -= r * (0.865 - 0.684 * this.crouch);
      }
      if (this.gesture === "knock")
        e.z -=
          max(0, 0.83 - 0.68 * this.crouch) * sin((PI * this.gestureT) / 0.45);
      if (this.swim) {
        const t = this.swim,
          fall = range(0.182, 0.958, t);
        e.z = mix(
          e.z,
          -0.13 +
            (this.reduced ? 0 : 0.088 * sin(this.time * 3.11)) +
            1.46 * this.nearHole,
          fall,
        );
        if (this.grabWait)
          e.z = mix(e.z, 1.379, range(0.02, 0.64, this.gestureT));
        if (t < 1.18 && !this.reduced) {
          const plunge = range(0.041, 0.456, t) * (1 - range(0.487, 1.106, t));
          e.pitch = mix(e.pitch, -1.007, plunge) + 0.081 * sin(t * 15) * plunge;
          e.yaw += 0.122 * sin(5.66 * t) * plunge;
        }
        if (this.grabWait && !this.reduced)
          e.pitch -= 0.048 * sin(this.gestureT * 7.8);
      }
      if (this.knee && this.knee < 4.08) {
        const t = this.knee,
          F = (a, b) => range(a, b, t);
        const cough = (at, k) =>
          t < at ? 0 : k * sin((t - at) * 21.17) * Math.exp(-(t - at) * 6.61);
        const surge =
          cough(1.823, 0.151) + cough(2.114, 0.119) + cough(2.697, 0.084);
        e.z =
          1.379 +
          0.524 * F(0.024, 0.593) -
          0.292 * F(0.587, 0.867) +
          0.329 * F(0.891, 1.305) -
          0.081 * F(1.297, 1.642) +
          0.273 * F(1.71, 2.819) +
          0.907 * F(2.91, 4.062);
        if (!this.reduced) {
          e.pitch -= surge;
          e.z -= 0.714 * surge;
          e.yaw += 0.216 * surge;
        }
      }
      if (this.bridge.snatch) e.z -= 0.635 * this.bridge.snatch;
      if (this.bridge.grip || this.bridge.grace > 0 || this.bridge.settle) {
        const k = this.bridge.grip
          ? range(0, 0.362, this.gestureT)
          : this.bridge.settle
            ? range(0, 0.448, this.bridge.settle)
            : range(0, 0.404, this.bridge.grace);
        e.z -=
          k *
          (0.29 +
            (this.reduced ? 0 : 0.029 * sin(((e.y - 100.19) * PI) / 0.284)));
      }
      if (this.bridge.slip) {
        e.z -= 0.23 * this.bridge.slip;
        if (!this.reduced) e.pitch -= 0.084 * this.bridge.slip;
      }
      if (this.fall?.kind === "bridge") {
        if (this.bridge.slip) e.z -= 0.29;
        const t = this.fall.t;
        e.z -= min(6.5, 4.905 * t * t);
        e.y = mix(e.y, 102.15, range(0, 0.51, t));
        if (!this.reduced)
          e.pitch = mix(e.pitch, 0.617, range(0.069, 0.764, t));
      }
      if (p.y >= 402)
        e.z = mix(
          e.z,
          ground(trail(405), 405) +
            1.62 +
            (this.reduced ? 0 : 0.0025 * sin(this.time * 1.64)),
          range(402, 405, p.y),
        );
      if (this.pine > 1.08 && this.pine < 4.24 && !this.reduced) {
        const wave = (a, d) => (a < 0 ? 0 : sin(a * 42) * Math.exp(-d * a));
        const tug =
          0.0031 * wave(this.pine - 1.08, 11) +
          0.013 * wave(this.pine - 3.34, 8);
        e.pitch += tug;
        e.z += 0.7 * tug;
      }
      if (this.hall.raise > 0.01) {
        const h = this.hall;
        if (!this.reduced) {
          const kick = Math.sin(Math.PI * (1 - h.kick) ** 0.48) * h.kick;
          e.pitch += 0.025 * kick - 0.037 * h.hurt * h.hurt;
          e.yaw +=
            0.006 * kick * Math.sin(h.shots * 1.931) +
            0.018 * h.hurt * Math.sin(h.hurtAngle - p.yaw);
        }
      }
      if (!this.reduced && this.line.slide > 0 && p.y > 317 && p.y < 367) {
        const s = this.line.slide;
        for (const wave of slopeWaves) {
          const d = s - wave,
            force =
              (0.022 * Math.exp(-Math.abs(d) * 1.87)) /
              (1 + 0.022 * (p.y - 344) ** 2);
          e.pitch += force * (sin(d * 36) + 0.611 * sin(d * 78));
          e.z += 0.905 * force * cos(d * 29);
        }
      }
      if (this.fall && !this.reduced) {
        const d = range(0, 0.75, this.fall.t);
        if (this.fall.kind === "passenger") {
          e.z -= 0.84 * d;
          e.pitch += 0.42 * d;
          e.yaw += 0.25 * d;
        } else if (this.fall.kind === "slide") {
          e.z -= 1.12 * d;
          e.yaw -= 0.48 * d;
          e.pitch += 0.31 * d;
        } else e.z -= (this.fall.kind === "hall" ? 0.72 : 3) * d;
      }
      return e;
    }
    finish() {
      if (this.collapse >= 0 || this.ending || this.fall) return;
      if (this.reel) {
        this.reel = null;
        this.ending = 0.001;
        return;
      }
      if (this.top) {
        if (this.directed) {
          BorealCut.begin(this, "moon");
          return;
        }
        // One continuous head turn towards the event. Mouse input remains
        // additive, so the player can keep watching the terrain break away.
        const p = this.player,
          delta = short(-0.128 - p.aim);
        this.turnNorth = {
          yaw: delta,
          pitch: 0.154 - p.elevation,
          duration: clamp(0.72 + 0.35 * abs(delta), 0.76, 1.88),
        };
        this.collapse = 0;
        this.fx("breath");
      } else this.ending = 0.001;
    }
    step(dt, keys = none) {
      this.tick++;
      this.time += dt;
      if (this.ending) {
        this.ending += dt;
        return;
      }
      if (this.reel) {
        BorealCut.step(this, dt);
        return;
      }
      if (this.collapse >= 0) {
        const prev = this.collapse;
        this.collapse = min(14.8, this.collapse + dt);
        if (this.turnNorth && prev < this.turnNorth.duration) {
          const { duration, yaw, pitch } = this.turnNorth,
            du = range(0, duration, this.collapse) - range(0, duration, prev);
          this.player.aim += yaw * du;
          this.player.elevation = clamp(
            this.player.elevation + pitch * du,
            -1.355,
            1.31,
          );
        }
        if (prev < 3.14 && this.collapse >= 3.14) this.fx("comet");
        if (prev < 4.27 && this.collapse >= 4.27) this.say("comet");
        if (prev < 5.21 && this.collapse >= 5.21) this.fx("tidal");
      }
      const p = this.player,
        y = p.y,
        x = p.x;
      if (this.fall) {
        this.fall.t += dt;
        if (this.fall.t > 1.34) this.retry();
        return;
      }
      this.intro = min(8.6, this.intro + dt);
      this.gestureT += dt;
      if (this.gestureT >= this.until) this.gesture = "";
      while (this.queue.some((v) => v.t <= this.time)) {
        const i = this.queue.findIndex((v) => v.t <= this.time);
        this.queue.splice(i, 1)[0].f();
      }
      const low =
        this.low ||
        keys.has("ControlLeft") ||
        keys.has("ControlRight") ||
        (y >= 69.24 && y <= 70.79);
      this.crouch = ease(
        this.crouch,
        low && !this.swim && !this.top && !p.seated && !this.bridge.grip
          ? 1
          : 0,
        dt,
        14,
      );
      const freeze =
        this.reach ||
        this.intro < 8.6 ||
        this.collapse >= 0 ||
        this.grabWait ||
        (this.knee > 0 && this.knee < 4.08) ||
        (this.swim && this.swim < 1.26) ||
        ["grab", "torch", "door", "box", "knock", "heel", "pickup"].includes(
          this.gesture,
        );
      p.slow = !!(low || this.swim || this.top || this.hall.ads > 0.22);
      p.rate = this.swim
        ? 1.64
        : this.crouch > 0.3
          ? 0.55
          : 1 - 0.37 * this.hall.ads;
      const foot = p.foot;
      p.update(dt, freeze ? none : keys, this.door, this.hall, this.assist);
      NightShift.step(this, dt, keys, y, x);
      if (this.top) {
        if (p.y < y - 0.0001 && this.collapse < 0) this.top = false;
        else {
          p.x = trail(405);
          p.y = 405;
          p.vx = p.vy = 0;
        }
      }
      if (p.y > 402 && p.y < 405 && p.y > y) {
        const remaining = max(0.0001, 405 - y);
        p.x =
          trail(p.y) + (p.x - trail(p.y)) * ((405 - p.y) / remaining) ** 1.45;
      }
      if (this.bridge.repaired && p.y < 89.4 && y >= 89.4) this.back = true;
      if (y < 89 || p.y < 89) {
        if (y < 14 || this.door > 0.001) this.room(dt);
        if (y > 14 && y < 89) this.forest(dt, keys, y);
      }
      if ((y >= 84 && y <= 112) || this.bridge.lifting)
        Bridge04.step(this, dt, keys, x, y);
      if (y >= 110 && y < 184) this.lakeStep(dt, keys);
      if (this.knee) this.knee += dt;
      if (
        p.foot !== foot &&
        !this.swim &&
        !freeze &&
        !this.bridge.grip &&
        !this.bridge.grace
      ) {
        this.interval = this.time - (this.lastStep ?? this.time - 0.43);
        this.lastStep = this.time;
        this.fx(
          (y > 190 && y < 212) || y < 5.28 || (y > 89 && y < 109)
            ? "wood"
            : y > 118 && y < 171
              ? "ice"
              : y > 171 && y < 185
                ? "gravel"
                : "snow",
        );
      }
      if (p.y > 219 || (this.line.slide >= 0 && this.line.slide < 17))
        this.ridgeStep(dt, y);
      if (p.y >= 405) {
        this.top = true;
        p.x = trail(405);
        p.y = 405;
      }
      if (
        this.hall.gate >= 0.89 &&
        !this.line.hunt &&
        (this.examined || (this.directed && this.hall.departed)) &&
        p.y > 304 &&
        p.y < 312.1
      ) {
        const last = 295.878 + 19 * 0.673;
        if (
          !this.directed ||
          (p.pitch < -0.165 &&
            vicinity(p, trail(last) + 0.086, last, 4.43, 0.66))
        )
          this.say("traceBack");
      }
      if (p.y > 359 && p.y < 377 && !this.once.has("lowquiet")) {
        if (!this.breathing) {
          this.fx("breath");
          this.breathing = this.time;
        }
        if (!this.line.swept && this.time - this.breathing > 0.93)
          this.say("quiet");
      }
      if (this.top && this.collapse < 0) {
        this.stillTime = (this.stillTime || 0) + dt;
        if (this.stillTime > 5) this.say("waiting");
      } else this.stillTime = 0;
      this.storm = weather(y, this.time).storm;
      if (this.directed) BorealCut.detect(this, y);
    }
  }
  return {
    World,
    Walker,
    firstPair,
    slopeWaves,
    rail,
    railYaw,
    tramPose,
    telephone,
    sentries,
    hallX,
    hallY,
    hallZ,
    ground,
    weather,
    trail,
    altitude,
    lake,
    icePatches,
    iceDistance,
    walkable,
  };
})();
export { QN };
