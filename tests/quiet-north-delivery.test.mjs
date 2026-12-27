import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { BorealCut } from "../src/games/quiet-north/cuts.js";
import {
  displayClock,
  economyScale,
  projection,
} from "../src/games/quiet-north/projection.js";
import { QN } from "../src/games/quiet-north/world.js";
import { mixDefaults } from "../src/games/quiet-north/mix.js";
import aftermath from "../src/games/quiet-north/data/aftermath.json" with { type: "json" };
import timing from "../src/games/quiet-north/data/timing.json" with { type: "json" };
import english from "../src/games/quiet-north/locales/en.json" with { type: "json" };

const base = new URL("../src/games/quiet-north/", import.meta.url);
const sortedKeys = (data) => Object.keys(data).sort();

test("A new walk uses the title mix and keeps volume changes local to that walk", () => {
  const world = new QN.World("en", english);
  assert.deepEqual(world.volumes, {
    music: 0.51,
    ambience: 0.52,
    fx: 0.68,
    voice: 0.67,
  });
  world.volumes.voice = 0;
  assert.equal(mixDefaults.voice, 0.67);
});

test("The game dictionary validates British English copy, dialogue timings, and zero dead keys", () => {
  const localeFiles = readdirSync(new URL("locales/", base)).filter((name) =>
    name.endsWith(".json"),
  );
  assert.deepEqual(localeFiles, ["en.json"]);
  function checkStrings(value, path) {
    if (typeof value === "string") {
      assert.ok(value.trim(), path);
      return;
    }
    assert.ok(value && typeof value === "object", path);
    for (const key of Object.keys(value)) {
      checkStrings(value[key], path + "." + key);
    }
  }
  checkStrings(english, "en");
  assert.equal(english.library.titles.length, 18);
  assert.equal(english.library.labels.length, 5);
  assert.equal(english.bridge.names.length, 5);
  assert.deepEqual(sortedKeys(english.lines), sortedKeys(timing));
  for (const [key, line] of Object.entries(english.lines)) {
    assert.ok(
      line.length <= 18 * timing[key],
      `${key} needs a longer reading window or shorter copy`,
    );
  }
  for (const k of [
    "flashCue",
    "flashWarn",
    "wristCue",
    "ivoryCue",
    "valveCue",
    "flareHint",
  ])
    assert.ok(english.words[k]?.length);
  for (const deadKey of [
    "roomI",
    "about",
    "credits",
    "changes",
    "grip",
    "metal",
    "stop",
    "foot",
    "breath",
    "economy",
  ]) {
    assert.equal(
      deadKey in english.words,
      false,
      `Unused word key ${deadKey} must remain removed`,
    );
  }
  for (const key of [
    "quality",
    "qualityLow",
    "qualityBalanced",
    "qualityHigh",
    "fpsCap",
    "fps30",
    "fps60",
    "fpsMax",
    "qualityNote",
  ]) {
    assert.ok(english.words[key]?.trim(), `Missing word key ${key}`);
  }
  const world = new QN.World("en", english);
  assert.equal(world.quality, "low");
  assert.equal(world.fpsCap, 30);
  assert.equal(world.qualityManual, false);
  assert.equal(world.economy, true);
  world.economy = false;
  assert.equal(world.quality, "balanced");
  assert.equal(world.economy, false);
  world.economy = true;
  assert.equal(world.quality, "low");
  assert.equal(world.economy, true);
});

test("The render cap holds at fractional display ratios without slowing the clock", () => {
  for (const hz of [30, 50, 60, 75, 90, 120, 144, 165, 240, 360]) {
    for (const cap of [30, 60, 0]) {
      const clock = displayClock();
      let frames = 0;
      for (let i = 0; i < hz * 10; i++) {
        // Include sub-millisecond scheduling jitter and browser rounding.
        const stamp = Math.round((i * 10000) / hz) / 10 + (i % 3) * 0.08;
        if (clock.due(stamp, cap)) frames++;
      }
      assert.equal(
        frames,
        10 * Math.min(hz, cap || hz),
        `${hz} Hz at ${cap || "Max"}`,
      );
    }
  }
});

