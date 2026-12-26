import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import * as T from "three";
import { kilonova, visibilityAt } from "../src/games/quiet-north/timeline.js";
import { Body04 } from "../src/games/quiet-north/body.js";
import {
  gripPose,
  lipHeight,
  rockOffset,
} from "../src/games/quiet-north/ice-rescue.js";
import { Immersion04 } from "../src/games/quiet-north/immersion.js";
import { QN } from "../src/games/quiet-north/world.js";
import { winterPass } from "../src/games/quiet-north/pass.js";
import { prepareRoomGeometry } from "../src/games/quiet-north/bedroom.js";
import { wardrobePuma } from "../src/games/quiet-north/puma.js";
import {
  elevation,
  flight,
  stairFocus,
} from "../src/games/quiet-north/hotel-map.js";
import { followAcross } from "../src/games/quiet-north/double.js";
import { BorealCut } from "../src/games/quiet-north/cuts.js";
import { valleyAmbience } from "../src/games/quiet-north/soundscape.js";
import events from "../src/games/quiet-north/data/events.json" with { type: "json" };
import dread from "../src/games/quiet-north/data/dread.json" with { type: "json" };
import takes from "../src/games/quiet-north/data/takes.json" with { type: "json" };
import dialogue from "../src/games/quiet-north/data/dialogue.json" with { type: "json" };
import aftermath from "../src/games/quiet-north/data/aftermath.json" with { type: "json" };
import timing from "../src/games/quiet-north/data/timing.json" with { type: "json" };
import copy from "../src/games/quiet-north/locales/en.json" with { type: "json" };

function world() {
  const w = new QN.World("en", copy);
  w.intro = 8.6;
  return w;
}
function advance(w, frames) {
  for (let i = 0; i < frames; i++) w.step(1 / 60);
}
function look(w, x, y, yaw, pitch) {
  Object.assign(w.player, { x, y, yaw, aim: yaw, pitch, elevation: pitch });
}

function bankDuration(name) {
  const root = new URL("../src/games/quiet-north/assets/", import.meta.url);
  const bank = readFileSync(new URL(name + ".m4a", root));
  const header = bank.subarray(0, bank.indexOf("mdat"));
  const movie = header.indexOf("mvhd");
  assert.ok(movie >= 0 && header.includes("mp4a") && header.includes("soun"));
  assert.equal(header[movie + 4], 0);
  return header.readUInt32BE(movie + 20) / header.readUInt32BE(movie + 16);
}

for (const [file, table] of Object.entries({
  aftermath,
  effects: takes,
  events,
  dread: dread.hotel,
  "first-snow": dread.snow,
  "last-plate": dread.gate,
  pursuit: dread.ridge,
  ...Object.fromEntries(
    Object.entries(dialogue).map(([zone, table]) => ["voice-" + zone, table]),
  ),
})) {
  test(`The ${file} bank has a separate, guarded span for each take`, () => {
    const end = Math.round(bankDuration(file) * 1000);
    let previous = 0;
    for (const [name, [start, length]] of Object.entries(table).sort(
      (a, b) => a[1][0] - b[1][0],
    )) {
      assert.ok(
        start >=
          previous + (file === "effects" || file === "events" ? 70 : 250) &&
          length > 0,
        name,
      );
      previous = start + length;
      assert.ok(previous < end, name);
    }
  });
}

test("All monologues have a timed voice take, the decorations stay silent", () => {
  const clips = Object.values(dialogue).flatMap((zone) => Object.entries(zone));
  const durations = new Map(clips);
  assert.equal(durations.size, clips.length, "duplicate take");
  for (const key of Object.keys(copy.lines)) {
    assert.ok(durations.has(key), key);
    assert.ok(timing[key] * 1000 >= durations.get(key)[1], key);
  }
  for (const key of ["glassEyes", "turned", "lakePhoto", "escape"]) {
    assert.equal(durations.has(key), false);
    assert.equal(key in copy.lines, false);
  }
  assert.deepEqual(Object.keys(timing).sort(), Object.keys(copy.lines).sort());
  for (const key of ["onePath", "onBridge", "backAgain", "onSpan", "outOfIce"])
    assert.ok(dialogue.trail[key], key);
  assert.ok(dialogue.ridge.trailEnd);
  assert.ok(dialogue.room.panting);
  assert.ok(copy.words.voice);
});

