import {
  mixDefaults as defaults,
  playbackBoost,
  encounters,
  stepGain,
  bootGain,
} from "./mix.js";
import { eventBank, fallbackEffect } from "./events.js";
import { dialogue } from "./dialogue.js";
import { scoreSection, threat, threatMusic } from "./threat.js";
import { valleyAmbience } from "./soundscape.js";
import { NorthMusic } from "./score.js";
import { NorthPower } from "./power.js";
import { clamp } from "./math.js";
import foleyURL from "./assets/foley.m4a?url";
import effectsURL from "./assets/effects.m4a?url";
import valleyURL from "./assets/valley.m4a?url";
import eventsURL from "./assets/events.m4a?url";
import aftermathURL from "./assets/aftermath.m4a?url";
import aftermathCues from "./data/aftermath.json" with { type: "json" };
import dreadURL from "./assets/dread.m4a?url";
import snowURL from "./assets/first-snow.m4a?url";
import lastPlateURL from "./assets/last-plate.m4a?url";
import pursuitURL from "./assets/pursuit.m4a?url";
import takes from "./data/takes.json" with { type: "json" };

const scores = {
  snow: snowURL,
  hotel: dreadURL,
  gate: lastPlateURL,
  ridge: pursuitURL,
};
const speechMix = { ambience: 0.78, music: 0.73, fx: 0.87 };
const combatSpeechMix = { ambience: 0.78, music: 0.58, fx: 0.67 };

// These accents sit under the existing musical cues. Their offsets are
// independent of the live / filmed clock and never schedule a second strike.
const accents = new Map([
  ["handShock", ["thump", 0.44, 0.92]],
  ["splinter", ["snap", 0.42, 0.84]],
  ["plank", ["snap", 0.52, 0.71]],
  ["railStep", ["board0", 0.19, 0.87]],
  ["dragHeel", ["creak", 0.126, 0.67]],
  ["lineBreath", ["exhale", 0.128, 1.13]],
  ["airIntake", ["draw", 0.176, 0.89]],
  ["passengerCry", ["snarl", 0.46, 0.77]],
  ["bellow", ["lunge", 0.38, 0.88]],
  ["ward", ["exhale", 0.18, 0.72]],
  ["crack", ["frost", 0.56, 0.73]],
  ["echo", ["rap1", 0.22, 0.59]],
  ["watch", ["exhale", 0.159, 0.83]],
]);

