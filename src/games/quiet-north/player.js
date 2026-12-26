import { afterimage, whiteout } from "./photograph.js";
import { QN } from "./world.js";
import { displayClock, projection } from "./projection.js";
import { Bridge04 } from "./bridge.js";
import { NorthLibrary } from "./library.js";
import { NightShift } from "./hotel.js";
import { BorealCut } from "./cuts.js";
import { Audio04 } from "./audio.js";
import { loadNorth } from "./stage.js";
import * as THREE from "three";
import * as QNTiming from "./timeline.js";
import timing from "./data/timing.json" with { type: "json" };

// Resolve to content-hashed URLs at build time. This does not fetch the films.
const films = import.meta.glob("./films/*.mp4", {
  eager: true,
  query: "?url",
  import: "default",
});

const $ = (id) => document.getElementById(id);
// The game uses its canonical British English copy across all portfolio entry routes.
const copy = JSON.parse($("game-copy").content.textContent);
$("game-copy").remove();
const { lines, words } = copy;
const w = new QN.World(document.documentElement.lang, copy);
const tr = (key) => words[key] || "";
const keys = new Set(),
  canvas = $("world"),
  bindings = new AbortController();
let stage,
  sound,
  live = false,
  paused = false,
  reading = false,
  closed = false,
  raf = 0,
  last = 0,
  bank = 0,
  subEnd = 0,
  capEnd = 0,
  activeCaption = null,
  holding = false;
const screening = projection(w, $("reel"), films);
const display = displayClock();
const set = (id, s) => {
  if ($(id).textContent !== s) $(id).textContent = s;
};
const on = (el, type, f) =>
  el.addEventListener(type, f, { signal: bindings.signal });
const active = () => live && !paused && !reading && !closed;
// Ask for pointer lock again after a browser interruption. Edge motion is
// reserved for browsers that decline pointer lock.
let edge = 0,
  edgeTime = 0,
  requestUntil = 0;
const looking = () =>
  active() &&
  !w.reel &&
  !w.grabWait &&
  (!w.knee || w.knee > 4.08) &&
  w.intro >= 8.6 &&
  !w.reach &&
  !w.ending &&
  !w.fall &&
  w.collapse < 0;