test("Wind and bass loop independently, dip at the extra steps and stop on exit", () => {
  const sources = [];
  const ctx = {
    currentTime: 0,
    createBufferSource() {
      const source = {
        connect(level) {
          this.level = level;
          return level;
        },
        start(when, offset) {
          assert.equal(offset, this.loopStart);
        },
        stop() {
          this.stopped = true;
        },
        disconnect() {
          this.level = null;
        },
      };
      sources.push(source);
      return source;
    },
    createGain() {
      return {
        connect(bus) {
          this.bus = bus;
        },
        gain: {
          setTargetAtTime(target) {
            this.value = target;
          },
        },
        disconnect() {},
      };
    },
  };
  const channels = { ambience: {}, music: {} };
  assert.equal(valleyAmbience(ctx, channels, { duration: 8 }), null);
  const buffer = { duration: bankDuration("valley") };
  const mix = valleyAmbience(ctx, channels, buffer);
  const [wind, bass] = sources;
  assert.equal(sources.length, 2);
  assert.equal(wind.level.bus, channels.ambience);
  assert.equal(bass.level.bus, channels.music);
  assert.ok(wind.loop && bass.loop && wind.loopEnd < bass.loopStart);
  assert.ok(wind.loopStart > 0 && bass.loopEnd < buffer.duration);
  const w = world();
  look(w, 0, 121, 0, 0);
  mix.update(w);
  const reference = sources.map((s) => s.level.gain.value);
  w.double = { gap: 0.5 };
  ctx.currentTime += 0.17;
  mix.update(w);
  sources.forEach((s, i) => assert.ok(s.level.gain.value < reference[i]));
  w.under = true;
  ctx.currentTime += 0.17;
  mix.update(w);
  for (const source of sources) assert.equal(source.level.gain.value, 0);
  mix.dispose();
  for (const source of sources) assert.ok(source.stopped && !source.level);
});

test("The flashlight follows visible treads in both wings, including the stairs down to Room 13", () => {
  const limit = 3.16,
    down = { x: 0, y: 0, z: -1 };
  const at = (x, dir, height = 1.62) =>
    stairFocus(x, flight.centre, elevation(x) + height, dir, limit);
  assert.ok(Math.abs(at(0, down) - 1.62) < 0.001);
  for (const sign of [-1, 1]) {
    const aim = (pitch) => ({
      x: sign * Math.cos(pitch),
      y: 0,
      z: Math.sin(pitch),
    });
    // Pointing along the incline must not hit the ground floor navigation box.
    for (const x of [4.5, 7.65, 10.53, 12.36]) {
      assert.equal(at(sign * x, aim(-0.52)), limit);
    }
    const steep = at(sign * 7.65, aim(-1.05));
    assert.ok(steep > 2.55 && steep < 2.61);
    assert.ok(at(sign * 7.65, aim(-1.05), 0.94) < steep);
    assert.ok(Math.abs(at(sign * 7.65, { x: 0, y: 1, z: 0 }) - 1.139) < 0.001);
    for (let i = 0; i < flight.count; i++) {
      const x =
        sign *
        (flight.foot - ((i + 0.5) * (flight.foot - flight.top)) / flight.count);
      const hit = elevation(x) + 1.62 - at(x, down);
      assert.ok(
        Math.abs(hit - ((i + 1) * flight.height) / flight.count) < 0.001,
      );
    }
  }
});

