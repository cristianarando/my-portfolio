import test from "node:test";
import assert from "node:assert/strict";
import { QN } from "../src/games/quiet-north/world.js";
import { Chase } from "../src/games/quiet-north/chase.js";
import {
  gunPath,
  releaseAt,
  landingAt,
  reboundAt,
} from "../src/games/quiet-north/exit-motion.js";
import { BorealCut } from "../src/games/quiet-north/cuts.js";
import { eventBank, fallbackEffect } from "../src/games/quiet-north/events.js";
import {
  scoreSection,
  threat,
  threatMusic,
} from "../src/games/quiet-north/threat.js";
import { voice } from "../src/games/quiet-north/resident-voice.js";
import cues from "../src/games/quiet-north/data/events.json" with { type: "json" };
import music from "../src/games/quiet-north/data/dread.json" with { type: "json" };

function prepare() {
  const w = new QN.World("en", {});
  w.intro = 8.6;
  w.directed = true;
  w.time = 1;
  return w;
}

test("The rolling stone, tree, bell, grille, phone and car fire once on their visual marks", () => {
  const marks = {
    tree: {
      rockslide: 0.016,
      branch: 1.08,
      splinter: 1.32,
      rebound: 1.72,
      swingPine: 2.84,
      pineLand: 3.34,
      powder: 3.83,
    },
    hotel: { bolt0: 1.71, concierge: 5.946 },
    unlock: {
      key0: 0.442,
      bolt0: 0.78,
      key1: 1.462,
      bolt1: 1.8,
      key2: 2.482,
      bolt2: 2.82,
      hoist: 3.19,
      dragHeel: 3.465,
      drawAgain: 3.785,
      plateWind: 3.948,
      shutter: [4.438, 9.29],
      gripSteel: 5.321,
      resist: 5.441,
      wrench: 6.291,
      fling: 6.675,
      walnut: 7.493,
      clink: 7.64,
      dragIron: 9.58,
      lensPain: 10.436,
      plateDrop: 10.843,
      lensDeath: 11.175,
      gasping: 11.78,
    },
    phone: {
      receiverUp: 0.571,
      lineBreath: 1.774,
      phoneBrake: 2.61,
      lineCut: 3.51,
      receiverDown: 4.689,
    },
    tram: {
      trolley: 0.032,
      tramBrake: 2.12,
      unhook: 4.057,
      swingCar: Chase.release,
      passengerLand: Chase.land,
      scrape: 6.586,
    },
    runout: { cornice: Chase.impact },
  };
  for (const [cut, times] of Object.entries(marks)) {
    for (const [rate, reduced] of [
      [30, false],
      [60, true],
    ]) {
      const w = prepare();
      w.reduced = reduced;
      const heard = [];
      w.fx = (key, point) => heard.push({ key, t: w.reel.t, point });
      BorealCut.begin(w, cut, cut !== "tree");
      assert.equal(heard.length, 0);
      while (w.reel) w.step(1 / rate);
      for (const [key, time] of Object.entries(times)) {
        assert.ok(cues[key], key);
        const hits = heard.filter((e) => e.key === key);
        const expected = [time].flat();
        assert.equal(hits.length, expected.length, key);
        for (const [i, at] of expected.entries()) {
          assert.ok(hits[i].t >= at && hits[i].t - at <= 1 / rate + 1e-6, key);
          if (
            cut === "tree" ||
            cut === "hotel" ||
            cut === "tram" ||
            key === "shutter"
          )
            assert.ok(hits[i].point.every(Number.isFinite), key);
        }
      }
    }
  }
});

test("Skipping the stone's descent drops outstanding strikes and does not replay the tree", () => {
  const w = prepare();
  const heard = [];
  w.fx = (key) => heard.push(key);
  BorealCut.begin(w, "tree", true);
  for (let i = 0; i < 38; i++) w.step(1 / 60);
  BorealCut.skip(w);
  for (let i = 0; i < 240; i++) w.step(1 / 60);
  assert.equal(heard.filter((k) => k === "rockslide").length, 1);
  assert.equal(heard.includes("pineLand"), false);
  assert.equal(heard.includes("branch"), false);
});

function param() {
  return {
    value: 0,
    setTargetAtTime(value) {
      this.value = value;
    },
  };
}
function decoded(table) {
  return {
    duration:
      Math.max(...Object.values(table).map(([at, length]) => at + length)) /
        1000 +
      0.2,
  };
}

