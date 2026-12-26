import { clamp as sat, ramp, smooth as ease } from "./math.js";

// Joint frames are stored in Blender metres. Each matrix maps a point in
// bind space to the animated cage, prior to expanding the UV seam vertices.
const { PI, sin, cos, min, max, sqrt, abs } = Math,
  tau = PI * 2;
const frac = (x) => x - Math.floor(x);
export function guestRig(T, record) {
  const { rest, bones, weights, ptr, ids } = record;
  const V = (...args) => new T.Vector3(...args);
  const M = bones.map(() => new T.Matrix4()),
    links = M.map((m) => m.elements);
  const anchor = bones.map(([name, p]) => V(...p));
  const q = new T.Quaternion(),
    euler = new T.Euler();
  const cur = V(),
    shift = V();
  // Prop pivots use the same parent transform as the wrist or carapace.
  function joint(j, rx, ry, rz, x = 0, y = 0, z = 0) {
    const m = M[j],
      p = anchor[j],
      parent = bones[j][2];
    q.setFromEuler(euler.set(rx, ry, rz));
    shift.copy(p).sub(cur.copy(p).applyQuaternion(q));
    shift.x += x;
    shift.y += y;
    shift.z += z;
    m.makeRotationFromQuaternion(q).setPosition(shift);
    if (parent >= 0) m.premultiply(M[parent]);
  }
  const hip = V(),
    foot = V(),
    knee = V(),
    axis = V(),
    pole = V(),
    a = V(),
    b = V();
  const len = anchor.map((v, i) => (i ? v.distanceTo(anchor[i - 1]) : 0));
  function bind(j, from, to) {
    q.setFromUnitVectors(
      a.subVectors(anchor[j + 1], anchor[j]).normalize(),
      b.subVectors(to, from).normalize(),
    );
    M[j]
      .makeRotationFromQuaternion(q)
      .setPosition(
        shift.copy(from).sub(cur.copy(anchor[j]).applyQuaternion(q)),
      );
  }
  function pin(j, x, y, z, rx = 0, ry = 0, rz = 0) {
    q.setFromEuler(euler.set(rx, ry, rz));
    shift.set(x, y, z).sub(cur.copy(anchor[j]).applyQuaternion(q));
    M[j].makeRotationFromQuaternion(q).setPosition(shift);
  }
  // Two-joint solve with an explicit elbow/knee plane. Clamp to the
  // physical lengths first so a hand cannot tear loose at full extension.
  function reach(j, x, y, z, px, py, pz, rx = 0, ry = 0, rz = 0) {
    hip.copy(anchor[j]).applyMatrix4(M[bones[j][2]]);
    axis.set(x, y, z).sub(hip);
    const upper = len[j + 1],
      lower = len[j + 2];
    const d = min(
      upper + lower - 0.00002,
      max(abs(upper - lower) + 0.00002, axis.length()),
    );
    axis.normalize();
    foot.copy(hip).addScaledVector(axis, d);
    pole.set(px, py, pz);
    pole.addScaledVector(axis, -axis.dot(pole)).normalize();
    const mid = (d * d + upper * upper - lower * lower) / (2 * d);
    knee
      .copy(hip)
      .addScaledVector(axis, mid)
      .addScaledVector(pole, sqrt(max(0.000001, upper * upper - mid * mid)));
    bind(j, hip, knee);
    bind(j + 1, knee, foot);
    pin(j + 2, foot.x, foot.y, foot.z, rx, ry, rz);
  }
  // Contact travels backwards at ground speed. The raised part advances
  // faster and brushes the ground again with zero height velocity.
  const gait = { slide: 0, lift: 0, roll: 0 };
  function step(g, offset, duty, travel) {
    const p = frac(g.walk / tau + offset);
    const sweep = sat((p - duty) / (1 - duty));
    gait.slide =
      ((p < duty ? p / duty : 1 - ease(sweep)) - 0.5) * travel * g.stride;
    gait.lift = sin(PI * sweep) ** 2 * g.stride;
    gait.roll = gait.lift * (0.56 - 0.91 * sweep);
  }
  // During a lateral escape the leading foot moves first. The trailing
  // foot stays in world space until the lead has weight on it. Returning
  // the offset in local metres keeps the shoe from skating with the root.
  let plant, lift;
  function transfer(t, lead, metres) {
    const swing = sat(2 * t - (lead ? 0 : 1));
    plant = metres * (ease(swing) - ease(t));
    lift = sin(PI * swing) ** 2;
  }
  // Every phase below samples the simulation time. No independent animation
  // clock is allowed to lead an attack, even during slow frames and replays.
  let t,
    v,
    stride,
    travelTime,
    ready,
    sidestep,
    wind,
    push,
    land,
    evade,
    flinch,
    recovering,
    fall,
    lean;
  function pose(g, gap, insert = 0) {
    t = g.clock;
    v = g.walk;
    stride = g.stride;
    ready = ramp(g.alert, 0.03, 1.13);
    sidestep = g.dodge ? g.leanSide || g.flank : g.flank;
    travelTime = g.dodge ? 1 - g.dodge / g.evadeTime : 0;
    evade = g.dodge ? sin((PI * g.dodge) / g.evadeTime) ** 2 : 0;
    const a = g.attack;
    const r = a - g.wind - g.flight;
    recovering = ramp(r, g.recover - 0.31, g.recover);
    wind = ramp(a, 0, g.wind - 0.08) * (1 - ramp(a, g.wind, g.wind + 0.19));
    push = sin(PI * sat((a - g.wind) / g.flight)) ** 1.25;
    land = ramp(r, -0.154, 0.032) * (1 - recovering);
    const landing = [0.705, 0.455, 0.807][g.i];
    const kick = max(0, g.death - landing);
    fall =
      ramp(g.death, 0, landing) - 0.085 * sin(32 * kick) * Math.exp(-13 * kick);
    flinch = g.hit * g.hit * (g.attack >= g.wind ? 0.28 : 1);
    lean = (g.side || 1) * flinch;
    if (g.exitTime != null) lastPlate(g);
    else if (g.i === 0) photographer(g, gap, insert);
    else if (g.i === 1) pianist(g, gap, insert);
    else well(g, gap, insert);
  }
  // The man from reception still holds the flash pan in his right hand.
  // During the struggle solve his left sleeve back from the actual slide.
  function lastPlate(g) {
    const F = (a, b) => ramp(t, a, b);
    const strain = F(5.15, 5.42) - F(5.67, 6.11);
    const wrench = F(6.16, 6.41) - F(6.51, 6.83);
    const fling = F(6.54, 6.957) - F(7.123, 7.99);
    const pounce = F(8.341, 10.378) - F(10.51, 10.733);
    const impact = F(10.433, 10.744);
    const shudder =
      (F(10.73, 10.89) - F(10.97, 11.32)) * 0.109 +
      (F(11.59, 11.9) - F(11.94, 12.51)) * 0.051;
    const bank =
      0.135 +
      0.146 * strain -
      0.147 * wrench +
      0.118 * fling +
      0.279 * pounce +
      1.385 * impact -
      shudder;
    const bend =
      0.042 * stride * abs(sin(v)) +
      0.04 +
      0.043 * strain +
      0.11 * pounce +
      0.807 * impact;
    joint(0, 0, 0, 0.082 * stride * cos(v), 0.027 * sin(v) * stride, 0, -bend);
    joint(
      1,
      bank,
      0.021 * cos(t * 2.53) + 0.131 * fling - 0.146 * impact,
      -0.19 * strain + 0.191 * wrench + 0.436 * fling + 0.136 * impact,
    );
    joint(
      2,
      -0.087 -
        0.069 * sin(3.69 * t) +
        0.204 * strain -
        0.231 * pounce +
        0.155 * impact,
      -0.14 - 0.17 * strain - 0.125 * wrench + 0.678 * impact,
      -0.17 * fling - 0.36 * impact,
    );
    joint(
      3,
      -0.091 * stride - 0.29 * pounce + 0.211 * impact,
      0.127 * fling,
      0,
    );
    for (let i = 0; i < 2; i++) {
      step(g, 0.5 * i, 0.583, 0.64);
      const side = 2 * i - 1;
      reach(
        4 + i * 3,
        side * (0.174 + 0.102 * pounce + 0.091 * impact),
        gait.slide - 0.061 * side + 0.056 + 0.85 * impact,
        0.096 + 0.139 * gait.lift + 0.037 * impact,
        side * 0.641,
        -1,
        -0.5 * impact,
        gait.roll * 0.68 - 0.945 * impact,
        0.174 * impact,
        0.137 * side,
      );
    }
    // Take the weight on the edge of the dish when the arm hits the floor.
    const spill = F(10.465, 10.85),
      rattle = F(10.85, 10.933) - F(10.933, 11.064);
    reach(
      10,
      -0.472 - 0.064 * strain - 0.029 * stride * cos(v) - 0.163 * spill,
      -0.405 - 0.078 * stride * cos(v) + 0.064 * wrench - 0.449 * spill,
      1.438 +
        0.039 * cos(t * 3.08) * (1 - spill) -
        0.189 * strain -
        0.204 * fling -
        0.278 * pounce -
        1.263 * spill +
        0.055 * rattle,
      -1,
      0.29,
      -1,
      0.063 - 0.119 * strain + 0.212 * spill,
      -0.15 - 0.192 * fling - 1.421 * spill + 0.249 * rattle,
      0.091 + 0.213 * strain + 0.12 * spill,
    );
    if (g.grab) {
      const p = g.grab;
      reach(13, p.x, p.y, p.z, 0.93, 0.13, -0.84);
      // The close-up's articulated palm takes the place of the distant one.
      M[15].makeScale(0, 0, 0).setPosition(foot);
    } else {
      reach(
        13,
        0.384 + 0.378 * fling - 0.291 * pounce - 0.144 * impact,
        -0.328 - 0.188 * fling - 0.75 * pounce - 0.863 * impact,
        1.103 + 0.316 * fling + 0.182 * pounce - 0.994 * impact + shudder,
        0.95,
        0.31,
        -0.731,
        -0.59 - 0.594 * pounce - 0.919 * impact,
        0.035 + 0.341 * impact,
        -0.752 + 0.902 * pounce + 0.68 * impact,
      );
    }
    M[16].makeScale(0, 0, 0).setPosition(0, 0, 0.3);
  }
  function photographer(g, gap, insert) {
    const click = Math.max(
      ramp(insert, 1.91, 2.34) * (1 - ramp(insert, 2.366, 2.79)),
      ramp(g.charge || 0, 0, 0.84),
    );
    const idle = 1 - ready;
    const hold =
      ramp(g.attack, 0.02, g.lock) *
      (1 - ramp(g.attack, g.wind, g.wind + 0.12));
    const bow = 0.5 + 0.5 * sin(2.36 * t + 0.21 * sin(t)) * (1 - hold);
    const buckle = g.collapse || 0;
    const sprint = g.sprint?.lean || 0;
    const listen = ramp(g.alert, 0.27, 0.49) * (1 - ramp(g.alert, 1.08, 1.5));
    const crouch =
      0.58 * buckle +
      0.093 * sprint +
      0.092 * wind +
      0.021 * flinch +
      0.48 * land +
      0.16 * push +
      0.182 * evade;
    const shiftX =
      0.093 * land + 0.16 * evade * sidestep + 0.032 * sin(v) * stride;
    const drop =
      0.022 + 0.033 * stride * abs(sin(v)) + 0.012 * bow + crouch + 0.66 * fall;
    const bank =
      0.186 * idle +
      0.316 * sprint +
      0.112 * wind +
      0.181 * push +
      0.41 * land +
      1.22 * fall +
      0.64 * buckle;
    const tuck = 1 - gap[0];
    joint(
      0,
      0.021 * stride * sin(2 * v),
      -0.065 * stride * sin(v),
      0.113 * stride * cos(v) - 0.14 * push,
      shiftX,
      0.029 * wind - 0.075 * push,
      -drop,
    );
    joint(
      1,
      0.086 + bank - 0.134 * flinch + 0.033 * bow,
      0.037 * cos(t * 1.71) * (1 - hold) +
        0.105 * lean +
        0.071 * push +
        0.121 * land,
      -0.153 * stride * cos(v) - 0.394 * push - 0.137 * land,
    );
    joint(
      2,
      -0.073 - 0.49 * bank + 0.117 * flinch,
      -0.106 +
        0.125 * click +
        0.46 * listen -
        0.35 * buckle -
        0.103 * idle -
        0.076 * sin(t * 1.32) * (1 - hold) +
        0.062 * stride * sin(v),
      0.088 * sin(t * 1.167) * (1 - hold) + 0.131 * push,
    );
    joint(
      3,
      -0.14 * stride - 0.447 * push + 0.063 * sin(t * 2.15),
      0.102 * stride * sin(v - 0.4) - 0.18 * lean,
      0.07 * stride + 0.129 * evade * sidestep,
    );
    for (let i = 0; i < 2; i++) {
      const s = 2 * i - 1;
      step(g, 0.5 * i, 0.57 - 0.14 * sprint, 0.65 + 0.29 * sprint);
      const rear = i === 0 ? 1 : 0;
      const retreat = g.evasion === "back";
      transfer(
        travelTime,
        retreat ? i === 0 : s === sidestep,
        retreat ? 0.59 : 0.55,
      );
      const x =
        s * (0.159 + 0.084 * wind + 0.059 * push + 0.056 * fall) +
        (retreat ? 0 : sidestep * plant);
      const y =
        gait.slide -
        0.049 * s +
        0.045 -
        0.118 * s * wind -
        0.33 * s * push +
        (0.583 * rear - 0.521 * i) * land +
        0.48 * fall +
        0.38 * buckle +
        (retreat ? plant : 0);
      const pitch =
        gait.roll * 0.65 - 0.79 * land * rear - 0.62 * fall + 0.125 * wind * i;
      reach(
        4 + i * 3,
        x,
        y,
        0.096 +
          0.139 * lift +
          (0.116 + 0.17 * sprint) * gait.lift +
          0.09 * rear * land +
          0.12 * push * rear +
          0.045 * fall +
          0.028 * wind * i,
        s * (0.26 + 0.31 * wind + 0.32 * evade),
        -1,
        -0.61 * land * rear,
        pitch,
        0,
        0.133 * s,
      );
    }
    const lamp =
      0.36 * idle + 0.56 * land + 1.205 * fall + 0.91 * buckle + 0.24 * sprint;
    const steady = 1 - hold;
    // The reflector and all five fingers move as one piece. Counterbalance
    // the advancing arm by carrying the reflector out to the right.
    reach(
      10,
      shiftX -
        0.491 -
        0.281 * push +
        0.19 * tuck +
        0.025 * steady * cos(t * 2.1),
      -0.438 -
        0.081 * click -
        0.214 * wind +
        0.154 * push +
        0.023 * stride * cos(v) +
        0.23 * land,
      1.526 +
        0.031 * click -
        lamp -
        0.053 * wind -
        0.252 * push -
        0.122 * evade -
        0.091 * stride +
        0.027 * bow * steady -
        0.079 * flinch,
      -1,
      0.27,
      -1,
      0.12 * idle + 0.034 * steady * sin(t * 1.81) - 0.114 * wind,
      -0.18 * push - 2.87 * land - 1.83 * fall - 0.37 * idle - 0.17 * flinch,
      0.104 * steady * sin(t) - 0.184 * tuck + 0.147 * click,
    );
    const catchFloor =
      ramp(g.attack - g.wind, g.flight - 0.16, g.flight) * (1 - recovering);
    reach(
      13,
      shiftX +
        0.34 +
        0.134 * wind +
        0.136 * evade -
        0.196 * push +
        0.094 * land -
        0.092 * (1 - gap[1]),
      -0.215 +
        0.246 * stride * cos(v) +
        0.245 * wind -
        0.792 * push -
        0.448 * land,
      0.819 -
        0.041 * idle -
        0.137 * wind -
        0.093 * evade +
        0.475 * push -
        0.622 * catchFloor +
        0.077 * flinch -
        0.31 * fall -
        0.52 * buckle,
      0.924,
      0.81,
      -0.41,
      -0.184 +
        0.158 * stride * cos(v) -
        1.244 * push +
        0.12 * wind -
        0.563 * land,
      0.289 + 0.199 * evade + 0.072 * sin(t * 2.63),
      -0.94 + 0.224 * cos(t * 1.56) - 0.43 * push,
    );
    joint(
      16,
      0.207 * stride * sin(v - 0.23) + 0.43 * push - 0.232 * land,
      0.22 * stride * cos(v) + 0.064 * sin(t * 2.3),
      0.23 * sin(t * 2.1),
    );
  }
  function fakeRise(insert) {
    return ramp(insert, 2.82, 3.145) * (1 - ramp(insert, 3.21, 3.592));
  }
  function pianist(g, gap, insert) {
    const downbeat = (at) =>
      ramp(insert, at - 0.38, at - 0.136) * (1 - ramp(insert, at - 0.104, at));
    const left = downbeat(1.851),
      right = downbeat(2.671);
    const stare = ramp(insert, 2.89, 3.14) * (1 - ramp(insert, 3.23, 3.58));
    const breath = 0.5 + 0.5 * sin(t * 3.18);
    // Lift through the spine, keeping the rear feet planted. The inverted
    // face rises above the shoulders briefly before all four limbs take off.
    const rear = max(g.rear || 0, fakeRise(insert)) * (1 - fall);
    const leap =
      push * (0.924 + 0.076 * sin(PI * sat((g.attack - g.wind) / g.flight)));
    const dip = g.evasion === "dip" ? evade : 0;
    const pivot = g.evasion === "pivot" ? evade * sidestep : 0;
    const fake = g.feint ? sin((PI * g.feint) / 0.34) : 0;
    const compress = max(1 - ready, wind, dip, 0.49 * fall) + 0.31 * land;
    const brake = g.sting * land;
    const scuttle = sin(v * 2.0) * stride;
    joint(
      0,
      -0.022 * scuttle - 0.22 * push - 0.432 * rear - 0.048 * fall,
      0.031 * stride * cos(v) + 0.125 * brake + 0.14 * pivot,
      0.068 * stride * sin(v) - 0.439 * pivot,
      0.112 * pivot,
      0.057 * wind + 0.057 * land,
      0.017 * breath +
        0.021 * scuttle -
        0.162 * compress +
        0.522 * leap -
        0.202 * fall,
    );
    joint(
      1,
      0.052 -
        0.042 * stride +
        0.026 * breath -
        0.16 * flinch +
        0.114 * land -
        0.86 * rear,
      0.071 * stride * cos(v + 0.42) + 0.148 * lean - 0.234 * brake,
      0.031 * scuttle + 0.116 * fake + 0.334 * pivot,
    );
    // The face hangs from the nape. It rotates towards the player rather
    // than sharing the roll of the shoulders as the palms alternate.
    joint(
      2,
      -0.26 +
        0.63 * rear -
        0.121 * stare -
        0.12 * ready -
        0.141 * flinch +
        0.156 * compress +
        0.078 * sin(t * 1.5),
      -0.137 * lean + 0.158 * brake + 0.048 * stride * sin(v),
      -0.107 * sin(t * 2.16) - 0.103 * fake - 0.18 * stare,
    );
    joint(
      3,
      -0.64 * push +
        0.21 * land +
        0.044 * sin(t * 5.1) +
        0.19 * stride * sin(v),
      0.11 * stride * cos(v),
      0.12 * pivot,
    );
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1,
        room = gap[i];
      step(g, 0.5 * i + 0.06, 0.618, 0.523);
      const pivotTime = g.evasion === "pivot" ? travelTime : 0;
      transfer(pivotTime, s !== sidestep, 0.673);
      reach(
        4 + 3 * i,
        s * (0.283 + room * (0.193 + 0.097 * compress + 0.095 * fall)) +
          sidestep * plant,
        0.683 +
          gait.slide -
          0.21 * compress +
          0.389 * push -
          0.149 * land +
          0.155 * fall,
        0.094 + 0.169 * lift + 0.098 * gait.lift + 0.71 * leap + 0.005 * land,
        s,
        0.26,
        0.49 - 0.24 * wind,
        0.24 * push - 0.66 * gait.roll,
        0,
        -0.109 * s,
      );
      step(g, 0.5 * i + 0.51, 0.57, 0.53);
      const sweep = s * g.sting > 0 ? land : 0;
      transfer(pivotTime, s === sidestep, 0.673);
      const tap =
        (s > 0 ? fake + right : left) +
        sin(PI * sat((g.attack - (i ? 0.194 : 0)) / 0.181)) * 0.69;
      const raised =
        0.824 * leap +
        0.416 * sweep +
        0.118 * tap +
        0.158 * lift +
        rear * (0.733 + s * 0.147);
      reach(
        10 + 3 * i,
        s *
          (0.196 +
            room *
              (0.251 +
                0.145 * compress -
                0.194 * push +
                0.134 * sweep +
                0.145 * fall)) +
          sidestep * plant,
        -0.629 +
          gait.slide +
          0.048 * compress -
          0.216 * push -
          0.15 * rear -
          0.096 * land +
          0.095 * lift +
          0.088 * fall,
        0.09 + 0.126 * gait.lift + raised,
        s * (0.93 + compress),
        0.313 + 0.147 * compress,
        0.42 * push + 0.31 * compress,
        0.071 * gait.lift - 0.267 * push + 0.267 * sweep,
        -0.19 * push * s,
        0.14 * s + 0.27 * brake + 0.236 * pivot + 0.462 * s * fall,
      );
    }
    pin(
      16,
      0.177 - 0.031 * stare + 0.037 * stride * cos(v - 0.21) + 0.041 * land,
      -0.583 -
        0.086 * stride * sin(v) +
        0.382 * push +
        0.21 *
          ramp(g.attack, 0, g.lock) *
          (1 - ramp(g.attack, g.wind, g.wind + 0.24)),
      0.012 +
        0.026 * (left + right) +
        0.612 * leap +
        0.161 * rear +
        0.023 * stride * (0.5 + 0.5 * cos(2 * v)),
      0.41 * push,
      0,
      0.27 +
        0.241 * stride * cos(v) +
        0.118 * breath * (1 - ramp(g.attack, 0.03, g.lock)),
    );
  }
  function well(g, gap, insert) {
    const knock = (time) =>
      ramp(insert, time - 0.21, time - 0.05) *
      (1 - ramp(insert, time, time + 0.253));
    const plea = knock(2.392) + knock(3.212);
    const press = sin(t * 2.77 + 0.43 * sin(t));
    const close = 1 - ready;
    const readyToStrike = g.attack
      ? ramp(g.attack, g.lock - 0.12, g.lock + 0.21) *
        (1 - ramp(g.attack, g.wind, g.wind + 0.22))
      : 0;
    // The weight lands once. The valves open during the rebound and stay
    // vulnerable for the full interval before the next pursuit.
    const slam =
      ramp(g.attack - g.wind, 0.016, 0.399) *
      (1 - ramp(g.attack - g.wind, 0.49, 0.842));
    const crack = ramp(g.rupture || 0, 0, 0.93) * (1 - fall);
    const open = land * ramp(g.attack - g.wind, 0.405, 0.71);
    const drift = evade * sidestep;
    const click =
      plea +
      ramp(g.attack, 0.001, 0.098) * (1 - ramp(g.attack, 0.106, 0.34)) +
      ramp(g.attack, g.lock - 0.121, g.lock) *
        (1 - ramp(g.attack, g.lock, g.lock + 0.148));
    const pitch = 1.293 * slam + 1.08 * fall;
    const dip =
      0.701 * slam +
      0.118 * land +
      0.179 * close -
      0.128 * readyToStrike +
      0.145 * evade +
      0.86 * fall;
    joint(
      0,
      pitch * 0.75,
      0.063 * stride * sin(v) + 0.219 * drift + 0.122 * lean,
      0,
      -0.041 * drift,
      -0.085 * slam,
      0.019 * press + 0.023 * stride * sin(2 * v) - dip + 0.023,
    );
    joint(
      1,
      0.25 * pitch - 0.113 * readyToStrike + 0.05 * press + 0.051 * flinch,
      0.04 * sin(1.81 * t),
      0.069 * stride * sin(v) + 1.295 * drift + 0.29 * close,
    );
    const split =
      0.56 * open +
      crack * (0.22 - 0.12 * open + 0.037 * sin(11 * t)) +
      0.145 * plea +
      0.044 * ready +
      0.008 * press -
      0.051 * evade +
      0.049 * flinch +
      0.22 * fall;
    for (let i = 0; i < 2; i++) {
      const s = 2 * i - 1,
        room = gap[i];
      joint(2 + i, 0, 0.024 * s * open, s * split);
      for (let k = 0; k < 2; k++) {
        const sign = k * 2 - 1;
        step(g, 0.5 * (i + k) + 0.071 * k, 0.63, 0.794);
        // Both pairs of stilts move diagonally so at least two tips are down.
        const block = g.attack > 0 && g.attack < g.lock && (g.moveX || g.moveY);
        const side = block ? -g.sting : sidestep;
        const turn = block ? g.attack / g.lock : travelTime;
        transfer(
          turn,
          s * sign === side,
          block ? Math.hypot(g.moveX, g.moveY) : 0.856,
        );
        const gapX =
          0.297 +
          0.521 * room +
          room * (0.155 * wind + 0.188 * land + 0.172 * slam + 0.119 * fall);
        const y =
          sign * (0.686 + 0.151 * wind + 0.142 * land) +
          gait.slide +
          0.2 * slam;
        reach(
          4 + i * 3 + k * 6,
          s * gapX + plant * side,
          y,
          0.009 + 0.17 * gait.lift + 0.194 * lift,
          s * (0.52 + 0.25 * room),
          sign * 0.31,
          1,
        );
      }
      const arm = 16 + i * 3;
      const drop = max(slam, land, 0.457 * close, 0.24 * fall);
      reach(
        arm,
        s *
          (0.289 +
            0.079 * room +
            0.112 * readyToStrike -
            0.127 * click +
            0.059 * land -
            0.071 * slam),
        -0.178 -
          0.163 * click +
          0.109 * readyToStrike -
          0.747 * slam -
          0.116 * land,
        1.911 +
          0.21 * readyToStrike -
          0.229 * click +
          0.051 * s * press * (1 - slam) -
          1.863 * slam -
          0.983 * land * (1 - slam) -
          0.316 * close -
          0.107 * evade -
          1.764 * fall,
        s * (0.6 + 0.4 * room),
        0.029,
        0.267 * drop - 0.396 * (1 - drop),
      );
    }
    // A pale hand braces the shell from within. Fingers flex separately
    // and uncurl from the index down when the two halves are forced apart.
    const stretch = max(plea, open, 0.59 * crack);
    joint(
      22,
      0.042 * press + 0.111 * flinch - 0.12 * slam + 0.093 * plea,
      0.057 * sin(3.2 * t),
      0.041 * cos(t * 2.16),
      0,
      -0.061 -
        0.138 * open -
        0.066 * crack -
        0.081 * plea +
        0.068 * close +
        0.037 * evade -
        0.062 * slam,
      0.014 * press + 0.031 * plea,
    );
    for (let i = 0; i < 4; i++) {
      const wave = 0.5 + 0.5 * sin(t * 3.715 - i * 0.87 + 0.26 * sin(t * 1.4));
      const bend =
        (0.093 + 0.297 * wave + 0.289 * wind + 0.21 * close + 0.292 * evade) *
        (1 - stretch);
      joint(
        24 + 2 * i,
        bend * 0.39 - 0.118 * stretch,
        (1.5 - i) * (0.078 * stretch - 0.081 * bend),
        0,
      );
      joint(25 + 2 * i, bend * 0.87 - 0.12 * stretch, 0, 0);
    }
    joint(
      32,
      0.083 - 0.07 * stretch,
      0.182 * stretch - 0.134 - 0.21 * close,
      -0.28 * press * (1 - stretch),
    );
    joint(
      33,
      0.127 + 0.247 * press * (1 - stretch),
      -0.208 * (1 - stretch),
      -0.136 * press,
    );
    joint(
      23,
      0.17 * stride * sin(v) + 0.321 * slam,
      0.091 * press + 0.24 * evade,
      -0.16 * sin(t * 1.64),
    );
  }
  function deform(out) {
    for (let i = 0, v = 0; v < ptr.length - 1; i += 3, v++) {
      const x = rest[i],
        y = rest[i + 1],
        z = rest[i + 2];
      let a = 0,
        b = 0,
        c = 0;
      for (let k = ptr[v], end = ptr[v + 1]; k < end; k++) {
        const m = links[ids[k]],
          w = weights[k];
        a += (x * m[0] + y * m[4] + z * m[8] + m[12]) * w;
        b += (x * m[1] + y * m[5] + z * m[9] + m[13]) * w;
        c += (x * m[2] + y * m[6] + z * m[10] + m[14]) * w;
      }
      out[i] = a;
      out[i + 1] = b;
      out[i + 2] = c;
    }
  }
  return { pose, deform, links };
}