test("Low power rendering waits for sustained headroom before spending more pixels", () => {
  const budget = economyScale();
  let scale = budget.next(1, 40, 40, 1000);
  assert.equal(scale, 1);
  scale = budget.next(scale, 40, 40, 1501);
  assert.equal(scale, 0.925);
  scale = budget.next(scale, 40, 40, 1501);
  assert(Math.abs(scale - 0.85) < 1e-6);
  assert.equal(budget.next(scale, 40, 40, 2500), scale);

  const quiet = (frames, age) => {
    for (let i = 0; i < frames; i++)
      assert.equal(budget.next(scale, 33.3, 33.3, age + i * 33.3), scale);
  };
  quiet(140, 1900);
  budget.reset(); // Long film or a pause. No live frames have been submitted.
  quiet(108, 13000);
  assert.equal(budget.next(scale, 53.3, 36, 17000), scale);
  quiet(108, 18000);
  assert.equal(budget.next(scale, 33.3, 33.3, 21800), scale);
  assert.equal(budget.next(scale, 33.3, 33.3, 21833), scale + 0.075);
  assert.equal(budget.next(1, 33.3, 33.3, 24000), 1);
  assert.equal(budget.next(0.66, 50, 50, 24000), 0.66);
});

test("Film handoff and resume draw immediately without a burst after a missed frame", () => {
  const clock = displayClock();
  assert.ok(clock.due(0, 30));
  assert.ok(!clock.due(8, 30));
  clock.reset();
  assert.ok(clock.due(9, 30));
  assert.ok(clock.due(600, 30));
  assert.ok(!clock.due(601, 30));
  assert.ok(!clock.due(632, 30));
  assert.ok(clock.due(633.3, 30));
  assert.ok(clock.due(634, 0));
  assert.ok(clock.due(635, 60));
  assert.ok(!clock.due(649, 60));
  assert.ok(clock.due(651.7, 60));
});

const films = Object.fromEntries(
  readdirSync(new URL("films/", base))
    .filter((name) => name.endsWith(".mp4"))
    .map((name) => ["./films/" + name, name]),
);

function setup(id, overrides = {}) {
  const reel = { id, length: BorealCut.seconds[id], t: 0, epoch: 0 };
  const world = {
    cinema: true,
    torchOwned: true,
    light: true,
    reel,
    time: 0,
    ...overrides,
  };
  const requests = [];
  const video = {
    style: {},
    paused: true,
    readyState: 2,
    currentTime: 0,
    duration: reel.length,
    canPlayType: () => "probably",
    play() {
      this.paused = false;
      return Promise.resolve();
    },
    pause() {
      this.paused = true;
    },
    load() {
      if (this.src) requests.push(this.src);
    },
    removeAttribute(key) {
      delete this[key];
    },
  };
  const player = projection(world, video, films);
  return { video, world, player, requests };
}

test("The camera prepares the footprints from the new recovery point outside the closed gate", () => {
  for (const light of [true, false]) {
    const { player, world, requests } = setup("unlock", {
      light,
      reel: null,
      intro: 8.6,
      doorStarted: true,
      player: { x: -1.2, y: 212.16 },
      hall: { kills: 3, crushed: true, departed: false, unlocked: true },
    });
    player.prepare();
    player.prepare();
    assert.deepEqual(requests, [
      films["./films/depart" + (light ? "" : "-night") + ".mp4"],
    ]);
    world.hall.departed = true;
    player.prepare();
    assert.equal(requests.length, 1);
  }
});

test("Each camera cut selects one film, including the unlit variants, without reloading it per frame", () => {
  const seen = new Set();
  for (const id of sortedKeys(BorealCut.seconds)) {
    for (const light of [true, false]) {
      const { player, requests, video } = setup(id, { light });
      player.prepare();
      player.prepare();
      player.advance(1 / 60);
      assert.equal(requests.length, 1, id);
      const shared = ["wake", "moon", "salon", "ward", "runout"].includes(id);
      assert.equal(
        video.src,
        id + (!light && !shared ? "-night" : "") + ".mp4",
      );
      assert.equal(video.muted, true);
      seen.add(video.src);
      player.clear();
      assert.equal(video.src, undefined);
      assert.ok(video.paused);
    }
  }
  assert.deepEqual([...seen].sort(), Object.values(films).sort());
  assert.deepEqual(
    readdirSync(new URL("films/", base)).sort(),
    [...seen].sort(),
  );
});

test("Disabling films, reducing motion or reducing flashes never requests an MP4", () => {
  for (const option of [
    { cinema: false },
    { reduced: true },
    { flashes: true },
  ]) {
    const { player, requests } = setup("wake", option);
    player.prepare();
    assert.equal(player.advance(0.05), 0.05);
    assert.equal(player.present(), false);
    assert.deepEqual(requests, []);
  }
});

