import { gunPath } from "./exit-motion.js";
import { voiceCues, mouth } from "./resident-voice.js";
import { Chase } from "./chase.js";
import { smoothRange } from "./math.js";
import { altitude, tramPose } from "./geography.js";
import cues from "./data/events.json" with { type: "json" };

// The first strike and the wood tearing loose are separate. Leave the
// loudest transient for the trunk hitting the other bank.
const levels = {
  rockslide: 0.58,
  branch: 0.72,
  splinter: 0.345,
  rebound: 0.412,
  swingPine: 0.375,
  pineLand: 0.861,
  powder: 0.185,
  concierge: 0.56,
  magazine: 0.33,
  slide: 0.43,
  lineRings: 0.266,
  receiverUp: 0.391,
  dialTone: 0.11,
  lineBreath: 0.239,
  phoneBrake: 0.171,
  lineCut: 0.27,
  receiverDown: 0.36,
  trolley: 0.372,
  whine: 0.247,
  tramBrake: 0.433,
  strain: 0.16,
  unhook: 0.47,
  swingCar: 0.233,
  passengerLand: 0.93,
  scrape: 0.38,
  snatch: 0.567,
  fault: 0.409,
  avalanche: 0.312,
  impactIce: 0.535,
  cornice: 0.496,
  plateWind: 0.58,
  shutter: 0.76,
  dragHeel: 0.39,
  expose: 0.6,
  plateDrop: 0.57,
  palmTap: 0.51,
  palmStep: 0.31,
  keyStop: 0.72,
  stride: 0.49,
  palmSlide: 0.52,
  steel: 0.46,
  knock: 0.72,
  hinge: 0.61,
  shellSlam: 0.87,
  bodyDrop: 0.74,
  limbDrop: 0.71,
  vaultDrop: 0.81,
  drawAgain: 0.52,
  gateStop: 0.83,
  reachGate: 0.62,
  gripSteel: 0.78,
  wrench: 0.91,
  lostSteel: 0.83,
  clutch: 0.513,
  resist: 0.484,
  fling: 0.684,
  walnut: 0.958,
  clink: 0.598,
  stagger: 0.415,
  gasping: 0.361,
  dragIron: 0.47,
  keyRing: 0.42,
  key0: 0.39,
  key1: 0.44,
  key2: 0.47,
  bolt0: 0.52,
  bolt1: 0.58,
  bolt2: 0.66,
  hoist: 0.41,
  haul: 0.51,
};

// If the local AAC bank is unavailable these cues use the existing live instruments.
const alternate = {
  lineCut: "short",
  tramBrake: "brake",
  strain: "tension",
  rebound: "gravel",
  pineLand: "rumble",
  scrape: "cloth",
  drawAgain: "slide",
  gateStop: "lockSlide",
  reachGate: "cloth",
  gripSteel: "hinge",
  wrench: "breach",
  lostSteel: "steel",
  clutch: "cloth",
  resist: "breath",
  fling: "cloth",
  walnut: "lockSlide",
  clink: "steel",
  stagger: "breath",
  gasping: "breath",
  dragIron: "hinge",
  key0: "keyRing",
  key1: "keyRing",
  key2: "keyRing",
  bolt0: "lockSlide",
  bolt1: "lockSlide",
  bolt2: "lockSlide",
  hoist: "winch",
  haul: "winch",
};
export const fallbackEffect = (key) =>
  voiceCues.get(key)?.fallback ?? alternate[key] ?? key;