// Edition 04. One pausable sound world. The short mechanical touches while
// reading a stopped panel have a separate clock and never advance the score.
const Audio04 = (() => {
  const silent = {
    update() {},
    pause() {},
    dispose() {},
    reset() {},
    fx() {},
    say() {},
    clearVoice() {},
  };
  function head(ctx, w, prev) {
    const l = ctx.listener,
      p = w.player,
      eye = w.reel?.view?.eye ?? w.eye?.() ?? p,
      t = ctx.currentTime;
    const a = eye.yaw ?? p.yaw ?? 0,
      b = eye.pitch ?? p.pitch ?? 0,
      c = Math.cos(b);
    const f = [Math.sin(a) * c, Math.cos(a) * c, Math.sin(b)];
    const up = [-Math.sin(a) * Math.sin(b), -Math.cos(a) * Math.sin(b), c];
    const xyz = [eye.x, eye.y, Number.isFinite(eye.z) ? eye.z : 1.6];
    const pose = [...xyz, ...f, ...up];
    if (prev && pose.every((v, i) => Math.abs(v - prev[i]) < 1e-4)) return prev;
    if (l.positionX) {
      for (let j = 0; j < 3; j++) {
        const k = "XYZ"[j];
        l["position" + k].setTargetAtTime(xyz[j], t, 0.022);
        l["forward" + k].setTargetAtTime(f[j], t, 0.022);
        l["up" + k].setTargetAtTime(up[j], t, 0.022);
      }
    } else {
      l.setPosition(...xyz);
      l.setOrientation(...f, ...up);
    }
    return pose;
  }
  async function create(busContext, initialVolumes = defaults) {
    if (!window.AudioContext) return silent;
    const ctx = busContext || new AudioContext({ latencyHint: "interactive" });
    const master = ctx.createGain(),
      water = ctx.createBiquadFilter();
    water.type = "lowpass";
    water.frequency.value = 20000;
    water.Q.value = 0.17;
    const level = 0.91 * playbackBoost;
    master.gain.value = level;
    // A single final stage catches overlapping impacts. Keep the gain low on
    // normal material so breathing and distant machinery retain their range.
    const peaks = ctx.createDynamicsCompressor();
    peaks.threshold.value = -9;
    peaks.knee.value = 6;
    peaks.ratio.value = 8;
    peaks.attack.value = 0.002;
    peaks.release.value = 0.184;
    // Web Audio applies automatic make-up gain after compression. Reserve
    // headroom for the start of a gunshot or scream over a loud downbeat.
    const output = ctx.createGain();
    output.gain.value = 0.91;
    water
      .connect(master)
      .connect(peaks)
      .connect(output)
      .connect(ctx.destination);
    const channels = {},
      sources = new Set(),
      routed = [];
    for (const [key, volume] of Object.entries(defaults)) {
      const bus = (channels[key] = ctx.createGain());
      bus.gain.value = clamp(initialVolumes[key] ?? volume);
      bus.connect(water);
    }
    const score = new NorthMusic(ctx, channels);
    let active = true,
      disposed = false,
      ui = null,
      feet = 0,
      lastW,
      lastPose = null,
      clip = null,
      effects = null,
      landscape = null,
      events = null,
      aftermath = null,
      aftermathRequested = false,
      music = null,
      eventsRequested = false,
      section = null,
      scoreRequest = null,
      focusUntil = 0,
      knocks = 0,
      lastFall = false;
    let opening = false,
      introSource = null,
      crank = false,
      // The master filter survives a retry. Remember its actual state so
      // the first dry frame opens it after a death beneath the ice.
      lastWater = false,
      lastCurtain = false,
      lastTime = -1;
    const pending = new AbortController();
    async function load(url, ready, signal = pending.signal) {
      try {
        const response = await fetch(url, { signal });
        if (!response.ok || disposed || signal.aborted) return;
        const bytes = await response.arrayBuffer();
        if (disposed || signal.aborted) return;
        const sound = await ctx.decodeAudioData(bytes);
        if (!disposed && !signal.aborted) ready(sound);
      } catch {
        // Each bank can fail independently. Live synthesis remains available.
      }
    }
    function loadScore(next) {
      if (section === next) return;
      section = next;
      scoreRequest?.abort();
      // Fade an active track before relinquishing its decoded buffer.
      music?.update(null);
      music = null;
      if (!section) return;
      scoreRequest = new AbortController();
      load(
        scores[section],
        (sound) => {
          music = threatMusic(ctx, channels.music, sound, next);
        },
        scoreRequest.signal,
      );
    }
    const actor = dialogue(ctx, channels, play, load);
    load(foleyURL, (sound) => {
      clip = sound;
    });
    load(effectsURL, (sound) => {
      effects = sound;
    });
    load(valleyURL, (sound) => {
      landscape = valleyAmbience(ctx, channels, sound);
    });
    if (!busContext) ctx.resume().catch(() => {});
    const room = { intro: 0, panel: 0, recover: 0, curtain: 0 };
    function route(pos, channel, mode = "space") {
      // Keep the Passenger as present as the cut when control returns.
      // HRTF also distinguishes a source behind us from one straight ahead.
      const resident = mode === "resident";
      const focus = mode === "focus" || mode === "hunt" || resident;
      const output = channels[channel];
      if (!pos || !Number.isFinite(pos[0]) || !Number.isFinite(pos[1]))
        return output;
      const panner = ctx.createPanner();
      panner.panningModel = mode === "focus" ? "equalpower" : "HRTF";
      panner.distanceModel = "inverse";
      panner.refDistance = resident
        ? 3.5
        : focus
          ? 14
          : channel === "voice"
            ? 13
            : 7.5;
      panner.rolloffFactor = resident
        ? 0.14
        : focus
          ? 0.29
          : channel === "voice"
            ? 0.24
            : 0.45;
      panner.maxDistance = 95;
      const pz = Number.isFinite(pos[2]) ? pos[2] : 0;
      if (panner.positionX) {
        panner.positionX.value = pos[0];
        panner.positionY.value = pos[1];
        panner.positionZ.value = pz;
      } else panner.setPosition(pos[0], pos[1], pz);
      const distant = ctx.createBiquadFilter();
      distant.type = "lowpass";
      distant.frequency.value = focus
        ? 11400
        : channel === "voice"
          ? 5440
          : 3710;
      if (focus) distant.Q.value = 0.35;
      panner.connect(distant).connect(output);
      if (mode === "close") {
        routed.push({
          expire: ctx.currentTime + 6.5,
          nodes: [panner, distant],
        });
        return panner;
      }
      // The same take reflected from the opposite rock, never another actor.
      const delay = ctx.createDelay(0.5),
        level = ctx.createGain();
      delay.delayTime.value = 0.178;
      level.gain.value = channel === "voice" ? 0.163 : 0.091;
      distant.connect(delay).connect(level).connect(output);
      routed.push({
        expire: ctx.currentTime + 6.5,
        nodes: [panner, distant, delay, level],
      });
      return panner;
    }
    function play(
      buffer,
      dest,
      gain,
      offset = 0,
      duration = buffer?.duration,
      rate = 1,
      pan = 0,
    ) {
      if (!active || !buffer || offset >= buffer.duration || duration <= 0)
        return;
      duration = Math.min(duration, buffer.duration - offset);
      const t = ctx.currentTime,
        end = t + duration / rate;
      const source = ctx.createBufferSource(),
        volume = ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      const ramp = Math.min(0.017, (end - t) / 4);
      volume.gain.setValueAtTime(0, t);
      volume.gain.linearRampToValueAtTime(gain, t + ramp);
      volume.gain.setValueAtTime(gain, end - ramp);
      volume.gain.linearRampToValueAtTime(0, end);
      source.connect(volume);
      let panner = null;
      if (pan) {
        panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        volume.connect(panner).connect(dest);
      } else volume.connect(dest);
      sources.add(source);
      source.onended = () => {
        source.disconnect();
        volume.disconnect();
        panner?.disconnect();
        sources.delete(source);
      };
      source.start(t, offset, duration);
      return {
        addEventListener: source.addEventListener.bind(source),
        stop(at = ctx.currentTime) {
          // Let a new cry interrupt the previous one without a hard PCM edge.
          if (at > ctx.currentTime && at < end) {
            const now = ctx.currentTime;
            const amp = volume.gain;
            if (amp.cancelAndHoldAtTime) amp.cancelAndHoldAtTime(now);
            else {
              amp.cancelScheduledValues(now);
              amp.setValueAtTime(amp.value, now);
            }
            amp.linearRampToValueAtTime(0, at);
          }
          source.stop(Math.min(end, at));
        },
      };
    }
    function say(id) {
      if (active && !disposed) actor.say(id);
    }
    function clearVoice() {
      actor.clear();
    }
    function touch(name) {
      if (
        document.hidden ||
        !["plate", "brake", "cable", "paper"].includes(name)
      )
        return;
      try {
        ui ??= new AudioContext();
      } catch {
        return;
      }
      ui.resume().catch(() => {});
      const volume = playbackBoost * clamp(lastW?.volumes?.fx ?? defaults.fx);
      const low = name === "brake" || name === "winch",
        paper = name === "paper";
      const freq = low ? 113 : paper ? 166 : name === "cable" ? 421 : 726;
      for (const [f, lifetime, gain] of [
        [freq, paper ? 0.081 : 0.113, 0.069],
        [freq * 1.931, low ? 0.18 : 0.094, 0.026],
      ]) {
        const t = ui.currentTime,
          o = ui.createOscillator(),
          v = ui.createGain();
        o.type = paper ? "triangle" : "sine";
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.63, t + lifetime);
        v.gain.setValueAtTime(gain * volume, t);
        v.gain.linearRampToValueAtTime(0, t + lifetime);
        o.connect(v).connect(ui.destination);
        o.start();
        o.stop(t + lifetime);
        o.onended = () => {
          o.disconnect();
          v.disconnect();
        };
      }
    }
    function fx(name, pos = null) {
      if (disposed) return;
      if (!active) {
        if (name === "winch") crank = true;
        else touch(name);
        return;
      }
      if (name === "concierge") focusUntil = ctx.currentTime + 1.33;
      // The actor stays close to the listener. Enemy cries and impacts keep
      // their own positions, even when the view cuts to a different lens.
      if (aftermath && (name === "cough" || name === "kilonova")) {
        const [start, duration] = aftermathCues[name];
        const voice = name === "cough";
        if (
          play(
            aftermath,
            voice ? channels.voice : channels.fx,
            voice ? 0.83 : 0.9,
            start / 1000,
            duration / 1000,
          )
        )
          return;
      }
      if (name === "doorFright") return actor.react("cry", 0.55);
      if (name === "huntedBreath") return actor.react("panting", 0.92);
      if (name === "splash") actor.react("startle", 0.78, 0.94);
      if (
        name === "wound" &&
        !actor.react("hurt", 0.92, 0.94 + score.rnd() * 0.12)
      )
        score.effect("breath");
      if (name === "resist") actor.react("wince", 0.73);
      if (name === "gasping" && actor.react("pant", 0.89)) return;
      if (name === "breath") {
        const shot = lastW?.reel?.id;
        if (shot === "tram" && lastW.reel.t > 8) {
          if (actor.react("catch", 0.78, 1.12)) return;
        } else if (
          shot === "phone" ||
          shot === "tram" ||
          shot === "runout" ||
          (shot === "span" && lastW.reel.t < 1)
        ) {
          if (actor.react("startle", 0.68, 0.9 + score.rnd() * 0.16)) return;
        } else if (actor.react("catch", 0.62)) return;
      }
      if (events?.trigger(name, pos, lastW, score.rnd)) return;
      name = fallbackEffect(name);
      const dest = route(pos, "fx", name === "concierge" ? "focus" : "space"),
        dry = score.effects;
      if (pos) score.effects = dest;
      try {
        const rnd = score.rnd,
          run = lastW?.player?.running || false;
        const foot = () => feet++ % 4;
        const sample = (start, len, vol, rate = 1, pan = 0) =>
          play(clip, dest, vol, start, len, rate, pan);
        function take(key, gain, rate = 1, pan = 0) {
          if (!effects) return;
          const [start, length] = takes[key];
          return play(
            effects,
            dest,
            gain,
            start / 1000,
            length / 1000,
            rate,
            pan,
          );
        }
        const accent = accents.get(name);
        if (accent) take(...accent);
        if (name === "panelRap" || name === "tock") {
          const high = name === "tock",
            index = knocks++ % 2;
          if (!high && actor.start(index ? "knockB" : "knockA", dest, 0.86))
            return;
          if (take("rap" + index, high ? 0.37 : 0.52, high ? 0.82 : 1)) return;
        }
        if (name === "follower") {
          const key = "snow" + foot();
          if (!take(key, 0.4 * stepGain[key], 0.84)) score.effect("ice");
          return;
        }
        if (name === "slamOak" && take("slam", 0.78, 0.87)) return;
        if (name === "swingOak" && take("hinge", 0.206, 0.73)) return;
        if (name === "report" && take("report", 0.37, 0.963 + 0.067 * rnd()))
          return;
        if (name === "door") take("creak", 0.137, 0.92);
        if (name === "concierge") {
          // Two close partials beat against the metal dome on the night desk.
          const t = ctx.currentTime,
            ratio = 0.995 + rnd() * 0.011;
          score.rush(t, 0.063, 0.059, 0, 3670, 552, 0.78, 0.001);
          for (const [hz, level, decay] of [
            [1241, 0.144, 2.31],
            [1244.7, 0.103, 2.19],
            [2286, 0.065, 1.32],
            [3570, 0.036, 0.72],
            [4883, 0.018, 0.45],
          ]) {
            score.tone(t, decay, hz * ratio, level, 0, "felt", 0.002, 0, dest);
            score.tone(
              t + 0.157,
              0.71 * decay,
              hz * 0.998 * ratio,
              level * 0.166,
              -0.49,
              "felt",
              0.019,
              0,
              dry,
            );
          }
          return;
        }
        if (name === "report") {
          const t = ctx.currentTime,
            ratio = 0.961 + rnd() * 0.075;
          score.rush(t, 0.124, 0.22, 0.072, 5400, 241, 1.31, 0.001);
          score.rush(t + 0.019, 0.304, 0.119, -0.046, 930, 119, 0.87, 0.007);
          score.tone(
            t,
            0.477,
            [
              [0, 183 * ratio],
              [0.034, 71],
              [0.45, 44],
            ],
            0.092,
            0.044,
            "felt",
            0.002,
            0,
            dest,
          );
          score.tone(
            t + 0.036,
            0.123,
            630 * ratio,
            0.027,
            0.12,
            "felt",
            0.001,
            0,
            dest,
          );
          for (let i = 0; i < 4; i++)
            score.rush(
              t + 0.058 + i * 0.061,
              0.61 + i * 0.096,
              0.046 / (1 + i),
              i % 2 ? 0.58 : -0.64,
              1530,
              164,
              0.817,
              0.031,
              0.072,
            );
          for (let k = 0; k < 3; k++)
            score.tone(
              t + 0.702 + k * 0.093,
              0.252,
              2219 * ratio,
              0.008 / (1 + k),
              0.52,
              "bell",
              0.001,
              0,
              dest,
            );
          return;
        }
        if (["tock", "strike13"].includes(name)) {
          const t = ctx.currentTime;
          if (name === "tock") {
            score.rush(t, 0.077, 0.072, -0.16, 2103, 360, 0.74);
            score.tone(t, 0.4, 513, 0.026, 0.14, "felt", 0.003, 0, dest);
          } else {
            for (const [i, hz] of [88, 179, 251, 377, 545, 902].entries())
              score.tone(
                t + 0.007 * i,
                4.5,
                hz,
                0.144 / (1 + i),
                i % 2 ? 0.29 : -0.31,
                "felt",
                0.003,
                0,
                dest,
              );
            for (let i = 0; i < 4; i++)
              score.rush(
                t + 0.11 + 0.134 * i,
                1.1,
                0.114 / (1 + i),
                i % 2 ? 0.6 : -0.62,
                820,
                282,
                0.86,
              );
          }
          return;
        }
        if (name === "door" && clip) {
          sample(21.55, 1.49, 0.57);
          return;
        }
        if (name === "cloth") {
          const curtain = lastW?.drapeStarted && !lastCurtain;
          if (curtain) lastCurtain = true;
          if (curtain && actor.start("rings", dest, 0.65)) return;
          if (!clip && !effects) return score.effect(name);
          if (!clip || !curtain) {
            if (take("cloth", 0.19, 0.93 + rnd() * 0.15)) return;
          }
          sample(
            curtain ? 11.99 : 3.13,
            curtain ? 3.41 : 0.65,
            curtain ? 0.48 : 0.24,
          );
          return;
        }
        if (
          name === "snow" ||
          name === "wood" ||
          name === "ice" ||
          name === "gravel"
        ) {
          const i = foot(),
            wood = name === "wood",
            ice = name === "ice";
          const offset = wood
            ? 8.792 + i * 0.55
            : 24.467 + 0.521 * (i + 4 * Math.floor(rnd() * 5));
          const rate =
            0.9 + rnd() * 0.13 + (run ? 0.09 : 0) + (ice ? 0.158 : 0);
          const central = pos ? 0 : i % 2 ? 0.079 : -0.079;
          const span = wood && lastW?.player?.y > 89 && lastW.player.y < 109;
          const key = span ? "board" + (i % 2) : (wood ? "floor" : "snow") + i;
          const volume = span ? 0.215 : wood ? 0.26 : ice ? 0.16 : 0.315;
          const weight = pos ? 1 : bootGain;
          const step = take(
            key,
            volume * weight * stepGain[key] * (run ? 1.09 : 1),
            rate,
            central,
          );
          sample(
            offset,
            wood ? 0.301 : 0.483,
            weight *
              (ice ? 0.105 : wood ? 0.163 : 0.184) *
              (run ? 1.11 : 1) *
              (step ? 0.35 : 1),
            rate,
            central,
          );
          if (ice || (!clip && !step)) score.effect(name, central);
          else if (name === "gravel")
            score.rush(
              ctx.currentTime,
              0.31,
              0.077 * weight,
              central,
              2520,
              833,
              0.83,
            );
          if (span)
            score.tone(
              ctx.currentTime,
              0.39,
              92 + rnd() * 12,
              0.024,
              central,
              "felt",
              0.003,
              0,
              dest,
            );
          return;
        }
        score.effect(name);
      } finally {
        score.effects = dry;
      }
    }

    // Keep transients tied to visible motion. Pausing suspends the same clock
    // as the existing foley. A skip never replays a backlog of missed cues.
    function prologue(w, t) {
      const p = w.player,
        inside = p.x > 0 && p.y < 5.1;
      const cue = (at, clock = w.intro, prev = room.intro) =>
        clock >= at && clock < at + 0.23 && prev < at;
      const local = (pos, bus = "fx") => route(pos, bus, "close");
      if (inside) {
        if (cue(0.14)) actor.start("sheet", channels.fx, 0.7);
        if (cue(0.34)) actor.react("sleep", 0.82);
        if (cue(2.43)) actor.react("stir", 0.52);
        if (cue(5.77)) actor.start("spring", local([1.33, 1.7, 0.56]), 0.7);
        if (cue(6.49)) actor.react("sit", 0.77);
        // The ballast is only audible when a surge crosses its striking
        // voltage. The smaller afterflashes and most of the room stay quiet.
        const panel = NorthPower.sample(w.time)[0],
          strong = w.time < 8.6 ? 0.23 : 0.43;
        if (panel > strong && room.panel <= strong && t > room.recover) {
          const fixture = local([2, 2.5, 2.91], "ambience");
          const v = w.flashes ? 0.38 : 1;
          score.rush(
            t,
            0.079,
            0.039 * v,
            0,
            2140,
            411,
            1.04,
            0.002,
            0,
            fixture,
          );
          score.tone(
            t,
            0.32,
            [
              [0, 197],
              [0.11, 203],
              [0.32, 197],
            ],
            0.009 * v,
            0,
            "felt",
            0.008,
            0.099,
            fixture,
          );
          score.rush(
            t + 0.035,
            0.29,
            0.029 * v,
            0,
            759,
            404,
            2.3,
            0.019,
            0.11,
            fixture,
          );
          room.recover = t + 0.54;
        }
        room.panel = panel;
        if (cue(0.19)) {
          // A draught pressing on glass before the first movement. The
          // same two resonances return when the curtain finally opens.
          const pane = local([1.34, 4.92, 1.64], "ambience");
          score.rush(t, 2.92, 0.114, 0, 177, 83, 0.91, 0.59, 1.13, pane);
          score.tone(
            t + 0.48,
            1.91,
            [
              [0, 121],
              [1.91, 117],
            ],
            0.007,
            0,
            "felt",
            0.47,
            0.68,
            pane,
          );
        }
        if (cue(2.04)) {
          const pane = local([1.34, 4.92, 1.64]);
          score.rush(t, 0.24, 0.042, 0, 1539, 340, 1.32, 0.005, 0.025, pane);
          score.tone(t, 0.91, 367, 0.01, 0, "glass", 0.006, 0, pane);
          score.tone(t + 0.082, 0.51, 721, 0.003, 0, "sine", 0.011, 0, pane);
        }
      }
      room.intro = w.intro;
      room.curtain = w.curtain;
    }
    let filament = null,
      lastContact = -10;
    function electricalNoise(w) {
      const lit =
        w.light &&
        w.torchOwned &&
        !w.under &&
        !w.fall &&
        !w.ending &&
        !w.flashes &&
        w.collapse < 0 &&
        w.player.y < 402 &&
        w.stowed() === 0 &&
        !w.swim &&
        !w.reach &&
        (!w.knee || w.knee > 4.06) &&
        !["salon", "ward"].includes(w.reel?.id);
      if (!lit) {
        filament = null;
        return;
      }
      const beam = NorthPower.beamPower(w);
      const next = beam < 0.45 ? false : beam > 0.74 ? true : filament;
      if (
        filament !== null &&
        next !== filament &&
        w.time - lastContact > 0.09
      ) {
        fx(next ? "currentBack" : "short");
        lastContact = w.time;
      }
      filament = next;
    }
    function reset() {
      actor.clear();
      for (const src of sources) {
        try {
          src.stop();
        } catch {}
        try {
          src.disconnect();
        } catch {}
      }
      sources.clear();
      for (const entry of routed)
        for (const node of entry.nodes) node.disconnect();
      routed.length = 0;
      events?.reset();
      music?.reset();
      score.reset();
      focusUntil = 0;
      filament = null;
      lastContact = -10;
      lastPose = null;
      lastFall = false;
      lastTime = -1;
    }
    function update(w) {
      if (!w || !active || disposed) return;
      lastW = w;
      // Outdoor effects start after the bedroom. Only the current section
      // of the stereo score needs to be resident in memory.
      if (!eventsRequested && (w.doorStarted || w.player.y >= 5)) {
        eventsRequested = true;
        load(eventsURL, (sound) => {
          events = eventBank(ctx, sound, play, route);
        });
      }
      if (!aftermathRequested && w.player.y >= 107) {
        aftermathRequested = true;
        load(aftermathURL, (sound) => {
          aftermath = sound;
        });
      }
      loadScore(scoreSection(w, section));
      const t = ctx.currentTime,
        vol = w.volumes || defaults;
      for (let i = routed.length - 1; i >= 0; i--) {
        if (t > routed[i].expire) {
          for (const node of routed[i].nodes) node.disconnect();
          routed.splice(i, 1);
        }
      }
      if ((lastFall && !w.fall) || lastTime > w.time) reset();
      if (!lastFall && w.fall) actor.clear();
      lastFall = !!w.fall;
      lastTime = w.time;
      if (!opening && clip) {
        opening = true;
        if (w.intro < 8.48)
          introSource = play(clip, channels.fx, 0.39, w.intro, 8.51 - w.intro);
      }
      if (introSource && w.intro >= 8.6) {
        introSource.stop();
        introSource = null;
      }
      if (crank) {
        crank = false;
        fx("winch");
      }
      lastPose = head(ctx, w, lastPose);
      events?.update(w);
      electricalNoise(w);
      const danger = threat(w);
      const trim = encounters[danger?.part];
      const foreground = danger?.guest || danger?.exit != null;
      const speaking = actor.update(w) && (vol.voice ?? defaults.voice) > 0;
      const speech = danger?.guest ? combatSpeechMix : speechMix;
      const cut = w.reel;
      const intake =
        (cut?.id === "threshold" && cut.t > 0.65 && cut.t < 1.32) ||
        (cut?.id === "unlock" && cut.t > 9.26 && cut.t < 9.94) ||
        (cut?.id === "tram" && cut.t > 2.44 && cut.t < 3.62 && !music) ||
        (cut?.id === "runout" && cut.t > 2.74 && cut.t < 3.67);
      for (const [k, bus] of Object.entries(channels)) {
        const duck = speaking ? (speech[k] ?? 1) : 1;
        const quiet =
          intake && (k === "ambience" || k === "music")
            ? 0.13
            : w.under
              ? k === "ambience"
                ? 0
                : k === "music"
                  ? 0.14
                  : 1
              : w.line?.shelter && k === "ambience"
                ? 0.39
                : w.reel?.id === "phone" && k === "music"
                  ? 0.26
                  : w.line?.slide > 0 && w.line.slide < 12 && k === "music"
                    ? w.line.hunt
                      ? 0.92
                      : 0.15
                    : 1;
        const desired =
          clamp(vol[k] ?? defaults[k]) *
          (trim?.[k] ?? 1) *
          duck *
          quiet *
          (t < focusUntil && (k === "ambience" || k === "music") ? 0.48 : 1) *
          (1 -
            (w.hall?.fade || 0) *
              (k === "ambience"
                ? 0.93
                : k === "music" && !foreground
                  ? 0.27
                  : 0));
        if (bus.desired !== desired) {
          // Respect sliders set on the title before the very first sample.
          if (bus.desired === undefined || desired === 0)
            bus.gain.setValueAtTime(desired, t);
          else
            bus.gain.setTargetAtTime(
              desired,
              t,
              w.under ? 0.025 : desired < bus.desired ? 0.032 : 0.176,
            );
          bus.desired = desired;
        }
      }
      if (lastWater !== !!w.under) {
        lastWater = !!w.under;
        water.frequency.setTargetAtTime(
          lastWater ? 687 : 20000,
          t,
          lastWater ? 0.038 : 0.147,
        );
      }
      const fade = w.ending
        ? clamp(1 - w.ending / 0.97)
        : w.collapse >= 0
          ? clamp((13.93 - w.collapse) / 0.33)
          : 1;
      if (master.fade !== fade) {
        master.fade = fade;
        master.gain.setTargetAtTime(level * fade, t, 0.012);
      }
      if (w.player.y < 15 && !w.ending && !w.fall) prologue(w, t);
      landscape?.update(w);
      score.travel(w, music, danger);
    }
    function pause(state) {
      if (disposed) return;
      active = !state;
      if (state) {
        ctx.suspend().catch(() => {});
        ui?.suspend().catch(() => {});
      } else {
        ctx.resume().catch(() => {});
        if (ui) {
          ui.close().catch(() => {});
          ui = null;
        }
      }
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      active = false;
      reset();
      score.dispose();
      pending.abort();
      actor.dispose();
      scoreRequest?.abort();
      landscape?.dispose();
      landscape = null;
      music = null;
      events = null;
      aftermath = null;
      effects = null;
      clip = null;
      lastW = null;
      master.disconnect();
      peaks.disconnect();
      output.disconnect();
      ui?.close().catch(() => {});
      ui = null;
      return ctx.close().catch(() => {});
    }
    return { update, fx, say, clearVoice, pause, reset, dispose };
  }
  return { create };
})();
export { Audio04 };
