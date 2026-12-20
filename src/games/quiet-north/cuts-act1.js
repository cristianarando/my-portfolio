import { QN } from "./world.js";
import { Chase } from "./chase.js";
import { NightShift } from "./hotel.js";
import { Bridge04 } from "./bridge.js";
import {
  clamp as sat,
  mix as lerp,
  ramp as fade,
  smooth as ease,
  wrapAngle as wrap,
} from "./math.js";
const { min, max, sin, cos, PI, atan2, abs, hypot } = Math;

function wake(ctx) {
  const {
    w,
    r,
    t,
    p,
    h,
    g,
    view,
    cue,
    pos,
    fx,
    say,
    F,
    on,
    beat,
    frame,
    setTarget,
  } = ctx;
  w.intro = t;
  // A pair of knocks heard through plaster. Their spacing turns up
  // again on the lake and at the service bell, before we see a hand.
  fx(2.07, "panelRap", [0.12, 4.45, 1.2]);
  fx(2.89, "panelRap", [0.12, 4.45, 1.2]);
  view.focus = lerp(2.33, 0.623, on(2.63, 4.31, 5.48, 7.38));
  view.zoom = 1 + 0.189 * on(3.65, 5.07, 5.75, 7.34);
  view.stop = on(0.15, 0.79, 7.53, 8.54) * 0.007;
  fx(4.56, "cloth");
  fx(6.53, "wood");
  const raise = on(6.11, 6.47, 6.93, 7.64);
  view.roll = -0.011 * raise;
  say(3.52, "wake");
}

function threshold(ctx) {
  const {
    w,
    r,
    t,
    p,
    h,
    g,
    view,
    cue,
    pos,
    fx,
    say,
    F,
    on,
    beat,
    frame,
    setTarget,
  } = ctx;
  const latch = F(0.39, 0.63),
    sweep = F(0.41, 1.83),
    head = F(0.95, 2.74);
  const step1 =
    0.108 * F(0.556, 1.103) -
    0.073 * on(1.225, 1.581, 1.781, 2.487) +
    0.892 * F(2.013, 4.02);
  const corner = F(3.388, 5.55),
    turn = F(3.549, 5.465);
  const x = 0.64 - 1.771 * step1 - 0.069 * corner,
    y = 4.49 + 0.069 * step1 + 1.89 * F(3.68, 6.38);
  const lean = on(0.1, 0.55, 0.796, 1.208),
    latchLook = on(0.772, 1.304, 1.923, 2.743);
  const sting = on(1.267, 1.458, 1.505, 1.915) * (w.reduced ? 0.17 : 1);
  const down = on(1.502, 1.884, 2.213, 2.967);
  pos(
    x,
    y,
    -1.407 +
      0.014 * lean -
      0.027 * head +
      1.609 * turn +
      0.526 * latchLook -
      0.034 * sting,
    -0.334 -
      0.296 * lean +
      0.343 * head +
      0.109 * latchLook +
      0.081 * on(3.617, 4.611, 4.97, 6.379) +
      0.046 * sting -
      0.182 * down,
    0.493 * on(0.69, 1.106, 1.318, 1.483) +
      0.916 * on(2.054, 2.779, 5.829, 6.388),
    (step1 * 2.79 + corner * 2.73) * PI,
  );
  w.door = sat((t - 0.41) / 1.42);
  w.gestureT = t;
  if (t < 1.35) {
    const a = 1.611 * sweep,
      u = 0.08,
      v = 0.656;
    setTarget(
      w,
      u * cos(a) - v * sin(a),
      4.064 + v * cos(a) + u * sin(a),
      1.023 - 0.022 * latch,
    );
  } else {
    w.gesture = "";
    w.target = null;
  }
  view.roll =
    -0.019 * lean - 0.053 * sting + 0.016 * on(2.541, 3.593, 4.036, 5.156);
  view.focus = lerp(0.583, 7.21, F(2.17, 3.243));
  view.stop = 0.009 * on(0.01, 0.29, 1.95, 3.374);
  view.zoom = 1 + 0.08 * lean + 0.168 * latchLook;
  fx(0.28, "cloth");
  fx(0.345, "lever");
  fx(0.44, "door");
  fx(1.112, "jamb", [0.09, 4.879, 1.467]);
  fx(1.243, "handShock");
  fx(1.403, "breath");
  fx(1.821, "gustDoor");
  fx(2.197, "cloth");
  beat(1.15, 1.567, 2.468, 3.019, 3.554, 4.039, 4.54, 5.063, 5.554, 6.114);
  say(1.926, "whoThere");
  say(4.093, r.closed ? "outside" : "outsideSeen");
}

