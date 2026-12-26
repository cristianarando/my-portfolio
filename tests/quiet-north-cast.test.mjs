import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
import * as Three from "three";
import { NightShift } from "../src/games/quiet-north/hotel.js";
import { QN } from "../src/games/quiet-north/world.js";
const keys = ["I", "II", "III"];

// Load the same compressed archive, UV splits and weighted surfaces as the
// browser. Only Vite's URL imports and image decoding need stand-ins in Node.
const root = new URL("../src/games/quiet-north/", import.meta.url);
const urls = registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.endsWith("?url")) return next(specifier, context);
    const path = new URL(specifier.slice(0, -4), context.parentURL).href;
    return {
      url:
        "data:text/javascript," +
        encodeURIComponent("export default " + JSON.stringify(path)),
      shortCircuit: true,
    };
  },
});
const { Inhabitants } = await import("../src/games/quiet-north/inhabitants.js");
const { assets, handSkin } = await import("../src/games/quiet-north/assets.js");
urls.deregister();

test("Both hand textures load once outside the opening, even when the player leaves during the fetch", () => {
  for (const url of [assets.frozenPalm, assets.wetPalm]) {
    assert.ok(!assets.surface.includes(url));
    for (const early of [false, true]) {
      let loads = 0,
        uploads = 0,
        disposals = 0,
        respond;
      const texture = new Three.Texture();
      texture.addEventListener("dispose", () => disposals++);
      const gate = handSkin(
        {
          load(request, ready) {
            assert.equal(request, url);
            loads++;
            respond = () => ready(texture);
          },
        },
        {
          initTexture(map) {
            assert.equal(map, texture);
            uploads++;
          },
        },
        url,
      );
      assert.equal(loads, 0);
      gate.prepare();
      gate.prepare();
      assert.equal(gate.skin.value, null);
      if (early) gate.dispose();
      respond();
      assert.equal(gate.skin.value, early ? null : texture);
      gate.dispose();
      gate.prepare();
      gate.dispose();
      assert.equal(gate.skin.value, null);
      assert.equal(loads, 1);
      assert.equal(uploads, early ? 0 : 1);
      assert.equal(disposals, 1);
    }
  }
});
const T = {
  ...Three,
  TextureLoader: class {
    async loadAsync(url) {
      const data = readFileSync(new URL(url));
      assert.equal(data.toString("ascii", 8, 12), "WEBP");
      return new Three.Texture();
    }
  },
};
const bytes = readFileSync(new URL(assets.guests.mesh));
const cast = await Inhabitants.read(T, {
  mesh: "data:application/octet-stream;base64," + bytes.toString("base64"),
  maps: assets.guests.maps,
});

function room(i) {
  const scene = new T.Group();
  scene.position.set(QN.hallX, QN.hallY, QN.hallZ);
  const V = (...p) => new T.Vector3(...p);
  const actor = Inhabitants.make({ T, root: scene, V, uniforms: {} }, cast, i);
  const mesh = scene.getObjectByName(cast.data[i].name);
  const w = new QN.World("en");
  w.time = 240;
  w.intro = 8.6;
  w.bridge.repaired = true;
  Object.assign(w.hall, {
    picked: true,
    raise: 1,
    started: 192,
    power: i === 2,
    kills: i,
  });
  Object.assign(w.player, { x: QN.hallX, y: QN.hallY + 9 });
  for (let j = 0; j < i; j++)
    Object.assign(w.hall.guards[j], { death: 4, hp: 0 });
  const g = w.hall.guards[i];
  Object.assign(g, {
    x: 0,
    y: 13,
    yaw: Math.PI,
    alert: 3,
    clock: 3,
    active: true,
  });
  const update = (near = true) => actor.update(g, w, near);
  const hit = (x, z, limit = 8) => g.cast(x, 9, z, 0, 1, 0, limit)?.kind;
  const aim = (x, y, z) => {
    const p = w.player;
    const a = x + QN.hallX - p.x,
      b = y + QN.hallY - p.y;
    p.yaw = p.aim = Math.atan2(a, b);
    p.pitch = p.elevation = Math.atan2(
      z + QN.hallZ - w.eye().z,
      Math.hypot(a, b),
    );
  };
  return { w, g, update, mesh, hit, aim };
}

const names = ["The Photographer", "The Lost Second", "The Well"];