test("The hotel has a continuous snowfield on either approach, even on the first frame", () => {
  const scene = new T.Scene();
  const material = new T.MeshBasicMaterial();
  const field = new T.BufferGeometry();
  for (const [name, size] of [
    ["position", 3],
    ["paint", 4],
  ])
    field.setAttribute(name, new T.Float32BufferAttribute([], size));
  field.setIndex([]);
  const add = (g) => {
    const mesh = new T.Mesh(g, material);
    scene.add(mesh);
    return mesh;
  };
  const all = { intersectsSphere: () => true, intersectsBox: () => true };
  const pass = winterPass(
    T,
    scene,
    material,
    add,
    [],
    { field: { geometry: field } },
    all,
    {},
  );
  const camera = new T.PerspectiveCamera();
  const bands = () =>
    scene.children.filter(
      (o) => /^(Terrain|Horizon) /.test(o.name) && o.visible,
    );
  function render(y, low, hidden = false) {
    camera.position.set(-1.2, y, 3.12);
    camera.updateMatrixWorld();
    pass(camera, true, 0.16, hidden, false, low);
    const rows = new Map();
    for (const mesh of bands()) {
      const index = Number(mesh.name.split(" ")[1]);
      assert.ok(
        !rows.has(index),
        "the near and far terrain must never overlap",
      );
      rows.set(index, mesh.geometry.attributes.position);
    }
    if (hidden) return assert.equal(rows.size, 0);
    const current = Math.floor((y - 5.12) / 16);
    for (let i = Math.min(current, 11); i <= Math.max(current, 12); i++) {
      const band = rows.get(i);
      assert.ok(band, `missing band ${i} from ${y}`);
      if (!rows.has(i - 1)) continue;
      const previous = rows.get(i - 1).array;
      const edge = 81 * 3;
      assert.deepEqual(
        previous.slice(-edge),
        band.array.slice(0, edge),
        "open seam into the sky",
      );
    }
    const apron = rows.get(11);
    assert.ok(apron.getY(40) < 190 && apron.getY(apron.count - 41) > 190);
  }
  render(88, true);
  for (const low of [true, false, true]) {
    for (let i = 0; i < 10; i++) render(104, low);
    render(104, low, true);
    render(104, low);
    render(294, low);
  }
  pass(camera, false, 0);
  assert.equal(bands().length, 0);
  assert.equal(
    scene.children.some((m) => m.name.startsWith("Horizon")),
    false,
  );
});

test("Boot prints replace only their patch of snow when visible, without leaving an open seam", (t) => {
  const prev = Object.getOwnPropertyDescriptor(globalThis, "document");
  t.after(() => {
    if (prev) Object.defineProperty(globalThis, "document", prev);
    else delete globalThis.document;
  });
  const empty = () => {};
  const pen = {
    clearRect: empty,
    save: empty,
    translate: empty,
    rotate: empty,
    scale: empty,
    restore: empty,
    beginPath: empty,
    lineTo: empty,
    moveTo: empty,
    closePath: empty,
    fill: empty,
    getImageData: () => ({ data: new Uint8ClampedArray(256 * 192 * 4) }),
  };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera();
  const field = new T.BufferGeometry();
  field.setAttribute("position", new T.Float32BufferAttribute([], 3));
  field.setAttribute("paint", new T.Float32BufferAttribute([], 4));
  field.setIndex([]);
  const material = new T.MeshBasicMaterial();
  const add = (g) => {
    const m = new T.Mesh(g, material);
    scene.add(m);
    return m;
  };
  let hidden;
  const frustum = {
    intersectsSphere: () => true,
    intersectsBox: (box) => box !== hidden,
  };
  const U = { leaving: { value: -1 } };
  const update = winterPass(
    T,
    scene,
    material,
    add,
    [],
    { field: { geometry: field } },
    frustum,
    U,
  );
  for (const [y, section] of [
    [32, 1],
    [214, 13],
  ]) {
    camera.position.set(-1.2, y, 4.3);
    camera.updateMatrixWorld();
    const draw = (age) => {
      U.leaving.value = age;
      update(camera, true, 0, false, false, true);
      return scene.getObjectByName("Terrain " + section).geometry;
    };
    const geo = draw(-1);
    const range = () =>
      geo.index.array.subarray(
        geo.drawRange.start,
        geo.drawRange.start + geo.drawRange.count,
      );
    const base = range();
    assert.equal(base.length, 80 * 63 * 6);
    assert.equal(new Set(base).size, 81 * 64);
    const normal = new T.Vector3();
    const checkLighting = (indices) => {
      for (const i of new Set(indices)) {
        normal.fromBufferAttribute(geo.attributes.normal, i);
        assert.ok(
          normal.lengthSq() > 0.99 && normal.z > 0,
          `unlit snow at ${section}/${i}`,
        );
      }
    };
    assert.equal(geo, draw(2.17));
    checkLighting(range());
    assert.equal(geo, draw(2.19));
    const relief = range();
    checkLighting(relief);
    assert.equal(relief.length, base.length - 4 * 5 * 6 + 104 * 222 * 6);
    assert.deepEqual(
      base.subarray(4 * 5 * 6),
      relief.subarray(0, base.length - 4 * 5 * 6),
    );
    const point = new T.Vector3();
    const bounds = geo.userData.print.bounds;
    for (let i = 81 * 64; i < geo.attributes.position.count; i++) {
      point.fromBufferAttribute(geo.attributes.position, i);
      assert.ok(bounds.containsPoint(point));
    }
    hidden = bounds;
    draw(8);
    assert.deepEqual(range(), base);
    hidden = null;
    draw(8);
    assert.deepEqual(range(), relief);
  }
});

