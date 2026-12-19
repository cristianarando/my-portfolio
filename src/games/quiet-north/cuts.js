import { QN } from "./world.js";
import { NightShift } from "./hotel.js";
import { Bridge04 } from "./bridge.js";
import * as THREE from "three";

// A single set of blocking, lens marks and sound cues drives the local films,
// the live fallback and the skip-to-last-pose path. Metres, radians, seconds.
// First-person poses stay in world space. Only the inserts move the
// lens separately, and never while anyone can shoot or take damage.
const BorealCut = (() => {
  const { min, max, sin, cos, PI, atan2, abs, hypot } = Math;
  const sat = (x) => min(1, max(0, x)),
    lerp = (a, b, x) => a + (b - a) * x;
  const ease = (x) => {
    const q = sat(x);
    return q * q * (3 - 2 * q);
  };
  const fade = (t, a, b) => ease((t - a) / (b - a));
  const between = (t, a, b, c, d) => fade(t, a, b) * (1 - fade(t, c, d));
  const wrap = (a) => atan2(sin(a), cos(a));
  const epochs = {
    wake: 0,
    threshold: 24,
    prints: 43,
    tree: 64,
    span: 98,
    hotel: 198,
    guest: 208,
    salon: 222,
    power: 233,
    ward: 245,
    unlock: 251,
    depart: 257,
    phone: 287,
    tram: 313,
    moon: 360,
  };
  const seconds = {
    wake: 8.6,
    threshold: 6.4,
    prints: 5.2,
    tree: 5.8,
    span: 6.6,
    hotel: 8.8,
    guest: 4.4,
    salon: 3.6,
    power: 3.6,
    ward: 3.8,
    unlock: 5.8,
    depart: 6.2,
    phone: 5.6,
    tram: 7.2,
    moon: 440 / 30,
  };
  // Anchor positions sit in free floor space. Every live entrance eases from
  // the actual view and crouch height, even when the player is backing in.
  const at = {
    threshold: [0.64, 4.49, -1.407, -0.334],
    prints: [-0.253, 30.86, 0.016, -0.124],
    tree: [0, 55.26, -0.12, 0.08],
    span: [-1.2, 97.134, 0, -0.127],
    hotel: [-1.2, 186.1, 0, 0.178],
    guest: [-0.74, 193.68, 0.308, -0.167],
    power: [-14.529, 204.366, 1.739, -0.32],
    unlock: [-1.26, 209.836, -0.13, -0.329],
    depart: [-1.2, 210.36, 0, -0.026],
    phone: [0, 244.89, -1.461, -0.203],
    tram: [0, 286.663, 0.151, 0.266],
    moon: [0, 405, -0.128, 0.154],
  };
  function setTarget(w, x, y, z) {
    if (w.target?.set) w.target.set(x, y, z);
    else w.target = new THREE.Vector3(x, y, z);
  }
  function begin(w, id, plate = false) {
    if (w.reel || w.fall || w.ending) return;
    const p = w.player,
      h = w.hall,
      from = [p.x, p.y, p.yaw, p.pitch];
    const a = (at[id] || from).slice();
    if (id === "moon" || id === "tree" || id === "tram") a[0] = QN.trail(a[1]);
    if (id === "phone") a[0] = QN.telephone().x + 1.043;
    w.changing?.(id);
    if (plate) w.time = epochs[id];
    const travel = hypot(a[0] - from[0], a[1] - from[1]),
      turn = abs(wrap(a[2] - from[2]));
    const lead =
      plate || id === "wake" || id === "salon" || id === "ward"
        ? 0
        : min(
            1.96,
            max(
              0.42,
              turn * 0.57,
              hypot(travel, abs(from[3] - a[3]) * 0.63) * 0.61,
            ),
          );
    const r = (w.reel = {
      id,
      epoch: epochs[id],
      t: -lead,
      lead,
      from,
      a,
      length: seconds[id],
      low: w.crouch,
      run: p.runBlend,
      pace: p.pace,
      phase: p.gait,
      ads: h.ads,
      lit: w.light,
      travel,
      frame: 0,
    });
    p.vx = p.vy = 0;
    p.running = false;
    p.moving = false;
    w.low = false;
    w.closeLens = 1;
    h.flash = h.kick = h.hit = h.hurt = 0;
    if (id === "threshold") {
      r.closed = !w.drapeStarted;
      w.doorGoal = 1;
      w.doorStarted = true;
      if (!w.torchOwned) w.collect();
      w.hand("door", 1.35);
    }
    if (id === "prints") {
      w.trace = w.observed = true;
      w.firstPairSeen = false;
    }
    if (id === "tree") {
      w.pine = 0.001;
      w.fx("rockslide", [QN.trail(70) - 8, 70, 6.88]);
    }
    if (id === "span") {
      Object.assign(w.bridge, {
        broken: true,
        secured: w.time - 6,
        splinter: 0,
        grace: 0,
        grip: false,
        prompt: "",
      });
      w.hand("brace", 5.973);
    }
    if (id === "hotel") {
      h.heard = true;
      h.arriving = true;
      h.leaves = 0;
    }
    if (id === "guest") {
      h.sealed = h.introduced = true;
      h.leaves = h.bolt = 1;
      h.introPending = false;
      h.draw = null;
      h.raise = 1;
    }
    if (id === "salon" || id === "ward") {
      h[id === "salon" ? "seenII" : "seenIII"] = true;
      p.pace = p.runBlend = p.gait = 0;
      const other = h.guards[id === "salon" ? 1 : 2];
      other.clock = 0;
      other.yaw = PI;
    }
    if (id === "power") w.hand("breaker", 1.49);
    if (id === "unlock") {
      h.raise = 1;
      w.hand("turnKey", 3.49);
    }
    if (id === "depart") {
      h.departed = h.unlocked = h.sealed = true;
      h.leaves = h.bolt = h.raise = 0;
      h.gate = 1;
      h.printCount = 11;
      h.heelTime = 18;
    }
    if (id === "phone") {
      w.line.answered = true;
      w.hand("receiver", 5.044);
    }
    if (id === "tram") {
      w.line.car = 0;
    }
    if (id === "moon") {
      w.top = true;
      w.collapse = 0;
      w.turnNorth = null;
      w.fx("breath");
    }
    step(w, 0);
    return r;
  }
  function detect(w, lastY) {
    const p = w.player,
      h = w.hall;
    if (w.fall || w.ending || w.collapse >= 0 || w.swim || w.reel) return;
    // Footfall becomes visible while both of the player's feet are still.
    if (!w.trace && p.y >= 30.4 && p.y < 33 && p.y > lastY) {
      begin(w, "prints");
    } else if (!w.pine && p.y >= 54.55 && p.y < 57 && p.y > lastY) {
      begin(w, "tree");
    } else if (
      !h.age &&
      !h.arriving &&
      p.y >= 185.12 &&
      p.y < 190.34 &&
      p.y > lastY
    ) {
      begin(w, "hotel");
    } else if (
      h.introPending &&
      h.picked &&
      !w.gesture &&
      !h.kills &&
      !h.guards[0].active
    ) {
      begin(w, "guest");
    } else if (
      h.picked &&
      h.guards[0].death &&
      !h.reload &&
      !w.gesture &&
      !p.loft &&
      p.y > 190.31 &&
      p.y < 211.7 &&
      h.kills < 3
    ) {
      const x = p.x - QN.hallX;
      const i = x < -4.57 ? 1 : x > 12.43 && h.power ? 2 : 0,
        guest = h.guards[i];
      if (i && !guest.active && !guest.death) {
        if (h[i === 1 ? "seenII" : "seenIII"] || w.reduced) {
          h[i === 1 ? "seenII" : "seenIII"] = true;
          NightShift.wake(w, guest);
        } else begin(w, i === 1 ? "salon" : "ward");
      }
    } else if (
      h.kills === 3 &&
      h.gate >= 0.89 &&
      !h.departed &&
      p.y > 209.17 &&
      p.y < 212 &&
      p.y > lastY &&
      abs(p.x - QN.hallX) < 1.32 &&
      !h.reload
    ) {
      begin(w, "depart");
    }
  }
  function step(w, dt) {
    const r = w.reel,
      p = w.player,
      h = w.hall,
      g = h.guards[0],
      prev = r.t;
    let t = (r.t = min(r.length, r.t + dt));
    const cue = (s) => prev < s && t >= s;
    const pos = (x, y, yaw, pitch, pace = 0, phase = 0) => {
      p.x = x;
      p.y = y;
      p.yaw = p.aim = yaw;
      p.pitch = p.elevation = pitch;
      p.pace = pace;
      p.gait = phase;
      p.runBlend = 0;
    };
    const view = (r.view = {
      focus: 0,
      stop: 0,
      zoom: 1,
      roll: 0,
      hide: false,
      exposure: 1,
      insert: "",
    });
    if (t < 0) {
      const q = fade(t, -r.lead, 0),
        f = r.from,
        a = r.a;
      const walk = r.travel > 0.33 ? sin(PI * q) * 0.63 : 0;
      pos(
        lerp(f[0], a[0], q),
        lerp(f[1], a[1], q),
        f[2] + wrap(a[2] - f[2]) * q,
        lerp(f[3], a[3], q),
        r.pace * (1 - q) + walk,
        r.phase * (1 - q) + q * PI,
      );
      p.runBlend = r.run * (1 - q);
      w.crouch = r.low * (1 - q);
      h.ads = r.ads * (1 - q);
      if (cue(-r.lead * 0.47) && r.travel > 0.53)
        w.fx(p.y > 170 && p.y < 189 ? "gravel" : "wood");
      return;
    }
    w.crouch = 0;
    h.ads = 0;
    const fx = (s, id, point) => {
      if (cue(s)) w.fx(id, point);
    };
    const say = (s, id) => {
      if (cue(s)) w.say(id);
    };
    const F = (a, b) => fade(t, a, b),
      on = (a, b, c, d) => between(t, a, b, c, d);
    const beat = (...times) => {
      for (const s of times)
        fx(
          s,
          p.y > 190 && p.y < 212
            ? "wood"
            : p.y > 170 && p.y < 190
              ? "gravel"
              : p.x > 0
                ? "wood"
                : "snow",
        );
    };
    const frame = (name, xyz, target, lens, focal, aperture, roll = 0) => {
      const [x, y, z] = xyz,
        dx = target[0] - x,
        dy = target[1] - y,
        dz = target[2] - z;
      Object.assign(view, {
        eye: { x, y, z, yaw: atan2(dx, dy), pitch: atan2(dz, hypot(dx, dy)) },
        hide: true,
        zoom: lens / 19,
        focus: focal || hypot(dx, dy, dz),
        stop: aperture,
        roll,
        insert: name,
      });
    };
    if (r.id === "wake") {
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
    if (r.id === "threshold") {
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
      fx(1.403, "breath");
      fx(1.821, "gustDoor");
      fx(2.197, "cloth");
      beat(1.15, 1.567, 2.468, 3.019, 3.554, 4.039, 4.54, 5.063, 5.554, 6.114);
      say(1.5, "whoThere");
      say(3.823, r.closed ? "outside" : "outsideSeen");
    }
    if (r.id === "prints") {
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
    if (r.id === "tree") {
      const ground = QN.ground(QN.trail(70), 70),
        x0 = QN.trail(70);
      const settle = F(0.015, 1.97),
        step = F(2.24, 3.43),
        back = F(3.22, 3.81),
        resume = F(4.06, 5.78);
      const y =
        55.26 + 1.98 * settle + 1.41 * step - 0.395 * back + 1.58 * resume;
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
          [
            x0 - 5.61 + 1.43 * hit,
            69.996,
            ground + 4.51 - 2.53 * hit - 0.314 * k,
          ],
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
    if (r.id === "span") {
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
      pos(
        x,
        y,
        yaw,
        pitch,
        0.76 * on(0.03, 0.522, 1.84, 2.686),
        walk * PI * 4.1,
      );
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
    if (r.id === "hotel") {
      // Two knocks from the other side. A large latch retracts by itself.
      // The leaves open inwards, clearing the player's shoulders first.
      const key = F(1.65, 2.18),
        walk = 0.33 * F(0, 2.65) + 0.67 * F(1.52, 8.8);
      const travel = 6.365 * walk,
        glance = on(0.1, 0.62, 0.91, 1.87),
        turn = F(4.12, 7.76);
      const x =
        -1.2 +
        0.092 * F(0.3, 2.43) -
        0.131 * F(2.58, 4.96) +
        0.178 * F(5.01, 8.8);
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
      beat(
        0.62,
        1.25,
        1.86,
        2.54,
        3.22,
        3.9,
        4.58,
        5.25,
        5.98,
        6.7,
        7.42,
        8.13,
      );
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
    if (r.id === "guest") {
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
        const k = (t - 1.22) / 2.17,
          lift = F(1.88, 3.13);
        frame(
          "stitch",
          [-1.117 + 0.36 * k, 204.71 + 0.508 * k, 4.355 + 0.53 * lift],
          [-0.862, 206.26, 4.537 + 0.408 * lift],
          40 - 0.84 * k,
          lerp(1.52, 1.018, k),
          0.022,
          -0.022 + 0.041 * k,
        );
      }
      say(2.19, w.reduced ? "presence" : "keys");
    }
    if (r.id === "salon" || r.id === "ward") {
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
          (salon ? 0.16 : -0.47) *
            on(onset, onset + 0.68, r.length - 0.69, r.length);
        h.pulse = max(0, 1 - (t - onset) * 0.79);
      }
      if (!w.reduced && salon) {
        fx(0.211, "ivory", [-12.065, 207.82, 4.01]);
        fx(1.031, "ivoryHigh", [-11.645, 207.82, 4.01]);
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
          // Begin on the paired blades. Follow the chest and the key up
          // to the hood, keeping the original piano and sound cues in sync.
          const k = F(1.41, 3.6),
            rise = F(1.57, 3.12);
          frame(
            "low",
            [-15.213 - 0.54 * k, 202.49 + 0.984 * k, 3.648 + 0.776 * rise],
            [-15.925 - 0.055 * k, 204.603 + 0.195 * rise, 3.944 + 0.736 * rise],
            22 + 10 * k,
            2.223 - 0.867 * k,
            0.009,
            -0.015 + 0.031 * k,
          );
          fx(1.66, "scrabble", [-15.97, 204.91, 3.2]);
          fx(3.14, "bellow", [-15.97, 204.91, 4.02]);
        }
      } else if (!w.reduced) {
        fx(0.384, "linen", [14.13, 207.66, 4.3]);
        fx(1.51, "steel", [7.943, 209.49, 3.46]);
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
            "blade",
            [7.817 + 0.291 * k, 207.671 + 0.458 * k, 3.494 + 0.731 * tilt],
            [7.964, 209.478, 3.882 + 1.027 * tilt],
            24 + 6 * k,
            1.733 - 0.53 * k,
            0.014,
            -0.035 + 0.066 * k,
          );
          fx(2.51, "shear", [7.943, 209.49, 5.14]);
        }
      }
    }
    if (r.id === "power") {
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
    if (r.id === "unlock") {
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
    if (r.id === "depart") {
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
      say(
        3.26,
        w.examined ? "returnHeel" : w.firstPairSeen ? "familiar" : "ahead",
      );
    }
    if (r.id === "phone") {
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
      fx(2.167, "phoneTap");
      fx(2.987, "phoneTap");
      fx(3.119, "phoneBrake");
      fx(3.39, "breath");
      fx(4.689, "receiverDown");
      say(3.517, h.phoneNoticed ? "sameLine" : "lineCut");
    }
    if (r.id === "tram") {
      const a = w.line,
        po = QN.tramPose(t);
      a.car = t;
      const walk = F(0, 2.764),
        back = F(2.27, 2.916),
        step = F(5.39, 7.19);
      const y = 286.663 + 2.755 * walk - 0.251 * back + 1.067 * step,
        x = QN.trail(y) - 0.153 * back;
      const [u, v, z] = po.at(0, 0, -2.986);
      const raise = F(0.07, 1.35),
        up = F(1.21, 2.73);
      const ax = atan2(u - x, v - y),
        ay = atan2(z - QN.ground(x, y) - 1.6, hypot(u - x, v - y)),
        settle = F(5.86, 7.197);
      pos(
        x,
        y,
        lerp(
          lerp(0.151, ax, raise) + 0.057 * on(2.18, 2.513, 2.827, 3.66),
          -0.026,
          settle,
        ),
        lerp(lerp(0.266, ay, raise) * (0.9 + 0.1 * up), -0.052, settle),
        0.81 * on(0, 0.312, 2.032, 2.764) + 0.428 * on(5.31, 5.83, 6.232, 7.21),
        (y - 286.663) * 4.37,
      );
      view.zoom = 1 + 0.223 * on(0.51, 1.42, 2.131, 2.914);
      view.roll = 0.022 * on(0.319, 1.29, 2.397, 2.98);
      view.focus = lerp(13.7, 5.6, F(0.437, 2.244) * (1 - settle));
      view.stop = 0.004;
      if (t >= 2.838 && t < 5.253 && !w.reduced) {
        const k = F(2.838, 4.406),
          j = max(0, t - 4.127),
          impact = 0.033 * sin(j * 64) * Math.exp(-j * 16);
        const push = 0.273 * F(4.118, 4.284),
          lunge = F(3.675, 4.109);
        frame(
          "glass",
          po.at(
            -1.311 + 1.25 * k,
            -3.46 + 1.062 * k + 0.68 * lunge - push,
            -3.266 + 0.394 * k + 0.237 * lunge + impact,
          ),
          po.at(-0.107 + 0.177 * k, -0.79, -2.693 + 0.22 * k),
          26 + 4 * k,
          lerp(3.224, 1.624, k) - 0.716 * lunge + push,
          0.006,
          0.021 - 0.046 * k + impact,
        );
      }
      fx(0.032, "trolley", [po.x, po.y, po.z]);
      fx(1.649, "whine", [po.x, po.y, po.z]);
      fx(2.12, "brake", [po.x, po.y, po.z]);
      fx(2.43, "tension", [po.x, po.y, po.z]);
      fx(3.072, "linen", po.at(0, 0, -3));
      fx(4.121, "palm", po.at(0, -1, -2.87));
      fx(4.941, "palm", po.at(-1, -1, -2.87));
      fx(5.247, "breath");
      fx(5.664, "swingCar", [po.x, po.y, po.z]);
      beat(0.526, 1.065, 1.565, 2.174, 2.691, 5.97, 6.648);
      say(5.995, a.answered ? "tramSound" : w.reduced ? "cabinStop" : "tram");
    }
    if (r.id === "moon") {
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
    if (w.reduced) {
      view.roll = 0;
      view.zoom = 1;
      view.stop = 0;
      p.pace *= 0.19;
    }
    w.storm = QN.weather(p.y, w.time).storm;
    if (t >= r.length - 1e-6) {
      if (r.id === "wake") w.intro = 8.6;
      if (r.id === "threshold") {
        w.door = 1;
        w.doorGoal = 0;
        w.fx("door", [0.04, 4.38, 1.2]);
      }
      if (r.id === "span") {
        Object.assign(w.bridge, { safeLip: true, splinter: 5, snatch: 0 });
        w.gesture = "";
        w.target = null;
      }
      if (r.id === "hotel") {
        h.arriving = false;
        h.leaves = 1;
        h.age = 4.38;
        h.fade = 1;
      }
      if (r.id === "guest") {
        h.leaves = h.bolt = 0;
        h.started = w.time - 1.638;
        h.calm = 0;
        g.alert = 1.143;
      }
      if (r.id === "ward" || r.id === "salon") {
        const other = h.guards[r.id === "salon" ? 1 : 2];
        other.alert = 1.147;
        h.calm = 0;
      }
      if (r.id === "power") {
        h.breaker = 1;
        h.raise = 0;
        h.calm = 0;
      }
      if (r.id === "depart") {
        h.fade = h.raise = 0;
      }
      if (r.id === "phone") {
        w.line.receiver = null;
        w.gesture = "";
        w.target = null;
      }
      p.pace = p.gait = 0;
      p.nextStep = p.distance + 0.367;
      w.reel = null;
    }
  }
  function skip(w) {
    const r = w.reel;
    if (!r) return;
    const { fx, play } = w;
    const witnessed = w.firstPairSeen;
    w.fx = w.play = () => {};
    try {
      for (let i = 0; w.reel && i < 1100; i++) {
        const dt = min(1 / 60, r.length - r.t);
        w.time += dt;
        step(w, dt);
      }
    } finally {
      if (r.id === "prints") w.firstPairSeen = witnessed;
      w.fx = fx;
      w.play = play;
    }
    w.clean?.();
  }
  return { seconds, begin, detect, step, skip };
})();

export { BorealCut };