function prints(ctx) {
  const {
    w,
    r,
    t,
    p,
    h,
    g,
    view,
    cue,
    pos,
    fx,
    say,
    F,
    on,
    beat,
    frame,
    setTarget,
  } = ctx;
  const foot = F(0, 0.714),
    look = F(0.415, 1.626),
    lift = F(3.88, 5.18);
  const x = r.a[0] + 0.045 * foot,
    y = r.a[1] + 0.654 * foot;
  const z = QN.ground(...QN.firstPair[0]);
  pos(
    x,
    y,
    0.016 - 0.083 * look + 0.109 * F(2.531, 3.865),
    -0.124 - 0.771 * look + 0.347 * lift,
    0.49 * on(0, 0.207, 0.357, 0.716),
    foot * PI,
  );
  view.zoom = 1 + 0.139 * on(0.257, 1.39, 3.81, 5.2);
  view.focus = lerp(6, 1.987, look);
  view.stop = 0.005 * look * (1 - lift);
  fx(0.43, "snow", [x, y, z]);
  fx(1.21, "cloth");
  if (t >= 1.54 && t < 3.739 && !w.reduced) {
    const k = F(1.54, 3.739),
      shift = F(2.456, 3.036);
    frame(
      "trace",
      [-0.051 - 0.113 * k, 31.729 + 0.254 * k, z + 0.587 - 0.058 * k],
      [-0.264 + 0.193 * shift, 32.599 + 0.605 * shift, z],
      33,
      1.026 + 0.406 * shift,
      0.008,
      -0.021 + 0.019 * k,
    );
  }
  for (let i = 0; i < 2; i++)
    if (cue(2.19 + 0.67 * i)) {
      const [x, y] = QN.firstPair[i];
      w.marks.push({
        x,
        y,
        angle: PI / 2,
        left: i === 0,
        born: w.time,
        relief: true,
      });
      w.fx("snow", [x, y, QN.ground(x, y)]);
    }
  if (cue(3.029)) {
    w.pairPressed = w.firstPairSeen = true;
    w.say("tracks");
  }
}