test("Both shores lead inside the gateposts without walking through the bases", () => {
  for (const s of [-1, 1]) {
    assert.equal(QN.walkable(QN.hallX + s * 3.82, 180.2, 1), false);
    const w = world(),
      run = new Set(["KeyW", "ShiftLeft"]);
    look(w, QN.hallX + 8.72 * s, 170, 0, 0);
    for (let i = 0; i < 450 && w.player.y < 185.3; i++) {
      w.player.update(1 / 60, run, 1, w.hall);
      if (Math.abs(w.player.y - 180.2) < 0.69)
        assert.ok(Math.abs(w.player.x - QN.hallX) < 3.08);
    }
    assert.ok(w.player.y >= 185.3);
  }
});

// Decode the exact indexed room shipped to players. Colours and material
// tags are bytes, positions are delta-encoded signed millimetre units.
function unpackRoom() {
  const raw = gunzipSync(
    readFileSync(
      new URL("../src/games/quiet-north/assets/room.bin", import.meta.url),
    ),
  );
  const start = 4 + raw.readUInt32LE();
  const room = JSON.parse(raw.subarray(4, start).toString()).fixed.room;
  function read(ctor, [offset, n], stride) {
    const a = new ctor(raw.buffer, raw.byteOffset + start + offset, n);
    if (stride) for (let i = stride; i < a.length; i++) a[i] += a[i - stride];
    return a;
  }
  const g = new T.BufferGeometry();
  const points = Float32Array.from(
    read(Int16Array, room.v, 3),
    (v) => v / room.scale,
  );
  g.setAttribute("position", new T.BufferAttribute(points, 3));
  g.setAttribute(
    "paint",
    new T.BufferAttribute(read(Uint8Array, room.color), 4, true),
  );
  g.setIndex(new T.BufferAttribute(read(Int32Array, room.index, 1), 1));
  return g;
}

test("The room keeps the cabinet and loses the original baked puma, books and torch", () => {
  const g = unpackRoom();
  const p = g.attributes.position,
    paint = g.attributes.paint.array;
  prepareRoomGeometry(g);
  const indices = g.index.array.subarray(0, g.drawRange.count);
  assert.equal(indices.length % 3, 0);
  assert.ok(indices.length < g.index.count);
  const seen = new Set(indices);
  let trim = 0;
  for (const i of seen) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      tag = paint[4 * i + 3];
    if (
      x < 0.66 &&
      y >= 2.05 &&
      y < 4.1 &&
      tag === 2 &&
      Math.abs(z - 2.35) < 0.002
    )
      trim++;
    assert.notEqual(tag, 4, "old torch lens");
    if (x < 0.74 && y > 3.2 && y < 3.94 && z > 1.24)
      assert.notEqual(tag, 8, "old tail");
    assert.ok(
      !(
        x > 3.603 &&
        x < 3.918 &&
        y > 2.448 &&
        y < 3.515 &&
        z > 1.319 &&
        z < 1.704
      ),
      "baked book remains",
    );
  }
  assert.ok(trim > 0);
});

test("The decorative puma has a fixed pose with both paws resting on the wardrobe", () => {
  const holder = new T.Group();
  const portrait = new T.Texture();
  let disposed = 0;
  const puma = wardrobePuma(T, holder, {}, portrait);
  const [torso, head] = holder.children;
  for (const part of [torso, head]) {
    part.geometry.computeBoundingBox();
    assert.equal(
      part.geometry.attributes.position.array.every(Number.isFinite),
      true,
    );
    part.geometry.addEventListener("dispose", () => disposed++);
  }
  const bounds = new T.Box3().setFromObject(torso);
  assert.ok(
    bounds.min.y >= 2.05 &&
      bounds.max.y <= 4.062 &&
      bounds.max.y - bounds.min.y > 1.5,
  );
  const points = torso.geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    if (points.getY(i) < 3500) assert.ok(points.getZ(i) >= 2330);
  }
  // Each forepaw contacts the lip. Only the tapered tail hangs over it.
  let near = 0,
    far = 0,
    overhang = 0;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    if (z <= 2351 && y < 2_520) {
      if (x > 550 && y > 2_343) near++;
      if (x < 540 && y < 2_310) far++;
    }
    if (z < 2320) {
      assert.ok(x > 650 && y > 3500);
      overhang++;
    }
  }
  assert.ok(near > 10 && far > 10 && overhang > 150);
  assert.ok(bounds.min.z > 1.72 && bounds.min.z < 1.94);
  const brow = new T.Box3().setFromObject(head);
  assert.ok(brow.max.z < 2.96 && brow.min.z > 2.4);
  assert.equal(puma.update, undefined);
  assert.ok(Math.abs(head.rotation.z + 0.216) < 1e-6);
  assert.equal(torso.rotation.z, 0);
  puma.dispose();
  assert.equal(holder.children.length, 0);
  assert.equal(disposed, 2);
});

