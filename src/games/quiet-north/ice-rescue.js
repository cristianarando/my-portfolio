import { smoothRange as s, pulse } from "./math.js";

const { sin, cos, abs, PI } = Math;

// Metres relative to each handhold. The first sheet breaks under the
// player's weight, leaving this much of the adjoining rock exposed.
export const rockOffset = 0.37;
export function lipHeight(x, y, fragile = false) {
  const undulation =
    0.004 * cos(14 * x + 4 * y) +
    0.003 * sin(12 * y - 4 * x) +
    0.0014 * sin(x * 24 + y * 25);
  if (fragile) {
    const edge = 0.31 + 0.051 * sin(6 * y + 3 * x) + 0.012 * cos(29 * y);
    const nose = -0.127 + 0.058 * sin(12 * x) + 0.013 * sin(39 * x);
    return (
      1.512 +
      0.038 * s(-0.01, 0.48, y) +
      undulation -
      0.34 * s(edge, edge + 0.159, abs(x)) -
      0.36 * (1 - s(nose, nose + 0.095, y)) -
      0.37 * s(0.48 + 0.26 * x, 0.811, y)
    );
  }
  // A sloping outcrop polished by the ice. Both silhouettes recede
  // independently so the opening is irregular even near the shoreline.
  const front =
    -0.173 + 0.038 * sin(11 * x) + 0.019 * cos(23 * x) + 0.151 * x * x;
  const edge =
    0.407 +
    0.087 * sin(5.2 * y + 4 * x) +
    0.036 * cos(11 * y + 2 * x) +
    0.058 * s(0.09, 0.5, y);
  const back =
    1.485 -
    0.228 * x +
    0.107 * cos(8 * x + 1.4) +
    0.027 * sin(27 * x) -
    0.295 * x * x;
  const ridge =
    0.013 * cos(6 * x + 4 * y) +
    0.01 * sin(8 * x - 3 * y) +
    0.006 * sin(17 * x + 9 * y);
  return (
    1.447 +
    0.087 * s(-0.031, 0.56, y) -
    0.043 * s(0.91, 1.61, y) +
    undulation +
    ridge -
    0.393 * (1 - s(front, front + 0.136, y)) -
    0.487 * s(edge, edge + 0.189, abs(x)) -
    0.47 * s(back, back + 0.34, y)
  );
}

// The ice gives way just as the eyes clear the rim. Preserve the lift
// into the knee animation on the rock, or ease back to swimming depth.
export function riseToGrip(w, eye) {
  if (w.swim > 1.25 && w.impact && w.hole) {
    // Before reaching, the swimmer has to clear the underside of the ice.
    const distance = Math.hypot(w.impact[0] - eye.x, w.hole[1] - eye.y);
    eye.z = Math.min(eye.z, 1.237 - 0.215 * s(0.67, 1.37, distance));
  }
  const recoil = w.lipBreak?.lifted
    ? 1 - s(0.008, 0.407, w.time - w.lipBreak.at)
    : 0;
  const haul = w.grabWait ? s(0.02, 0.64, w.gestureT) : 0;
  const lift = w.grabWait ? s(0.19, 0.697, w.gestureT) : 0;
  const k = w.knee ? 1 - s(0.024, 0.593, w.knee) : 0;
  const onIce = (w.grabNum ? 0 : lift) + recoil * (1 - haul);
  const onRock = (w.grabNum ? lift : 0) + k;
  eye.z += (1.379 - eye.z) * Math.max(haul, recoil);
  eye.z += 0.424 * onIce + 0.261 * onRock;
  eye.pitch -= 0.529 * onIce + 0.353 * onRock;
}

// Each planted palm stays still while the other advances. Limit travel
// at the shoulder, keeping the fingers on the stone as the hips come up.
export function gripPose(w, right) {
  const k = w.gesture === "knee",
    t = k ? w.knee : 0,
    side = right ? 1 : -1;
  const fragile = !w.grabNum;
  const contact = k
    ? 1
    : s(right ? 0.039 : 0.168, right ? 0.474 : 0.637, w.gestureT);
  const release = s(right ? 2.913 : 3.109, right ? 3.526 : 3.735, t);
  const slip = s(0.478, 0.759, t);
  const first = right ? s(0.79, 1.18, t) : s(1.21, 1.681, t);
  const second = right ? s(1.713, 2.184, t) : s(2.253, 2.747, t);
  const airborne = sin(PI * first) + sin(PI * second);
  const strain =
    pulse(t, 0.156, 0.432, 0.601, 0.812) + pulse(t, 1.341, 1.498, 2.129, 2.571);
  const tremor = w.reduced
    ? 0
    : sin(w.time * 38.8 + side) * (0.00063 + 0.00121 * strain);
  const x =
    side * ((right ? 0.169 : 0.188) + 0.043 * first + 0.031 * second) -
    0.019 * slip +
    0.031 * side * airborne;
  const y =
    (right ? 0.139 : 0.113) -
    0.055 * slip +
    (right ? 0.48 : 0.692) * first +
    (right ? 0.519 : 0.642) * second;
  const load = contact * (1 - airborne) * (1 - release);
  const z =
    lipHeight(x, y, fragile) +
    0.036 -
    0.005 * load +
    0.083 * airborne +
    0.106 * sin(contact * PI) +
    tremor;
  const slope =
    (lipHeight(x, y + 0.078, fragile) - lipHeight(x, y - 0.029, fragile)) /
    0.107;
  const roll =
    (lipHeight(x - 0.048, y, fragile) - lipHeight(x + 0.048, y, fragile)) /
    0.096;
  return {
    x: w.hole[0] + x,
    y: w.hole[1] + y,
    z,
    strength: contact * (1 - release),
    load,
    tremor,
    airborne,
    strain,
    release,
    pitch:
      Math.atan(slope) -
      0.113 +
      0.26 * airborne +
      0.24 * (1 - contact) -
      0.216 * release,
    roll: roll + 0.025 * side + 0.133 * airborne * side,
    yaw: side * (0.09 + 0.172 * first - 0.183 * second - 0.055 * airborne),
  };
}

// Flat pads against the ice. The little finger takes the load slightly
// later and releases first. Avoid rotating the whole hand to show the palm.
export function braceFingers(limb, grip) {
  const { load, strength, airborne, strain, tremor } = grip;
  const blend = (a, b) => a + (b - a) * strength;
  limb.fingers.forEach((joints, j) => {
    const press = load * (1 - 0.044 * j);
    const flex =
      (1 - press) * (0.23 + 0.04 * j) + 0.033 * strain + 2.5 * tremor;
    const knuckle = joints[0].rotation;
    knuckle.x = blend(knuckle.x, 0.035 - flex * 0.53 + airborne * 0.146);
    knuckle.y = blend(knuckle.y, (j - 1.43) * 0.031);
    knuckle.z = blend(
      knuckle.z,
      [0.159, 0.041, -0.056, -0.199][j] * (0.78 + 0.22 * press),
    );
    joints[1].rotation.x = blend(joints[1].rotation.x, -0.071 - 0.86 * flex);
    joints[2].rotation.x = blend(
      joints[2].rotation.x,
      0.026 + 0.041 * press - 0.59 * flex,
    );
  });
  const thumb = limb.thumb[0].rotation;
  thumb.x = blend(thumb.x, -0.057 - 0.24 * (1 - load));
  thumb.y = blend(thumb.y, -0.38 + 0.13 * load);
  thumb.z = blend(thumb.z, 0.83 + 0.122 * load);
  limb.thumb[1].rotation.x = blend(
    limb.thumb[1].rotation.x,
    -0.19 + 0.13 * load,
  );
}
