import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import * as T from "three";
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
  effects: takes,
  events,
  dread: dread.hotel,
  "last-plate": dread.gate,
  pursuit: dread.ridge,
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
    pass(camera, true, 0.16, -1, hidden, false, low);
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
      update(camera, true, 0, -1, false, false, true);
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
    assert.equal(geo, draw(2.19));
    const relief = range();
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

test("Both front paws are on the wardrobe and the life-size puma only moves its head", () => {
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
  const w = world();
  puma.update(w);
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
  const first = head.quaternion.clone();
  w.pumaTurned = true;
  puma.update(w);
  assert.ok(first.angleTo(head.quaternion) > 0.6);
  assert.equal(torso.rotation.z, 0);
  puma.dispose();
  assert.equal(holder.children.length, 0);
  assert.equal(disposed, 2);
});

test("Looking away after examining the puma cues just one creak. Both clues are optional", () => {
  const w = world(),
    sounds = [],
    lines = [];
  w.fx = (id) => sounds.push(id);
  w.play = (id) => lines.push(id);
  look(w, 2.08, 1.51, -0.94, 0.51);
  assert.equal(w.action(), "puma");
  w.use();
  advance(w, 65);
  assert.ok(w.eye().zoom > 2);
  advance(w, 136);
  assert.equal(w.pumaTurned, false);
  look(w, 2.08, 1.51, 2.36, 0);
  advance(w, 2);
  assert.equal(w.pumaTurned, true);
  look(w, 2.08, 1.51, -0.94, 0.51);
  advance(w, 3);
  assert.equal(w.action(), "puma", "the bed must not steal focus");
  w.use();
  advance(w, 178);
  assert.deepEqual(lines, ["glassEyes", "turned"]);
  look(w, 2.17, 2.63, -2.7, 0.04);
  assert.equal(w.action(), "photo");
  w.reduced = true;
  w.use();
  advance(w, 60);
  assert.equal(w.eye().zoom, undefined);
  advance(w, 142);
  assert.equal(w.action(), "photo");
  w.use();
  advance(w, 178);
  assert.equal(lines.at(-1), "lakePhoto");
  assert.equal(lines.filter((line) => line === "lakePhoto").length, 1);
  assert.equal(sounds.filter((x) => x === "wardrobe").length, 1);
  const skip = world();
  look(skip, 0.67, 4.48, -1.56, -0.08);
  assert.equal(skip.action(), "door");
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
