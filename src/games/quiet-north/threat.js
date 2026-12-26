import { Chase } from "./chase.js";
import { hallX, hallY } from "./geography.js";
import { clamp, smoothRange } from "./math.js";
import banks from "./data/dread.json" with { type: "json" };

const reveals = ["guest", "salon", "ward"];
const chaseIn = 9.08;
const residents = ["photographer", "pianist", "well"];
const intensity = [0.84, 0.78, 0.82];
const secondPhase = [1.073, 1.102, 1.049];
const hold = [0.58, 0.075, 0.49];

// The cut and the live encounter are the same threat. The last chord ends
// when the cornice hits the Passenger, before the player gets up.
export function threat(w) {
  if (w.fall || w.ending || w.collapse >= 0 || w.under) return null;
  const { x, y } = w.player,
    cut = w.reel;
  if (cut?.id === "unlock") {
    if (cut.t < 0) return null;
    return {
      part: 4,
      exit: cut.t,
      pressure: smoothRange(3.2, 10.45, cut.t),
    };
  }
  if (cut?.id === "tram") {
    if (cut.t < 0) return null;
    return {
      part: 3,
      pressure: smoothRange(0, Chase.land, cut.t),
      approach: cut.t,
    };
  }
  if (cut?.id === "runout") {
    return cut.t < Chase.impact ? { part: 3, pressure: 1 } : null;
  }
  const hunt = w.line?.hunt;
  if (hunt) {
    return {
      part: 3,
      pressure: 1 - smoothRange(2.25, 13, Math.hypot(x - hunt.x, y - hunt.y)),
    };
  }
  if (y <= 189 || y >= 213 || !w.hall) return null;
  const index = reveals.indexOf(cut?.id);
  const guest =
    index < 0
      ? w.hall.guards.find((g) => g.active && !g.death)
      : w.hall.guards[index];
  if (!guest || guest.death) return null;
  const d = Math.hypot(guest.x + hallX - x, guest.y + hallY - y);
  return {
    part: guest.i,
    guest,
    pressure: clamp(
      1 - smoothRange(1.8, 15, d) + (guest.attack > 0 ? 0.21 : 0),
    ),
  };
}

// Load each section during the walk that precedes it. A retry can send us
// back to the lake, but never back into a completed hotel encounter.
export function scoreSection(w, current) {
  if (w.line?.swept) return null;
  if (w.reel?.id === "unlock") return "gate";
  if (w.hall?.crushed || w.hall?.departed || w.player.y >= 214) return "ridge";
  if (w.hall?.kills === 3) return "gate";
  const y = w.player.y;
  if (y >= 112 || current === "hotel") return "hotel";
  // Start decoding on the latch. A little distance between the end of
  // the fade and the release avoids reloading if the player turns around.
  return (w.doorStarted || y >= 5) && y < (current === "snow" ? 88 : 79)
    ? "snow"
    : null;
}

function snowLevel(w) {
  if (!w || w.fall || w.ending || w.under) return 0;
  const { x, y } = w.player;
  const shot = w.reel;
  if (shot?.id === "threshold") return shot.t >= 1.81 ? 0.86 : 0;
  if (y < 5 && x > 0) return 0;
  const level = shot?.id === "tree" ? 0.38 : shot?.id === "prints" ? 0.62 : 1;
  return level * (1 - smoothRange(65, 79, y));
}

