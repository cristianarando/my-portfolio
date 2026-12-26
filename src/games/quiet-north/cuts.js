import { sealExit, EXIT_SECONDS } from "./north-exit.js";
import { act1Cuts } from "./cuts-act1.js";
import { act2Cuts } from "./cuts-act2.js";
import { QN } from "./world.js";
import { Chase } from "./chase.js";
import { NightShift } from "./hotel.js";
import { Bridge04 } from "./bridge.js";
import * as THREE from "three";
import {
  clamp as sat,
  mix as lerp,
  pulse as between,
  ramp as fade,
  smooth as ease,
  wrapAngle as wrap,
} from "./math.js";

// A single set of blocking, lens marks and sound cues drives the local films,
// the live fallback and the skip-to-last-pose path. Metres, radians, seconds.
// First-person poses stay in world space. Only the inserts move the
// lens separately, and never while anyone can shoot or take damage.
const BorealCut = (() => {
  const { min, max, sin, cos, PI, atan2, abs, hypot } = Math;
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
    depart: 267,
    phone: 287,
    tram: 313,
    runout: 342,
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
    unlock: EXIT_SECONDS,
    depart: 4.8,
    phone: 5.6,
    tram: Chase.duration,
    runout: Chase.after,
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
    depart: [-1.2, 212.39, 0, -0.06],
    phone: [0, 244.89, -1.461, -0.203],
    tram: [0, 286.663, 0.151, 0.266],
    runout: [0, Chase.lip + 0.41, 0, 0.051],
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
    if (["moon", "tree", "tram", "runout"].includes(id)) a[0] = QN.trail(a[1]);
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
    if (id === "tree") w.pine = 0.001;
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
      h.lowReady = h.kick = h.hit = h.flash = 0;
      r.empty = !h.mag;
      w.hand("turnKey", 3.49);
    }
    if (id === "depart") {
      NightShift.disarm(w);
      h.departed = h.unlocked = h.sealed = true;
      h.leaves = h.bolt = h.raise = 0;
      sealExit(h);
      h.printCount = 11;
      h.heelTime = 18;
    }
    if (id === "phone") {
      w.line.answered = true;
      w.hand("receiver", 5.044);
    }
    if (id === "tram") {
      w.line.car = -1;
    }
    if (id === "runout") {
      w.line.shelter = false;
      w.line.hit = false;
      w.line.car = 22;
      w.line.slide = 17;
    }
    if (id === "moon") {
      w.top = true;
      w.collapse = 0;
      w.turnNorth = null;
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
      h.crushed &&
      !h.departed &&
      p.y > 212.4 &&
      p.y < 216 &&
      p.y > lastY &&
      !h.reload
    ) {
      begin(w, "depart");
    }
  }
  const stepScenes = { ...act1Cuts, ...act2Cuts };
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
        w.fx(p.y > 212 ? "snow" : p.y > 170 && p.y < 189 ? "gravel" : "wood");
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
              : p.x > 0 && p.y < 5.24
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
    const scenes = stepScenes;
    scenes[r.id]?.({
      w,
      r,
      t,
      dt,
      prev,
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
    });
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
        // Let the negative clear on the same clock as the incoming live view.
        g.nextPhoto = w.time + 2.66;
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
      if (r.id === "tram") Chase.start(w, QN);
      if (r.id === "runout") {
        Object.assign(w.line, {
          hunt: null,
          slide: 17,
          swept: true,
          shelter: false,
          raised: w.time,
        });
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
    let missedGrab = false;
    const witnessed = w.firstPairSeen,
      heard = w.line.heard;
    w.fx = () => {};
    // The gun leaves the hand before the line plays. A skip between those
    // two beats still needs to explain the loss when control returns.
    w.play = (id) => {
      if (id === "disarmed" || id === "blindedAgain") missedGrab = true;
    };
    try {
      for (let i = 0; w.reel && i < 1100; i++) {
        const dt = min(1 / 60, r.length - r.t);
        w.time += dt;
        step(w, dt);
      }
    } finally {
      if (r.id === "guest") w.hall.photo = null;
      if (r.id === "prints") w.firstPairSeen = witnessed;
      if (r.id === "phone") w.line.heard = heard;
      w.fx = fx;
      w.play = play;
    }
    w.clean?.(r.id === "tram" || r.id === "runout");
    if (missedGrab) w.play("disarmed");
  }
  return { seconds, begin, detect, step, skip };
})();

export { BorealCut };