test("Looking at the puma and pressing E never triggers a close-up, a sound or a seat", () => {
  const w = world(),
    sounds = [],
    captions = [],
    lines = [];
  w.fx = (id) => sounds.push(id);
  w.caption = (id) => captions.push(id);
  w.play = (id) => lines.push(id);
  for (let i = 0; i < 2; i++) {
    look(w, 2.08, 1.51, -0.94, 0.51);
    assert.equal(w.action(), "");
    w.use();
    advance(w, 65);
    assert.equal(w.gesture, "");
    assert.equal(w.player.seated, "");
    assert.equal(w.eye().zoom, undefined);
    look(w, 2.08, 1.51, 0.5, 0);
    advance(w, 136);
  }
  assert.deepEqual(lines, []);
  assert.deepEqual(captions, []);
  assert.deepEqual(sounds, []);
  look(w, 2.08, 1.51, -0.94, -0.4);
  assert.equal(w.action(), "bed");
  look(w, 2.08, 1.51, 1.98, 0.51);
  assert.equal(w.action(), "desk");
});

test("The couple's picture is scenery even when viewed from beside the bed", () => {
  const w = world(),
    lines = [];
  w.play = (id) => lines.push(id);
  for (const reduced of [false, true]) {
    w.reduced = reduced;
    for (const [x, y] of [
      [2.17, 2.63],
      [1.35, 2.38],
      [2.12, 1.03],
    ]) {
      look(w, x, y, Math.atan2(0.948 - x, 0.063 - y), 0.04);
      assert.equal(w.action(), "");
      w.use();
      advance(w, 60);
      assert.equal(w.gesture, "");
      assert.equal(w.player.seated, "");
      assert.equal(w.eye().zoom, undefined);
    }
  }
  assert.deepEqual(lines, []);
  look(w, 1.35, 2.38, Math.PI, -0.59);
  assert.equal(w.action(), "bed");
  look(w, 0.67, 4.48, -1.56, -0.08);
  assert.equal(w.action(), "door");
});

test("Drawing the curtains reveals that the entire bedroom has moved", () => {
  const w = world(),
    lines = [];
  w.play = (id) => lines.push(copy.lines[id]);
  look(w, 2, 3.2, 0, 0.36);
  assert.equal(w.action(), "curtain");
  w.use();
  advance(w, 280);
  assert.deepEqual(lines, []);
  advance(w, 120);
  look(w, 2, 3.2, Math.PI, 0);
  advance(w, 30);
  look(w, 2, 3.2, 0, 0);
  advance(w, 120);
  assert.deepEqual(lines, ["What the hell…? How did my room get out here?"]);
});

