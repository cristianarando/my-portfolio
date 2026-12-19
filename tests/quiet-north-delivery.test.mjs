import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { BorealCut } from "../src/games/quiet-north/cuts.js";
import { projection } from "../src/games/quiet-north/projection.js";
import { QN } from "../src/games/quiet-north/world.js";
import timing from "../src/games/quiet-north/data/timing.json" with { type: "json" };
import english from "../src/games/quiet-north/locales/en.json" with { type: "json" };

const base = new URL("../src/games/quiet-north/", import.meta.url);
const sortedKeys = (data) => Object.keys(data).sort();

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
  assert.match(english.words.changes, /Missionary/i);
  for (const deadKey of [
    "roomI",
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

test("Each camera cut selects one film, including the unlit variants, without reloading it per frame", () => {
  const seen = new Set();
  for (const id of sortedKeys(BorealCut.seconds)) {
    for (const light of [true, false]) {
      const { player, requests, video } = setup(id, { light });
      player.prepare();
      player.prepare();
      player.advance(1 / 60);
      assert.equal(requests.length, 1, id);
      const shared = ["wake", "moon", "salon", "ward"].includes(id);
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
  for (const name of Object.values(films)) {
    const movie = readFileSync(new URL("films/" + name, base));
    const header = movie.subarray(0, movie.indexOf("mdat"));
    const duration = BorealCut.seconds[name.replace(/(-night)?\.mp4$/, "")];
    const mvhd = header.indexOf("mvhd");
    const tkhd = header.indexOf("tkhd");
    const stsz = header.indexOf("stsz");
    assert.equal(header.toString("ascii", 4, 8), "ftyp", name);
    assert.ok(header.includes("moov") && header.includes("avcC"), name);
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
});

test("English copy keeps controls accurate, Arando continuity coherent, and public-domain-inspired excerpts", () => {
  assert.notEqual(
    english.words.back,
    english.words.exit,
    "en: resume/back button and exit button must be distinct",
  );
  assert.match(english.words.help, /Ctrl/i, "en: help must include Ctrl");
  assert.match(english.words.help, /Enter/i, "en: help must include Enter");
  assert.equal(english.lines.whoThere, "Knock twice and vanish. Charming.");
  assert.equal(english.lines.comet, "The horizon’s folding inward…");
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

test("Audio04 tolerates blocked UI AudioContext, clears voice ducking, and disposes cleanly", async () => {
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.endsWith(".m4a?url"))
        return {
          url: 'data:text/javascript,export default "/mock/foley.m4a"',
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
        return d;
      },
      disconnect() {},
      start() {},
      stop() {},
    });
    let closedCtx = false;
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
      createBiquadFilter: node,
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
      decodeAudioData: async () => ({ duration: 40 }),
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
    globalThis.fetch = async () => ({ ok: false });

    const { Audio04 } = await import("../src/games/quiet-north/audio.js");
    const audio = await Audio04.create(mockCtx);
    audio.pause(true);
    audio.fx("plate");
    audio.pause(false);
    audio.say("outside");
    audio.clearVoice();
    audio.update({
      time: 1,
      intro: 9,
      player: { x: 0, y: 2, yaw: 0, pitch: 0 },
      line: {},
      hall: { guards: [] },
      bridge: {},
      volumes: { music: 0.45, fx: 0.42, ambience: 0.42, voice: 0.9 },
    });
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
