import { gunPath, releaseAt } from "./exit-motion.js";
import { QN } from "./world.js";
import { NightShift } from "./hotel.js";
import { flight, stairFocus } from "./hotel-map.js";
import { Bridge04 } from "./bridge.js";
import { buildBodyMesh } from "./body-mesh.js";
import {
  clamp,
  mix,
  pulse as envelope,
  ramp as rise,
  smooth as ease,
} from "./math.js";

// One articulated first-person mesh, including both hands and carried props.
// Pattern dimensions are in millimetres, transform origins in metres. +Y is forward.
const Body04 = (() => {
  const { sin, cos, PI, sqrt, min, max, abs, atan2 } = Math;
  // Both rubber outsole and track use the same lug outline. The diagonal void in
  // the outer row of the left heel can be recognised without any colour cue.
  function tread(left, draw) {
    const rows = [
      [-83, 41],
      [-49, 46],
      [-14, 41],
      [22, 42],
      [57, 52],
      [94, 55],
      [130, 53],
      [161, 40],
    ];
    rows.forEach(([x, w], i) => {
      for (const side of [-1, 1]) {
        if (left && i === 0 && side < 0) continue;
        const b = i < 2 ? -8 : 8;
        draw([
          [x - 12, side * 5],
          [x + 9, side * 5],
          [x + 10 + b, side * (w - 8)],
          [x + 3 + b, side * w],
          [x - 12 + b, side * (w - 3)],
        ]);
      }
    });
  }
  function stamp(pen, left) {
    pen.save();
    pen.scale(0.064, 0.064);
    pen.translate(-40, 0);
    pen.fillStyle = "rgb(170,0,25)";
    tread(left, (pts) => {
      pen.beginPath();
      pts.forEach(([x, y], i) => (i ? pen.lineTo(x, -y) : pen.moveTo(x, -y)));
      pen.closePath();
      pen.fill();
    });
    pen.restore();
  }
  function create(T, scene, camera, U = {}, negative = null) {
    const {
      root,
      torso,
      rightArm,
      equipment,
      torsoStart,
      all,
      limbs,
      torch,
      bulb,
      pistol,
      slide,
      magazine,
      muzzle,
      geo,
      rest,
      uniforms,
      mesh,
      Z,
      V,
      Q,
      rot,
    } = buildBodyMesh(T, scene, U, tread, negative);
    const tip = V(),
      beam = V(),
      hands = [V(), V()],
      nailPosition = V();
    const axes = V(0, 1, 0),
      beamDir = V();
    // The thumb wraps around the bridge handline.
    const thumbFrame = (x, y, z) => {
      const axis = V(x, y, z).normalize(),
        edge = V()
          .crossVectors(axis, V(-1, 0, 0.09))
          .normalize();
      return Q().setFromRotationMatrix(
        new T.Matrix4().makeBasis(edge, axis, V().crossVectors(edge, axis)),
      );
    };
    function wrapThumb(a, b, c, d) {
      const base = thumbFrame(a, b, -1);
      return [
        base,
        base
          .clone()
          .invert()
          .multiply(thumbFrame(c, d, -1)),
      ];
    }
    const [railBase, railEnd] = wrapThumb(-0.711, -0.514, -0.417, 0.467);
    const print = negative ? negative(T, mesh, limbs, uniforms) : null;
    const railGrip = [
      [1.217, 0.471, 0.829],
      [1.313, 0.518, 0.78],
      [1.243, 0.47, 0.81],
      [1.025, 0.415, 0.927],
    ];
    const sDelta = V(),
      sAxis = V(),
      sJoint = V(),
      sX = V(),
      sY = V(),
      sZ = V(),
      sSight = V(),
      sEye = V(),
      sFlat = V(),
      sAlign = Q(),
      sView = Q(),
      sEuler = new T.Euler(0, 0, 0, "ZXY"),
      sMat = new T.Matrix4();
    const setRot = (out, x = 0, y = 0, z = 0) =>
      out.setFromEuler(sEuler.set(x, y, z, "ZXY"));
    function segment(b, a, end, length) {
      sDelta.subVectors(end, a);
      b.position.copy(a);
      b.scale.z = max(0.01, sDelta.length() / length);
      b.quaternion.setFromUnitVectors(Z, sDelta.normalize());
    }
    function solve(a, end, upper, lower, l1, l2, pole) {
      sAxis.subVectors(end, a);
      const d = max(0.001, sAxis.length());
      sAxis.normalize();
      const s = (d * d + l1 * l1 - l2 * l2) / (2 * d);
      const h = sqrt(max(0.0001, l1 * l1 - s * s));
      pole.addScaledVector(sAxis, -pole.dot(sAxis)).normalize();
      sJoint.copy(a).addScaledVector(sAxis, s).addScaledVector(pole, h);
      segment(upper, a, sJoint, l1);
      segment(lower, sJoint, end, l2);
      return sJoint;
    }
    function pose(l, curl, point = 0, lift = 0, thumbUp = 0, bend = 0) {
      l.fingers.forEach((chain, j) => {
        const squeeze = (j === 0 ? 1 - point : 1) * curl;
        const offset = [0.98, 1, 1.045, 1.08][j];
        chain[0].rotation.set(
          -1.39 * squeeze * offset + lift + 0.1 * bend,
          0.06 * (j - 1.4),
          (0.06 + 0.07 * lift) * (1.5 - j) * (1 - squeeze),
        );
        chain[1].rotation.x = -1.66 * squeeze * offset + 0.08 * bend;
        chain[2].rotation.x = -1.01 * squeeze * offset + 0.07 * bend;
      });
      l.thumb[0].rotation.set(
        mix(-0.34 - 0.56 * curl, -0.04, thumbUp),
        mix(-0.54 + curl * 0.35, 0, thumbUp),
        mix(0.76 - 0.94 * curl, 0.56, thumbUp),
        "ZXY",
      );
      l.thumb[1].rotation.x = mix(-0.13 - 0.76 * curl, 0.08, thumbUp);
    }
    // Dimensions remain tied to each prop's grip centre in local space.
    const visible = (b, state) => b.scale.setScalar(state ? 1 : 0.00001);
    let previous = null,
      heading = 0,
      lastTime = 0;
    let delayedPitch = 0,
      delayedYaw = 0,
      nearFocus = 3.16;
    // The downstairs trace includes moving doors, but treats each flight as
    // a solid wall. Use actual tread levels from the gallery and its foot.
    function focusRange(eye, d, p, h) {
      if (eye.y > 190.04 && eye.y < 211.1 && h) {
        const localX = eye.x - QN.hallX,
          localY = eye.y - QN.hallY;
        const z = eye.z - QN.hallZ;
        if (
          p.loft ||
          (abs(localX) >= flight.foot &&
            abs(localY - flight.centre) < 1.14 &&
            localX * d.x < 0)
        ) {
          return max(0.245, stairFocus(localX, localY, z, d, 3.16));
        }
        const ray = NightShift.trace(
          localX,
          localY,
          z,
          d.x,
          d.y,
          d.z,
          h.gate,
          3.16,
          h,
        );
        return max(0.245, ray.dist - (ray.kind === "gate" ? 0.167 : 0));
      }
      if (eye.x > 0 && eye.y < 5.05 && eye.y > 0) {
        let nearest = 3.16;
        for (const [gap, rate] of [
          [4 - eye.x, d.x],
          [eye.x, -d.x],
          [5 - eye.y, d.y],
          [eye.y, -d.y],
          [eye.z, -d.z],
        ]) {
          if (rate > 0.01) nearest = min(nearest, gap / rate);
        }
        if (d.x > 0.01) {
          const hit = (3.55 - eye.x) / d.x,
            y = eye.y + d.y * hit;
          if (hit > 0 && y > 2.41 && y < 3.57 && eye.z + d.z * hit < 1.85)
            nearest = min(nearest, hit);
        }
        return max(0.245, nearest);
      }
      return 3.16;
    }
    const lean = V();
    function contact(w) {
      if (w.target && w.gesture) {
        const point = V().copy(w.target);
        return point;
      }
      return null;
    }
    // Lean only the viewpoint and upper body, leaving the controller, facing
    // and pitch untouched.
    function approach(w, e) {
      if (!w || !e) return e;
      const g = w.gesture,
        t = w.gestureT || 0,
        dest = contact(w);
      const action = {
        door: [0.297, 1.35, 0.506, 0.347],
        box: [0.421, 1.1, 0.436, 0.336],
        torch: [0.301, 0.8, 0.411, 0.316],
        pickup: [0.545, 1.18, 0.492, 0.361],
        grab: [0.25, 0.72, 0.365, 0.392],
      }[g];
      lean.set(0, 0, 0);
      if (action && dest && !w.top && !(g === "grab" && w.haul)) {
        const [when, duration, m, clearance] = action;
        const amount =
          rise(t, 0, when) * (1 - rise(t, duration * 0.612, duration));
        const flat = sFlat.set(dest.x - e.x, dest.y - e.y, 0);
        const dist = flat.length();
        if (dist > m)
          lean
            .copy(flat)
            .multiplyScalar(
              (g === "pickup" ? min(0.412, dist - m) : dist - m) / dist,
            );
        if (g === "door") {
          lean.x = max(0.024 - e.x, lean.x);
          lean.y = min(4.866 - e.y, lean.y);
        }
        lean.z =
          g === "pickup"
            ? dest.z + clearance - e.z
            : min(0, dest.z + clearance - e.z);
        lean.multiplyScalar(amount);
        if (g === "pickup") {
          const a = atan2(flat.x, flat.y) - e.yaw,
            b = atan2(
              dest.z - e.z - lean.z,
              max(0.32, dist - Math.hypot(lean.x, lean.y)),
            );
          const follow = rise(t, 0.017, 0.47) * (1 - rise(t, 0.67, 1.18));
          e.yaw += atan2(sin(a), cos(a)) * follow;
          e.pitch += (b + 0.029 - e.pitch) * follow;
        }
      }
      e.x += lean.x;
      e.y += lean.y;
      e.z += lean.z;
      return e;
    }
    const discard = new T.Vector4();
    function update(w) {
      mesh.visible = !!w;
      if (!w) return;
      const fixed =
        w.reel?.view?.eye && !w.reel.view.hide && !w.reel.view.fallen
          ? w.eye()
          : null;
      const eye = fixed ? sEye.set(fixed.x, fixed.y, fixed.z) : camera.position,
        p = w.player || {},
        intro = w.intro ?? 9,
        awake = intro < 8.6;
      const time = w.time ?? intro,
        c = w.collapse ?? -1,
        top = !!w.top || c >= 0;
      const action = w.gesture || "",
        t = w.gestureT || 0,
        target = contact(w);
      const speed = p.runBlend ?? (p.running ? 1 : 0),
        pace = p.pace ?? (p.moving ? 1 : 0);
      const crouch = w.crouch || 0,
        sit = ease(p.sit || 0),
        rest = ease(w.rest || 0);
      const breath = sin(2.061 * time);
      const sight = camera.getWorldDirection(sSight);
      const yaw = fixed?.yaw ?? atan2(sight.x, sight.y),
        pitch = fixed?.pitch ?? Math.asin(max(-1, min(1, sight.z)));
      const dt = max(0, min(0.1, time - lastTime));
      const forward = top ? 0 : yaw;
      const delta = atan2(sin(forward - heading), cos(forward - heading));
      const cut =
        previous !== w ||
        time < lastTime ||
        time - lastTime > 0.24 ||
        top ||
        awake ||
        w.reach ||
        action ||
        sit > 0.001;
      // Keep a small difference between where the eyes and the shoulders
      // point. A single rapid turn never leaves the head behind the torso.
      if (cut) heading = forward;
      else
        heading =
          forward -
          max(-0.49, min(0.49, delta * Math.exp(-dt * (pace > 0.12 ? 19 : 9))));
      const settle = cut || w.reduced ? 0 : Math.exp(-dt * 12.5);
      const trailYaw = atan2(sin(delayedYaw - yaw), cos(delayedYaw - yaw));
      delayedYaw = yaw + max(-0.18, min(0.18, trailYaw * settle));
      delayedPitch =
        pitch + max(-0.16, min(0.16, (delayedPitch - pitch) * settle));
      previous = w;
      lastTime = time;
      const align = setRot(sAlign, 0, 0, -heading),
        view = setRot(sView, pitch, 0, -yaw);
      const local = (x, y, z, q = align, base = eye) =>
        V(x, y, z).applyQuaternion(q).add(base);
      const aimed = (x, y, z) => local(x, y, z, view);
      const dir = (x = 0, y = 0, z = 0, q = align) =>
        q.clone().multiply(rot(x, y, z));
      const floor = (x, y) =>
        p.loft
          ? QN.hallZ + NightShift.elevation(x - QN.hallX)
          : typeof QN !== "undefined" && QN.ground
            ? QN.ground(x, y)
            : 0;
      const floorZ = floor(eye.x, eye.y);
      const phase = p.gait ?? (p.distance || 0) * 4.65;
      const walking = pace * (1 - sit) * (top ? 0 : 1);
      const introFrame = intro < 1.8 ? intro : 1.8 + (intro - 1.8) * 0.844;
      const lean = rise(introFrame, 5.59, 6.31),
        stand = rise(introFrame, 6.06, 7.48);
      const rising = awake && stand < 0.999;
      const seated = sit > 0.02 && p.seated === "desk";
      const inBed = sit > 0.02 && p.seated === "bed";
      const leanAway =
        (awake ? 0.061 : 0.158) *
        rise(-pitch, 0.51, 1.37) *
        (1 - sit) *
        (top ? 0 : 1);
      const hip = local(
        0,
        -0.113 - 0.043 * crouch - leanAway,
        -0.714 + 0.033 * crouch,
      );
      const squat =
        rise(1.1 - eye.z + floorZ, 0, 0.38) * (awake || top || sit ? 0 : 1);
      if (squat > 0) hip.add(V(0, -0.219 * squat, 0).applyQuaternion(align));
      if (rising)
        hip.set(
          1.615 + 0.052 * lean + 0.357 * stand,
          1.01,
          0.552 + 0.408 * stand,
        );
      if (seated) hip.lerp(V(3.018, 0.877, 0.53), sit);
      if (inBed) hip.lerp(V(1.16, 1.07, 0.59), sit);
      if (action === "knee") hip.z = max(floorZ + 0.355, hip.z);
      else if (!w.swim && !w.fall && !top && !awake && !sit)
        hip.z = max(floorZ + 0.378, hip.z);
      const fallen = w.reel?.view?.fallen || 0;
      if (fallen) hip.lerp(local(0, 0.281, floorZ + 0.135 - eye.z), fallen);
      const relax =
        (awake || top || sit || action || w.reach ? 0 : 1) *
        max(0, 1 - walking);
      const shoulder = local(
        -0.009 * relax,
        -0.065 - leanAway * 0.73,
        -0.24 + relax * (0.005 * breath - 0.001),
      );
      const torsoEnd = local(
        -0.003 * relax,
        -0.079 - leanAway + relax * (0.008 + 0.003 * breath),
        -0.144 + relax * 0.005 * breath,
      );
      segment(torso, hip, torsoEnd, 0.668);
      torso.quaternion.multiply(align);
      const reveal = rise(introFrame, 2.95, 3.68);
      torso.scale.x = torso.scale.y =
        (inBed ? 1 - sit : reveal) * (1 - 0.993 * rise(fallen, 0, 0.554));
      if (reveal < 0.95) torso.scale.setScalar(0.00001);
      const occupied =
        top ||
        ["swim", "grab", "knee"].includes(action) ||
        (action === "plunge" && w.swim > 0.317) ||
        w.reach;
      const stow = max(w.stowed(), rise(p.y || 0, 401.4, 404.88));
      const torchOut = w.torchOwned && !occupied && stow < 1;
      const station = w.hall,
        theft = w.reel?.theft,
        onConsole = !theft && station?.crushed && p.y < 225,
        armed =
          action === "pickup" ||
          (theft
            ? theft.t < releaseAt
            : !station?.disarmed && (station?.raise || 0) > 0);
      const travelling =
        p.y > 14 && !action && !w.swim && !w.fall && !w.reach && !top && !sit;
      const legsBelowFrame = travelling && pitch > -0.39 && fallen < 0.018;
      const loadTime = armed ? station.reload || 0 : 0;
      const regrip = envelope(loadTime, 0.385, 0.542, 1.083, 1.247);
      const carry = torchOut || action === "torch";
      const useLeft = !carry || regrip > 0.001;
      const useRight =
        !!theft ||
        armed ||
        !carry ||
        (!!action && action !== "torch") ||
        w.reel?.id === "threshold";
      const start = useLeft ? 0 : useRight ? rightArm : equipment;
      geo.setDrawRange(start, (legsBelowFrame ? torsoStart : all) - start);
      const halfHeight = 1 / camera.projectionMatrix.elements[5];
      visible(
        pistol,
        armed ||
          onConsole ||
          (theft && theft.t >= releaseAt) ||
          (!!station && !station.picked && p.y > 180 && p.y < 215),
      );
      const getGun = action === "pickup" ? rise(t, 0.572, 1.117) : 1;
      const closing =
        action === "pickup"
          ? rise(t, 0.398, 0.577)
          : theft
            ? 1 - theft.open
            : armed
              ? rise(station.raise, 0.01, 0.38)
              : 0;
      uniforms.carried.value = +!!torchOut;
      if (station && (!station.picked || action === "pickup")) {
        pistol.position.set(QN.hallX + 1.301, 194.513, QN.hallZ + 1.102);
        pistol.quaternion.copy(rot(0, -PI / 2, 1.491));
      }
      slide.position.y = 0;
      magazine.position.z = 0;
      visible(torch, torchOut);
      visible(bulb, torchOut && w.light);
      beamDir.set(0, 0, 0);
      uniforms.soak.value = w.wet ? 1 : 0;
      uniforms.northLight.value =
        min(1, (station?.gate || 0) * 1.82) *
        (theft ? 0.48 : 1) *
        envelope(p.y, 206.3, 208.31, 210.41, 211.68);
      if (target && w.light && (action === "brace" || action === "turnKey"))
        uniforms.contactPt.value.copy(target);
      else uniforms.contactPt.value.set(0, 0, -33);
      uniforms.indoors.value = eye.x > 0 && eye.y < 5.1 ? 1 : 0;
      const press = rise(c, 8.4, 9.97) * (1 - rise(c, 9.98, 10.24));
      const detach = rise(c, 10.15, 10.58);
      const sling = envelope(loadTime, 0.044, 0.311, 1.22, 1.469);
      if (armed) {
        const h = station.raise,
          aim = station.ads || 0,
          reload = station.reload || 0;
        const shot = station.kick || 0,
          back = 1 - shot;
        const kick = sin(PI * back ** 0.39) * shot * (w.reduced ? 0.27 : 1);
        const change = envelope(reload, 0, 0.33, 1.09, 1.49),
          lock = envelope(reload, 1.09, 1.24, 1.25, 1.4);
        const tremor =
          (w.reduced
            ? 0
            : 0.0009 * sin(3.7 * time) + 0.003 * pace * sin(phase)) *
          (1 - 0.96 * aim);
        const drift = 1 - aim,
          run = speed * drift;
        const low = (station.lowReady || 0) * drift * (1 - shot) * (1 - change);
        const handPos = aimed(
          0.131 * drift + tremor + 0.009 * change + 0.026 * run + 0.032 * low,
          0.447 +
            0.079 * h -
            0.046 * kick -
            0.073 * change -
            0.077 * run -
            0.105 * low,
          -0.175 +
            0.089 * aim -
            0.45 * (1 - ease(h)) +
            0.021 * kick +
            0.003 * breath * drift +
            tremor +
            0.078 * change -
            0.064 * run +
            0.007 * lock -
            0.101 * low,
        );
        const q = view
          .clone()
          .multiply(
            rot(
              0.094 * drift +
                0.271 * kick -
                0.46 * (1 - h) +
                0.17 * change -
                0.41 * run -
                0.369 * low,
              -0.082 * drift + 0.746 * change + 0.08 * kick - 0.161 * low,
              0.19 * drift + 0.21 * run + 0.232 * change + 0.077 * low,
            ),
          );
        pistol.position.lerp(handPos, getGun);
        pistol.quaternion.slerp(q, getGun);
        // Both grips use the moving slide as their reference. As soon as the
        // player's fingers open, the gun leaves the camera's coordinate space.
        if (theft) {
          const { t: age, strain, wrench, away } = theft;
          const twitch = w.reduced ? 0 : strain * sin(42 * age);
          const show = rise(age, 4.57, 5.15);
          pistol.position.lerp(
            aimed(
              0.094 + 0.052 * strain + 0.085 * wrench + 0.004 * twitch,
              0.477 - 0.081 * strain + 0.069 * wrench,
              -0.139 + 0.056 * strain + 0.023 * wrench + 0.004 * twitch,
            ),
            show,
          );
          pistol.quaternion.slerp(
            view
              .clone()
              .multiply(
                rot(
                  0.061 + 0.132 * strain - 0.179 * wrench,
                  -0.049 - 0.047 * twitch - 0.302 * strain,
                  0.158 + 0.622 * strain + 0.384 * wrench,
                ),
              ),
            show,
          );
          // Separate the two grips and accelerate through the throwing arc.
          pistol.position.lerp(
            V(QN.hallX - 0.714, 208.82, QN.hallZ + 1.54),
            away,
          );
          pistol.position.x += 0.076 * sin(PI * away);
          pistol.position.y += 0.055 * sin(PI * away);
          pistol.position.z -= 0.104 * sin(PI * away);
          pistol.quaternion.slerp(rot(0.194, -0.641, 2.589), away);
        }
        if (action === "pickup") pistol.position.z += 0.163 * sin(PI * getGun);
        slide.position.y =
          -0.038 *
          max(
            envelope(back, 0, 0.113, 0.18, 0.46),
            lock,
            (theft ? theft.empty : station.mag === 0) && !reload ? 0.99 : 0,
          );
        // Empty magazine clears the well before it falls below the frame.
        // Seat the replacement just below frame on the sound.
        const leave = rise(reload, 0.178, 0.469),
          seat = rise(reload, 0.52, 0.919);
        magazine.position.z = -0.319 * (leave - seat);
        magazine.position.x =
          -0.034 * envelope(reload, 0.531, 0.641, 0.658, 0.755);
        magazine.position.y = 0.19 * magazine.position.z;
        muzzle.copy(local(0, 0.163, 0.067, pistol.quaternion, pistol.position));
        if (theft && w.light) {
          const bounce = envelope(theft.t, 4.81, 5.223, 6.39, 6.841);
          uniforms.contactPt.value.copy(
            local(
              -0.026,
              0.064,
              0.309 - 0.218 * bounce,
              pistol.quaternion,
              pistol.position,
            ),
          );
        }
      }
      // The grip pivots about the weapon's centre of mass in flight. Land on
      // the slide, bounce once, then leave it where it came to rest.
      if (onConsole || (theft && theft.t >= releaseAt)) {
        const { x, y, z, tilt, bank, spin } = gunPath(theft?.t ?? 8);
        const pivot = V(0, 0.033, 0.036);
        pistol.quaternion.copy(rot(tilt, bank, spin));
        pistol.position.set(x, y, z);
        const axis = V(0, 1, 0).applyQuaternion(pistol.quaternion).normalize();
        discard.set(pistol.position.x, pistol.position.y, axis.x, axis.y);
        pistol.position.sub(pivot.applyQuaternion(pistol.quaternion));
      }
      for (const [k, l] of limbs.entries()) {
        const s = l.side,
          right = s > 0;
        const phaseShift = phase + (right ? PI : 0);
        const lift = walking * max(0, sin(phaseShift));
        const hipSocket = local(s * 0.094, 0, 0, align, hip);
        const foot = local(
          s * 0.102,
          0.048 + walking * cos(phaseShift) * (0.31 + 0.136 * speed),
          0,
        );
        foot.z = floor(foot.x, foot.y) + 0.101 + lift * (0.082 + 0.096 * speed);
        const angle = 0.09 * s;
        let footQ = dir(-lift * 0.3, 0, -angle);
        if (Math.hypot(p.vx || 0, p.vy || 0) > 0.05 && walking > 0.05) {
          const travel = V(p.vx || 0, p.vy || 0, 0).normalize();
          foot
            .copy(local(s * 0.102, 0.023, 0))
            .addScaledVector(
              travel,
              cos(phaseShift) * (0.31 + 0.14 * speed) * walking,
            );
          foot.z =
            floor(foot.x, foot.y) + 0.101 + lift * (0.084 + 0.12 * speed);
        }
        // Synchronise stance to the same controller event that commits a
        // footprint. A planted sole stays in world space until toe-off.
        const last = p.contacts?.at(-1);
        if (
          last &&
          Number.isFinite(p.nextStep) &&
          walking > 0.001 &&
          !top &&
          !awake
        ) {
          const stride = 0.646 + 0.39 * speed;
          const q = clamp(1 - (p.nextStep - p.distance) / stride);
          const planted = (last.left ? -1 : 1) === s;
          const cycle = planted ? q : q + 1;
          const u = clamp((cycle - 0.48) / 1.52);
          const sweep = sin(u * PI);
          const along = (ease(u) * 2 - cycle) * stride;
          const travel = V(p.vx || 0, p.vy || 0, 0);
          if (travel.length() < 0.05) travel.copy(axes).applyQuaternion(align);
          travel.normalize();
          const next = local(0.101 * s, -0.04, 0).addScaledVector(
            travel,
            along,
          );
          if (planted) {
            const fixed = V(
              last.x - 0.04 * cos(last.angle),
              last.y - 0.04 * sin(last.angle),
              0,
            );
            next.lerp(fixed, 1 - rise(cycle, 0.48, 0.839));
          }
          next.z =
            floor(next.x, next.y) +
            0.101 +
            sweep * sweep * (0.093 + 0.132 * speed);
          foot.lerp(next, walking);
          footQ.slerp(
            dir(-0.35 * sweep * cos(PI * u), 0, -angle * sweep),
            walking,
          );
        }
        if (top) {
          foot.copy(
            local(
              s * (0.143 + 0.024 * rest),
              mix(s * 0.087, 0.368, rest),
              -1.519 + 0.411 * rest,
            ),
          );
          footQ = dir(-0.4 * detach, 0, -angle);
        }
        if (awake) {
          const step = rise(
            introFrame,
            3.69 + (right ? 0.3 : 0),
            4.82 + (right ? 0.3 : 0),
          );
          const a = V(
            2.104 + s * 0.031 + 0.134 * (1 - step),
            1.012 - s * 0.105,
            0.101 + 0.161 * (1 - step),
          );
          a.lerp(foot, rise(introFrame, 6.65, 7.51));
          foot.copy(a);
          footQ = rot(-0.198 * (1 - step), 0, -PI / 2 - s * 0.052).slerp(
            footQ,
            rise(introFrame, 6.49, 7.46),
          );
        }
        if (seated) foot.lerp(V(3.018 + s * 0.129, 1.36, 0.101), sit);
        if (inBed) foot.lerp(V(1.16 + s * 0.112, 1.957, 0.703), sit);
        if (action === "brace") {
          if (right)
            foot.lerp(
              V(
                -0.804,
                p.y + 0.169,
                QN.ground(p.x, p.y) + 0.077 - 0.64 * w.bridge.snatch,
              ),
              envelope(t, 2.164, 2.93, 4.64, 5.816),
            );
          else
            foot.lerp(
              V(-1.182, 100.575, QN.ground(p.x, p.y) + 0.038),
              envelope(t, 2.227, 2.75, 4.169, 5.748),
            );
        }
        if (action === "cable") {
          const f = ((p.y - 100.19) * Math.PI) / 0.284 + (right ? 0 : Math.PI);
          const advance = 0.154 * Math.cos(f);
          const step = V(
            -0.562 + s * 0.058,
            p.y + advance,
            QN.ground(p.x, p.y) + 0.002 + 0.077 * Math.max(0, Math.sin(f)),
          );
          foot.lerp(step, rise(t, 0, 0.633));
        }
        if (action === "knee") {
          const tuck = rise(t, right ? 2.081 : 2.424, right ? 2.94 : 3.361);
          const base = V(foot.x, p.y - 0.783 - 0.186 * s, eye.z - 0.789);
          base.lerp(
            local(
              0.142 * s,
              -0.32 + 0.386 * (right ? 1 : 0),
              floorZ + 0.09 - eye.z,
            ),
            tuck,
          );
          foot.lerp(base, 1 - rise(t, 3.016, 3.768));
        }
        if (action === "swim" || w.swim || action === "grab")
          foot.copy(local(s * 0.14, -0.792, -0.63 + 0.17 * sin(6 * time + s)));
        if (fallen) {
          const slide = fallen * (1 - rise(t, 12.39, 13.23));
          const slip =
            envelope(t, 9.116, 9.401, 9.623, 10.456) +
            0.473 * envelope(t, 10.738, 10.922, 11.234, 12.494);
          const boot = local(
            s * (0.396 + 0.047 * slip),
            1.089 + 0.037 * s - (right ? 0.086 : 0.047) * slip,
            floorZ + 0.103 + (right ? 0.098 : 0.029) * slip - eye.z,
          );
          foot.lerp(boot, slide);
          footQ.slerp(
            dir(1.113 - 0.292 * slip, (0.149 + 0.26 * slip) * s, -0.31 * s),
            slide,
          );
        }
        l.shoe.position.copy(foot);
        l.shoe.quaternion.copy(footQ);
        const kneePole = V((0.12 + 1.14 * squat) * s, 1, 0).applyQuaternion(
          awake ? rot(0, 0, -PI / 2) : align,
        );
        if (fallen)
          kneePole.lerp(
            V(1.21 * s, 0.23, 0.681).applyQuaternion(align),
            fallen,
          );
        const knee = solve(
          hipSocket,
          foot,
          l.thigh,
          l.calf,
          0.424,
          0.436,
          kneePole,
        );
        if (action === "knee" && !right) {
          knee.lerp(
            local(-0.126, 0.093, 0.086 + floorZ - eye.z),
            envelope(t, 1.75, 2.24, 2.97, 3.682),
          );
          segment(l.thigh, hipSocket, knee, 0.424);
          segment(l.calf, knee, foot, 0.436);
        }
        const legs = reveal * (inBed ? 1 - sit : 1);
        l.shoe.scale.setScalar(legs);
        l.thigh.scale.x =
          l.thigh.scale.y =
          l.calf.scale.x =
          l.calf.scale.y =
            legs;
        // Default relaxed posture. Hands swing in opposition to the legs.
        let center = local(
          s * 0.252 - relax * (0.038 * s + 0.006 + 0.008 * sin(time * 0.86)),
          0.073 -
            0.225 * cos(phaseShift) * walking +
            0.086 * speed +
            relax * (0.032 * s + 0.008 * breath - 0.081),
          -0.836 +
            0.21 * speed +
            0.18 * crouch +
            relax * (-0.014 + 0.018 * s + 0.0055 * breath),
        );
        let orient = dir(
          -1.29 + 0.31 * speed - 0.18 * walking * cos(phaseShift),
          s * (1.13 - 0.13 * relax),
          0.08 * s,
        );
        let curl =
          0.211 +
          0.026 * sin(time * 1.67 + s) +
          speed * 0.19 +
          relax * (0.075 - 0.027 * s);
        let point = 0,
          thumb = 0,
          fingersUp = 0,
          railHold = 0;
        const blend = (dest, q, grip, a) => {
          center.lerp(dest, a);
          orient.slerp(q, a);
          curl = mix(curl, grip, a);
        };
        if (sit && seated)
          blend(
            knee.clone().add(V(0, -0.12, 0.088)),
            dir(-0.15, 0.1 * s),
            0.074,
            sit,
          );
        if (rest)
          blend(
            knee.clone().add(V(0.009 * s, -0.073, 0.107)),
            dir(-0.22, 0.4 * s, 0.165 * s),
            0.25,
            rest,
          );
        if (awake) {
          const plant = envelope(intro, 4.06, 4.58, 6.38, 7.3),
            cup = envelope(intro, 4.75, 5.64, 6.24, 7.05);
          const cold = w.reduced
            ? 0
            : sin(intro * 27.1) * envelope(intro, 4.46, 4.72, 5.14, 5.57);
          const palm = right
            ? V(1.687, 0.758, 0.606)
            : knee
                .clone()
                .add(
                  V(
                    -0.15 + 0.056 * plant - 0.014 * cup,
                    0.014 + 0.008 * cup + 0.0016 * cold,
                    0.159 - 0.052 * plant + 0.007 * cup + 0.0019 * cold,
                  ),
                );
          const weight = envelope(introFrame, 2.61, 3.95, 5.92, 7.37);
          const tense = envelope(introFrame, 4.61, 5.53, 5.81, 6.48);
          palm.x -= 0.013 * tense;
          palm.z -= 0.006 * tense;
          palm.y += s * 0.01 * tense;
          blend(
            palm,
            rot(
              -0.028 - 0.053 * tense + 0.098 * (1 - plant),
              s * (0.081 + 0.119 * cup) + 0.014 * cold,
              -1.378 + s * 0.115 * tense,
            ),
            0.101 + 0.086 * tense,
            weight,
          );
          fingersUp = 0.109 * weight * (1 - tense);
          thumb = 0.19 * weight;
        }
        if (!right && torchOut) {
          // Only the bezel and the upper tube enter the shot, always from
          // the bottom left. World contacts steer the light, never the prop.
          const natural = w.reduced ? 0 : 1 - stow;
          const stride = walking * natural;
          const step = stride * (0.0021 + 0.0018 * speed) * sin(phase - 0.52);
          const bounce =
            stride * (0.0013 + 0.0018 * speed) * sin(phase * 2 - 0.72);
          const tilt = (delayedPitch - pitch) * natural,
            turn = (delayedYaw - yaw) * natural;
          const tuck = armed ? station.ads || 0 : 0;
          const draw = action === "torch" ? 1 - rise(t, 0.44, 0.804) : 0;
          const dip =
            action === "brace"
              ? envelope(t, 2.44, 2.89, 4.88, 5.75)
              : w.reel?.id === "threshold"
                ? envelope(w.reel.t, 0.6, 1.35, 1.69, 2.38)
                : 0;
          const tube = aimed(
            -0.177 - 0.013 * tuck - 0.013 * draw + step + 0.012 * turn,
            0.249 + 0.42 * bounce,
            -0.235 * halfHeight -
              0.044 * tuck -
              0.064 * sling -
              0.116 * dip -
              0.147 * draw -
              0.43 * stow +
              0.00094 * breath * natural +
              bounce -
              0.011 * speed * natural +
              0.012 * tilt,
          );
          const q = view
            .clone()
            .multiply(
              rot(
                0.068 -
                  0.35 * stow -
                  0.14 * draw +
                  0.058 * tilt +
                  0.003 * stride * sin(phase * 2 - 0.49),
                -0.035 * turn,
                -0.09 - 0.068 * turn + 0.56 * step,
              ),
            );
          torch.position.copy(tube);
          torch.quaternion.copy(q);
          beam.copy(local(0, 0.126, 0, q, tube));
          beamDir.copy(axes).applyQuaternion(q);
          const live = w.reel ? 1 - rise(w.reel.t, -0.36, 0) : 1;
          const focus =
            live && !action ? focusRange(eye, sight, p, station) : 3.16;
          nearFocus = cut
            ? focus
            : mix(nearFocus, focus, 1 - Math.exp(-dt * 19));
          const convergence =
            live * (1 - rise(nearFocus, 1.06, 3.15)) * (1 - stow);
          if (p.loft && !action && !w.reel) {
            // Keep the bezel and projected cone coaxial when looking down
            // a flight. Avoid abrupt wrist turns when brushing a side wall.
            const aim = aimed(0, max(0.86, nearFocus), 0).sub(tube).normalize();
            q.premultiply(Q().setFromUnitVectors(beamDir, aim));
            torch.quaternion.copy(q);
            beam.copy(local(0, 0.126, 0, q, tube));
            beamDir.copy(aim);
          } else if (convergence > 0.001 && !action) {
            const depth = beam.clone().sub(eye).dot(sight);
            const behind = max(0, depth + 0.112 - min(focus, nearFocus));
            if (behind > 0) beam.addScaledVector(sight, -behind);
            beamDir
              .lerp(
                aimed(0.002, 0.008 + nearFocus, -0.003)
                  .sub(beam)
                  .normalize(),
                convergence,
              )
              .normalize();
          }
          // Follow explicit subjects in the insert shots. The barrel never
          // crosses the horizon to follow a lock beside the camera.
          const direct = (subject, a) => {
            if (a > 0)
              beamDir.lerp(subject.sub(beam).normalize(), a).normalize();
          };
          if (target && action === "brace")
            direct(
              target.clone().add(V(-0.018, 0.041, 0.046)),
              envelope(t, 2.44, 3.18, 4.73, 5.828),
            );
          if (w.reel?.id === "threshold") {
            const age = w.reel.t;
            direct(
              V(0.118, 4.882, 1.417 - 0.109 * rise(age, 1.465, 1.85)),
              envelope(age, 0.32, 1.078, 1.961, 2.679),
            );
          }
          if (w.reel?.id === "unlock") {
            direct(
              V(QN.hallX - 2.743, 207.57, QN.hallZ + 0.867),
              envelope(w.reel.t, 6.962, 7.377, 7.966, 8.344),
            );
            const side = rise(t, 0.899, 1.438) + rise(t, 1.932, 2.459) - 1;
            direct(
              V(-1.2 + 0.224 * side, 210.429, 4.558),
              envelope(w.reel.t, 0.008, 0.334, 3.286, 4.177),
            );
          }
        }
        if (!(right ? useRight : useLeft)) {
          l.hand.scale.setScalar(0);
          continue;
        }
        if (right && armed) {
          const taking = action === "pickup",
            a = taking ? rise(t, 0.135, 0.52) : theft ? 1 : closing;
          const draw = local(
            0.022,
            -0.009,
            -0.004,
            pistol.quaternion,
            pistol.position,
          );
          if (taking) {
            // Approach from above the tray, not through the front of the desk.
            center.z += 0.321 * envelope(t, 0.087, 0.28, 0.303, 0.513);
            draw.z +=
              0.154 * envelope(t, 0.146, 0.308, 0.362, 0.511) +
              0.007 * (1 - getGun);
          }
          blend(
            draw,
            pistol.quaternion.clone().multiply(rot(0, PI / 2)),
            0.19 + 0.65 * closing,
            a,
          );
        }
        if (right && theft?.open) {
          const { open, lower, away, lift } = theft;
          // The elbow follows the pull for a few frames. Flex the empty
          // fingers once, under the eyes, before lowering the arm.
          const recoil = envelope(theft.t, 6.39, 6.617, 6.71, 7.18);
          const check = rise(theft.t, 7.53, 8.52);
          blend(
            aimed(
              0.154 + 0.066 * recoil - 0.08 * lift + 0.094 * lower,
              0.575 - 0.031 * lift - 0.159 * check - 0.165 * lower,
              -0.082 -
                0.036 * recoil +
                0.011 * check -
                0.503 * lower -
                0.25 * envelope(theft.t, 6.82, 7.17, 7.97, 8.52),
            ),
            view
              .clone()
              .multiply(
                rot(
                  0.292 + 0.337 * check - 0.665 * lower,
                  1.11 + 0.433 * recoil + 1.42 * check,
                  0.426 + 0.277 * check,
                ),
              ),
            0.061 + 0.169 * check + 0.117 * lower,
            open,
          );
          fingersUp = 0.149 * open * (1 - check);
          thumb = 0.57 * open * (1 - lower);
        }
        if (!right && regrip > 0.001) {
          const tilt = pistol.quaternion;
          const off = magazine.position;
          const palm = local(
            off.x - 0.036,
            off.y - 0.003,
            off.z - 0.045,
            tilt,
            pistol.position,
          );
          palm.add(
            V(-0.084, 0, -0.32)
              .applyQuaternion(view)
              .multiplyScalar(rise(station.reload, 0.964, 1.163)),
          );
          blend(
            palm,
            tilt.clone().multiply(rot(-0.29, -PI / 2, 0.14)),
            0.76,
            regrip,
          );
        }
        if (w.reach?.edges) {
          const a = w.reach.t - (right ? 0.38 : 2.02);
          const grip = envelope(a, -0.31, 0, 1.4, 1.74);
          const seam = w.reach.edges[right ? 0 : 1].clone();
          seam.x += s * (0.019 - 0.018 * rise(a, 0, 1.46));
          seam.y -= 0.026;
          seam.z += 0.024 * sin(PI * rise(a, 0, 1.46));
          blend(
            seam,
            rot(1.36, s * 0.21, s * 0.37),
            0.69 * grip,
            envelope(a, -0.71, 0, 1.452, 1.982),
          );
        }
        if (right && target && action === "receiver") {
          const k = w.line.grab,
            grip = envelope(t, 0.362, 0.549, 4.569, 4.849),
            ear = envelope(t, 0.65, 1.39, 3.475, 4.64);
          const palm = target.clone();
          palm.z += 0.047 * (1 - ear);
          palm.x += 0.026 * (1 - grip);
          blend(
            palm,
            dir(
              0.031 + 0.457 * ear,
              -0.126 - 0.941 * ear,
              -0.231 + 0.626 * ear,
            ),
            0.101 + 0.749 * grip,
            k,
          );
          thumb = grip * 0.412;
        }
        if (right && target && action === "turnKey") {
          const u = t - Math.min(2, Math.floor((t + 0.006) / 1.02)) * 1.02;
          const grip = envelope(t, 0.058, 0.368, 2.973, 3.39),
            close = envelope(u, 0.17, 0.396, 0.832, 1.007);
          const turn = station.twist || 0;
          const wrist = target
            .clone()
            .add(
              V(
                0.027 - 0.027 * turn,
                -0.046 - 0.053 * (1 - close),
                0.004 + 0.012 * turn - 0.176 * (1 - close),
              ),
            );
          blend(
            wrist,
            dir(
              0.018 + 0.096 * turn,
              0.34 + 1.286 * turn,
              0.197 - 0.068 * turn,
            ),
            0.329 + 0.49 * close,
            grip,
          );
          thumb = 0.34 * close;
        }
        if (right && target && action === "breaker") {
          const g = envelope(t, 0.145, 0.529, 1.047, 1.465),
            curl = envelope(t, 0.426, 0.585, 0.915, 1.198);
          const wrist = target.clone();
          wrist.x -= 0.099 - 0.069 * curl;
          wrist.z += 0.152 - 0.096 * curl;
          wrist.y += 0.023;
          const roll = rise(t, 0.541, 0.905);
          blend(
            wrist,
            dir(
              -0.084 - 0.073 * roll,
              0.123 - 0.09 * roll,
              0.126 - 0.08 * roll,
            ),
            0.088 + 0.759 * curl,
            g,
          );
          thumb = 0.359 * curl;
        }
        if (right && target && (action === "brace" || action === "cable")) {
          const reflex = action === "brace";
          const reach = reflex
            ? envelope(t, 2.409, 2.812, 4.984, 5.854)
            : rise(t, 0.002, 0.357);
          const close = reflex
            ? envelope(t, 2.743, 2.998, 4.932, 5.431)
            : rise(t, 0.225, 0.401);
          railHold = reach * close;
          const slope =
            typeof Bridge04 === "undefined"
              ? 0
              : atan2(
                  Bridge04.railHeight(target.y + 0.035) -
                    Bridge04.railHeight(target.y - 0.035),
                  0.07,
                );
          const around = rot(slope)
            .multiply(rot(0, 0, -PI / 2))
            .multiply(
              rot(
                0.265 +
                  0.116 * close +
                  0.156 * (reflex ? w.bridge?.snatch || 0 : 0),
              ),
            );
          const grip = local(0, -0.0066, 0.043, around, target);
          grip.z += 0.104 * (1 - close);
          if (reflex) {
            grip.y -= 0.104 * (1 - close);
            grip.z -= 0.203 * envelope(t, 2.395, 2.535, 2.581, 2.721);
          }
          // Palm across the line, fingertips curling around the far edge.
          blend(grip, around, 0.096 + 0.804 * close, reach);
          thumb = close * 0.321;
          fingersUp = (1 - close) * reach * 0.252;
        }
        if (right && target && action === "door") {
          const touch = rise(t, 0, 0.38) * (1 - rise(t, 0.999, 1.35));
          const destination = target
            .clone()
            .add(local(0, -0.026, 0.033, align, V()));
          if (w.reel) {
            const seat = rise(t, 0.235, 0.414) * (1 - rise(t, 0.854, 1.136));
            const roll = rise(t, 0.36, 0.59) * (1 - rise(t, 0.84, 1.09));
            destination.x += 0.034 - 0.032 * seat;
            destination.y -= 0.023 * roll;
            center.z += 0.052 * envelope(t, 0, 0.16, 0.29, 0.51);
            destination.z += 0.058 * (1 - seat) + 0.004 * seat;
            blend(
              destination,
              dir(
                -0.34 + 0.24 * seat,
                0.169 + 0.222 * roll,
                0.159 + 0.112 * roll,
              ),
              0.132 + 0.614 * seat,
              touch,
            );
            thumb = 0.27 * seat;
          } else blend(destination, dir(0.02, 0.41, -0.14), 0.781, touch);
        }
        if (right && w.reel?.id === "threshold") {
          const age = w.reel.t,
            k = envelope(age, 1.176, 1.521, 1.677, 2.398);
          const retract = rise(age, 1.393, 1.895);
          blend(
            aimed(
              0.138 + 0.073 * retract,
              0.314 - 0.063 * retract,
              -0.071 - 0.067 * retract,
            ),
            view.clone().multiply(rot(0.713 - 0.44 * retract, 1.89, -0.194)),
            0.113 + 0.074 * retract,
            k,
          );
          fingersUp = 0.262 * k;
        }
        if (right && action === "point") {
          const a = envelope(t, 0, 0.34, 0.71, 1.1);
          const toward = target
            ? target.clone().sub(shoulder).normalize()
            : sight.clone();
          const q = Q().setFromUnitVectors(axes, toward);
          blend(
            local(0.125, 0, -0.076, align, shoulder).addScaledVector(
              toward,
              0.607,
            ),
            q,
            0.74,
            a,
          );
          point = a;
        }
        if (right && action === "knock") {
          const strike = envelope(t, 0, 0.2, 0.218, 0.45);
          const ice = target?.clone() || local(0.098, 0.47, 0);
          ice.z = target ? target.z : floor(ice.x, ice.y);
          blend(
            ice.add(V(0, 0, 0.046 + (1 - strike) * 0.195)),
            dir(-0.41, 0.26),
            0.97,
            envelope(t, 0, 0.155, 0.266, 0.45),
          );
        }
        if (action === "plunge") {
          const e = rise(t, right ? 0.044 : 0.257, right ? 0.297 : 0.479);
          const punch = envelope(t, 0.107, 0.313, 0.526, 0.969);
          const palm = aimed(
            s * (0.287 + 0.063 * punch),
            0.388 + 0.074 * punch,
            -0.098 + 0.145 * punch,
          );
          blend(
            palm,
            view
              .clone()
              .multiply(rot(-0.136 + 0.251 * e, 0.13 * s, -0.184 * s)),
            0.074,
            e,
          );
          fingersUp = 0.24 * punch;
          thumb = 0.191 * e;
        }
        if (action === "swim") {
          const cycle = time * 3.88 + s * PI * 0.42;
          blend(
            aimed(
              s * (0.292 + 0.108 * sin(cycle)),
              0.428 + 0.202 * cos(cycle),
              -0.095 + 0.109 * sin(cycle),
            ),
            view.clone().multiply(rot(0.24 * sin(cycle), s * 0.42, -s * 0.49)),
            0.04,
            1,
          );
        }
        if (action === "grab" || action === "knee") {
          if (w.hole && w.haul) {
            const [x, y] = w.hole,
              k = action === "knee",
              u = k ? t : 0;
            const contact = k
              ? 1
              : rise(t, right ? 0.017 : 0.157, right ? 0.403 : 0.631);
            const a = rise(u, right ? 0.672 : 1.042, right ? 1.191 : 1.739);
            const b = rise(u, right ? 1.703 : 2.011, right ? 2.364 : 2.624);
            const off = right ? 0.167 : -0.203;
            const slip = envelope(u, 0.497, 0.856, 0.918, 1.22);
            const z =
              1.421 +
              0.094 * rise(u, 0, 0.427) -
              0.046 * slip +
              0.064 * a -
              0.098 * b;
            const dest = V(
              x + off + 0.051 * s * a - 0.029 * slip,
              y +
                0.069 +
                0.084 * rise(u, 0.153, 0.633) -
                0.129 * slip +
                0.473 * a +
                0.666 * b,
              z + 0.095 * sin(PI * a) + 0.11 * sin(PI * b),
            );
            if (!k) dest.z += 0.089 * sin(PI * contact);
            const ext = k
              ? 1 - rise(u, right ? 2.273 : 2.826, right ? 3.087 : 3.466)
              : contact;
            const load = rise(k ? 1 : t, 0.337, 0.64) * (1 - 0.729 * slip);
            if (!k)
              blend(
                aimed(s * 0.297, 0.252, -0.14),
                view.clone().multiply(rot(0.31, 0.28 * s, -0.24 * s)),
                0.079,
                1,
              );
            blend(
              dest,
              rot(0.093 - 0.271 * load + 0.19 * slip, 0.119 * s, -s * 0.233),
              0.064 + 0.245 * load,
              ext,
            );
            thumb = 0.229 * load;
            fingersUp = 0.194 * (1 - load) * ext;
            if (k && right) {
              const check = envelope(t, 2.593, 3.098, 3.411, 4.04);
              const shiver = w.reduced ? 0 : 0.014 * sin(41 * u);
              blend(
                aimed(0.103 + shiver * 0.436, 0.419, -0.061 + shiver * 0.432),
                view.clone().multiply(rot(0.48, -2.61 + shiver, -0.39)),
                0.259 + shiver * 3.4,
                check,
              );
              thumb += 0.161 * check;
            }
          } else {
            const dest = target?.clone() || local(0.0, 0.463, floorZ - eye.z);
            dest.add(V(s * 0.165, 0.027, 0.031));
            blend(
              dest,
              dir(-0.089, s * 0.056, -0.17 * s),
              0.162,
              action === "knee" ? 1 - rise(t, 0.863, 1.35) : rise(t, 0, 0.27),
            );
          }
        }
        if (top) {
          // Lose balance as the ridge shears away. Both hands reach for air.
          const brace = rise(c, 7.76 + (right ? 0.19 : 0), 9.25);
          const recoil = rise(c, 9.31, 10.34);
          blend(
            local(
              s * (0.26 + 0.053 * recoil),
              0.465 + 0.086 * recoil,
              -0.42 + 0.144 * recoil,
            ),
            rot(0.17 + 0.54 * recoil, -0.21 * s, 0.23 * s),
            0.09,
            brace,
          );
          fingersUp = 0.19 * brace + 0.12 * recoil;
          if (detach > 0) {
            const release = rise(c, 10.48, 12.39),
              drop = rise(c, 12.33, 13.77);
            const wind = local(
              s * (0.219 + 0.081 * drop),
              0.624 - 0.185 * release,
              -0.209 + 0.347 * release - 0.514 * drop,
            );
            blend(
              wind,
              rot(0.42 * release, -0.13 * s, s * 0.17),
              0.178,
              detach,
            );
            fingersUp *= 1 - release;
          }
        }
        pose(l, curl, point, fingersUp, thumb, 0.13 * breath);
        if (awake && !right) {
          // The hand lands heel first. The little finger takes the weight
          // last and is the first to release when the hips come forward.
          const put = envelope(intro, 3.48, 4.35, 6.46, 7.34);
          l.fingers.forEach((chain, j) => {
            const settle = rise(intro, 4.33 + 0.065 * j, 4.65 + 0.057 * j);
            const squeeze = envelope(
              intro,
              4.99 + 0.107 * j,
              5.73 + 0.086 * j,
              6.43 - 0.083 * j,
              6.92 - 0.091 * j,
            );
            const twitch = w.reduced
              ? 0
              : sin(19.73 * intro + j * 0.91) *
                envelope(intro, 4.27, 4.63, 4.96, 5.26);
            const curve = 0.105 + 0.052 * Math.abs(j - 1.2) + 0.029 * j;
            chain[0].rotation.x = mix(
              chain[0].rotation.x,
              0.212 * (1 - settle) -
                curve * settle -
                0.07 * squeeze +
                0.044 * twitch,
              put,
            );
            chain[0].rotation.z = mix(
              chain[0].rotation.z,
              [0.157, 0.046, -0.044, -0.172][j] * (1 - 0.43 * squeeze),
              put,
            );
            chain[1].rotation.x = mix(
              chain[1].rotation.x,
              -0.194 -
                0.057 * j -
                (0.27 + 0.061 * j) * squeeze +
                0.052 * twitch,
              put,
            );
            chain[2].rotation.x = mix(
              chain[2].rotation.x,
              -0.047 - 0.061 * j - 0.143 * squeeze,
              put,
            );
          });
          const tense = envelope(intro, 5.28, 5.98, 6.21, 6.86);
          l.thumb[0].rotation.set(
            -0.23 - 0.25 * tense,
            -0.68 - 0.42 * tense,
            0.97 - 0.213 * tense,
            "ZXY",
          );
          l.thumb[1].rotation.x = -0.201 - 0.162 * tense;
        }
        if (top && c >= 8.15 && !w.reduced) {
          const flex = envelope(c, right ? 9.06 : 8.35, 9.88, 10.42, 11.13);
          const pull = envelope(c, 10.39, 11.57, 12.64, 13.39);
          l.fingers.forEach((chain, j) => {
            const grip = envelope(
              c,
              9.19 + 0.123 * j,
              9.87 + 0.117 * j,
              10.26 + 0.13 * j,
              10.79 + 0.129 * j,
            );
            chain[0].rotation.z += (0.081 * flex + 0.177 * pull) * (1.34 - j);
            chain[0].rotation.x += 0.21 * pull - 0.14 * grip;
            chain[1].rotation.x -=
              (0.34 + 0.17 * j) * grip + 0.128 * sin(c * 4 + j) * pull;
            chain[2].rotation.x -= 0.46 * grip;
          });
          l.thumb[0].rotation.z += 0.309 * pull - 0.22 * flex;
        }
        if (right && armed && !railHold) {
          const angles = [
            [0.38 + 0.18 * (station.kick || 0), 0.73, 0.87],
            [1.339, 1.105, 0.785],
            [1.236, 1.198, 0.831],
            [1.05, 1.275, 1.04],
          ];
          l.fingers.forEach((chain, j) =>
            chain.forEach((ph, i) => {
              ph.rotation.x = mix(ph.rotation.x, -angles[j][i], closing);
            }),
          );
          const base = Q().setFromUnitVectors(
            axes,
            V(-0.37, 0.45, -0.99).normalize(),
          );
          const end = base
            .clone()
            .invert()
            .multiply(
              Q().setFromUnitVectors(axes, V(0.18, 0.91, -0.33).normalize()),
            );
          l.thumb[0].quaternion.slerp(base, closing);
          l.thumb[1].quaternion.slerp(end, closing);
        }
        if (railHold > 0) {
          l.fingers.forEach((chain, j) =>
            chain.forEach((ph, i) => {
              ph.rotation.x = mix(ph.rotation.x, -railGrip[j][i], railHold);
              ph.rotation.y *= 1 - railHold;
              ph.rotation.z *= 1 - railHold;
            }),
          );
          l.thumb[0].quaternion.slerp(railBase, railHold);
          l.thumb[1].quaternion.slerp(railEnd, railHold);
        }
        const wrist = local(0, -0.06, 0, orient, center);
        const liftShoulder = 0;
        const socket = local(
          s * (0.173 - 0.013 * relax * (1 - liftShoulder)),
          relax * mix(0.016 + 0.009 * s, 0.012 + 0.007 * s, liftShoulder),
          relax *
            (mix(-0.024 + 0.009 * s, 0.007 * s, liftShoulder) +
              0.005 * sin(time * 1.73 + s)),
          align,
          shoulder,
        );
        const reach = wrist.distanceTo(socket);
        // Scale only unreachable data from optional props. Summit and keyboard
        // contacts use world anchors even if the camera is looking elsewhere.
        if (
          reach > 0.725 &&
          !top &&
          !w.reach &&
          action !== "grab" &&
          action !== "knee" &&
          action !== "swim" &&
          !railHold &&
          !(right && armed) &&
          !(regrip > 0.001 && !right)
        )
          wrist.lerp(socket, 1 - 0.725 / reach);
        const elbowPole = V(
          s * (0.473 - 0.186 * relax),
          -0.28 - 0.41 * relax,
          -1,
        ).applyQuaternion(align);
        solve(socket, wrist, l.upper, l.fore, 0.337, 0.31, elbowPole);
        // The shortest rotation from +Z is singular for a hanging sleeve.
        // Give the sleeve a stable forward axis even at rest.
        for (const bone of [l.upper, l.fore, l.calf, l.thigh]) {
          sZ.set(0, 0, 1).applyQuaternion(bone.quaternion);
          sX.set(-1, 0, 0).applyQuaternion(align);
          sY.crossVectors(sZ, sX);
          if (sY.lengthSq() > 0.008) {
            sY.normalize();
            sX.crossVectors(sY, sZ);
            bone.quaternion.setFromRotationMatrix(sMat.makeBasis(sX, sY, sZ));
          }
        }
        l.hand.position.copy(wrist);
        l.hand.quaternion.copy(orient);
        const enabled = reveal * (inBed ? 1 - sit : 1);
        l.hand.scale.set(s * enabled, enabled, enabled);
        l.fore.scale.x =
          l.fore.scale.y =
          l.upper.scale.x =
          l.upper.scale.y =
            enabled;
        hands[k].copy(local(0, 0.06, 0, orient, wrist));
      }
      if (torchOut) {
        uniforms.barrel.value.copy(torch.position);
        uniforms.along.value.copy(axes).applyQuaternion(torch.quaternion);
      } else uniforms.barrel.value.set(0, 0, -72);
      uniforms.ember.value.copy(tip);
      uniforms.heat.value = 0;
      if (armed && station.flash) {
        uniforms.ember.value.copy(muzzle);
        uniforms.heat.value = (w.flashes ? 0.011 : 0.086) * station.flash;
      }
      root.updateMatrixWorld(true);
      print?.(useRight, theft, pistol, p.y < 226 ? station?.returning : null);
      nailPosition
        .set(0, 0.018, 0.009)
        .applyMatrix4(limbs[1].thumb[1].matrixWorld);
    }
    return {
      update,
      approach,
      mesh,
      tip,
      beam,
      beamDir,
      muzzle,
      nail: nailPosition,
      hands,
      discard,
      get discardZ() {
        return pistol.position.z;
      },
      get heading() {
        return heading;
      },
    };
  }
  return { create, stamp };
})();

export { Body04 };