test("The voice recognises the coat on the span only if the player saw it before opening the winch", () => {
  for (const noticed of [false, true]) {
    const w = world(),
      lines = [],
      sounds = [];
    w.directed = true;
    w.subtitles = false;
    w.play = (id) => lines.push([id, w.reel?.t]);
    w.fx = (id) => sounds.push([id, w.reel?.t]);
    const hold = () => {
      for (let i = 0; i < 24; i++) followAcross(w, 1 / 60, QN.ground);
    };
    look(w, -1.2, 75, 0, 0);
    hold();
    look(w, -1.2, 81, Math.PI, 0);
    hold();
    look(w, -1.2, 81, 0, -0.89);
    hold();
    look(w, QN.trail(79), 79, 0, 0);
    hold();
    assert.deepEqual(lines, []);
    if (noticed) {
      look(w, QN.trail(83), 83, 0, 0);
      hold();
      hold();
      assert.deepEqual(
        lines.map(([id]) => id),
        ["onBridge"],
      );
    }
    w.bridge.inspected = true;
    look(w, -1.2, 88, 0, 0);
    hold();
    assert.equal(w.double, null);
    assert.equal(w.bridge.sawCoat, noticed);
    w.bridge.repaired = true;
    look(w, -1.2, 97.134, 0, -0.127);
    lines.length = sounds.length = 0;
    BorealCut.begin(w, "span", true);
    advance(w, 6 * 60);
    assert.deepEqual(
      lines.map(([id]) => id),
      [noticed ? "backAgain" : "onSpan", "slip"],
    );
    const gasp = sounds.find(([id]) => id === "breath");
    assert(gasp[1] < lines[0][1] && lines[0][1] < 1.32);
    assert(lines[1][1] - lines[0][1] > timing[lines[0][0]]);
  }
});

test("A second pair of steps follows the player's cadence without moving in view or crossing unsafe ice", () => {
  const w = world(),
    footsteps = [];
  const tick = (dt) => followAcross(w, dt, QN.ground);
  w.fx = (id, pos) => {
    if (id === "follower") footsteps.push(pos);
  };
  look(w, -1.2, 86, 0, 0);
  tick(0.02);
  assert.equal(w.double.opacity, 1);
  w.bridge.inspected = true;
  tick(0.02);
  assert.equal(w.double, null);
  w.bridge.repaired = w.bridge.broken = true;
  look(w, -1.2, 121, 0, 0);
  w.interval = 0.65;
  tick(0.01);
  tick(0.57);
  assert.equal(footsteps.length, 1);
  look(w, -1.2, 121, Math.PI, 0);
  tick(0.08);
  assert.deepEqual(footsteps[0], footsteps[1]);
  for (let i = 0; i < 160; i++) tick(1 / 60);
  assert.equal(w.double, null);
  look(w, -1.2, 121, 0, 0);
  tick(0.1);
  assert.equal(footsteps.length, 2);
  const danger = world();
  look(danger, -1.2, 121, 0, 0);
  danger.bridge.broken = true;
  danger.crack = 1;
  followAcross(danger, 1 / 60, QN.ground);
  assert.equal(danger.double, null);
});

test("The clock cuts on a blink and the watcher clears before the bridge grip", () => {
  for (const reduced of [false, true]) {
    const w = world();
    w.reduced = reduced;
    BorealCut.begin(w, "wake", true);
    advance(w, 61);
    assert.equal(w.reel.view.insert, reduced ? "" : "clock");
    advance(w, 50);
    assert.equal(w.reel.view.insert, "");
    advance(w, 410);
    BorealCut.begin(w, "span", true);
    advance(w, 27);
    assert.ok(w.reel.view.figure.opacity > 0.98);
    if (reduced) assert.equal(w.reel.view.figure.turn, 0);
    advance(w, 70);
    assert.equal(w.reel.view.figure, undefined);
    advance(w, 299);
    assert.equal(w.reel, null);
    assert.equal(w.bridge.broken, true);
  }
});