function tree(ctx) {
  const {
    w,
    r,
    t,
    p,
    h,
    g,
    view,
    cue,
    pos,
    fx,
    say,
    F,
    on,
    beat,
    frame,
    setTarget,
  } = ctx;
  const ground = QN.ground(QN.trail(70), 70),
    x0 = QN.trail(70);
  const settle = F(0.015, 1.97),
    step = F(2.24, 3.43),
    back = F(3.22, 3.81),
    resume = F(4.06, 5.78);
  const y = 55.26 + 1.98 * settle + 1.41 * step - 0.395 * back + 1.58 * resume;
  const x = QN.trail(y) - 0.17 * step + 0.23 * back;
  const dx = x0 - 4.15 + 3.98 * F(2.01, 3.82);
  const pitch =
    0.08 +
    0.261 * on(0.01, 0.67, 1.34, 2.87) +
    0.207 * on(2.01, 2.41, 2.78, 3.52) -
    0.086 * on(3.33, 3.61, 3.72, 4.06);
  pos(
    x,
    y,
    lerp(-0.12, atan2(dx - x, 70 - y), F(0.01, 0.73)) +
      0.082 * on(3.05, 3.62, 4.11, 5.81),
    pitch,
    0.6 * on(0.01, 0.27, 1.24, 1.82) +
      0.59 * on(2.41, 2.88, 3.07, 3.58) +
      0.86 * on(4.03, 4.62, 5.3, 5.8),
    (y - 55.26) * 4.38,
  );
  w.pine = t + 0.001;
  view.roll =
    -0.033 * on(0.16, 0.62, 1.5, 2.2) + 0.051 * on(3.04, 3.47, 3.62, 4.12);
  view.zoom = 1 + 0.186 * on(0.09, 0.64, 2.76, 3.5);
  view.focus = 12;
  view.stop = 0.005 * on(0.06, 0.55, 3.61, 4.41);
  if (t >= 0.634 && t < 1.976 && !w.reduced) {
    const k = (t - 0.634) / 1.342,
      hit = F(0.683, 1.096);
    const j =
      0.041 * Math.exp(-13 * max(t - 1.08, 0)) * sin(max(t - 1.08, 0) * 59);
    frame(
      "grain",
      [
        x0 - 2.235 - 0.872 * k,
        67.45 + 0.576 * k,
        ground + 1.73 + 0.269 * k + j,
      ],
      [x0 - 5.61 + 1.43 * hit, 69.996, ground + 4.51 - 2.53 * hit - 0.314 * k],
      23.8,
      lerp(4.37, 2.475, F(0.73, 1.21)),
      0.013,
      -0.03 + 0.042 * k + j * 0.35,
    );
  }
  fx(1.08, "branch", [x0 - 4.15, 70, ground + 1.89]);
  fx(1.32, "splinter", [x0 - 4.11, 70, ground + 1.6]);
  fx(2.84, "swingPine", [x0 - 2, 70, ground + 4.81]);
  fx(3.34, "rumble", [x0 + 2.41, 70, ground]);
  fx(3.471, "breath");
  fx(3.83, "powder");
  beat(0.304, 0.911, 1.397, 2.86, 3.651, 4.43, 4.97, 5.49);
  say(4.32, "timber");
}

function span(ctx) {
  const {
    w,
    r,
    t,
    p,
    h,
    g,
    view,
    cue,
    pos,
    fx,
    say,
    F,
    on,
    beat,
    frame,
    setTarget,
  } = ctx;
  // The bolt on the far stringer goes first. The failure runs back
  // towards us until the board directly under the leading foot tears out.
  const b = w.bridge,
    walk = F(0, 2.57),
    lurch = on(2.497, 2.967, 3.52, 5.159);
  const plant = F(2.345, 3.174),
    haul = F(3.661, 5.746),
    easeOut = F(5.21, 6.6);
  const x = -1.2 + 0.396 * plant - 0.082 * haul;
  const y = 97.134 + 3.466 * walk + 0.473 * lurch - 0.204 * haul;
  const strain = on(2.244, 2.943, 3.417, 4.597);
  const shock = w.reduced
    ? 0
    : 0.032 * sin((t - 2.78) * 43) * on(2.73, 2.825, 2.838, 3.341);
  const look = on(0.21, 1.051, 2.253, 2.969),
    down = on(2.27, 3.304, 3.716, 5.832);
  const ty = 100.845 + 0.488 * on(2.463, 2.98, 3.898, 5.084);
  const railZ = Bridge04.railHeight(ty);
  const examine = on(3.341, 4.112, 4.824, 5.906);
  const height = QN.ground(x, y) + 1.621 - 0.635 * strain;
  const pitch =
    lerp(
      -0.127 - 0.286 * look - 0.933 * down - 0.321 * easeOut,
      atan2(railZ - height - 0.041, hypot(0.423 + x, ty - y)),
      examine,
    ) + shock;
  const yaw = lerp(
    0.031 * look +
      0.334 * on(2.389, 2.743, 2.877, 3.431) +
      0.409 * on(3.261, 4.254, 5.046, 6.397),
    atan2(-0.423 - x, ty - y) - 0.145,
    examine,
  );
  pos(x, y, yaw, pitch, 0.76 * on(0.03, 0.522, 1.84, 2.686), walk * PI * 4.1);
  b.snatch = strain;
  b.splinter = Math.max(0, t - 0.711);
  w.gestureT = t;
  if (t < 5.973) {
    setTarget(w, -0.423, ty, railZ);
  } else {
    w.gesture = "";
    w.target = null;
  }
  view.roll =
    -0.027 * look + 0.18 * lurch - 0.043 * on(3.89, 4.39, 4.94, 5.641);
  view.zoom =
    1 + 0.147 * look - 0.04 * down + 0.116 * on(3.89, 4.296, 4.781, 5.71);
  view.focus = lerp(lerp(4.67, 1.25, down), 0.547, examine);
  view.stop = 0.004 * strain;
  fx(0.113, "wood");
  fx(0.324, "cable", [-0.423, 102.6, 2.1]);
  fx(0.584, "wood");
  fx(0.756, "boltShear", [-1.84, 102.74, 1.4]);
  fx(1.143, "plank", [-1.2, 102.42, 1.3]);
  fx(1.548, "wood");
  fx(1.86, "dropWood", [-1.47, 102.81, 0]);
  fx(2.028, "plank", [-0.75, 101.81, 1.21]);
  fx(2.229, "wood");
  fx(2.53, "dropWood", [-1.77, 101.49, 0.1]);
  fx(2.811, "boltShear", [-0.518, 100.917, 1.08]);
  fx(2.86, "breath");
  fx(2.978, "catchLine", [-0.44, 100.94, 2.35]);
  fx(3.16, "dropWood", [-1.18, 101, -1]);
  fx(3.752, "cloth");
  fx(4.236, "railStep");
  fx(4.635, "breath");
  fx(5.282, "wood");
  say(4.717, "slip");
}

