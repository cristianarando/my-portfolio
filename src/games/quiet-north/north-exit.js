import {
  disarmAt,
  releaseAt,
  landingAt,
  reboundAt,
  gunPath,
  railDrop,
  gateShut,
} from "./exit-motion.js";
import { QN } from "./world.js";
import { NightShift } from "./hotel.js";
import { clamp, mix, pulse, ramp } from "./math.js";

const { min, max, sin, PI } = Math;
export const EXIT_SECONDS = 15.2;
const lastFlash = 9.48;

// A single clock for the live take, the two camera negatives and skipping.
// Only the mesh changes ownership. Never revive the combatant or drop key I twice.
function guest(h, t, dim) {
  const g = (h.returning ??= NightShift.returnGuest());
  const F = (a, b) => ramp(t, a, b);
  const approach = F(3.29, 4.91),
    step = F(7.24, 10.5);
  const arc = pulse(t, 6.47, 6.97, 7.04, 7.81);
  g.x = 0.149 - 0.097 * approach - 0.183 * arc - 0.141 * step;
  g.y =
    17.22 +
    1.076 * approach +
    0.582 * pulse(t, 3.42, 4.367, 4.477, 5.211) -
    0.128 * arc +
    2.033 * step;
  g.clock = g.exitTime = t;
  g.walk = (g.y - 17.22) * 5.31;
  g.stride =
    pulse(t, 3.29, 3.61, 4.49, 4.97) + pulse(t, 7.21, 7.8, 10.01, 10.45);
  g.signal =
    (0.12 +
      0.384 * approach +
      (dim ? 0.045 : 0.373) * pulse(t, 4.33, 4.5, 4.59, 4.95) +
      (dim ? 0 : 0.46) * pulse(t, lastFlash - 0.05, lastFlash, 9.55, 9.72) -
      0.241 * F(10.4, 10.76) -
      0.213 * pulse(t, 10.77, 10.91, 11.01, 11.29) +
      0.133 * pulse(t, 11.33, 11.72, 11.8, 13.56)) *
    F(3.08, 3.57);
  return g;
}

export function sealExit(h) {
  h.gate = 0;
  h.photo = null;
  h.crushed = true;
  guest(h, EXIT_SECONDS, true);
}