// The reveal is a one-shot synchronised to the car. A separate loop starts
// below its last chord and keeps its sample position when control returns.
export function threatMusic(ctx, bus, buffer, section) {
  const cues = banks[section];
  if (
    !cues ||
    !Object.values(cues).every(
      ([start, len]) => start + len <= buffer.duration * 1000,
    )
  )
    return null;
  const playing = new Map(),
    tails = new Set();
  let next = -1,
    arrivalStarted = false,
    exitStarted = false;
  function start(name, offset) {
    const [begin, length] = cues[name];
    const source = ctx.createBufferSource(),
      level = ctx.createGain(),
      filter = ctx.createBiquadFilter();
    source.buffer = buffer;
    source.loop = name !== "suspended" && name !== "lastPlate";
    source.loopStart = begin / 1000;
    source.loopEnd = (begin + length) / 1000;
    level.gain.value = 0;
    // The Passenger's drums carry most of their energy below 180 Hz.
    // Bring the string attacks up with the same node used for distance
    // filtering elsewhere, keeping the low end out of the limiter.
    if (name === "pursuit") {
      filter.type = "highshelf";
      filter.gain.value = 8.5;
    } else {
      filter.type = "lowpass";
      filter.Q.value = 0.18;
    }
    source.connect(filter).connect(level).connect(bus);
    const track = { source, level, filter };
    playing.set(name, track);
    source.onended = track.release = () => {
      source.onended = null;
      source.disconnect();
      filter.disconnect();
      level.disconnect();
      tails.delete(track);
      if (playing.get(name) === track) playing.delete(name);
    };
    const at = source.loopStart + offset;
    if (source.loop) source.start(ctx.currentTime, at);
    else source.start(ctx.currentTime, at, source.loopEnd - at);
    return track;
  }
  function mix(name, volume, hz, offset = 0, rate = 1, change = 0.08) {
    if (!cues[name]) return;
    let track = playing.get(name);
    if (!volume) {
      if (!track) return;
      playing.delete(name);
      tails.add(track);
      track.level.gain.setTargetAtTime(0, ctx.currentTime, 0.046);
      track.source.stop(ctx.currentTime + 0.28);
      return;
    }
    if (!track) track = start(name, offset);
    if (track.volume !== volume) {
      track.level.gain.setTargetAtTime(volume, ctx.currentTime, change);
      track.volume = volume;
    }
    if (track.rate !== rate) {
      track.source.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.41);
      track.rate = rate;
    }
    if (track.hz !== hz) {
      track.filter.frequency.setTargetAtTime(hz, ctx.currentTime, 0.135);
      track.hz = hz;
    }
  }
  function reset() {
    for (const track of [...playing.values(), ...tails]) {
      track.source.stop();
      track.release();
    }
    next = -1;
    arrivalStarted = exitStarted = false;
  }
  return {
    update(state, w) {
      const t = ctx.currentTime;
      if (cues.firstSnow) {
        if (w && t < next) return;
        next = t + 0.095;
        const gain = snowLevel(w);
        mix("firstSnow", gain, 16400, 0, 1, gain < 0.7 ? 0.22 : 0.48);
        return;
      }
      if (state?.approach == null) arrivalStarted = false;
      if (state?.exit == null) exitStarted = false;
      if (!state && !playing.size) return;
      if (t < next && state) return;
      next = t + 0.055;
      const { part = -1, pressure = 0, approach: a } = state || {};
      // On resume, the audio clock can finish a few frames before the film.
      // Once the one-shot ends, leave the chase loop alone for that gap.
      const gate = state?.exit;
      const last =
        cues.lastPlate &&
        gate != null &&
        gate < cues.lastPlate[1] / 1000 &&
        (!exitStarted || playing.has("lastPlate"));
      if (last) exitStarted = true;
      mix("lastPlate", last ? 0.971 : 0, 14500, gate);
      const reveal =
        cues.suspended &&
        a != null &&
        a < cues.suspended[1] / 1000 &&
        (!arrivalStarted || playing.has("suspended"));
      if (reveal) arrivalStarted = true;
      const race = part === 3 && (a == null || a >= chaseIn);
      const impact = reveal
        ? 1 - smoothRange(0.06, 0.39, Math.abs(a - Chase.land))
        : 0;
      // Leave a hole between the audible lock and the charge. The pianist
      // nearly stops playing. Keep the loop running so the downbeat survives.
      const g = state?.guest;
      const held = g && g.attack >= g.lock && g.attack < g.wind;
      const lunging = g && g.attack >= g.wind && g.attack < g.wind + g.flight;
      for (let i = 0; i < residents.length; i++) {
        const volume = (intensity[i] + 0.15 * pressure) * (held ? hold[i] : 1);
        mix(
          residents[i],
          i === part ? volume : 0,
          7100 + 7400 * pressure,
          0,
          g?.enraged ? secondPhase[i] : 1,
          held ? 0.023 : lunging ? 0.032 : 0.079,
        );
      }
      mix(
        "suspended",
        reveal
          ? (0.64 - 0.29 * impact) * (1 - 0.79 * smoothRange(chaseIn, 11.17, a))
          : 0,
        12500,
        a,
      );
      // A clean sprint opens a 13–16 m gap. Keep the pulse and upper
      // strings audible there, with headroom for the last few metres.
      mix(
        "pursuit",
        race
          ? (0.7 + 0.15 * pressure) *
              (a == null ? 1 : 0.36 + 0.64 * smoothRange(chaseIn, 11.17, a))
          : 0,
        209 - 48 * pressure,
        a == null ? 0 : Math.max(0, a - chaseIn),
      );
    },
    reset,
  };
}
