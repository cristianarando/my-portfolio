import { photograph } from "./photograph.js";
import { voice } from "./resident-voice.js";
import { clamp, smooth as ease, wrapAngle as angle } from "./math.js";

// Combat runs on the simulation clock. Each attack has a readable lock,
// a fixed path and a recovery. The rig samples exactly these times, in seconds.
const { abs, atan2, cos, hypot, max, min, sin, tan } = Math;

const moves = [
  {
    lock: 0.32,
    wind: 0.72,
    flight: 0.34,
    recover: 0.95,
    travel: 1.7,
    reach: 1.07,
    width: 0.59,
    turn: 0.4,
    reset: 3.9,
  },
  {
    lock: 0.24,
    wind: 0.72,
    flight: 0.39,
    recover: 0.74,
    travel: 2.56,
    reach: 1.13,
    width: 0.69,
    turn: 0.29,
    reset: 3.32,
  },
  {
    lock: 0.31,
    wind: 0.91,
    flight: 0.46,
    recover: 1.63,
    travel: 1.07,
    reach: 1.39,
    width: 1.07,
    turn: 0.27,
    reset: 4.28,
  },
];

// A cue belongs to a visible movement, never to the player's trigger.
function cancelMove(g, stun) {
  g.attack = g.dodge = g.fixation = g.feint = 0;
  g.sprint = null;
  if (!g.i && g.charge) {
    g.charge = 0;
    g.nextPhoto = null;
  }
  g.stagger = max(g.stagger, stun);
  g.rest = max(g.rest, stun + 0.12);
  g.think = 0;
  g.path = null;
}

// The outer plates crack permanently at half health. A full opening still
// requires baiting a committed blow, and rewards waiting for the rebound.
function openValve(g) {
  return g.i === 2 && g.attack >= g.wind + g.flight;
}
function counter(g, zone) {
  return (
    (g.i === 0 &&
      zone === "wrist" &&
      (g.charge > 0 || !!g.sprint || (g.attack > 0 && g.attack < g.wind))) ||
    (g.i === 1 && zone === "glove" && g.attack > 0.09 && g.attack < g.wind) ||
    (g.i === 2 &&
      zone === "legs" &&
      (g.dodge > 0 || (g.attack > 0 && g.attack < g.lock)))
  );
}