const cable = new Set(["trolley", "whine", "tramBrake", "strain", "swingCar"]);
const inEar = new Set(["dialTone", "lineBreath", "phoneBrake", "lineCut"]);
export function eventBank(ctx, buffer, play, route) {
  if (
    !Object.values(cues).every(
      ([start, len]) => start + len <= buffer.duration * 1000,
    )
  )
    return null;
  let steps = 0,
    calls = 0,
    palms = 0,
    ringing,
    next = 0;
  const moving = new Map(),
    voices = new Map();

  function trigger(name, pos, w, random) {
    let take = name,
      gain = levels[name],
      rate = 1;
    // The lake has its own muffled answer to a knock through the ice.
    if (name === "knock" && !(w?.player?.y > 189 && w.player.y < 213))
      return false;
    const voice = voiceCues.get(name);
    if (voice) {
      gain = voice.gain * (w?.reel?.id === "unlock" ? 0.82 : 1);
      rate = 0.938 + random() * 0.119;
    } else if (name === "palmStep") {
      take = "palmStep" + (palms++ % 4);
      rate = 0.859 + random() * 0.235;
    } else if (name === "dragHeel" || name === "steel") {
      rate = 0.87 + random() * 0.22;
    }
    const hunt = w?.line?.hunt;
    const tram = w?.reel?.id === "tram";
    const growl = name === "passengerCry" || name === "airIntake";
    if (growl || name === "talon") {
      const near = hunt
        ? 1 -
          smoothRange(
            2,
            12,
            Math.hypot(w.player.x - hunt.x, w.player.y - hunt.y),
          )
        : 0.56;
      const variant = calls % 2;
      if (name === "talon") {
        take = "talon" + (steps++ % 4);
        gain = 0.157 + 0.241 * near;
        rate = 0.704 + 0.189 * random() + 0.13 * near;
      } else if (name === "airIntake") {
        take = tram || variant ? "throat" : "rasp";
        gain = tram ? 0.194 : 0.233 + 0.22 * near;
        rate = 0.88 + random() * 0.106;
      } else {
        const underCar = tram && w.reel.t < 5;
        take = underCar ? "rasp" : tram || !variant ? "cry" : "spring";
        gain = underCar ? 0.326 : 0.308 + 0.153 * near;
        rate = underCar ? 1.19 : 0.899 + 0.12 * random();
      }
      if (growl && !tram) calls++;
    }
    const range = cues[take];
    if (!range || !gain) return false;
    if (name === "receiverUp" && ringing) {
      ringing.stop(ctx.currentTime + 0.018);
      ringing = null;
    }
    const flight = name === "fling" && w?.reel?.id === "unlock";
    if (w?.reel?.id === "unlock") {
      if (name === "shutter" && w.reel.t > 9) gain *= 1.26;
      if (name === "gateStop" && w.reel.t < 6) gain *= 0.56;
      if (name === "gateStop" && w.reel.t > 10) rate = 0.748;
      if (name === "dragIron") gain *= 0.61;
      if (name === "vaultDrop") gain *= 0.827;
    }
    if (name === "keyRing") rate = 0.89 + 0.18 * random();
    if (name === "magazine") rate = w?.hall?.reload > 0.5 ? 0.938 : 1.07;
    if (name === "lineRings" && w?.player?.y < 224) gain *= 0.61;
    const chasing = hunt && !w.reel && (growl || name === "talon");
    // The hotel is much smaller than the cable line. Let the listener
    // hear the distance closing while keeping lock cues at full level.
    // Use the room coordinates for the moving disarm, even during the
    // camera turn. The two bounces remain fixed to the walnut console.
    const passing =
      w?.reel?.id === "unlock" &&
      (name === "fling" ||
        name === "shutter" ||
        name === "plateWind" ||
        name === "dragHeel");
    const footfall =
      name === "palmStep" || name === "dragHeel" || name === "steel";
    const nearby = (voice || footfall) && !w?.reel;
    const target = route(
      pos,
      "fx",
      nearby ? "resident" : voice || chasing || passing ? "hunt" : "focus",
    );
    // The final cry is buried at the moment the ice hits.
    const duration =
      growl && w?.reel?.id === "runout"
        ? Math.min(
            range[1] / 1000,
            Math.max(0, Chase.impact - w.reel.t + 0.064) * rate,
          )
        : range[1] / 1000;
    const src = play(
      buffer,
      target,
      gain,
      range[0] / 1000,
      duration,
      rate,
      inEar.has(name) ? 0.574 : 0,
    );
    if (!src) return false;
    if (name === "lineRings") ringing = src;
    if (voice) {
      voices.get(voice.index)?.stop(ctx.currentTime + 0.039);
      voices.set(voice.index, src);
    }
    if (flight || voice || (cable.has(name) && tram) || (growl && chasing)) {
      moving.set(src, {
        target,
        flight,
        cabin: tram,
        resident:
          voice &&
          ((voice.index === 0 && w?.hall?.returning) ||
            w?.hall?.guards?.[voice.index]),
      });
      src.addEventListener(
        "ended",
        () => {
          moving.delete(src);
          if (voice && voices.get(voice.index) === src)
            voices.delete(voice.index);
        },
        { once: true },
      );
    }
    return true;
  }

  function update(w) {
    if (!moving.size || ctx.currentTime < next) return;
    const t = ctx.currentTime;
    next = t + 0.032;
    for (const { target, cabin, resident, flight } of moving.values()) {
      if (resident && target.positionX) {
        const [x, y, z] = mouth(resident);
        target.positionX.setTargetAtTime(x, t, 0.022);
        target.positionY.setTargetAtTime(y, t, 0.022);
        target.positionZ.setTargetAtTime(z, t, 0.022);
        continue;
      }
      // Wind and the falling stone stay in world space. The cable and a
      // sustained growl move even as the listener turns to look behind.
      const p = flight
        ? w.reel?.id === "unlock"
          ? gunPath(w.reel.t)
          : null
        : cabin
          ? w.reel?.id === "tram"
            ? tramPose(w.reel.t)
            : null
          : w.line?.hunt;
      if (!p || !target.positionX) continue;
      target.positionX.setTargetAtTime(p.x, t, 0.022);
      target.positionY.setTargetAtTime(p.y, t, 0.022);
      target.positionZ.setTargetAtTime(
        cabin || flight ? p.z : altitude(p.y) + 1.31,
        t,
        0.022,
      );
    }
  }
  return {
    trigger,
    update,
    reset() {
      steps = calls = palms = 0;
      voices.clear();
      ringing = null;
      moving.clear();
    },
  };
}