function audioContext() {
  const sources = [];
  function node() {
    return {
      connect(next) {
        this.next = next;
        return next;
      },
      disconnect() {
        this.disconnected = true;
      },
      gain: param(),
      frequency: param(),
      Q: param(),
      playbackRate: param(),
    };
  }
  return {
    sources,
    currentTime: 0,
    createGain: node,
    createBiquadFilter: node,
    createBufferSource() {
      const source = {
        ...node(),
        start(t, offset, duration) {
          this.offset = offset;
          this.duration = duration;
        },
        stop(t) {
          this.stopAt = t ?? 0;
        },
      };
      sources.push(source);
      return source;
    },
  };
}

test("The first street cue follows the open door, ducks for the tree and gives way to the coat", () => {
  const w = prepare(),
    ctx = audioContext(),
    bus = {};
  assert.equal(scoreSection(w), null);
  w.doorStarted = true;
  w.reel = { id: "threshold", t: 1.1 };
  assert.equal(scoreSection(w), "snow");
  const musicBed = threatMusic(ctx, bus, decoded(music.snow), "snow");
  function advance() {
    ctx.currentTime += 0.15;
    musicBed.update(threat(w), w);
  }
  advance();
  assert.equal(ctx.sources.length, 0);
  w.reel.t = 2.1;
  advance();
  const loop = ctx.sources[0];
  assert(loop.loop && loop.offset === music.snow.firstSnow[0] / 1000);
  const level = loop.next.next;
  assert.equal(level.next, bus);
  assert(level.gain.value > 0);
  w.reel = null;
  w.player.y = 22;
  advance();
  const street = level.gain.value;
  w.player.y = 56;
  w.reel = { id: "tree" };
  advance();
  assert(level.gain.value > 0 && level.gain.value < street);
  w.reel = null;
  w.player.y = 74;
  advance();
  assert(level.gain.value > 0 && level.gain.value < street);
  w.player.y = 80;
  advance();
  assert.equal(ctx.sources.length, 1);
  assert.equal(level.gain.value, 0);
  assert(loop.stopAt > ctx.currentTime);
  assert.equal(scoreSection(w, "snow"), "snow");
  w.player.y = 89;
  assert.equal(scoreSection(w, "snow"), null);
  musicBed.reset();
  assert(loop.disconnected);
});

test("The next score loads ahead of its scene and survives backtracking, skips and retries", () => {
  const w = prepare();
  w.player.y = 93;
  assert.equal(scoreSection(w), null);
  w.player.y = 114;
  assert.equal(scoreSection(w), "hotel");
  w.player.y = 109;
  assert.equal(scoreSection(w, "hotel"), "hotel");
  w.player.y = 205;
  w.hall.kills = 2;
  assert.equal(scoreSection(w), "hotel");
  w.hall.kills++;
  assert.equal(scoreSection(w), "gate");
  w.reel = { id: "unlock", t: 12.1 };
  w.hall.crushed = true;
  w.player.y = 213.27;
  assert.equal(scoreSection(w), "gate");
  w.reel = null;
  assert.equal(scoreSection(w), "ridge");
  w.player.y = Chase.firstStep;
  assert.equal(scoreSection(w), "ridge");
  w.line.swept = true;
  assert.equal(scoreSection(w), null);
  for (const section of Object.keys(music))
    assert.equal(
      threatMusic(audioContext(), {}, { duration: 9 }, section),
      null,
    );
});

test("Each resident has a separate music bed, continuous from introduction to combat", () => {
  const ctx = audioContext(),
    output = {};
  const score = threatMusic(ctx, output, decoded(music.hotel), "hotel");
  const w = prepare();
  const intros = ["guest", "salon", "ward"];
  for (const [i, track] of ["photographer", "pianist", "well"].entries()) {
    const g = w.hall.guards[i];
    Object.assign(w.player, { x: QN.hallX + g.x, y: 193.37 });
    w.reel = { id: intros[i], t: 1.4 };
    ctx.currentTime++;
    score.update(threat(w));
    const s = ctx.sources.at(-1);
    assert.equal(s.loopStart, music.hotel[track][0] / 1000);
    assert.equal(s.loop, true);
    assert.equal(s.next.next.next, output);
    const filter = s.next,
      level = filter.next;
    const distant = level.gain.value;
    w.reel = null;
    Object.assign(g, { active: true, alert: 1.2 });
    w.player.y = QN.hallY + g.y - 0.75;
    ctx.currentTime++;
    score.update(threat(w));
    assert.equal(ctx.sources.length, i + 1);
    assert.ok(distant >= 0.75 && level.gain.value > distant);
    assert.ok(music.hotel[track][1] > 28000);
    const close = level.gain.value;
    g.attack = g.lock;
    ctx.currentTime += 0.1;
    score.update(threat(w));
    assert.ok(level.gain.value < close * (i === 1 ? 0.1 : 0.6));
    g.attack = g.wind;
    g.enraged = true;
    ctx.currentTime += 0.1;
    score.update(threat(w));
    assert.ok(level.gain.value >= close);
    assert.ok(s.playbackRate.value > 1);
    assert.equal(ctx.sources.length, i + 1);
    g.death = 0.1;
    assert.equal(threat(w), null);
    score.update(threat(w));
    assert.equal(level.gain.value, 0);
    assert.ok(s.stopAt > ctx.currentTime);
  }
  score.reset();
  assert.ok(ctx.sources.every((s) => s.disconnected));
});