function hotel(ctx) {
  const {
    w,
    r,
    t,
    p,
    h,
    g,
    view,
    cue,
    pos,
    fx,
    say,
    F,
    on,
    beat,
    frame,
    setTarget,
  } = ctx;
  // Two knocks from the other side. A large latch retracts by itself.
  // The leaves open inwards, clearing the player's shoulders first.
  const key = F(1.65, 2.18),
    walk = 0.33 * F(0, 2.65) + 0.67 * F(1.52, 8.8);
  const travel = 6.365 * walk,
    glance = on(0.1, 0.62, 0.91, 1.87),
    turn = F(4.12, 7.76);
  const x =
    -1.2 + 0.092 * F(0.3, 2.43) - 0.131 * F(2.58, 4.96) + 0.178 * F(5.01, 8.8);
  pos(
    x,
    186.1 + travel,
    0.042 * key + 0.626 * turn,
    0.178 +
      0.682 * glance -
      0.258 * F(0.96, 2.37) +
      0.174 * on(2.4, 3.89, 4.26, 5.25) -
      0.073 * turn,
    0.884 * on(0, 0.59, 7.98, 8.8),
    travel * 4.62,
  );
  h.leaves = F(1.91, 4.07);
  h.bolt = key;
  h.fade = F(3.36, 5.82);
  view.roll = 0.008 * glance - 0.014 * on(2.08, 2.94, 4.44, 5.44);
  view.focus = lerp(8.7, 2.63, F(0.99, 2.38));
  view.stop = 0.006 * on(0.01, 0.68, 7.99, 8.75);
  view.zoom = 1 + 0.071 * glance + 0.113 * on(1.23, 1.92, 2.34, 3.52);
  fx(0.49, "panelRap", [-1.2, 190, 4.36]);
  fx(1.31, "panelRap", [-1.2, 190, 4.36]);
  fx(1.71, "lockSlide", [-1.16, 190, 4.34]);
  fx(1.93, "swingOak", [-1.2, 190, 4.48]);
  beat(0.62, 1.25, 1.86, 2.54, 3.22, 3.9, 4.58, 5.25, 5.98, 6.7, 7.42, 8.13);
  say(3.53, "reception");
  if (cue(5.946)) {
    h.chime = w.time;
    w.fx("concierge", [1.592, 194.554, 4.251]);
  }
  if (t >= 5.24 && t < 6.96 && !w.reduced) {
    const k = (t - 5.24) / 1.72;
    // The rim starts soft, focus lands on the plunger before it moves.
    frame(
      "brass",
      [1.263 + 0.123 * k, 194.023 - 0.025 * k, 4.422 - 0.089 * k],
      [1.57, 194.55, 4.251],
      38,
      lerp(0.923, 0.584, F(5.25, 5.79)),
      0.019,
      -0.019 + 0.02 * k,
    );
  }
  if (t > 4.42) h.age = max(0.001, t - 4.42);
  // No second explanatory line while the player is reading the register.
  h.answered = true;
}

