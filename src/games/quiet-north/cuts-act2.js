import { QN } from "./world.js";
import { Chase } from "./chase.js";
import { NightShift } from "./hotel.js";
import { Bridge04 } from "./bridge.js";
import {
  clamp as sat,
  mix as lerp,
  ramp as fade,
  wrapAngle as wrap,
} from "./math.js";
const { min, max, sin, cos, PI, atan2, abs, hypot } = Math;

function phone(ctx) {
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
  const post = QN.telephone();
  const lift = on(0.61, 1.547, 3.455, 4.706),
    grab = on(0.064, 0.531, 4.668, 5.054),
    glance = on(0.066, 0.682, 1.118, 1.911);
  const bottom = on(2.942, 3.846, 4.55, 5.422);
  const x = r.a[0] - 0.102 * glance - 0.115 * bottom,
    y = r.a[1] - 0.016 * glance;
  pos(
    x,
    y,
    r.a[2] + 0.154 * lift + 0.11 * bottom,
    -0.197 -
      0.039 * glance +
      0.237 * lift -
      0.388 * bottom +
      0.253 * F(4.89, 5.6),
  );
  const A = post.x + 0.416 + 0.089 * on(0.525, 0.803, 4.47, 4.794);
  const left = lift * PI * 0.472;
  const at = (w.line.receiver = {
    x: lerp(A, x - 0.072, lift),
    y: lerp(post.y - 0.017 * glance, y + 0.165, lift),
    z:
      lerp(post.z + 1.377, QN.ground(x, y) + 1.614, lift) +
      0.126 * on(0.574, 0.764, 0.831, 1.391) +
      0.087 * on(3.655, 4.364, 4.428, 4.678),
    tilt: left,
    spin: 0.38 * lift,
  });
  w.gestureT = t;
  if (t < 5.044) {
    setTarget(w, at.x + 0.044, at.y + 0.018, at.z + 0.001);
    w.line.grab = grab;
  } else {
    w.gesture = "";
    w.target = null;
    w.line.receiver = null;
  }
  if (t >= 0.305 && t < 1.225 && !w.reduced) {
    const k = F(0.31, 1.225);
    Object.assign(view, {
      eye: {
        x: post.x + 0.822 + 0.13 * k,
        y: post.y + 0.391 - 0.04 * k,
        z: post.z + 1.701 + 0.169 * k,
        yaw: -2.293 + 0.497 * k,
        pitch: -0.49 + 0.304 * k,
      },
      zoom: 1.18,
    });
  }
  if (t > 1.225 && t < 2.419 && !w.reduced) {
    // Frost gives way to two copper strands, hanging free of the trunk.
    const k = F(1.225, 2.42);
    frame(
      "copper",
      [
        post.x + 0.771 - 0.094 * k,
        post.y + 0.063 + 0.186 * k,
        post.z + 0.736 - 0.086 * k,
      ],
      [post.x + 0.381, post.y + 0.158, post.z + 0.671 - 0.071 * k],
      37,
      0.411 - 0.106 * k,
      0.00152,
      -0.023,
    );
  }
  view.zoom *= 1 + 0.11 * glance;
  if (!view.hide) {
    view.focus = 0.64 + 0.227 * bottom;
    view.stop = 0.005 * on(0, 0.52, 4.44, 5.35);
  }
  fx(0.12, "cloth");
  fx(0.571, "receiverUp");
  fx(1.01, "dialTone");
  fx(1.774, "lineBreath");
  if (cue(1.774)) w.caption("scrape", 1.82);
  fx(2.61, "phoneBrake");
  if (cue(2.79)) w.line.heard = true;
  fx(3.51, "lineCut");
  fx(3.779, "breath");
  fx(4.689, "receiverDown");
  say(3.717, h.phoneNoticed ? "sameLine" : "lineCut");
}