test("The exit theme follows the cut across the threshold and stops on skip without looping", () => {
  const w = prepare(),
    ctx = audioContext(),
    output = {};
  const score = threatMusic(ctx, output, decoded(music.gate), "gate");
  w.reel = { id: "unlock", t: -0.27 };
  score.update(threat(w));
  assert.equal(ctx.sources.length, 0);
  w.player.y = 209.51;
  w.reel.t = 3.45;
  ctx.currentTime = 3.45;
  score.update(threat(w));
  const track = ctx.sources[0];
  assert.equal(track.loop, false);
  assert.equal(track.offset, music.gate.lastPlate[0] / 1000 + 3.45);
  assert.equal(music.gate.lastPlate[1], BorealCut.seconds.unlock * 1000);
  assert.equal(track.next.next.next, output);
  w.player.y = 213.2;
  w.reel.t = 10.51;
  ctx.currentTime = 10.51;
  score.update(threat(w));
  assert.equal(ctx.sources.length, 1);
  assert.equal(track.stopAt, undefined);
  assert.ok(track.next.next.gain.value > 0.6);
  w.reel = null;
  score.update(threat(w));
  assert.ok(track.stopAt <= ctx.currentTime + 0.3);
  score.reset();
  assert.ok(track.disconnected);
});

test("The pistol and its sound travel back into the lobby, bounce once and stay on the console", () => {
  const w = prepare(),
    ctx = audioContext(),
    sources = [];
  const bank = eventBank(
    ctx,
    decoded(cues),
    (_, dest, gain, offset) => {
      const src = {
        dest,
        gain,
        offset,
        addEventListener(_, cb) {
          this.end = cb;
        },
      };
      sources.push(src);
      return src;
    },
    (pos, channel, space) => {
      const node = { channel, space };
      for (const [i, k] of ["X", "Y", "Z"].entries())
        node["position" + k] = { ...param(), value: pos[i] };
      return node;
    },
  );
  w.reel = { id: "unlock", t: releaseAt };
  const rec = (name) => {
    const { x, y, z } = gunPath(w.reel.t);
    assert.equal(
      bank.trigger(name, [x, y, z], w, () => 0.5),
      true,
    );
    const src = sources.at(-1);
    assert.equal(src.offset, cues[name][0] / 1000);
    assert.ok(src.gain > 0.4);
    assert.equal(src.dest.channel, "fx");
    assert.notEqual(fallbackEffect(name), name);
    return src;
  };
  const moving = rec("fling").dest;
  assert.equal(moving.space, "hunt");
  for (let i = 1; i <= 10; i++) {
    const x = moving.positionX.value,
      y = moving.positionY.value;
    w.reel.t = releaseAt + ((landingAt - releaseAt) * i) / 10;
    ctx.currentTime = w.reel.t;
    bank.update(w);
    assert.ok(moving.positionX.value < x && moving.positionY.value < y);
    assert.ok(moving.positionY.value < 209);
  }
  assert.ok(gunPath(releaseAt + 0.16).z > gunPath(releaseAt).z);
  const hit = rec("walnut");
  const at = hit.dest.positionX.value;
  assert.ok(gunPath(landingAt + 0.073).z > gunPath(landingAt).z + 0.04);
  w.reel.t = ctx.currentTime = reboundAt;
  const after = rec("clink");
  bank.update(w);
  assert.equal(hit.dest.positionX.value, at);
  assert.ok(after.dest.positionX.value < at && after.gain < hit.gain);
  assert.deepEqual(gunPath(8), gunPath(15));
  const g = (w.hall.returning = { i: 0, x: 0, y: 18.3, exitTime: 5 });
  assert.ok(bank.trigger("lensBreath", [0, 0, 0], w, () => 0.5));
  const mouth = sources.at(-1).dest;
  ctx.currentTime++;
  bank.update(w);
  assert.ok(mouth.positionY.value > 208 && mouth.positionZ.value > 4.8);
  g.y = 20.329;
  g.exitTime = 11;
  ctx.currentTime++;
  bank.update(w);
  assert.ok(mouth.positionY.value > 211 && mouth.positionZ.value < 3.4);
  for (const src of sources) src.end?.();
});