function guest(ctx) {
  const {
    w,
    r,
    t,
    dt,
    p,
    h,
    g,
    view,
    cue,
    pos,
    fx,
    say,
    F,
    on,
    beat,
    frame,
    setTarget,
  } = ctx;
  h.age += dt;
  h.calm = 0;
  const glance = F(0.1, 1.15),
    stepBack = F(0.18, 1.02);
  pos(
    -0.74 - 0.217 * stepBack,
    193.68 - 0.315 * stepBack,
    0.308 - 0.303 * glance,
    -0.167 + 0.177 * glance + 0.085 * on(0.25, 0.65, 0.91, 1.26),
    0.68 * on(0.01, 0.31, 0.67, 0.99),
    stepBack * 2.9,
  );
  view.zoom = 1 + 0.193 * on(0.34, 1.37, 3.55, 4.4);
  view.focus = lerp(2.84, 12.4, F(0.2, 1.06));
  view.stop = 0.007 * on(0.1, 0.7, 3.74, 4.4);
  // Both moving leaves are the same geometry used on arrival.
  const hit = on(0.621, 0.681, 0.685, 0.994),
    bounce = on(0.647, 0.708, 0.713, 0.812);
  h.leaves = 1 - F(0.164, 0.649) + 0.096 * bounce;
  h.bolt = 1 - F(0.82, 0.963);
  fx(0.076, "swingShort", [-1.2, 190.16, 4.74]);
  fx(0.652, "slamOak", [-1.2, 190.16, 4.63]);
  fx(0.892, "lockSlide", [-1.143, 190.17, 4.44]);
  fx(1.033, "dragHeel", [-0.87, 206.31, 3.2]);
  if (t > 0.068 && t < 1.086 && !w.reduced) {
    const k = F(0.068, 1.07),
      v = 0.029 * sin((t - 0.65) * 59) * hit;
    frame(
      "slam",
      [-0.884 - 0.338 * k, 193.41 - 0.19 * k, 4.66 + v],
      [-1.204, 0.16 + 190, 4.617 - 0.08 * k + 0.69 * v],
      19.41 + 1.07 * k,
      2.99,
      0.007,
      0.036 * (1 - k) - 0.47 * v,
    );
    if (!w.flashes) view.exposure = 1 - 0.32 * hit;
  }
  beat(0.63);
  if (cue(0.47)) NightShift.wake(w, g);
  if (g.active) {
    g.alert = min(1.21, t - 0.469);
    g.clock += dt * 0.81;
    g.yaw = PI + 0.128 * on(0.53, 1.19, 2.63, 3.81);
    h.pulse = max(0, 1 - (t - 0.47) * 0.85);
  }
  if (t >= 1.22 && t < 3.39 && !w.reduced) {
    // Go from the first key to the faces in the emulsion.
    const k = (t - 1.22) / 2.17,
      lift = F(1.52, 2.67);
    frame(
      "negative",
      [-1.411 + 0.615 * k, 204.734 + 0.356 * k, 4.067 + 0.804 * lift],
      [-0.98 - 0.118 * lift, 206.196 - 0.154 * lift, 4.216 + 0.713 * lift],
      37.2 - 5.81 * k,
      lerp(1.504, 0.916, k),
      0.011,
      -0.021 + 0.042 * k,
    );
  }
  fx(2.364, "shutter", [-1.39, 205.82, 4.93]);
  say(2.19, w.reduced ? "presence" : "keys");
}