function tram(ctx) {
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
  const a = w.line,
    po = QN.tramPose(t),
    creature = Chase.carriage(QN, t);
  a.car = t;
  // The road turns around the left shoulder. Hold the face through the fall,
  // cross on the opposite bank and pick it up again in the running glance.
  const walk = F(0, 2.65),
    recoil = on(4.372, 5.683, 5.79, 6.34);
  const bolt = F(5.83, 10.65);
  const y =
    286.663 +
    2.965 * walk -
    0.367 * recoil +
    (Chase.firstStep - 289.628) * bolt;
  const x = QN.trail(y) + 0.937 * on(5.217, 6.918, 8.643, 10.77);
  const under = F(2.67, 3.607);
  const window = po.at(0, -0.94, -2.561);
  const target = [
    lerp(window[0], creature.x + 0.147, under),
    lerp(window[1], creature.y - 0.711 + 1.38 * F(7.209, 8.97), under),
    lerp(window[2], creature.z - 0.101, under),
  ];
  const raise = F(0.073, 1.41),
    look = F(9.527, 10.85);
  const u = target[0] - x,
    v = target[1] - y,
    z = target[2] - QN.ground(x, y) - 1.59;
  const stumble = on(5.686, 5.834, 5.914, 6.374);
  const pace =
    0.673 * on(0, 0.319, 2.044, 2.652) + 0.91 * on(5.912, 6.467, 9.81, 10.841);
  const swing = atan2(u, v);
  const yaw = lerp(lerp(0.151, swing, raise), 0, look);
  const pitch = lerp(lerp(0.266, atan2(z, hypot(u, v)), raise), 0.054, look);
  pos(x, y, yaw, pitch, pace, (y - 286.663) * 4.29);
  if (!w.reduced) {
    w.crouch = 0.639 * stumble;
    p.runBlend = on(5.931, 6.265, 9.891, 10.572);
  }
  view.roll =
    0.032 * on(0.271, 1.227, 2.128, 2.77) -
    0.131 * stumble +
    0.083 * on(6.18, 7.672, 9.71, 10.71);
  view.focus = hypot(u, v, z);
  view.stop = 0.0031;
  view.zoom =
    1 +
    0.192 * on(0.43, 1.55, 2.333, 3.122) +
    0.427 * on(5.35, 5.742, 6.701, 7.173) +
    0.784 * on(7.373, 8.522, 9.33, 9.936);
  if (t >= 2.14 && t < 5.214 && !w.reduced) {
    const down = F(2.709, 3.702),
      push = F(3.677, 4.392),
      release = F(4.536, 5.233);
    const insertEye = po.at(
      -0.811 + 0.677 * down + 0.429 * push,
      -3.693 + 0.577 * down + 0.773 * push - 1.437 * release,
      -2.781 - 2.66 * down - 0.159 * push - 0.43 * release,
    );
    const feature = po.at(
      0.327 - 0.397 * down,
      -0.412 - 0.729 * down,
      -2.58 - 2.587 * down - 0.076 * push - 0.22 * release,
    );
    frame(
      "cablecar",
      insertEye,
      feature,
      29 + 0.74 * down - 5.33 * push - 3 * release,
      0,
      0.005,
      -0.027 + 0.054 * push,
    );
    view.target = target;
  }
  fx(0.032, "trolley", [po.x, po.y, po.z]);
  fx(0.864, "airIntake", po.at(0, 0, -4.88));
  fx(1.7, "whine", [po.x, po.y, po.z]);
  if (cue(1.7) && a.heard) w.caption("underCar", 1.38);
  fx(2.12, "tramBrake", [po.x, po.y, po.z]);
  fx(2.43, "strain", [po.x, po.y, po.z]);
  if (!w.reduced) say(2.172, a.heard ? "tramSound" : "tram");
  else say(3.422, a.heard ? "tramSound" : "cabinStop");
  fx(3.501, "linen", po.at(0, 0, -4.53));
  fx(4.057, "unhook", po.at(0, 0, -4.53));
  fx(4.199, "passengerCry", target);
  fx(Chase.release, "swingCar", [po.x, po.y, po.z]);
  fx(Chase.land, "passengerLand", [creature.x, creature.y, creature.z]);
  fx(5.88, "breath");
  fx(6.063, "cloth");
  fx(6.586, "scrape", [creature.x, creature.y, creature.z - 0.74]);
  fx(7.764, "talon", target);
  fx(8.386, "passengerCry", target);
  fx(9.767, "breath");
  beat(
    0.498,
    1.043,
    1.519,
    2.038,
    2.546,
    5.26,
    6.244,
    6.67,
    7.03,
    7.335,
    7.658,
    7.953,
    8.288,
    8.623,
    8.997,
    9.398,
    9.836,
    10.285,
  );
  say(10.751, "escape");
}