test("The three original creatures share one colour sheet and stay within the web budget", () => {
  assert.deepEqual(
    cast.data.map((r) => r.name),
    names,
  );
  assert.deepEqual(assets.guests.maps, [
    new URL("assets/boreal.webp", root).href,
  ]);
  const size =
    bytes.length + readFileSync(new URL(assets.guests.maps[0])).length;
  assert.ok(size <= 876903, "combined compressed geometry and colour");
  assert.equal(cast.skins.length, 1);
  assert.ok(
    cast.data.reduce((s, r) => s + r.tri.length / 3, 0) <= 27692,
    "triangle cap",
  );
  for (const [i, r] of cast.data.entries()) {
    const { mesh } = room(i);
    assert.equal(mesh.material.uniforms.colorMap.value, cast.skins[0]);
    assert(!Array.isArray(mesh.material));
    assert.equal(mesh.geometry.groups.length, 0);
    assert.equal(r.tri.length % 3, 0);
    assert.equal(r.st.length, r.map.length * 2);
    assert.equal(r.zone.length, r.map.length);
    assert(r.tri.every((n) => n < r.map.length));
    assert(r.map.every((n) => n * 3 < r.rest.length));
    assert(r.st.every((v) => v >= 0 && v <= 1));
    assert(r.ids.every((j) => j < r.bones.length));
    assert.equal(new Set(r.bones.map(([name]) => name)).size, r.bones.length);
    assert(r.bones.some(([name]) => name === "Key " + keys[i]));
    assert(
      r.bones.every(
        ([, p, parent], j) =>
          p.every(Number.isFinite) && parent < j && parent >= -1,
      ),
    );
    for (let j = 0; j < r.ptr.length - 1; j++) {
      const total = r.weights
        .subarray(r.ptr[j], r.ptr[j + 1])
        .reduce((s, v) => s + v, 0);
      assert(Math.abs(1 - total) < 0.00004, "skin weights at vertex " + j);
    }
  }
});

test("Exact bullet rays separate the negative, gloves, shell, palm and gaps", () => {
  for (const i of [0, 1, 2]) {
    const { g, hit, update, mesh } = room(i),
      p = mesh.geometry.attributes.position;
    update();
    assert(g.focus.every(Number.isFinite));
    assert.equal(hit(g.focus[0], g.focus[2]), "head");
    assert.equal(hit(g.focus[0], g.focus[2], 1.5), undefined, "solid obstacle");
    if (i === 0) {
      assert.equal(hit(0.01, 1.28), "coat");
      assert.equal(hit(0.12, 0.35), "legs");
      assert.equal(hit(0, 0.35), undefined);
      assert.equal(hit(-0.48, 1.6), "wrist");
      assert.equal(hit(-0.48, 1.88), "wrist");
    } else if (i === 1) {
      assert.equal(hit(-0.46, 0.056), "glove");
      assert.equal(hit(0.45, 0.076), "glove");
      assert.equal(hit(0, 0.084), undefined);
      assert.equal(hit(0.57, 0.67), "arm");
      assert.equal(hit(0, 1.067), "coat");
    } else {
      assert.equal(hit(0.836, 0.623), "legs");
      assert.equal(hit(0.22, 1.439), "shell");
      g.attack = g.wind + g.flight + 0.58;
      update();
      assert.equal(hit(0.22, 1.439), "lining");
      assert.equal(hit(g.focus[0], g.focus[2]), "head");
    }
    const version = p.version;
    assert.equal(update(), false);
    assert.equal(p.version, version);
    update(false);
    assert.equal(g.cast, null);
    assert.equal(g.focus, null);
    assert.equal(mesh.parent.visible, false);
    assert.equal(update(), true);
  }
});

test("Inactive guests sleep, then wake, dissolve and release the exact ray target", () => {
  for (const i of [0, 1, 2]) {
    const { g, mesh, update } = room(i),
      p = mesh.geometry.attributes.position;
    g.active = false;
    assert(update());
    const version = p.version;
    g.clock += 1 / 60;
    assert.equal(update(), false);
    assert.equal(p.version, version);
    g.active = true;
    g.clock += 1 / 60;
    assert(update());
    assert(p.version > version);
    for (let j = 1; j <= 99; j++) {
      g.death = j / 60;
      update();
      let floor = Infinity,
        glove = Infinity,
        support = Infinity;
      const zones = cast.data[i].zone;
      for (let k = 0; k < p.count; k++) {
        const z = p.getZ(k) * mesh.parent.scale.z;
        floor = Math.min(floor, z);
        if (zones[k] === 5) glove = Math.min(glove, z);
        if (zones[k] === 2) support = Math.min(support, z);
      }
      assert(
        support + mesh.parent.position.z < (i === 1 && j > 17 ? 0.083 : 0.04),
        "the toes should skim the boards as weight transfers to the shoulder",
      );
      if (i === 1)
        assert(
          glove + mesh.parent.position.z < (j > 17 ? 0.065 : 0.04),
          "the pianist braces its face with both hands",
        );
      assert(
        Math.abs(floor + mesh.parent.position.z) < 0.046,
        names[i] + " death " + j,
      );
    }
    g.death = 1.71;
    update();
    assert.equal(mesh.visible, false);
    assert.equal(g.cast, null);
    g.death = 2.26;
    update();
    assert.equal(mesh.parent.visible, false);
  }
});