function salon(ctx) {
  const {
    w,
    r,
    t,
    dt,
    p,
    h,
    g,
    view,
    cue,
    pos,
    fx,
    say,
    F,
    on,
    beat,
    frame,
    setTarget,
  } = ctx;
  const salon = r.id === "salon",
    guest = h.guards[salon ? 1 : 2];
  const onset = salon ? 1.343 : 0.795;
  h.age += dt;
  h.calm = 0;
  if (cue(onset)) NightShift.wake(w, guest);
  if (guest.active) {
    guest.alert = min(1.335, t - onset);
    guest.clock += dt * 0.917;
    guest.yaw =
      PI +
      (salon ? 0.13 : -0.24) *
        on(onset, onset + 0.68, r.length - 0.69, r.length);
    h.pulse = max(0, 1 - (t - onset) * 0.79);
  }
  // Timing belongs to the encounter. Reduced motion keeps both audio
  // patterns without describing a close-up the player did not see.
  if (salon) {
    fx(0.211, "ivory", [-12.065, 207.82, 4.01]);
    fx(1.031, "ivoryHigh", [-11.645, 207.82, 4.01]);
    fx(1.851, "palmTap", [-16.45, 204.19, 3.19]);
    fx(2.671, "palmTap", [-15.54, 204.19, 3.19]);
    fx(3.14, "keyStop", [-15.83, 204.29, 3.17]);
    say(3.21, w.reduced ? "ivorySound" : "ivory");
  } else {
    fx(0.384, "linen", [14.13, 207.66, 4.3]);
    fx(1.51, "steel", [7.943, 209.49, 3.46]);
    fx(2.392, "knock", [7.66, 209.38, 4.98]);
    fx(3.212, "knock", [8.22, 209.38, 4.98]);
    say(3.37, w.echoed ? "valves" : w.reduced ? "wardSound" : "wardHand");
  }
  if (!w.reduced && salon) {
    if (t < 1.41) {
      const k = t / 1.41;
      frame(
        "piano",
        [-12.476 + 0.305 * k, 207.31 + 0.1 * k, 4.211 - 0.085 * k],
        [-12.086 + 0.386 * F(0.41, 1.22), 207.82, 4.038],
        39,
        lerp(0.707, 0.68, k),
        0.022,
        0.012 - 0.03 * k,
      );
    } else {
      // Start at floor level, looking along the chain. A hand
      // lifts, the key arrests and the inverted eyes come into focus.
      const k = F(1.41, 3.6),
        rise = F(1.57, 2.93);
      frame(
        "ivories",
        [-15.326 - 0.643 * k, 202.659 + 0.37 * k, 3.319 + 0.318 * rise],
        [
          -15.793 - 0.204 * rise,
          204.249 + 0.029 * rise,
          3.228 + 0.424 * rise + 0.821 * on(2.82, 3.145, 3.21, 3.592),
        ],
        26 + 6 * k,
        1.42 - 0.46 * k,
        0.008,
        -0.041 + 0.047 * k,
      );
    }
  } else if (!w.reduced) {
    if (t < 1.55) {
      const k = F(0, 1.554);
      frame(
        "linen",
        [14.195 - 0.101 * k, 206.317 + 0.764 * k, 4.523 - 0.21 * k],
        [14.12 - 0.356 * k, 207.64, 4.59 - 0.549 * k],
        24.12,
        1.271 - 0.375 * k,
        0.008,
        -0.008,
      );
    } else {
      const k = F(1.55, 3.8),
        tilt = F(1.72, 3.36);
      frame(
        "valves",
        [8.702 - 0.635 * k, 207.53 + 0.551 * k, 3.45 + 0.971 * tilt],
        [8.067 - 0.113 * tilt, 209.26 - 0.183 * tilt, 3.639 + 0.911 * tilt],
        24 + 9 * k,
        1.736 - 0.855 * k,
        0.011,
        -0.035 + 0.066 * k,
      );
    }
  }
}