function chase({ open, clear, point, hurt, pose }) {
  function space(h, g, x, y, px, py, margin = 0.308) {
    if (
      y < 0.46 ||
      y > 19.97 ||
      // The pianist's face hangs 0.69 m ahead of the root. Stop the
      // landing within reach but leave the face in front of the barrel.
      hypot(x - px, y - py) < (g.i === 1 && g.attack ? 0.98 : 0.69) ||
      !open(x, y, margin, h)
    )
      return false;
    for (const other of h.guards)
      if (other !== g && !other.death && hypot(x - other.x, y - other.y) < 0.71)
        return false;
    return true;
  }

  // Read a sustained sight line. No shots, reticle state or input events are
  // consulted. A visible raised pistol can be baited even with an empty clip.
  function evade(w, g, dt, d, front, px, py, line) {
    const h = w.hall,
      m = moves[g.i],
      p = w.player;
    if (g.dodge > 0) {
      const before = 1 - g.dodge / g.evadeTime;
      g.dodge = max(0, g.dodge - dt);
      const step = ease(1 - g.dodge / g.evadeTime) - ease(before);
      const x = g.x + g.dx * step,
        y = g.y + g.dy * step;
      if (space(h, g, x, y, px, py)) {
        g.x = x;
        g.y = y;
      } else g.dodge = 0;
      g.yaw += angle(front - g.yaw) * min(1, dt * 8);
      return true;
    }
    if (
      !line ||
      g.evadeRest > 0 ||
      g.rest ||
      d > 9.5 ||
      d < 1.05 ||
      h.reload ||
      !h.picked
    ) {
      g.fixation = 0;
      return false;
    }
    const laid = abs(angle(p.yaw - front - Math.PI)) * d;
    const level = 1.62 - 0.684 * w.crouch + tan(p.pitch) * d;
    const onTarget =
      laid < (g.i === 0 ? 0.248 : 0.46) &&
      level > 0.025 &&
      level < g.size + 0.09 &&
      (g.i !== 0 || (level > 1 && level < 1.65)) &&
      h.ads > 0.21;
    const rush =
      g.i === 0 && d < 1.64 && p.vx * sin(front) + p.vy * cos(front) < -1.21;
    g.fixation = onTarget ? g.fixation + dt : 0;
    if (!rush && g.fixation + 1e-5 < m.turn * (w.assist ? 1.4 : 1))
      return false;
    g.fixation = 0;
    const dip = g.i === 1 && level > 0.54 && !(g.enraged && g.round % 2);
    const stride =
      dip || rush ? 0 : g.i === 0 ? 0.55 : g.i === 1 ? 0.673 : 0.856;
    const advance = rush ? -0.59 : g.i === 2 ? 0.142 : 0;
    for (const dir of [g.flank, -g.flank]) {
      const dx = cos(front) * stride * dir + advance * sin(front),
        dy = -sin(front) * stride * dir + advance * cos(front);
      const x = g.x + dx,
        y = g.y + dy;
      if (!space(h, g, x, y, px, py, 0.332) || !clear(g.x, g.y, x, y, 0.318, h))
        continue;
      if (dip && !open(x, y, 0.52, h)) continue;
      g.flank = -dir;
      g.leanSide = -dir;
      g.dx = dx;
      g.dy = dy;
      g.evasion = rush
        ? "back"
        : g.i === 0
          ? "slip"
          : g.i === 1
            ? dip
              ? "dip"
              : "pivot"
            : "edge";
      g.dodge = g.evadeTime = dip ? 0.4 : g.i === 2 ? 0.38 : 0.31;
      g.evadeRest = m.reset;
      g.think = 0;
      g.path = null;
      w.fx(g.i === 0 ? "dragHeel" : g.i === 1 ? "palmTap" : "steel", point(g));
      return true;
    }
    g.evadeRest = 0.49;
    return false;
  }

  // Commit to a line across the carpet before his first foot leaves the
  // floor. This only closes distance. The strike still needs its own lock.
  function startSprint(w, g, d, front, px, py) {
    if (
      w.assist ||
      !g.speed ||
      g.alert < 1.59 ||
      w.time < g.nextSprint ||
      d < (g.enraged ? 3.84 : 5.31) ||
      d > 14.6 ||
      g.charge ||
      g.nextPhoto - w.time < 1.27 ||
      abs(angle(front - g.yaw)) > 0.37
    )
      return false;
    const forward = min(d - 2.29, g.enraged ? 4.04 : 3.54);
    for (const side of [g.flank, -g.flank, 0]) {
      const dx = forward * sin(front) + 0.66 * side * cos(front),
        dy = forward * cos(front) - 0.66 * side * sin(front);
      const x = g.x + dx,
        y = g.y + dy;
      if (
        !space(w.hall, g, x, y, px, py, 0.34) ||
        !clear(g.x, g.y, x, y, 0.33, w.hall)
      )
        continue;
      g.sprint = { age: 0, dx, dy, lean: 0 };
      g.nextSprint = w.time + (g.enraged ? 1.98 : 2.52);
      g.flank = -(side || g.flank);
      g.fixation = 0;
      g.path = null;
      g.think = 0;
      w.fx("dragHeel", point(g));
      return true;
    }
    g.nextSprint = w.time + 0.23;
    return false;
  }
  function sprint(w, g, dt, px, py) {
    const s = g.sprint;
    const before = s.age;
    const wind = 0.19,
      run = 0.38;
    s.age += dt;
    const progress = ease((s.age - wind) / run);
    s.lean = ease(s.age / wind) * (1 - ease((progress - 0.7) / 0.3));
    if (before < wind && s.age >= wind) w.fx("stride", point(g));
    const delta = progress - ease((before - wind) / run);
    const length = delta * hypot(s.dx, s.dy);
    const steps = Math.ceil(length / 0.1);
    let blocked = false;
    for (let i = 0; i < steps; i++) {
      const x = g.x + (s.dx * delta) / steps,
        y = g.y + (s.dy * delta) / steps;
      if (
        !space(w.hall, g, x, y, px, py) ||
        !clear(g.x, g.y, x, y, 0.3, w.hall)
      ) {
        blocked = true;
        break;
      }
      g.x = x;
      g.y = y;
      g.walk += (length * Math.PI) / (steps * 1.2);
    }
    if (length) g.stride = 1;
    if (blocked || progress === 1) {
      g.sprint = null;
      g.step = g.walk + Math.PI;
      g.rest = 0.14;
      w.fx("stride", point(g));
    }
  }
  function prepare(w, g, d, front, px, py, travel) {
    const m = moves[g.i],
      h = w.hall;
    const split = g.i === 2 && g.enraged && !w.assist;
    const late = split && g.round % 2 === 1;
    const pounce = g.i === 1 && !w.assist && h.reload > 0.09;
    const extra = (late ? 0.27 : 0) + (w.assist ? 0.27 : 0);
    g.attack = 0.001;
    g.lock = (split ? 0.21 : pounce ? 0.215 : m.lock) + extra;
    g.wind = (split ? 0.68 : pounce ? 0.63 : m.wind) + extra;
    g.recover = split && !late ? 1.16 : m.recover;
    g.drive = travel;
    g.flight = g.i === 1 && travel > m.travel ? 0.31 : m.flight;
    g.line = front;
    g.sting = -g.sting;
    g.struck = false;
    g.blocked = false;
    g.startX = px;
    g.startY = py;
    g.startHeading = front;
    g.moveX = g.moveY = 0;
    g.round++;
    g.fixation = 0;
    if (g.i === 2) {
      // One diagonal step into the retreat lane before the second knock.
      // Only take a side if a player-width gap remains on the opposite side.
      const tangent = w.player.vx * cos(front) - w.player.vy * sin(front);
      const dir = abs(tangent) > 0.32 ? Math.sign(tangent) : g.flank;
      const dx = cos(front) * dir,
        dy = -sin(front) * dir;
      const len = min(0.51, 0.34 * d);
      const x = g.x + dx * len,
        y = g.y + dy * len;
      if (
        d > 1.2 &&
        space(h, g, x, y, px, py) &&
        clear(g.x, g.y, x, y, 0.33, h) &&
        clear(px, py, px - dx * 1.08, py - dy * 1.08, 0.25, h) &&
        open(px - dx * 1.08, py - dy * 1.08, 0.25, h)
      ) {
        g.moveX = dx * len;
        g.moveY = dy * len;
        g.sting = dir;
      }
    }
    voice(w, g, "Prime");
    w.fx(["plateWind", "palmTap", "knock"][g.i], point(g));
  }
  function committed(w, g, dt, px, py) {
    const h = w.hall,
      m = moves[g.i],
      before = g.attack;
    g.attack += dt;
    const crossed = (t) => before < t && g.attack >= t;
    if (g.i === 1 && crossed(0.194)) w.fx("palmTap", point(g));
    if (before < g.lock) {
      if (g.i === 2) {
        const step = ease(g.attack / g.lock) - ease(before / g.lock);
        const x = g.x + step * g.moveX,
          y = g.y + step * g.moveY;
        if (space(h, g, x, y, px, py)) {
          g.x = x;
          g.y = y;
        }
      }
      const target = atan2(px - g.x, py - g.y);
      g.yaw += angle(target - g.yaw) * min(1, dt * 9.2);
      if (crossed(g.lock)) {
        // Lock the direction actually shown. No tracking after this frame.
        g.line = g.yaw;
        g.lockX = px;
        g.lockY = py;
        if (!g.i && w.time >= g.nextPhoto) photograph(w, g, pose(g));
        else w.fx(["shutter", "keyStop", "knock"][g.i], point(g));
      }
    }
    if (crossed(g.wind)) {
      w.fx(["expose", "stride", "hinge"][g.i], point(g));
      // A cancelled wind-up must not consume a take.
      voice(w, g, g.cries++ % 2 ? "Rush" : "Strike");
    }
    const end = g.wind + g.flight;
    if (g.attack >= g.wind && before < end) {
      const along = sin(g.line),
        up = cos(g.line);
      const p = (g.attack - g.wind) / g.flight,
        q = (before - g.wind) / g.flight;
      const delta = g.drive * (ease(p) - ease(q));
      // Even at 30 Hz a long leap can cover more than a body radius in
      // one frame. Stop at the first obstacle, including a dodging player.
      const steps = g.i === 1 ? Math.ceil(delta / 0.1) : 1;
      for (let i = 0; !g.blocked && i < steps; i++) {
        const x = g.x + along * (delta / steps),
          y = g.y + up * (delta / steps);
        if (space(h, g, x, y, px, py) && clear(g.x, g.y, x, y, 0.298, h)) {
          g.x = x;
          g.y = y;
        } else g.blocked = true;
      }
      const dx = px - g.x,
        dy = py - g.y;
      const ahead = dx * along + dy * up;
      // The gloves leave the floor before reaching forward. Give a
      // point-blank counter the same opportunity as on a short leap.
      const fraction = g.i === 2 ? 0.81 : g.i === 1 && !w.assist ? 0.32 : 0.22;
      if (
        !g.struck &&
        p >= fraction &&
        ahead > 0 &&
        ahead < m.reach &&
        abs(dx * up - dy * along) < m.width &&
        clear(g.x, g.y, px, py, 0.035, h)
      ) {
        hurt(w, g, px, py);
        g.struck = true;
      }
    }
    if (crossed(end)) {
      w.fx(["plateDrop", "palmSlide", "shellSlam"][g.i], point(g));
      if (g.i === 0) {
        // Count the player's actual retreat along the initial view line.
        // A blocked lunge or a sidestep is not a step backwards.
        const retreat =
          (px - g.startX) * sin(g.startHeading) +
          (py - g.startY) * cos(g.startHeading);
        g.backSteps = retreat > 0.64 && !g.struck ? min(2, g.backSteps + 1) : 0;
      }
      if (g.i === 1) {
        const across =
          (px - g.lockX) * cos(g.line) - (py - g.lockY) * sin(g.line);
        const dir = !g.struck && abs(across) > 0.51 ? Math.sign(across) : 0;
        g.arc = dir && dir === g.lastSide ? dir : 0;
        g.lastSide = dir;
      }
    }
    if (g.attack >= end + g.recover) {
      g.attack = 0;
      g.path = null;
      g.think = 0;
      g.rest = w.assist ? 0.48 : 0.19;
      g.feinted = false;
      g.feint = 0;
    }
  }
  // The hotel calls this before its shared path finder. Movement is mutually
  // exclusive with the locked strike and the vulnerable recovery.
  function act(w, g, dt, x, y, d, front, line) {
    if (g.sprint) {
      sprint(w, g, dt, x, y);
      return true;
    }
    if (g.attack) {
      committed(w, g, dt, x, y);
      return true;
    }
    if (g.rest > 0) return true;
    if (g.feint > 0) {
      g.feint = max(0, g.feint - dt);
      g.yaw += angle(front - g.yaw) * min(1, dt * 9);
      return true;
    }
    if (evade(w, g, dt, d, front, x, y, line)) return true;
    const m = moves[g.i];
    if (!line) return false;
    if (!g.i && startSprint(w, g, d, front, x, y)) return true;
    let travel = g.i === 2 && g.enraged && !w.assist ? 1.7 : m.travel;
    const range =
      travel + m.reach - (g.i === 0 && g.backSteps >= 2 ? 0.61 : 0.13);
    if (d > range) {
      // Sight through the piano legs is not a clear lane. Pick a landing
      // point now, then keep the same two taps and locked sidestep window.
      if (
        g.i !== 1 ||
        w.assist ||
        d > 4.92 ||
        !clear(g.x, g.y, x, y, 0.32, w.hall)
      )
        return false;
      travel = max(travel, d - 1.02);
    }
    const delta = angle(front - g.yaw);
    g.yaw += delta * min(1, dt * 9.7);
    if (abs(delta) > 0.39) return true;
    if (
      g.i === 1 &&
      !g.feinted &&
      g.round % 2 === 1 &&
      !w.assist &&
      !w.hall.reload &&
      d > 1.65
    ) {
      g.feinted = true;
      g.feint = 0.34;
      w.fx("palmTap", point(g));
      return true;
    }
    if (g.i === 0 && g.backSteps >= 2) g.backSteps = 0;
    prepare(w, g, d, front, x, y, travel);
    return true;
  }
  return act;
}

export { moves, cancelMove, chase, counter, openValve };