test("Hotel cues follow the evidence, even without a close-up or an echo from the lake", () => {
  for (const reduced of [true, false])
    for (const echoed of [true, false])
      for (const id of ["guest", "salon", "ward"]) {
        const w = new QN.World("en", english),
          sounds = [],
          lines = [],
          inserts = new Set();
        Object.assign(w, {
          intro: 8.6,
          echoed,
          reduced,
          torchOwned: true,
          light: true,
          directed: true,
        });
        Object.assign(w.hall, { picked: true, power: id === "ward" });
        w.say = (s) => lines.push(s);
        w.fx = (s) => sounds.push([s, w.reel?.t]);
        const r = BorealCut.begin(w, id, true);
        for (let k = 0; k < 300 && w.reel; k++) {
          w.time += 1 / 60;
          BorealCut.step(w, 1 / 60);
          if (r.view?.insert) inserts.add(r.view.insert);
        }
        assert(!w.reel);
        const i = ["guest", "salon", "ward"].indexOf(id);
        const g = w.hall.guards[i];
        assert(g.active && g.alert > 1);
        assert.equal(g.attack, 0);
        assert.equal(w.hall.hp, 100);
        if (reduced) assert.equal(inserts.size, 0);
        if (id === "guest") {
          assert(lines.includes(reduced ? "presence" : "keys"));
          assert(sounds.some(([key]) => key === "shutter"));
        } else if (id === "salon") {
          const beats = sounds.filter(([key]) =>
            ["ivory", "ivoryHigh", "palmTap"].includes(key),
          );
          assert.deepEqual(
            beats.map(([key]) => key),
            ["ivory", "ivoryHigh", "palmTap", "palmTap"],
          );
          for (let k = 1; k < 4; k++)
            assert(Math.abs(beats[k][1] - beats[k - 1][1] - 0.82) < 0.02);
          assert(lines.includes(reduced ? "ivorySound" : "ivory"));
        } else {
          const beats = sounds.filter(([key]) => key === "knock");
          assert.equal(beats.length, 2);
          assert(Math.abs(beats[1][1] - beats[0][1] - 0.82) < 0.02);
          assert(
            lines.includes(
              echoed ? "valves" : reduced ? "wardSound" : "wardHand",
            ),
          );
          assert.equal(lines.includes("valves"), echoed);
        }
      }
});

test("The opening stays black until the decoder is ready or its deadline expires", () => {
  const { player, video, requests } = setup("wake");
  video.readyState = 0;
  player.prepare();
  for (let i = 0; i < 60; i++) {
    assert.equal(player.advance(1 / 60), 0);
    assert.equal(player.present(), true);
  }
  assert.equal(requests.length, 1);
  assert.equal(player.stats.started, 0);
  video.readyState = 2;
  player.advance(1 / 60);
  assert.equal(player.stats.started, 1);
  assert.equal(video.currentTime, 0);
  assert.equal(player.stats.fallbacks, 0);
  const late = setup("wake");
  late.video.readyState = 0;
  for (let i = 0; i < 72; i++) late.player.advance(1 / 60);
  assert.equal(late.player.stats.fallbacks, 1);
  assert.equal(late.player.stats.reason, "deadline");
  assert.equal(late.player.present(), false);
  assert.equal(late.player.advance(1 / 60), 1 / 60);
});

test("Missing, late or mismatched films let the live scene continue", () => {
  for (const issue of [
    { error: { code: 3 } },
    { readyState: 0 },
    { duration: 3 },
  ]) {
    const { player, video, requests } = setup("threshold");
    Object.assign(video, issue);
    for (let i = 0; i < 60; i++) assert.equal(player.advance(1 / 60), 1 / 60);
    assert.equal(player.stats.fallbacks, 1);
    assert.equal(player.present(), false);
    assert.equal(requests.length, 1);
    assert.equal(video.src, undefined);
  }
});

test("An opaque film suppresses scene drawing and drops its decoder when the shot ends", () => {
  const { world, player, video } = setup("wake");
  player.advance(1 / 60);
  world.reel.t = video.currentTime = 1;
  assert.ok(player.present());
  player.pause(true);
  assert.equal(video.paused, true);
  player.pause(false);
  assert.equal(video.paused, false);
  world.reel = null;
  assert.equal(player.present(), false);
  assert.equal(video.src, undefined);
  assert.equal(player.stats.completed, 1);
});