test("Both ice grips carry weight on the rendered surface and release before the swimmer stands", () => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 16 / 9, 0.023, 350);
  const body = Body04.create(T, scene, camera);
  const water = Immersion04.create(T, scene, {}, body.hands);
  const slab = scene.getObjectByName("Fragile first grip");
  const z = new T.Vector3(0, 0, 1),
    x = new T.Vector3(1, 0, 0),
    q = new T.Quaternion();
  for (const hz of [30, 60, 120]) {
    const w = Object.assign(world(), {
      time: 173.9,
      wet: true,
      under: true,
      impact: [-1.2, 142.3],
      hole: [-1.2, 169],
      swim: 15,
      nearHole: 1,
      canGrab: true,
      grabNum: 0,
      pine: 999,
      trace: true,
      examined: true,
      directed: true,
      doorStarted: true,
      closedBehind: true,
      reduced: hz === 30,
    });
    Object.assign(w.player, {
      x: -1.25,
      y: 168.445,
      yaw: 0,
      aim: 0,
      pitch: 0.13,
      elevation: 0.13,
    });
    Object.assign(w.bridge, {
      inspected: true,
      repaired: true,
      broken: true,
      safeLip: true,
    });
    const events = [];
    w.fx = (name) => events.push(name);
    w.play = (name) => events.push(name);
    let held = [0, 0],
      steps = [],
      previous = null;
    function tick() {
      w.step(1 / hz);
      const e = w.eye();
      camera.position.set(e.x, e.y, e.z);
      camera.quaternion
        .setFromAxisAngle(z, -e.yaw)
        .multiply(q.setFromAxisAngle(x, Math.PI / 2 + e.pitch));
      water.update(w, camera);
      body.update(w);
      if (previous)
        assert(
          Math.abs(e.z - previous.z) < 0.16,
          "Camera jumped at a change of grip",
        );
      previous = e;
      assert.equal(slab.visible, !w.grabNum || w.time - w.lipBreak.at < 0.52);
      if (w.gesture !== "grab" && w.gesture !== "knee") return;
      if (w.gesture === "grab" && w.gestureT < 0.66) return;
      let count = 0;
      for (const [i, h] of body.hands.entries()) {
        const pose = gripPose(w, i === 1);
        const height = lipHeight(h.x - w.hole[0], h.y - w.hole[1], !w.grabNum);
        assert(h.z > height + 0.011, "Wrist penetrated the shelf");
        if (pose.load > 0.9999) {
          assert(
            h.distanceTo(pose) < 0.004,
            "Palm drifted while supporting the body",
          );
          held[w.grabNum]++;
          count++;
        }
        if (pose.airborne > 0.7 && steps.at(-1) !== i) steps.push(i);
      }
      if (!w.knee || w.knee < 2.87)
        assert(count >= 1, "Both hands lost purchase at " + w.gestureT);
    }
    assert.equal(w.action(), "grab");
    w.use();
    for (let i = 0; i < hz * 1.41; i++) tick();
    assert.equal(w.grabNum, 1);
    assert.equal(w.hole[0], w.impact[0] + rockOffset);
    assert.equal(w.action(), "grab");
    w.use();
    for (let i = 0; i < hz * 5.08; i++) tick();
    assert(held.every((n) => n > 1));
    assert.deepEqual(steps, [1, 0, 1, 0]);
    assert.deepEqual(
      events.filter((id) =>
        ["shatterLip", "surface", "cough", "outOfIce"].includes(id),
      ),
      ["shatterLip", "surface", "cough", "outOfIce"],
    );
    assert(!w.swim && w.eye().z > 2.94);
  }
  water.dispose();
});

test("The summit cue, camera and one continuous fade share the same clock", () => {
  for (const mode of [
    { directed: false },
    { directed: true },
    { directed: true, reduced: true },
    { directed: true, flashes: true },
  ]) {
    const w = Object.assign(world(), mode, { top: true, time: 11 });
    Object.assign(w.player, {
      x: QN.trail(405),
      y: 405,
      yaw: 0.55,
      aim: 0.55,
      pitch: -0.2,
      elevation: -0.2,
    });
    const events = [],
      lines = [];
    w.fx = (name) => events.push([name, w.collapse]);
    w.play = (id) => lines.push([id, w.collapse]);
    w.finish();
    assert.equal(w.reel?.id, mode.directed ? "moon" : undefined);
    let light = 1;
    for (let n = 0; n < 970; n++) {
      w.step(1 / 60);
      const age = w.collapse;
      if (age > 5.28 && age < 8.95) {
        assert(Math.abs(w.player.yaw - kilonova.yaw) < 0.01);
        assert(Math.abs(w.player.pitch - kilonova.pitch) < 0.01);
      }
      const now = visibilityAt(age);
      assert(now >= 0 && now <= light);
      if (age < 12.9) assert.equal(now, 1);
      if (age >= 14) assert.equal(now, 0);
      light = now;
    }
    assert.equal(light, 0);
    const start = events.filter(([id]) => id === "kilonova");
    assert.equal(start.length, 1);
    assert(Math.abs(start[0][1] - kilonova.sound) < 1 / 60);
    assert.deepEqual(
      lines.map(([key]) => key),
      ["recognise", "neutronStars", "whyHere", "whereTo"],
    );
    assert(lines[0][1] + timing.recognise < kilonova.ignition);
    assert(lines[1][1] > kilonova.ignition);
    for (const [i, [key, when]] of lines.entries()) {
      const next = lines[i + 1]?.[1] ?? 13.3;
      assert(when + timing[key] < next && dialogue.ridge[key], key);
    }
  }
});
