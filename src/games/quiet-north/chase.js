import { clamp, mix, ramp } from "./math.js";

// Shared marks for the suspended body, the playable chase, and the cornice.
// World Z is up. Model +Y points at the face, yaw here is a rotation about Z.
const { sin, cos, atan2, PI, hypot, max, min } = Math;

const release = 5.06,
  land = 5.73,
  firstStep = 300.12,
  landing = 293.61;
const lip = 350.28,
  hold = 336.18,
  impact = 2.746;
const duration = 11.6,
  after = 7.2;

// This is also the first pose on a retry. A slide retry takes place by the
// warning post. It never replays the phone, the fall or the hotel.
function start(w, q, byShed = false) {
  const y = byShed ? 324.04 : landing;
  const a = w.line;
  a.hunt = {
    byShed,
    y,
    x: q.trail(y) - (byShed ? 0.11 : 2.47),
    age: 0,
    travel: 0,
    speed: 0,
    next: 1.04,
    call: 2.35,
    cried: false,
    stride: 0,
    yaw: byShed ? 0 : -0.19,
  };
  a.swept = false;
  a.slide = -1;
  a.hit = a.shelter = false;
  a.car = byShed ? 22 : duration;
}

function advance(w, q, dt) {
  const a = w.line,
    r = a.hunt,
    p = w.player;
  if (!r || w.fall) return;
  r.age += dt;
  const assist = w.assist;
  const distance = p.y - r.y;
  // It hauls itself onto the trail first. Each bounding stride is driven by
  // distance, including if the player stands still and looks back.
  const burst = ramp(Math.sin(r.age * 1.733 - 0.79), 0.31, 0.99);
  const target = assist
    ? min(3.46, max(0, (distance - 3.27) * 0.75))
    : 3.586 + 0.637 * burst + (distance < 4 ? 0.108 : 0);
  // After the drop it takes a short, heavy first stride before giving chase.
  // The shelter checkpoint and Assist keep their original pace.
  const launch = assist || r.byShed ? 1 : mix(0.25, 1, ramp(r.age, 2, 4.5));
  const speed =
    target *
    launch *
    ramp(r.age, 0.56, 1.96) *
    (1 - ramp(r.y, hold - 1.65, hold + 0.35));
  const dy = min(max(0, hold - r.y), speed * dt);
  r.speed = dy / max(dt, 1e-6);
  r.travel += dy;
  r.y += dy;
  const stationed = r.y > hold - 0.261;
  const course =
    q.trail(r.y) +
    mix(
      max(-0.55, min(0.55, p.x - q.trail(p.y))) + 0.36 * sin(0.64 * r.travel),
      0.39,
      ramp(r.y, hold - 4, hold),
    );
  const dx =
    (course - r.x) *
    (1 - Math.exp(-dt * (stationed ? 2.2 : 3.74))) *
    ramp(r.age, 0.21, 1);
  r.x += dx;
  const angle = -atan2(p.x - r.x, max(0.6, p.y - r.y));
  r.yaw = mix(r.yaw, angle, 1 - Math.exp(-dt * 5.3));
  const floor = q.ground(r.x, r.y);
  if (r.travel >= r.next) {
    w.fx("talon", [r.x + (r.stride % 2 ? -0.43 : 0.43), r.y, floor + 0.06]);
    r.next += r.stride++ % 2 ? 0.97 : 1.43;
  }
  const close = hypot(p.x - r.x, distance);
  if (r.age >= r.call) {
    // Even a flawless sprint should hear the first full-throated lunge.
    const cry = close < 5.3 || (!stationed && !r.cried && r.age > 5);
    if (cry) r.cried = true;
    w.fx(cry ? "passengerCry" : "airIntake", [r.x, r.y, floor + 1.31]);
    r.call += stationed ? 5.39 : 3.69 + 0.47 * sin(r.travel);
  }
  if (!assist && p.y < 338 && (close < 2.12 || distance < 0.78)) {
    w.fx("snatch");
    w.caption("caught", 1.22);
    w.fail("passenger");
  }
}