function power(ctx) {
  const {
    w,
    r,
    t,
    dt,
    p,
    h,
    g,
    view,
    cue,
    pos,
    fx,
    say,
    F,
    on,
    beat,
    frame,
    setTarget,
  } = ctx;
  const bend = on(0.034, 0.584, 1.147, 1.949),
    turn = F(1.03, 3.42),
    pull = F(0.56, 0.88);
  h.age += dt;
  h.raise = 1 - F(0.002, 0.374);
  h.calm += dt;
  pos(
    r.a[0] - 0.015 * bend,
    r.a[1] - 0.081 * bend + 0.93 * turn,
    1.739 - 0.158 * bend - 0.266 * turn,
    -0.32 - 0.135 * bend + 0.559 * turn,
    0.54 * on(1.34, 1.81, 2.92, 3.45),
    turn * 4.496,
  );
  w.gestureT = t;
  if (t < 1.49) {
    const lever = 0.926 - 1.844 * pull;
    setTarget(
      w,
      QN.hallX - 12.693 - 0.172 * cos(lever),
      204.174,
      QN.hallZ + 1.291 + 0.172 * sin(lever),
    );
  } else {
    w.gesture = "";
    w.target = null;
  }
  if (cue(0.796)) NightShift.throwLever(w);
  if (h.power) h.breaker = sat((t - 0.796) / 2.12);
  view.focus = lerp(0.562, 5.461, F(1.01, 2.34));
  view.stop = 0.011 * on(0.04, 0.369, 1.52, 2.761);
  view.zoom = 1 + 0.121 * bend;
  view.roll = -0.018 * bend + 0.012 * turn;
  if (t >= 0.398 && t < 1.279 && !w.reduced) {
    const k = (t - 0.398) / 0.881;
    Object.assign(view, {
      eye: {
        x: -14.308 + 0.036 * k,
        y: 204.663 - 0.067 * k,
        z: 4.798 - 0.124 * pull,
        yaw: 2.661 - 0.078 * k,
        pitch: -0.438 - 0.336 * pull,
      },
      focus: 0.56 + 0.078 * pull,
      zoom: 1.24,
      stop: 0.009,
    });
  }
  fx(0.18, "cloth");
  fx(0.51, "lever");
  fx(2.935, "lockSlide", [-13.458, 205.44, 6.14]);
  beat(1.887, 2.517);
}