// These files are our fixed-format fast-start H.264 exports. Check only the
// version-zero metadata preceding the media, without decoding movies in CI.
test("The web films match the shot duration, are 1080p at 30 fps and have no audio track", () => {
  let bytes = 0;
  for (const name of Object.values(films)) {
    const movie = readFileSync(new URL("films/" + name, base));
    bytes += movie.length;
    const header = movie.subarray(0, movie.indexOf("mdat"));
    const duration = BorealCut.seconds[name.replace(/(-night)?\.mp4$/, "")];
    const mvhd = header.indexOf("mvhd");
    const tkhd = header.indexOf("tkhd");
    const stsz = header.indexOf("stsz");
    assert.equal(header.toString("ascii", 4, 8), "ftyp", name);
    assert.ok(header.includes("moov") && header.includes("avcC"), name);
    // Match the high-profile Level 4.1 codec probed by the browser.
    const avc = header.indexOf("avcC");
    assert.equal(header.toString("hex", avc + 5, avc + 8), "640029", name);
    assert.ok(header.includes("vide") && !header.includes("soun"), name);
    assert.ok(mvhd >= 0 && tkhd >= 0 && stsz >= 0, name);
    assert.equal(header[mvhd + 4], 0, name);
    assert.equal(header[tkhd + 4], 0, name);
    const seconds =
      header.readUInt32BE(mvhd + 20) / header.readUInt32BE(mvhd + 16);
    assert.ok(Math.abs(seconds - duration) < 0.002, name);
    assert.equal(header.readUInt16BE(tkhd + 80), 1920, name);
    assert.equal(header.readUInt16BE(tkhd + 84), 1080, name);
    assert.equal(
      header.readUInt32BE(stsz + 12),
      Math.round(30 * duration),
      name,
    );
  }
  assert.ok(bytes <= 73_977_840, "film exports exceed the web media budget");
});

test("English copy keeps controls accurate, Arando continuity coherent, and public-domain-inspired excerpts", () => {
  assert.notEqual(
    english.words.back,
    english.words.exit,
    "en: resume/back button and exit button must be distinct",
  );
  assert.match(english.words.help, /Ctrl/i, "en: help must include Ctrl");
  assert.match(english.words.help, /Enter/i, "en: help must include Enter");
  assert.equal(english.lines.whoThere, "What the fuck was that?");
  assert.match(english.lines.onePath, /follow the path/i);
  assert.match(english.lines.outOfIce, /get out of there/i);
  assert.match(english.lines.trailEnd, /end of the trail/i);
  assert.ok(english.lines.outsideSeen.trim());
  assert.match(english.lines.ledger, /C\. Arando/);

  const books = JSON.parse(
    readFileSync(new URL("data/books.json", base), "utf8"),
  );
  assert.equal(books.length, 4);
  for (const book of books) {
    assert.equal(book.lang, "en");
    assert.ok(book.quote.trim());
    assert.doesNotMatch(
      book.edition + book.quote,
      /Wikisource|Galmés|\bCanto XXV\b/i,
    );
  }
});

test("Projection resets stall on resume, does not blacklist on transient stall, and debounces lamp toggles", async () => {
  const { player, video, world, requests } = setup("threshold");
  player.advance(1 / 60);
  video.currentTime = 0.2;
  player.advance(1 / 60);
  player.advance(0.45);
  player.pause(true);
  player.pause(false);
  player.advance(0.45);
  assert.equal(player.stats.fallbacks, 0);
  player.advance(0.7);
  assert.equal(player.stats.fallbacks, 1);
  assert.equal(player.stats.reason, "stall");

  // Re-entering the same film must not be permanently blacklisted after a transient stall.
  world.reel = {
    id: "threshold",
    length: BorealCut.seconds.threshold,
    t: 0,
    epoch: 0,
  };
  video.readyState = 2;
  video.currentTime = 0;
  player.advance(1 / 60);
  assert.equal(requests.length, 2);
  player.clear();

  // Rapid light toggle outside an active reel debounces MP4 switches.
  const idle = setup("threshold", { reel: null, doorStarted: false });
  idle.world.player = { x: 1.5, y: 3 };
  idle.world.hall = {};
  idle.world.line = { car: -1, answered: false };
  idle.world.bridge = { broken: false };
  idle.world.intro = 9;
  idle.player.prepare();
  assert.equal(idle.requests.length, 1);
  idle.world.light = false;
  idle.player.prepare();
  assert.equal(idle.requests.length, 1);
  idle.world.light = true;
  idle.player.prepare();
  await new Promise((r) => setTimeout(r, 420));
  assert.equal(idle.requests.length, 1);
  idle.world.light = false;
  idle.player.prepare();
  await new Promise((r) => setTimeout(r, 420));
  assert.equal(idle.requests.length, 2);
  assert.equal(idle.video.src, "threshold-night.mp4");
  idle.player.clear();
});