function carriage(q, t) {
  const arm = ramp(t, 3.12, 3.843),
    turn = ramp(t, 3.74, 4.25);
  const drop = clamp((t - release) / (land - release));
  const rail = q.tramPose(min(t, release));
  const [x0, y0, z0] = rail.at(0, -0.01, -4.94 - 0.073 * arm);
  // Released from a moving carrier. Horizontal momentum continues through
  // contact, while vertical speed builds until the forelimbs take the load.
  const unfold = ramp(t, 4.76, land),
    bounce = max(t - land, 0);
  const spin = ramp(t, 6.74, 9.16);
  const side = -2.47 - 0.324 * sin(PI * spin);
  const xEnd = q.trail(landing) + side;
  const x = mix(x0, xEnd, drop),
    y = mix(y0, landing, drop);
  const zEnd = q.ground(xEnd, landing) + 1.041;
  const kick = Math.exp(-bounce * 7.92) * sin(28 * bounce);
  const rise =
    ramp(t, 5.87, 6.64) -
    0.68 * ramp(t, 7.23, 8.83) +
    0.25 * ramp(t, 9.28, 10.89);
  return {
    x,
    y,
    z:
      mix(z0, zEnd, drop * drop) -
      0.161 * kick +
      0.061 * unfold * (1 - ramp(t, 5.79, 6.03)) +
      0.657 * rise,
    yaw: -PI + rail.yaw + spin * (PI - rail.yaw - 0.19),
    tilt:
      -rail.roll * (1 - unfold) - 0.174 * unfold + 0.398 * rise - 0.041 * kick,
    roll:
      -rail.angle * (1 - unfold) +
      0.195 * sin(PI * drop) -
      0.204 * sin(PI * spin),
    grip: 1 - unfold,
    reach: arm * (1 - ramp(t, 5.21, 5.76)),
    turn: 1.043 * (1 - turn) - 0.155 * turn - 0.19 * sin(spin * PI),
    cry:
      ramp(t, 4.043, 4.294) -
      0.74 * ramp(t, 4.76, 5.38) +
      0.731 * ramp(t, 6.026, 6.284) -
      0.723 * ramp(t, 6.745, 7.119) +
      0.672 * ramp(t, 8.42, 8.723) -
      0.722 * ramp(t, 9.013, 9.679),
    run: 0,
    phase: spin * 2 * PI,
    lift: sin(PI * drop),
    clock: t,
    settle: drop,
    spin,
  };
}
function free(q, r, clock) {
  const run = ramp(r.speed, 0.13, 3.22);
  const phase = (r.travel / 2.4) * 2 * PI;
  return {
    x: r.x,
    y: r.y,
    z:
      q.ground(r.x, r.y) +
      1.417 +
      0.043 * sin(clock * 4.3) +
      run * (0.132 * cos(phase * 2 - 0.74) - 0.106),
    yaw: r.yaw,
    roll: 0.093 * run * sin(phase),
    tilt: 0.076 - 0.106 * run * cos(phase * 2 - 0.87),
    grip: 0,
    reach: 0,
    turn: -0.155 * (1 - ramp(r.age, 0, 0.65)) + 0.097 * sin(clock * 3.72),
    cry: 0.285 + 0.38 * run + 0.17 * cos(phase),
    run,
    phase,
    lift: 0,
    clock,
    settle: 1,
    spin: 0,
  };
}
function sweep(q, t) {
  // A final slab breaks free above the uncovered lane. Carry the whole rig
  // across and over the roof, following the direction of the powder front.
  const approaching = ramp(t, 0.64, impact + 0.42),
    fall = max(0, t - impact);
  const y = mix(hold, 346.684, approaching) - 1.24 * fall;
  const dx =
    0.39 +
    1.735 * ramp(t, 0.382, 2.63) +
    0.143 * sin(4 * t) * ramp(t, 0.59, 1.32) -
    6.87 * fall;
  const x = q.trail(y) + dx,
    run = ramp(t, 0.46, 1.32) * (1 - ramp(t, impact, impact + 0.26));
  const phase = ((y - hold) * 2 * PI) / 2.4;
  const jump = ramp(t, 1.99, impact);
  return {
    x,
    y,
    z:
      q.altitude(y) +
      1.37 +
      0.56 * ramp(t, 1.32, 1.9) * (1 - ramp(t, 2.16, 2.53)) +
      0.11 * cos(phase * 2) * run +
      1.52 * jump +
      0.99 * ramp(fall, 0, 0.265) +
      5.49 * fall -
      4.78 * fall * fall,
    yaw: 0.192 - 0.126 * jump + 0.536 * fall,
    roll: 0.05 * sin(phase) + 3.34 * fall,
    tilt: 0.115 + 0.26 * jump - 1.6 * fall,
    grip: 0,
    reach: 0,
    turn: 0.095 * sin(t * 7),
    cry: 0.317 + 0.639 * jump,
    run,
    phase,
    lift: jump,
    clock: t,
    settle: 1 - jump,
    spin: 0,
  };
}
export const Chase = {
  release,
  land,
  firstStep,
  lip,
  hold,
  impact,
  duration,
  after,
  carriage,
  free,
  sweep,
  start,
  advance,
};