const sensitivity = () => w.sensitivity * (1 - 0.334 * w.hall.ads);
function forgetEdge() {
  edge = edgeTime = 0;
}
function clear() {
  keys.clear();
  holding = document.pointerLockElement === canvas;
  forgetEdge();
  bank = 0;
  display.reset();
  last = performance.now();
}
function cursor() {
  if (
    !active() ||
    document.pointerLockElement ||
    !document.hasFocus() ||
    !canvas.requestPointerLock ||
    performance.now() < requestUntil
  )
    return;
  canvas.focus({ preventScroll: true });
  requestUntil = performance.now() + 720;
  try {
    canvas.requestPointerLock()?.catch(() => {
      requestUntil = 0;
    });
  } catch {
    requestUntil = 0;
  }
}
function pan(dt) {
  if (!edge) return;
  if (document.pointerLockElement || !looking()) {
    forgetEdge();
    return;
  }
  edgeTime += dt;
  // The first part of a sweep is always 1:1. Push gently into an edge to
  // continue turning at a fixed angular speed, independent of frame rate.
  const t = Math.min(1, Math.max(0, (edgeTime - 0.08) / 0.21));
  w.player.look(dt * 1140 * edge * t * t * (3 - 2 * t) * sensitivity(), 0);
}
function release() {
  clear();
  holding = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
let closePanel = null;
function dispose() {
  if (closed) return;
  closed = true;
  live = false;
  closePanel?.();
  closePanel = null;
  bindings.abort();
  cancelAnimationFrame(raf);
  release();
  screening.clear();
  sound?.dispose();
  stage?.dispose();
}
function terminate() {
  try {
    dispose();
  } finally {
    location.replace($("home").href);
  }
}
on(window, "pagehide", dispose);
// Read the same controls that were available before importing the engine.
const settingsEl = $("settings");
const presetBadge = $("preset-badge");
w.qualityManual = settingsEl.dataset.qualityManual === "true";
const writePref = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage denial in private or sandboxed sessions.
  }
};
function syncPresetBadge() {
  if (!presetBadge) return;
  const qLabel =
    settingsEl
      .querySelector('input[name="quality"][value="' + w.quality + '"]')
      ?.parentElement?.textContent?.trim() || w.quality;
  const cVal = String(w.fpsCap);
  const cLabel =
    settingsEl
      .querySelector('input[name="fpsCap"][value="' + cVal + '"]')
      ?.parentElement?.textContent?.trim() || cVal;
  presetBadge.textContent =
    qLabel + " · " + cLabel + (w.fpsCap === 0 ? "" : " FPS");
}
for (const input of settingsEl.querySelectorAll("input")) {
  const id = input.name;
  const owner = id in w.volumes ? w.volumes : w;
  function apply(event) {
    if (input.type === "radio") {
      if (!input.checked) return;
      owner[id] = id === "fpsCap" ? Number(input.value) : input.value;
      if (event) {
        if (id === "quality") {
          w.qualityManual = true;
          settingsEl.dataset.qualityManual = "true";
          writePref("qn:quality", w.quality);
        } else if (id === "fpsCap") {
          writePref("qn:fpsCap", String(w.fpsCap));
        }
        display.reset();
      }
      syncPresetBadge();
      return;
    }
    owner[id] = input.type === "checkbox" ? input.checked : input.valueAsNumber;
    if (id === "reduced")
      document.documentElement.dataset.reduced = String(w.reduced);
    if (id === "subtitles" && !w.subtitles) {
      set("cap", "");
      set("sub", "");
    }
  }
  apply(null);
  on(input, "input", apply);
}
function schedule() {
  cancelAnimationFrame(raf);
  if (active()) raf = requestAnimationFrame(frame);
}
// Escape also releases pointer lock at the browser level. If we recapture it
// on keydown, the same press can cause an unlock and open Settings again.
function returnToGame(event) {
  canvas.focus({ preventScroll: true });
  if (event?.code !== "Escape" && event?.type !== "cancel") cursor();
}
function pause(state, event) {
  if (!live || reading || closed || state === paused) return;
  paused = state;
  clear();
  $("pause").hidden = !paused;
  $("hud").hidden = paused;
  canvas.inert = state;
  if (state) {
    release();
    $("pause").scrollTop = 0;
    $("resume").focus();
  } else returnToGame(event);
  screening.pause(state);
  sound?.pause(state);
  schedule();
}
on($("resume"), "click", () => pause(false));
on($("exit"), "click", terminate);
w.panel = (a) => {
  reading = true;
  schedule();
  release();
  sound?.pause(true);
  $("hud").hidden = true;
  const close = (event) => {
    closePanel = null;
    reading = false;
    clear();
    if (closed) return;
    if (document.hidden || !document.hasFocus()) {
      pause(true);
      return;
    }
    sound?.pause(false);
    $("hud").hidden = false;
    returnToGame(event);
    schedule();
  };
  closePanel = (a === "winch" ? Bridge04 : NorthLibrary).open(w, w.lang, close);
};
w.fx = (name, point) => sound?.fx(name, point);
let pendingSpeech = [],
  voiceEnd = 0,
  activeLine = null;