test("The car cue starts in sync, chase keeps playing through handover and stops at the burial", () => {
  const w = prepare(),
    ctx = audioContext();
  const score = threatMusic(ctx, {}, decoded(music.ridge), "ridge");
  const update = () => {
    ctx.currentTime += 0.1;
    score.update(threat(w));
  };
  w.reel = { id: "tram", t: -0.15 };
  update();
  assert.equal(ctx.sources.length, 0);
  w.reel.t = 0.25;
  update();
  const rise = ctx.sources[0];
  assert.equal(rise.loop, false);
  assert.equal(rise.offset, music.ridge.suspended[0] / 1000 + 0.25);
  assert.ok(
    Math.abs(rise.duration - (music.ridge.suspended[1] / 1000 - 0.25)) < 1e-6,
  );
  w.reel.t = 10;
  update();
  const loop = ctx.sources[1];
  assert.ok(loop.loop);
  assert.equal(loop.loopStart, music.ridge.pursuit[0] / 1000);
  w.reel = null;
  Chase.start(w, QN);
  Object.assign(w.player, { x: w.line.hunt.x, y: w.line.hunt.y + 16 });
  update();
  const low = loop.next.next.gain.value;
  assert(low >= 0.69, "a clean sprint should keep the chase audible");
  assert.equal(loop.next.type, "highshelf");
  assert(loop.next.gain.value > 6);
  w.player.y = w.line.hunt.y + 2.5;
  update();
  assert.ok(loop.next.next.gain.value > low);
  w.reel = { id: "runout", t: Chase.impact - 0.01 };
  update();
  assert.equal(ctx.sources.length, 2);
  assert.equal(loop.stopAt, undefined);
  w.reel.t = Chase.impact;
  update();
  assert.equal(loop.next.next.gain.value, 0);
  score.reset();
  assert.equal(loop.disconnected, true);
  w.reel = null;
  w.fall = { kind: "passenger" };
  update();
  assert.equal(ctx.sources.length, 2);
  w.fall = null;
  update();
  assert.equal(ctx.sources.length, 3);
  assert.equal(ctx.sources[2].offset, loop.loopStart);
});

test("When audio finishes just ahead of film, the car never repeats its last chord", () => {
  const w = prepare();
  const ctx = audioContext();
  const score = threatMusic(ctx, {}, decoded(music.ridge), "ridge");
  w.reel = { id: "tram", t: 0 };
  score.update(threat(w));
  ctx.currentTime = 10;
  w.reel.t = 10;
  score.update(threat(w));
  const [arrival, chase] = ctx.sources;
  ctx.currentTime = arrival.duration + 0.04;
  arrival.onended();
  w.reel.t = arrival.duration - 0.043;
  score.update(threat(w));
  assert.equal(ctx.sources.length, 2);
  assert.equal(chase.stopAt, undefined);
  score.reset();
  w.reel.t = 0;
  score.update(threat(w));
  assert.equal(ctx.sources.length, 3);
  assert.equal(ctx.sources.at(-1).offset, arrival.offset);
});