function unlock(ctx) {
  const {
    w,
    r,
    t,
    dt,
    p,
    h,
    g,
    view,
    cue,
    pos,
    fx,
    say,
    F,
    on,
    beat,
    frame,
    setTarget,
  } = ctx;
  // Reach, seat the bit, turn it, let go. Keep the three bows in view.
  h.age += dt;
  h.raise = 1 - F(0.01, 0.337);
  h.turnTime = t;
  w.gestureT = t;
  const k = F(0.961, 1.29) + F(1.982, 2.311),
    retreat = F(3.28, 5.62);
  const lean = on(0.04, 0.479, 3.17, 3.92);
  const x = -1.26 + 0.084 * k - 0.108 * retreat,
    y = 209.836 + 0.036 * lean - 1.771 * retreat;
  const yaw = -0.13 + 0.117 * k - 0.104 * retreat,
    pitch =
      -0.329 -
      0.101 * lean +
      0.181 * retreat +
      0.199 * on(3.52, 4.32, 4.63, 5.71);
  pos(x, y, yaw, pitch, 0.61 * on(3.39, 3.82, 5.21, 5.67), retreat * 8.47);
  view.zoom = 1 + 0.197 * lean;
  view.focus = 0.621 + 2.82 * retreat;
  view.stop = 0.005 * lean;
  view.roll = -0.011 * lean + 0.01 * retreat;
  const i = min(2, Math.floor((t + 0.006) / 1.02)),
    u = t - 1.02 * i;
  if (t < 3.49) {
    h.twist = fade(u, 0.592, 0.865);
    setTarget(
      w,
      QN.hallX + 0.245 * (i - 1),
      210.326 - 0.117 * (1 - fade(u, 0.309, 0.556)),
      QN.hallZ + 1.39,
    );
  } else {
    w.gesture = "";
    w.target = null;
  }
  for (let j = 0; j < 3; j++) {
    const at = [QN.hallX + (j - 1) * 0.245, 210.43, QN.hallZ + 1.39];
    fx(0.472 + 1.02 * j, "keyRing", at);
    fx(0.824 + 1.02 * j, "lockSlide", at);
  }
  h.unlocked = t > 2.89;
  h.clearTime = max(0, t - 2.177);
  h.gate = ease((h.clearTime - 1.13) / 3.1);
  fx(0.154, "cloth");
  fx(3.31, "winch", [-1.2, 210.63, 4.12]);
  beat(3.798, 4.489, 5.211);
  if (t > 5.79) {
    w.gesture = "";
    w.target = null;
    h.unlocked = true;
  }
}

function depart(ctx) {
  const {
    w,
    r,
    t,
    dt,
    p,
    h,
    g,
    view,
    cue,
    pos,
    fx,
    say,
    F,
    on,
    beat,
    frame,
    setTarget,
  } = ctx;
  h.clearTime += dt;
  h.age += dt;
  const over = F(0.02, 2.78),
    walk = F(2.62, 6.2);
  const look = on(0.47, 2.01, 3.58, 5.57);
  const x = -1.2 - 0.052 * over + 0.052 * walk,
    y = 210.36 + 1.905 * over + 3.413 * walk;
  pos(
    x,
    y,
    -0.074 * look - 0.02 * on(2.18, 3.11, 3.87, 4.86),
    -0.026 - 0.426 * look + 0.158 * F(4.12, 6.2),
    0.844 * on(0.03, 0.56, 5.55, 6.2),
    (y - 210.36) * 4.67,
  );
  h.fade = 1 - F(0.08, 2.1);
  h.raise = 0;
  view.roll = -0.017 * look;
  view.focus = lerp(2.32, 14, F(3.37, 5.49));
  view.stop = 0.006 * on(0.26, 0.74, 3.98, 6.2);
  beat(0.69, 1.34, 2.12, 3.39, 3.95, 4.43, 4.94, 5.38, 5.91);
  fx(1.38, "cloth");
  fx(1.69, "gustDoor");
  // The first snow isn't a painted insert. The very same prints remain
  // in the live field after returning the camera to the player.
  if (t >= 1.81 && t < 3.86 && !w.reduced) {
    const k = (t - 1.81) / 2.05,
      go = F(2.6, 3.58);
    frame(
      "heel",
      [-1.07 - 0.16 * k, 212.376 + 0.326 * k, 3.733 - 0.09 * k],
      [-1.32 + 0.23 * go, 213.34 + 0.476 * go, 3.124],
      36,
      1.058 + 0.267 * go,
      0.014,
      -0.012,
    );
  }
  for (const [s, u, v, left] of [
    [2.19, -1.318, 213.309, true],
    [2.86, -1.09, 213.971, false],
  ]) {
    if (cue(s)) {
      w.marks.push({
        x: u,
        y: v,
        angle: PI / 2,
        left,
        born: w.time,
        relief: true,
      });
      w.fx("snow", [u, v, 3.14]);
    }
  }
  say(3.26, w.examined ? "returnHeel" : w.firstPairSeen ? "familiar" : "ahead");
}

export const act1Cuts = {
  wake,
  threshold,
  prints,
  tree,
  span,
  hotel,
  guest,
  salon,
  ward: salon,
  power,
  unlock,
  depart,
};