const escapeKey = /^(Key[WASD]|ShiftLeft|ShiftRight)$/;
w.clean = (preserveRun = false) => {
  const held = preserveRun ? [...keys].filter((k) => escapeKey.test(k)) : [];
  clear();
  for (const key of held) keys.add(key);
  subEnd = capEnd = voiceEnd = 0;
  pendingSpeech.length = 0;
  activeLine = null;
  sound?.reset?.();
};
w.caption = (id, seconds = 2.6) => {
  if (w.subtitles) {
    activeCaption = id;
    set("cap", "[" + tr(id) + "]");
    capEnd = w.time + seconds;
  }
};
function narrate(id, pos) {
  const v = lines[id];
  const seconds = timing[id];
  voiceEnd = w.time + seconds + 0.31;
  activeLine = id;
  sound?.say(id, pos);
  if (w.subtitles) {
    set("sub", v);
    subEnd = w.time + seconds;
  }
}
// A sprint can start the next shot mid-sentence. Keep observations that
// belong to both shots, but never announce a threat after the encounter.
const continuesInto = {
  shoreWet: "hotel",
  shoreDry: "hotel",
  shoreClock: "hotel",
  horrorGames: "salon",
  actuallyHere: "salon",
  disarmed: "depart",
  blindedAgain: "depart",
};
w.changing = (next) => {
  pendingSpeech.length = 0;
  capEnd = 0;
  if (next && continuesInto[activeLine] === next && voiceEnd > w.time) return;
  if (voiceEnd > w.time + 0.25) subEnd = Math.min(w.time + 0.39, subEnd);
  voiceEnd = Math.min(w.time + 0.57, voiceEnd);
  sound?.clearVoice?.();
};
const urgent = new Set([
  "slope",
  "secondFall",
  "clearSlope",
  "whoThere",
  "outside",
  "outsideSeen",
  "reception",
  "keys",
  "presence",
  "familiar",
  "tracks",
  "returnHeel",
  "ahead",
  "tram",
  "tramSound",
  "cabinStop",
  "survived",
  "sameLine",
  "lineCut",
  "secondTry",
  "onBridge",
  "onSpan",
  "backAgain",
  "slip",
  "threeKeys",
  "disarmed",
  "blindedAgain",
  "horrorGames",
  "actuallyHere",
  "warning",
]);
const summitSpeech = new Set(QNTiming.summitLines.map(([, id]) => id));
w.play = (id, pos) => {
  if (!lines[id]) return;
  if (w.collapse >= 0 && !summitSpeech.has(id)) return;
  if (urgent.has(id) || summitSpeech.has(id)) {
    pendingSpeech.length = 0;
    narrate(id, pos);
    return;
  }
  if (voiceEnd > w.time) {
    const ttl = ["pace", "firstBell", "doorTime"].includes(id) ? 1.8 : 4.23;
    pendingSpeech.push({
      id,
      pos,
      expires: w.time + ttl,
      y: w.player.y,
      scene: w.reel?.id,
    });
    if (pendingSpeech.length > 2) pendingSpeech.shift();
    return;
  }
  narrate(id, pos);
};
function resolveSpeech() {
  if (w.fall || w.ending || w.collapse >= 0) {
    pendingSpeech.length = 0;
    return;
  }
  while (pendingSpeech.length && w.time >= voiceEnd) {
    const { id, pos, expires, y, scene } = pendingSpeech.shift();
    if (
      w.time > expires ||
      Math.abs(w.player.y - y) > (id === "onePath" ? 12 : 7.21) ||
      (w.reel && w.reel.id !== scene)
    )
      continue;
    if (
      (id === "winch" && (w.bridge.lifting || w.bridge.repaired)) ||
      (id === "circuit" && w.hall.power) ||
      (id === "firstBell" && w.hall.kills !== 1) ||
      (id === "locked" && w.hall.kills === 3)
    )
      continue;
    narrate(id, pos);
  }
}
const hudState = {
  woundOpacity: "",
  woundDx: "",
  woundDy: "",
  pulseScale: "",
  reticleGap: "",
  reticleOpacity: "",
  cueBottom: "",
  dimOpacity: "",
};
function setStyle(el, prop, value, key) {
  if (hudState[key] === value) return;
  hudState[key] = value;
  el.style[prop] = value;
}
function setVar(el, prop, value, key) {
  if (hudState[key] === value) return;
  hudState[key] = value;
  el.style.setProperty(prop, value);
}
function combatHud(a, initial) {
  const h = w.hall,
    p = w.player,
    x = p.x - QN.hallX,
    y = p.y - 190;
  const active =
    !h.crushed && !w.reel && y > 0.25 && y < 21.89 && !w.ending && !w.fall;
  $("combat").hidden = !active;
  if (h.disarmed) $("reticle").hidden = $("cartridge").hidden = true;
  if (!active) return initial;
  const way = (dx, dy) => {
    const d = Math.atan2(dx - x, dy - y) - p.yaw;
    return Math.cos(d) > 0.81
      ? "↑"
      : Math.cos(d) < -0.82
        ? "↓"
        : Math.sin(d) > 0
          ? "→"
          : "←";
  };
  const gear = $("cartridge"),
    cross = $("reticle"),
    hurt = $("wound");
  gear.hidden = !h.picked || h.disarmed || !!p.loft;
  cross.hidden =
    !!p.loft || h.disarmed || !h.picked || !!h.reload || h.raise < 0.85;
  if (!h.picked) {
    set(
      "instruction",
      !a && y > 3.21 ? way(1.34, 4.52) + "  " + tr("deskGun") : "",
    );
    setStyle(hurt, "opacity", "0", "woundOpacity");
    return initial;
  }
  const fmt = (v) => String(v).padStart(2, "0");
  $("keyring").hidden = !!h.unlocked;
  for (const g of h.guards)
    $("ward" + g.i).classList.toggle("found", !!g.death);
  set("count", fmt(h.mag));
  set("reserve", "/  " + fmt(h.spare));
  gear.classList.toggle("low", h.hp < 35);
  gear.classList.toggle("hurt", h.hurt > 0.1);
  gear.classList.toggle("empty", !h.mag);
  const pulseVal =
    "scaleX(" +
    (0.01 + 0.99 * (h.reload ? h.reload / 1.49 : h.hp * 0.01)).toFixed(4) +
    ")";
  setStyle($("pulse"), "transform", pulseVal, "pulseScale");
  const woundVal = Math.min(
    0.94,
    h.hurt * (w.flashes ? 0.34 : 0.88) + (h.hp < 36 ? 0.21 : 0),
  ).toFixed(3);
  setStyle(hurt, "opacity", woundVal, "woundOpacity");
  if (h.hurt > 0) {
    setVar(
      hurt,
      "--dx",
      (50 + 51 * Math.sin(h.hurtAngle - p.yaw)).toFixed(2) + "%",
      "woundDx",
    );
    setVar(
      hurt,
      "--dy",
      (50 - 51 * Math.cos(h.hurtAngle - p.yaw)).toFixed(2) + "%",
      "woundDy",
    );
  }
  setVar(
    cross,
    "--g",
    (h.hit ? 7 : 9 + h.kick * 12 + p.runBlend * 6 - 4.5 * h.ads).toFixed(2) +
      "px",
    "reticleGap",
  );
  setStyle(
    cross,
    "opacity",
    (h.hit ? 1 : 0.81 - h.ads * 0.66).toFixed(3),
    "reticleOpacity",
  );
  cross.classList.toggle("hit", !!h.hit);
  cross.classList.toggle("crit", !!h.hit && h.crit);
  const hot = h.guards.find((g) => g.active && !g.death);
  let note = "";
  const hint = (x, y, id) => way(x, y) + "  " + tr(id);
  const west = () =>
    x > -3.32
      ? [-4.36, 6.58]
      : y < 10.94
        ? [x < -10.33 ? -14.36 : -7.27, 11.35]
        : [-13.234, 14.314];
  const supply = NightShift.nearbySupply(h, x, y);
  if (p.loft) {
    if (!h.guards[2].death && Math.abs(x) > 2.32)
      note = hint(13.54, 15.4, "roomIII");
  } else if (
    supply >= 0 &&
    !a &&
    h.ads < 0.55 &&
    (h.mag + h.spare < 5 ||
      (h.calm > 1.26 && hot) ||
      (x < -4.45 && y > 11.22 && !h.power))
  ) {
    const box = NightShift.supply[supply];
    const id = ["deskAmmo", "musicAmmo", "wardAmmo"][supply];
    if (!supply && x < -4.11)
      note = y > 11 ? hint(-7.25, 10.55, id) : hint(-3.628, 6.59, id);
    else if (supply === 2 && y > 17.45) note = hint(15.29, 16.73, id);
    else note = hint(box.x, box.y, id);
  } else if (h.unlocked && !h.crushed && h.gate < 1) note = tr("northDoor");
  else if (
    h.kills === 3 &&
    !a &&
    (!h.unlocked || Math.abs(x) > 3.68 || y < 16.3)
  ) {
    // Lead back to the lobby through the service door, never through the
    // blind wall underneath the gallery. Walking back over it works too.
    let goal = [0, 21];
    if (x > 4.11) {
      if (y > 17.43) goal = [15.31, 16.78];
      else if (y > 13.66)
        goal = x > 13.374 ? [15.087, 12.067] : [12.58, 12.037];
      else if (y > 11.33) goal = [7.295, 11.224];
      else if (y > 9.68) goal = x > 8.56 ? [7.03, 10.259] : [5.152, 9.962];
      else
        goal =
          x > 8.36 ? [7.96, 4.93] : x > 5.78 ? [5.16, 6.015] : [3.35, 6.63];
    } else if (x < -4.1) goal = y > 11 ? [-7.22, 10.658] : [-3.72, 6.61];
    note = hint(...goal, h.unlocked ? "goNorth" : "locks");
  } else if (w.time - h.started < 7.35 && !h.hits) note = tr("draw");
  else if (hot && !a && h.calm > 5.8 && h.calm < 10.36) {
    if (hot.i === 0)
      note = tr(
        w.light && !hot.immune
          ? "flareHint"
          : w.flashes
            ? "wristCue"
            : "flashCue",
      );
    else note = tr(hot.i === 1 ? "ivoryCue" : "valveCue");
  } else if (!hot && !a && h.kills > 0 && h.kills < 3 && h.calm > 2.76) {
    if (!h.guards[1].death) note = hint(...west(), "roomII");
    else if (!h.power)
      note = hint(
        ...(x < -4.33 && y > 11.22 ? [-12.55, 14.174] : west()),
        "fuses",
      );
    else if (x < 3.6)
      note = hint(
        ...(x < -4.3 && y > 11.22 ? [-12.34, 15.43] : west()),
        "gallery",
      );
    else note = hint(15.301, 17.419, "roomIII");
  }
  if (hot?.i === 0 && hot.charge > 0 && !w.flashes) note = tr("flashWarn");
  if (a || (initial && h.mag)) note = "";
  set("instruction", note);
  if (!p.loft && !a && h.kills < 3 && !h.mag && h.spare && !h.reload)
    return tr("reload");
  return initial;
}
function showExposure() {
  const flash = $("exposure");
  // Resolve the still while the keys turn. The shot also works with
  // streaming films disabled, without keeping a video decoder alive.
  const recall = w.reel?.id === "unlock" && !w.flashes;
  if (hudState.recall !== recall) {
    hudState.recall = recall;
    flash.toggleAttribute("data-recall", recall);
  }
  const light = afterimage(w);
  if (!light) {
    if (recall) setStyle(flash, "opacity", "0", "photoOpacity");
    if (flash.hidden !== !recall) flash.hidden = !recall;
    return;
  }
  const p = w.hall.photo;
  const age = w.time - p.at;
  const aspect = innerWidth / innerHeight;
  const x = p.insert
    ? p.x
    : 0.5 + ((p.x - 0.5) * Math.min(1.85, Math.max(1.31, aspect))) / aspect;
  const y = p.insert
    ? p.y
    : 0.5 + (p.y - 0.5) * Math.min(1.85, Math.max(1.31, aspect));
  flash.hidden = false;
  setStyle(flash, "opacity", light.toFixed(3), "photoOpacity");
  setVar(flash, "--lamp-x", (100 * x).toFixed(1) + "%", "photoX");
  setVar(flash, "--lamp-y", (100 * y).toFixed(1) + "%", "photoY");
  setVar(
    flash,
    "--negative",
    (p.memory
      ? Math.min(1, Math.max(0, (age - 0.066) / 0.163))
      : Math.min(0.88, Math.max(0, (age - whiteout) * 0.91))
    ).toFixed(3),
    "photoNegative",
  );
}
function hud() {
  showExposure();
  resolveSpeech();
  if (subEnd <= w.time) set("sub", "");
  if (capEnd <= w.time || (!w.crack && activeCaption === "thin"))
    set("cap", "");
  const a = w.action(),
    p = w.player,
    y = p.y;
  let cue = w.bridge.prompt || "";
  if (w.top) {
    w.atTop ??= w.time;
    if (w.time - w.atTop < 7.5) cue = tr("view");
  } else if (a && a !== "winch") cue = "E   ·   " + tr(a);
  else if (
    y > 66.45 &&
    y < 73.45 &&
    (70 - y) * Math.cos(p.yaw) > 0 &&
    w.crouch < 0.68
  )
    cue = tr("duck");
  else if (w.under && w.swim >= 1.28 && !w.grabWait) cue = tr("swim");
  else if (y > 331 && y < 348.93 && w.line.slide >= 0 && w.line.slide < 10.95)
    cue = tr(
      w.line.shelter
        ? w.line.hunt && !w.assist
          ? "shedRun"
          : "protected"
        : y < 340.24
          ? "shelter"
          : "leftNow",
    );
  else if (w.line.hunt && y < 332.57) {
    if (y >= 329 && w.line.attempt) cue = tr("slideHelp");
    else if (w.line.hunt.age < 2.17 || (w.assist ? !p.moving : !p.running))
      cue = tr(w.assist ? "uphill" : "pursued");
  }
  cue = combatHud(a, cue);
  if (!w.top) w.atTop = null;
  if (w.reel || w.ending || w.fall || w.collapse >= 0 || w.intro < 8.6)
    cue = "";
  if (w.ending || (w.collapse >= 0 && !summitSpeech.has(activeLine)))
    set("sub", "");
  if (w.collapse >= 0 || w.ending) set("cap", "");
  const prompt = $("cue");
  setStyle(prompt, "bottom", "", "cueBottom");
  const nearby = !!cue && cue.startsWith("E   ·   ");
  if (nearby) {
    if (prompt.dataset.message !== cue) {
      const key = document.createElement("kbd");
      key.textContent = "E";
      prompt.replaceChildren(key, document.createTextNode(cue.slice(8)));
      prompt.dataset.focus = "true";
      prompt.dataset.message = cue;
    }
  } else {
    if (prompt.dataset.focus) {
      delete prompt.dataset.focus;
      delete prompt.dataset.message;
    }
    set("cue", cue);
  }
  NorthLibrary.hover(
    w,
    !w.reel && active() && document.pointerLockElement === canvas,
  );
  // The live sky and the film share one fade, even after a decoder fallback.
  const dimVal = (
    w.collapse >= 0
      ? 1 - QNTiming.visibilityAt(w.collapse)
      : w.ending
        ? Math.min(1, w.ending / 0.79)
        : w.fall
          ? Math.min(1, Math.max(0, (w.fall.t - 0.44) * 2.7))
          : 0
  ).toFixed(3);
  setStyle($("dim"), "opacity", dimVal, "dimOpacity");
}
on(window, "keydown", (e) => {
  if (reading || closed || e.defaultPrevented || e.altKey || e.metaKey) return;
  if (e.code === "Escape" && !e.repeat) {
    if (paused || live) pause(!paused, e);
    return;
  }
  if (!active()) return;
  e.preventDefault();
  if (e.repeat || keys.has(e.code)) return;
  if (
    e.isTrusted &&
    !document.pointerLockElement &&
    !["KeyF", "Enter"].includes(e.code)
  )
    cursor();
  if (e.code === "KeyF") {
    if (w.reel) screening.clear();
    w.finish();
    return;
  }
  if (w.reel) {
    if (w.reel.id === "span" && /^Key[EWASD]$/.test(e.code)) keys.add(e.code);
    // Respect movement held through the cut, including a sprint pressed
    // on the last word. The scene still owns the camera and the clock.
    if (
      (w.reel.id === "tram" || w.reel.id === "runout") &&
      escapeKey.test(e.code)
    )
      keys.add(e.code);
    if (e.code === "Space") screening.skip();
    return;
  }
  if (w.intro < 8.6) {
    if (e.code === "Space") w.intro = 8.6;
    return;
  }
  keys.add(e.code);
  if (w.collapse >= 0 || w.ending || w.fall) return;
  if (e.code === "Enter" && NorthLibrary.click(w)) return;
  if (e.code === "KeyE") w.use(keys);
  if (e.code === "KeyR") w.reload();
  if (e.code === "Space") w.shoot();
  if (e.code === "KeyC") w.low = !w.low;
  if (
    e.code === "KeyL" &&
    w.torchOwned &&
    !w.top &&
    !w.swim &&
    (!w.knee || w.knee > 4.08)
  ) {
    w.light = !w.light;
    w.fx(w.light ? "lampOn" : "lampOff");
  }
});
on(window, "keyup", (e) => {
  keys.delete(e.code);
  if (e.code === "Escape" && active()) cursor();
});
on(canvas, "contextmenu", (e) => e.preventDefault());
on(canvas, "mousedown", (e) => {
  if (!active()) return;
  if (w.reel) {
    cursor();
    return;
  }
  if (e.button === 0 && w.intro >= 8.6 && NorthLibrary.click(w, e, canvas))
    return;
  cursor();
  if (e.button === 0) {
    keys.add("primary");
    w.shoot();
  }
  if (e.button === 2) {
    e.preventDefault();
    keys.add("aim");
  }
});
on(window, "mouseup", (e) => {
  if (e.button === 0) keys.delete("primary");
  if (e.button === 2) keys.delete("aim");
});
on(window, "mousemove", (e) => {
  if (!looking()) {
    forgetEdge();
    return;
  }
  const locked = document.pointerLockElement === canvas;
  if (!locked && e.isTrusted) {
    const band = Math.min(64, innerWidth * 0.064);
    const rate = Math.max(
      0,
      1 - Math.min(e.clientX, innerWidth - 1 - e.clientX) / band,
    );
    const next = Math.sign(e.clientX - innerWidth * 0.5) * Math.min(1, rate);
    if (next * edge <= 0) edgeTime = 0;
    edge = next;
  }
  // Locked movement may be coalesced by Chrome during a long render.
  // Dropping an entire sweep feels like a hard stop on high-DPI mice.
  const factor = sensitivity();
  w.player.look(e.movementX * factor, e.movementY * factor);
});
on(canvas, "mouseleave", forgetEdge);
on(document, "pointerlockerror", () => {
  requestUntil = 0;
});
on(document, "pointerlockchange", () => {
  if (!live) return;
  forgetEdge();
  requestUntil = 0;
  if (document.pointerLockElement === canvas) {
    if (!active()) {
      document.exitPointerLock();
      return;
    }
    holding = true;
    return;
  }
  if (holding && active()) pause(true);
});
const away = () => {
  if (active()) pause(true);
};
on(window, "blur", away);
on(document, "visibilitychange", () => {
  if (document.hidden) away();
});
function draw() {
  if (!screening.present()) stage.display(w);
  hud();
}
w.redraw = () => {
  if (stage) draw();
};
function frame(now) {
  if (!active()) return;
  raf = requestAnimationFrame(frame);
  const rawMs = Math.max(0, now - last);
  const rawDt = Math.min(0.2, rawMs / 1000);
  bank += screening.advance(rawDt, bank);
  last = now;
  while (bank >= 1 / 60) {
    bank -= 1 / 60;
    pan(1 / 60);
    w.step(1 / 60, keys);
  }
  sound?.update(w);
  if (screening.present()) {
    display.reset();
    hud();
  } else if (display.due(now, w.fpsCap)) {
    stage.display(w);
    hud();
  }
  if (w.ending > 1.1 || (!w.reel && w.collapse >= 14.65)) terminate();
}
export async function boot(context, shouldPause) {
  // Start the bedroom download while the geometry loads. On the title page
  // this module has not been imported and nothing has been fetched.
  Audio04.create(context, w.volumes)
    .then((a) => {
      if (closed) return a.dispose();
      sound = a;
      if (live) sound.pause(!active());
    })
    .catch((error) => {
      context?.close().catch(() => {});
      console.warn("The Quiet North will continue without sound", error);
    });
  try {
    const meter = $("load-meter");
    stage = await loadNorth(
      THREE,
      copy.library,
      w.quality,
      (loaded, total) => {
        meter.max = total;
        meter.value = loaded;
        // Prepare the opening once the data has arrived, while the scene is
        // assembled. This uses the same decoder and preferences as normal play.
        if (loaded === total - 1 && !closed) screening.prepare();
      },
      (preset) => {
        if (w.qualityManual) return false;
        w.quality = preset;
        const radio = settingsEl.querySelector(
          'input[name="quality"][value="' + preset + '"]',
        );
        if (radio) radio.checked = true;
        syncPresetBadge();
        return true;
      },
    );
  } catch (error) {
    dispose();
    throw error;
  }
  if (closed) {
    stage.dispose();
    context?.close().catch(() => {});
    return;
  }
  live = true;
  canvas.tabIndex = 0;
  $("splash").hidden = true;
  $("hud").hidden = false;
  set("resume", tr("resume"));
  clear();
  w.directed = true;
  BorealCut.begin(w, "wake");
  screening.prepare();
  if (shouldPause()) {
    pause(true);
  } else {
    sound?.pause(false);
    canvas.focus({ preventScroll: true });
    schedule();
  }
}