test("Shoes, planted palms and stilts carry the weight through every attack", () => {
  const v = new T.Vector3(),
    u = new T.Vector3();
  for (const i of [0, 1, 2]) {
    const { g, mesh, update } = room(i),
      p = mesh.geometry.attributes.position,
      r = cast.data[i];
    const tagged = r.bones.findIndex(([name]) => name === "Key " + keys[i]);
    const brass = [];
    for (let k = 0; k < r.map.length; k++) {
      const j = r.map[k];
      if (
        r.part[k] === 5 &&
        r.ids[r.ptr[j]] === tagged &&
        r.weights[r.ptr[j]] === 1
      )
        brass.push(k);
    }
    assert(brass.length > 12);
    const a = brass[0],
      b = brass.at(-1);
    const length = v
      .fromArray(r.rest, r.map[a] * 3)
      .distanceTo(u.fromArray(r.rest, r.map[b] * 3));
    assert(length > 0.05);
    const end = g.wind + g.flight;
    let previous = null,
      best = 0;
    for (let n = 0; n < Math.floor((end + g.recover) * 60); n++) {
      const t = n / 60;
      g.clock = 3 + t;
      g.attack = t;
      update();
      const exact = v
        .fromBufferAttribute(p, a)
        .distanceTo(u.fromBufferAttribute(p, b));
      assert(Math.abs(exact - length) < 0.00001, "the key is rigid");
      const floor = [
        Infinity,
        Infinity,
        Infinity,
        Infinity,
        Infinity,
        Infinity,
        Infinity,
        Infinity,
      ];
      for (let k = 0; k < p.count; k++) {
        const z = p.getZ(k) * mesh.parent.scale.z + mesh.parent.position.z;
        const id = r.zone[k];
        floor[id] = Math.min(floor[id], z);
      }
      const low = Math.min(...floor);
      const inAir = i === 1 && t > g.wind && t < end;
      assert(
        low >= -0.028 && (low < 0.045 || inAir),
        names[i] + " floor " + t + " " + low,
      );
      best = Math.max(best, low);
      assert(g.focus.every(Number.isFinite));
      if (previous)
        assert(
          Math.hypot(...previous.map((x, k) => g.focus[k] - x)) < 0.18,
          names[i] + " head continuity at " + t,
        );
      previous = g.focus.slice();
      if (t >= end && t < end + 0.044) {
        if (i === 2) assert(floor[3] < 0.06, "both clubs strike the boards");
        if (i === 1) assert(floor[5] < 0.04, "the leading glove lands first");
      }
    }
    if (i === 1) assert(best > 0.26, "all four points must leave the floor");
  }
});

test("Evasions move the actual target, keep a foot down and preserve a clear shot", () => {
  for (const [i, evasion, duration, travel] of [
    [0, "slip", 0.337, 0.55],
    [0, "back", 0.337, 0],
    [1, "dip", 0.56, 0],
    [1, "pivot", 0.337, 0.673],
    [2, "edge", 0.414, 0.856],
  ]) {
    for (const side of [-1, 1]) {
      const { g, mesh, update, hit } = room(i);
      update();
      const start = g.focus.slice();
      const p = mesh.geometry.attributes.position;
      Object.assign(g, { evadeTime: duration, evasion, leanSide: side });
      let low = Infinity;
      for (let frame = 0; frame <= 24; frame++) {
        const t = frame / 24;
        const shift = t * t * (3 - 2 * t);
        g.x = side * travel * shift;
        g.y =
          13 +
          (evasion === "back" ? 0.59 : evasion === "edge" ? -0.142 : 0) * shift;
        g.dodge = duration * (1 - t);
        g.clock = 3 + t * duration;
        update();
        low = Math.min(low, g.focus[2]);
        let floor = Infinity;
        for (let k = 0; k < p.count; k++)
          floor = Math.min(
            floor,
            p.getZ(k) * mesh.parent.scale.z + mesh.parent.position.z,
          );
        assert(
          floor > -0.028 && floor < 0.045,
          `${evasion} floor at ${t} = ${floor}`,
        );
        assert(g.focus.every(Number.isFinite));
      }
      if (travel)
        assert(Math.abs(g.focus[0] - start[0]) > travel * 0.83, evasion);
      if (evasion === "dip")
        assert(start[2] - low > 0.12, "the face must dip below the crosshair");
      if (evasion === "back") assert(g.focus[1] - start[1] > 0.5);
      assert.equal(hit(g.focus[0], g.focus[2]), "head", evasion);
    }
  }
});