test("Audio04 handles blocked UI audio, clears the underwater filter on retry and disposes cleanly", async () => {
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.endsWith(".m4a?url"))
        return {
          url:
            'data:text/javascript,export default "/mock/' +
            specifier.split("/").at(-1).split("?")[0] +
            '"',
          shortCircuit: true,
        };
      return nextResolve(specifier, context);
    },
  });
  const prevWindow = globalThis.window;
  const prevDoc = globalThis.document;
  const prevFetch = globalThis.fetch;
  try {
    const param = () => ({
      value: 0,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
      setTargetAtTime() {},
      cancelScheduledValues() {},
    });
    const node = () => ({
      gain: param(),
      pan: param(),
      frequency: param(),
      Q: param(),
      delayTime: param(),
      playbackRate: param(),
      connect(d) {
        this.connected = d;
        return d;
      },
      disconnect() {},
      addEventListener() {},
      start(time, offset, duration) {
        if (this.buffer?.decoded)
          plays.push([offset, duration, this.connected.connected.desired]);
      },
      stop() {},
    });
    let closedCtx = false;
    const filters = [],
      plays = [],
      requests = [];
    const mockCtx = {
      currentTime: 0,
      sampleRate: 44100,
      destination: {},
      listener: {
        positionX: param(),
        positionY: param(),
        positionZ: param(),
        forwardX: param(),
        forwardY: param(),
        forwardZ: param(),
        upX: param(),
        upY: param(),
        upZ: param(),
        setPosition() {},
        setOrientation() {},
      },
      createGain: node,
      createDynamicsCompressor: () => ({
        ...node(),
        threshold: param(),
        knee: param(),
        ratio: param(),
        attack: param(),
        release: param(),
      }),
      createBiquadFilter() {
        const filter = node();
        filter.frequency.setTargetAtTime = function (hz) {
          this.value = hz;
        };
        filters.push(filter);
        return filter;
      },
      createConvolver: () => ({ ...node(), buffer: null }),
      createPeriodicWave: () => ({}),
      createPanner: () => ({
        ...node(),
        positionX: param(),
        positionY: param(),
        positionZ: param(),
        setPosition() {},
      }),
      createStereoPanner: node,
      createDelay: node,
      createBufferSource: node,
      createOscillator: node,
      createBuffer: (_, len, rate) => ({
        duration: len / rate,
        getChannelData: () => new Float32Array(len),
      }),
      decodeAudioData: async () => ({ duration: 40, decoded: true }),
      suspend: async () => {},
      resume: async () => {},
      close: async () => {
        closedCtx = true;
      },
    };
    function ThrowingAudioContext() {
      throw new Error("AudioContext blocked");
    }
    globalThis.window = { AudioContext: ThrowingAudioContext };
    globalThis.document = { hidden: false };
    globalThis.fetch = async (url) => {
      requests.push(url);
      return {
        ok: url === "/mock/aftermath.m4a",
        arrayBuffer: async () => new ArrayBuffer(1),
      };
    };

    const { Audio04 } = await import("../src/games/quiet-north/audio.js");
    const audio = await Audio04.create(mockCtx);
    audio.pause(true);
    audio.fx("plate");
    audio.pause(false);
    audio.say("outside");
    audio.clearVoice();
    const world = {
      time: 1,
      intro: 9,
      player: { x: 0, y: 2, yaw: 0, pitch: 0 },
      line: {},
      hall: { guards: [] },
      bridge: {},
      volumes: { ...mixDefaults },
    };
    audio.update(world);
    const water = filters.find((f) => f.frequency.value === 20000);
    assert.ok(water);
    const requestsForLake = () =>
      requests.filter((u) => u === "/mock/aftermath.m4a").length;
    assert.equal(requestsForLake(), 0);
    world.player.y = 136;
    for (const explicitReset of [true, false]) {
      world.under = true;
      world.fall = { kind: "lake", t: 0.91 };
      audio.update(world);
      assert.equal(water.frequency.value, 687);
      world.under = false;
      world.fall = null;
      if (explicitReset) audio.reset();
      audio.update(world);
      assert.equal(water.frequency.value, 20000);
    }
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(requestsForLake(), 1);
    audio.fx("cough");
    audio.fx("kilonova");
    assert.deepEqual(plays, [
      [...aftermath.cough.map((n) => n / 1000), world.volumes.voice],
      [...aftermath.kilonova.map((n) => n / 1000), world.volumes.fx],
    ]);
    await audio.dispose();
    assert.equal(closedCtx, true);
    audio.fx("wood");
    await audio.dispose();
  } finally {
    hook.deregister();
    globalThis.window = prevWindow;
    globalThis.document = prevDoc;
    globalThis.fetch = prevFetch;
  }
});