function runout(ctx) {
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
  // The gallery has just ended. A crunch makes the player look back.
  // The last cornice breaks on this shot even if both earlier waves passed.
  const creature = Chase.sweep(QN, t),
    y = r.a[1] + 1.537 * F(0, 1.38) + 0.627 * F(4.912, 6.881),
    x = QN.trail(y);
  const back = on(0.126, 1.389, 4.851, 6.48);
  const track = min(Chase.impact + 0.571, t);
  const aim = Chase.sweep(QN, track);
  const target = [aim.x, aim.y + 0.437, aim.z + 0.14];
  const yaw = PI - atan2(aim.x - x, y - aim.y);
  pos(
    x,
    y,
    yaw * back,
    lerp(
      0.051,
      atan2(
        target[2] - QN.ground(x, y) - 1.531,
        hypot(target[0] - x, target[1] - y),
      ),
      back,
    ),
    0.674 * on(0, 0.146, 0.566, 1.37) + 0.34 * on(5.067, 5.68, 6.103, 6.94),
    (y - r.a[1]) * 4.1,
  );
  const slip = max(0, t - Chase.impact);
  view.roll = 0.061 * back + 0.081 * sin(23 * slip) * Math.exp(-slip * 3.4);
  view.zoom = 1 + 0.325 * on(1, 1.604, 3.826, 4.84);
  view.focus = hypot(aim.x - x, aim.y - y);
  if (!w.reduced && t >= 1.252 && t < 4.952) {
    const punch = F(1.252, 2.52),
      wipe = F(2.459, 3.57);
    const k = 350.382 + 0.217 * punch + 2.14 * wipe;
    const at = [
      QN.trail(k) + 0.694 - 0.469 * wipe,
      k,
      QN.altitude(k) + 1.178 + 2.52 * wipe,
    ];
    const trace = aim.y + 0.394;
    frame(
      "cornice",
      at,
      [aim.x + 0.654 * wipe, trace, aim.z + 0.22 - 1.03 * wipe],
      31.2 - 4.481 * punch - 8.721 * wipe,
      0,
      0.0049,
      view.roll,
    );
  }
  fx(0.062, "talon", [creature.x, creature.y, creature.z]);
  fx(0.178, "fault", [QN.trail(346) + 5, 346, QN.altitude(346) + 6]);
  fx(0.426, "breath");
  fx(1.078, "tension");
  fx(1.51, "avalanche", [QN.trail(346) + 4.8, 346, QN.altitude(346) + 2.1]);
  fx(1.791, "passengerCry", [creature.x, creature.y, creature.z]);
  fx(Chase.impact - 0.12, "impactIce");
  fx(Chase.impact, "cornice");
  fx(4.271, "breath");
  fx(5.453, "cloth");
  beat(0.181, 0.564, 1.133, 5.73, 6.861);
  say(4.776, "survived");
}

function moon(ctx) {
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
  pos(r.a[0], 405, r.a[2], r.a[3]);
  w.collapse = t;
  view.zoom = 1 + 0.074 * on(0.03, 3.06, 5.33, 7.51);
  view.roll = 0.008 * on(5.1, 6.1, 7.27, 8.3);
  view.focus = lerp(40, 0.71, on(8.59, 10.1, 10.59, 11.28));
  view.stop = 0.004 * on(8.61, 9.84, 10.02, 10.92);
  fx(3.14, "comet");
  say(4.27, "comet");
  fx(5.21, "tidal");
}

export const act2Cuts = {
  phone,
  tram,
  runout,
  moon,
};