test("Live and simulation rays agree on the vulnerable centre, with and without Assist", () => {
  for (const i of [0, 1, 2])
    for (const assisted of [false, true])
      for (const live of [false, true]) {
        const { g, w, update, aim } = room(i);
        w.assist = assisted;
        const estimate = NightShift.pose(g);
        if (live) update();
        const point = NightShift.pose(g);
        assert(Math.abs(point.headZ - estimate.headZ) < 0.085);
        aim(point.headX, point.headY, point.headZ);
        assert(w.shoot());
        assert.equal(w.hall.events[0].kind, "head", names[i]);
        assert.equal(g.contact != null, live);
        assert(g.hp < g.full && g.stagger > 0);
      }
});

test("A precisely aimed counter interrupts only the telegraphed phase", () => {
  for (const i of [0, 1, 2]) {
    const { g, w, aim, update } = room(i);
    g.attack = g.lock * 0.78;
    update();
    // The forward spur travels outwards as the carapace loads up.
    const point = [
      [-0.53, 12.44, 1.825],
      [0.595, 12.099, 0.111],
      [0.836, 12.477, 0.622],
    ][i];
    aim(...point);
    assert(w.shoot());
    assert.equal(
      w.hall.events[0].kind,
      ["wrist", "glove", "legs"][i],
      names[i],
    );
    assert.equal(g.attack, 0);
    assert(g.stagger > 0.9);
  }
  for (const i of [0, 1, 2]) {
    const { g, w, aim, update } = room(i);
    const time = g.wind + 0.5 * g.flight;
    g.attack = time;
    update();
    aim(...g.focus);
    assert(w.shoot());
    assert.equal(w.hall.events[0].kind, "head", names[i]);
    assert.equal(
      g.attack,
      time,
      "a committed attack cannot turn into a stagger",
    );
  }
});

test("A hit blooms in skin space and both stain histories stay bounded through a kill", () => {
  for (const i of [0, 1, 2]) {
    const { g, w, aim, mesh, update } = room(i);
    const u = mesh.material.uniforms;
    const h = w.hall,
      events = [];
    w.fx = (name) => events.push(name);
    const clip = h.mag;
    // Freeze the actor only in this ray test. Repose the same surface
    // between hits and advance the wound in simulation time.
    for (let j = 0; j < 24 && g.hp; j++) {
      if (!h.mag) h.mag = clip;
      w.time += 0.246;
      h.kick = h.flash = 0;
      g.stagger = 0;
      update();
      const point = NightShift.pose(g);
      aim(point.headX, point.headY, point.headZ);
      assert(w.shoot());
      assert.equal(h.hits, j + 1);
      assert.equal(g.injuries.length, Math.min(8, j + 1));
      assert(g.injuries.at(-1).site.every(Number.isFinite));
      update();
      if (!j) {
        assert.equal(u.injuryCount.value, 1);
        const mark = u.injuries.value[0].clone();
        w.time += 0.83;
        g.clock += 0.83;
        update();
        assert.equal(mark.x, u.injuries.value[0].x);
        assert(u.injuries.value[0].w > mark.w);
      }
    }
    assert.equal(g.hp, 0);
    assert.equal(h.kills, i + 1);
    assert.equal(h.stains.length, Math.min(h.hits + 1, 12));
    assert(h.stains.at(-1).time > w.time);
    assert(h.stains.at(-1).size > 0.6);
    const actor = ["lens", "ivory", "well"][i];
    for (const phrase of ["Rage", "Death"])
      assert.equal(events.filter((k) => k === actor + phrase).length, 1);
    assert(events.includes(actor + "Pain"));
    if (i > 0) assert(h.hits > clip);
    for (let j = 0; j < 54; j++) w.step(1 / 60);
    assert.equal(
      events.filter((k) => k === ["bodyDrop", "limbDrop", "vaultDrop"][i])
        .length,
      1,
    );
  }
});