export function unlock(ctx) {
  const { w, r, t, dt, h, view, pos, fx, say, F, on, beat, setTarget } = ctx;
  h.age += dt;
  const k = F(0.961, 1.29) + F(1.982, 2.311),
    lean = on(0.04, 0.479, 3.17, 3.92),
    retreat = F(3.28, 4.36),
    turn = F(4.24, 5.23),
    twist = on(5.18, 5.46, 5.54, 5.87),
    rip = on(6.18, 6.43, 6.51, 6.86),
    glance = on(6.63, 7.488, 7.92, 8.58),
    escape = F(7.41, 9.45),
    stumble = F(8.45, 9.22),
    ground = stumble - F(12.55, 13.99),
    sit = on(9.23, 9.44, 9.46, 9.84),
    crash = on(10.52, 10.73, 10.77, 11.12),
    rise = F(12.48, 14.02),
    trail = F(13.82, 15.17),
    move = w.reduced ? 0 : 1;
  const x =
      -1.26 +
      0.084 * k -
      0.108 * retreat +
      0.032 * turn -
      0.091 * rip -
      0.163 * escape +
      0.104 * stumble +
      0.027 * rise,
    y =
      209.836 +
      0.036 * lean -
      0.382 * retreat +
      0.19 * twist +
      0.102 * rip +
      0.77 * F(6.358, 7.418) +
      3.056 * escape -
      1.12 * rise;
  const yaw =
    mix(-0.13 + 0.117 * k - 0.48 * F(3.89, 4.81), -PI, turn) +
    0.09 * twist +
    0.045 * rip +
    0.594 * glance +
    0.012 * ground +
    PI * trail +
    move * (0.012 * stumble - 0.012 * rise + 0.057 * crash);
  const pitch =
    -0.329 -
    0.101 * lean +
    0.246 * retreat -
    0.093 * turn -
    0.271 * on(4.091, 4.487, 4.62, 5.117) +
    0.394 * on(5.43, 5.935, 6.131, 6.47) +
    0.109 * rip -
    0.03 * glance +
    0.223 * on(7.947, 8.235, 8.35, 8.81) -
    0.182 * on(8.32, 8.64, 8.7, 9.045) +
    0.502 * ground +
    move * (0.187 * on(8.83, 9.19, 9.23, 9.64) - 0.074 * sit) -
    0.49 * F(10.39, 10.979) -
    0.081 * crash -
    0.108 * on(11.19, 11.89, 12.46, 13.11) +
    0.607 * trail;
  pos(
    x,
    y,
    yaw,
    pitch,
    0.413 * on(3.42, 3.73, 4.16, 4.67) + 0.92 * on(7.48, 7.93, 8.61, 9.01),
    retreat * 3.01 + escape * 14.88,
  );
  if (t > 8.45 && t < 14.02) {
    const eye = w.eye();
    eye.z = mix(
      eye.z,
      QN.ground(x, y) + 0.498 + 0.074 * sit + 0.053 * F(10.838, 11.717),
      ground,
    );
    view.eye = eye;
    view.fallen = ground;
  }
  view.roll =
    move *
    (-0.011 * lean -
      0.046 * on(4.2, 4.81, 4.88, 5.25) +
      0.062 * twist -
      0.121 * rip +
      0.05 * glance -
      0.214 * ground +
      0.11 * F(9.26, 10.03) -
      0.11 * rise +
      0.033 * crash);
  const near = on(4.8, 5.36, 5.54, 5.95) + on(6.14, 6.33, 6.39, 6.83);
  view.zoom =
    1 +
    0.197 * lean +
    0.124 * near +
    0.046 * on(9.27, 10.28, 10.32, 10.84) +
    0.252 * on(10.85, 11.98, 12.46, 13.54);
  view.focus =
    0.621 +
    0.93 * retreat -
    0.719 * turn -
    0.31 * near +
    0.93 * glance +
    1.513 * escape -
    0.474 * rise;
  view.stop = 0.005 * lean + 0.0011 * near + 0.004 * ground;
  view.exposure = 1 + (w.light ? 0.35 : 0.656) * on(3.39, 4.68, 13.28, 15.2);

  h.turnTime = t;
  w.gestureT = t;
  if (t < disarmAt) {
    h.raise = 1 - F(0.01, 0.337) + F(3.69, 4.47);
    h.ads = 0.33 * on(4.23, 4.83, 5.21, 5.44);
  } else NightShift.disarm(w);

  if (t >= 3.08) guest(h, t, w.flashes || w.reduced);
  r.theft =
    t >= 4.57 && t < 9.34
      ? {
          t,
          actor: h.returning,
          empty: r.empty,
          reach: F(4.78, 5.277),
          grip: F(5.206, 5.444),
          strain: twist + 0.544 * on(5.74, 5.985, 6.13, 6.39),
          wrench: F(6.15, disarmAt),
          open: F(disarmAt - 0.058, disarmAt + 0.06),
          away: clamp((t - disarmAt) / (releaseAt - disarmAt)) ** 2.12,
          lift: F(releaseAt, 7.175),
          lower: F(8.397, 9.27),
        }
      : null;

  // Stay on the player's side of the action. Keep the Photographer at
  // frame left, the landing on the right and the exit behind the camera.
  view.focus += 1.58 * on(6.91, 7.39, 7.97, 8.46);
  view.zoom += 0.431 * on(6.826, 7.461, 7.871, 8.47);
  view.stop += 0.002 * on(7.257, 7.53, 7.981, 8.419);

  const i = min(2, Math.floor((t + 0.006) / 1.02)),
    u = t - 1.02 * i;
  if (t < 3.49) {
    h.twist = ramp(u, 0.592, 0.865);
    setTarget(
      w,
      QN.hallX + 0.245 * (i - 1),
      210.326 - 0.117 * (1 - ramp(u, 0.309, 0.556)),
      QN.hallZ + 1.39,
    );
  } else {
    w.gesture = "";
    w.target = null;
  }
  for (let j = 0; j < 3; j++) {
    const at = [QN.hallX + (j - 1) * 0.245, 210.43, QN.hallZ + 1.39];
    fx(0.442 + 1.02 * j, "key" + j, at);
    fx(0.78 + 1.02 * j, "bolt" + j, at);
  }
  h.unlocked = t > 2.89;
  h.clearTime = max(0, t - 2.177);
  const drop = max(0, t - railDrop),
    kick = max(0, t - gateShut);
  h.gate =
    F(3.19, 5.24) * (1 - clamp((4.905 * drop * drop) / 3.22)) +
    (kick < 0.126 ? 0.018 * sin((PI * kick) / 0.126) : 0);
  if (t >= gateShut) {
    h.crushed = true;
    h.photo = null;
  }
  if (t >= EXIT_SECONDS - 1e-6) sealExit(h);

  const behind = [-1.07, 208.19, 4.823],
    rail = [-1.18, 210.61, 5.97],
    floor = [-1.23, 210.72, 3.335];
  fx(0.154, "cloth");
  fx(3.19, "hoist", [-1.2, 210.63, 4.12]);
  fx(3.465, "dragHeel", [-1.01, 207.47, 3.32]);
  fx(3.785, "drawAgain");
  fx(3.948, "plateWind", behind);
  fx(4.155, "clutch");
  fx(4.438, "shutter", behind);
  fx(4.68, "lensBreath", behind);
  fx(5.23, "gateStop", rail);
  fx(5.321, "gripSteel");
  fx(5.441, "resist");
  fx(5.76, "lensPrime", behind);
  fx(6.291, "wrench");
  fx(6.378, "stagger");
  // Compensate for the measured pre-roll of each recording. The
  // microphone follows the release, then hears two fixed wood contacts.
  for (const [mark, pre, name] of [
    [releaseAt, 0.265, "fling"],
    [landingAt, 0.017, "walnut"],
    [reboundAt, 0.017, "clink"],
  ]) {
    if (ctx.cue(mark - pre)) {
      const point = gunPath(mark);
      w.fx(name, [point.x, point.y, point.z]);
    }
  }
  fx(7.95, "lensRage", behind);
  fx(8.164, "stride", [-1.24, 208.61, 3.21]);
  fx(8.37, "gustDoor");
  fx(8.472, "clutch");
  fx(8.929, "scrape");
  fx(9.057, "stride", [-1.41, 209.41, 3.21]);
  fx(9.196, "bodyDrop");
  // The recorded shutter has 190 ms of spring travel before the release.
  fx(lastFlash - 0.19, "shutter", [-0.71, 209.87, 4.87]);
  // The reflector is facing us again. Recall the first exposure just
  // long enough to recognise the mask before the grille hits him.
  if (ctx.cue(lastFlash) && !w.flashes) {
    r.flashed = true;
    h.photo = {
      at: w.time - (t - lastFlash),
      strength: w.assist ? 0.76 : 1,
      x: 0.383,
      y: 0.44,
      insert: true,
      memory: true,
    };
  }
  fx(9.646, "lensRush", [-1.2, 209.95, 4.68]);
  fx(9.58, "dragIron", rail);
  fx(9.82, "keyStop", rail);
  fx(10.112, "steel", rail);
  fx(10.436, "lensPain", [-1.28, 210.53, 4.69]);
  fx(gateShut, "gateStop", floor);
  fx(gateShut + 0.024, "vaultDrop", floor);
  fx(10.843, "plateDrop", [-0.62, 211.22, 3.24]);
  fx(11.175, "lensDeath", floor);
  fx(11.78, "gasping");
  fx(12.83, "cloth");
  beat(3.862, 5.091, 6.539, 7.848, 8.118, 8.382, 8.689, 13.451, 14.598);
  say(12.662, r.flashed ? "blindedAgain" : "disarmed");
}