test("The distant tram moves, the receiver stops the ring, claws vary by step and proximity", () => {
  const w = prepare(),
    ctx = audioContext(),
    calls = [];
  const target = { positionX: param(), positionY: param(), positionZ: param() };
  const play = (_, dest, gain, at, seconds, rate, pan) => {
    const source = {
      dest,
      gain,
      at,
      seconds,
      rate,
      pan,
      addEventListener() {},
      stop() {
        this.stopped = true;
      },
    };
    calls.push(source);
    return source;
  };
  assert.equal(
    eventBank(ctx, { duration: 4 }, play, () => target),
    null,
  );
  const routes = [];
  const bank = eventBank(ctx, decoded(cues), play, (point, bus, mode) => {
    assert.equal(bus, "fx");
    routes.push(mode);
    target.positionX.value = point[0];
    return target;
  });
  const cue = (id) => bank.trigger(id, [1, 2, 3], w, () => 0.5);
  assert.equal(cue("report"), false);
  cue("lineRings");
  cue("receiverUp");
  assert.ok(calls[0].stopped);
  w.reel = { id: "tram", t: 0.2 };
  cue("trolley");
  assert.equal(routes.at(-1), "focus");
  bank.update(w);
  const x = target.positionX.value;
  ctx.currentTime = 1.5;
  w.reel.t = 1.7;
  bank.update(w);
  assert.notEqual(target.positionX.value, x);
  w.reel = null;
  Chase.start(w, QN);
  const offsets = new Set();
  Object.assign(w.player, { x: w.line.hunt.x, y: w.line.hunt.y + 18 });
  for (let i = 0; i < 4; i++) {
    cue("talon");
    offsets.add(calls.at(-1).at);
  }
  assert.equal(offsets.size, 4);
  const far = calls.at(-1).gain;
  w.player.y = w.line.hunt.y + 2;
  cue("talon");
  assert.ok(calls.at(-1).gain > far);
  assert.equal(routes.at(-1), "hunt");
  // A claw stays fixed in the snow. A sustained cry follows the head.
  ctx.currentTime++;
  bank.update(w);
  assert.equal(target.positionX.value, 1);
  w.line.hunt.x += 0.7;
  ctx.currentTime++;
  bank.update(w);
  assert.equal(target.positionX.value, 1);
  cue("passengerCry");
  assert.equal(routes.at(-1), "hunt");
  ctx.currentTime++;
  bank.update(w);
  assert.equal(target.positionX.value, w.line.hunt.x);
  w.reel = { id: "runout", t: 1.8 };
  cue("passengerCry");
  assert.ok(
    calls.at(-1).seconds / calls.at(-1).rate <= Chase.impact - 1.8 + 0.065,
  );
  bank.reset();
  assert.equal(fallbackEffect("pineLand"), "rumble");
  assert.equal(fallbackEffect("tramBrake"), "brake");
  assert.equal(fallbackEffect("brake"), "brake");
});

test("Rapid hits and attack preparations leave room for pain and rage, while a charge or death cuts in", () => {
  const w = prepare(),
    heard = [],
    g = w.hall.guards[1];
  w.fx = (name) => heard.push(name);
  voice(w, g, "Pain");
  w.time += 0.39;
  voice(w, g, "Pain");
  voice(w, g, "Prime");
  assert.deepEqual(heard, ["ivoryPain"]);
  w.time += 0.2;
  voice(w, g, "Prime");
  voice(w, g, "Rage");
  w.time += 1;
  voice(w, g, "Prime");
  voice(w, g, "Pain");
  assert.deepEqual(heard, ["ivoryPain", "ivoryPrime", "ivoryRage"]);
  voice(w, g, "Rush");
  voice(w, g, "Death");
  assert.deepEqual(heard.slice(3), ["ivoryRush", "ivoryDeath"]);
});

test("The three moving voices have separate breaths, cries, hit reactions and deaths", () => {
  const w = prepare(),
    ctx = audioContext(),
    heard = [];
  w.player.y = 203;
  const make = () => ({
    positionX: param(),
    positionY: param(),
    positionZ: param(),
  });
  const bank = eventBank(
    ctx,
    decoded(cues),
    (_, dest, gain, at, duration) => {
      const src = {
        dest,
        gain,
        at,
        duration,
        addEventListener(_, callback) {
          this.ended = callback;
        },
        stop(t) {
          this.stopped = t;
        },
      };
      heard.push(src);
      return src;
    },
    make,
  );
  const play = (name) => bank.trigger(name, [1, 2, 3], w, () => 0.5);
  for (const [i, actor] of ["lens", "ivory", "well"].entries()) {
    const g = w.hall.guards[i];
    const first = heard.length;
    for (const call of [
      "Wake",
      "Breath",
      "Prime",
      "Strike",
      "Pain",
      "Rage",
      "Rush",
      "Death",
    ]) {
      const name = actor + call;
      assert.ok(play(name), name);
      assert.notEqual(fallbackEffect(name), name);
      const current = heard.at(-1);
      assert.equal(current.at, cues[name][0] / 1000);
      assert.ok(current.gain > 0.4 && current.duration > 0.5);
      if (first < heard.length - 1) {
        const last = heard.at(-2);
        assert.ok(last.stopped > ctx.currentTime);
        last.ended();
      }
      g.focus = [i, 8, 0.73];
      ctx.currentTime += 0.2;
      bank.update(w);
      assert.equal(current.dest.positionX.value, QN.hallX + i);
      assert.equal(current.dest.positionZ.value, QN.hallZ + 0.73);
    }
    assert.equal(heard.at(-1).stopped, undefined);
  }
  assert.equal(heard.filter((s) => !s.stopped).length, 3);
  assert.equal(new Set(heard.map((s) => s.at)).size, 24);
  for (let step = 0; step < 4; step++) assert.ok(play("palmStep"));
  assert.equal(new Set(heard.slice(-4).map((s) => s.at)).size, 4);
  assert.ok(play("knock"));
  w.player.y = 142;
  assert.equal(play("knock"), false);
  bank.reset();
});
