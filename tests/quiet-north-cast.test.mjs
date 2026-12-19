import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
import * as Three from "three";
import { NightShift } from "../src/games/quiet-north/hotel.js";
import { QN } from "../src/games/quiet-north/world.js";
import credits from "../src/games/quiet-north/data/credits.json" with { type: "json" };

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
const { assets } = await import("../src/games/quiet-north/assets.js");
urls.deregister();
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

function salon() {
  const scene = new T.Group();
  scene.position.set(QN.hallX, QN.hallY, QN.hallZ);
  const V = (...p) => new T.Vector3(...p);
  const actor = Inhabitants.make({ T, root: scene, V, uniforms: {} }, cast, 1);
  const mesh = scene.getObjectByName("Missionary");
  const w = new QN.World("en");
  w.time = 240;
  w.intro = 8.6;
  w.bridge.repaired = true;
  Object.assign(w.hall, { picked: true, raise: 1, started: 192 });
  Object.assign(w.player, { x: QN.hallX, y: QN.hallY + 9 });
  const g = w.hall.guards[1];
  Object.assign(g, {
    x: 0,
    y: 13,
    yaw: Math.PI,
    alert: 3,
    clock: 3,
    active: true,
  });
  const update = (near = true) => actor.update(g, w, near);
  return { w, g, update, mesh };
}

test("The shipped cast matches the credits and shares a single atlas for Missionary", () => {
  assert.deepEqual(
    cast.data.map((r) => r.name),
    ["Lying Figure", "Missionary", "Pendulum"],
  );
  assert.equal(credits[1].title, cast.data[1].name);
  assert.equal(credits[1].by, "deankagura");
  assert.equal(credits[1].link, "https://skfb.ly/oNKyF");
  assert(
    credits.every(
      (m) =>
        m.license === "CC-BY-4.0" &&
        m.url === "https://creativecommons.org/licenses/by/4.0/",
    ),
  );
  assert.equal(assets.guests.maps.length, 4);
  assert.equal(
    assets.guests.maps[1],
    new URL("assets/missionary.webp", root).href,
  );
  const r = cast.data[1];
  assert(r.st.every((v) => v >= 0 && v <= 1));
  assert(r.ids.every((i) => i < r.bones.length));
  for (const part of ["leg", "elbow", "wrist", "blade"]) {
    for (const side of ["L", "R"])
      assert(r.bones.some(([name]) => name === part + "." + side));
  }
});

test("The posed hood, coat, blade and legs take separate hits, with daylight between boots", () => {
  const { g, update, mesh } = salon();
  const p = mesh.geometry.attributes.position;
  update();
  const version = p.version;
  update();
  assert.equal(
    p.version,
    version,
    "an unchanged pose must not upload its vertices again",
  );
  assert(g.focus.every(Number.isFinite) && g.feet.every(Number.isFinite));
  const hit = (x, z) => g.cast(x, 9, z, 0, 1, 0, 8)?.kind;
  assert.equal(hit(0, 1.75), "head");
  assert.equal(hit(0, 1.12), "coat");
  assert.equal(hit(0.11, 0.32), "legs");
  assert.equal(hit(0, 0.32), undefined);
  assert.equal(hit(0.371, 0.51), "arm");
  g.alert = 0;
  update();
  assert(p.version > version);
  assert(g.focus[2] < 1.55);
  update(false);
  assert.equal(g.cast, null);
  assert.equal(g.focus, null);
});

test("Sleeping enemies skip CPU skinning and buffer uploads while idle clock advances", () => {
  const { w, g, update, mesh } = salon();
  const p = mesh.geometry.attributes.position;
  g.active = false;
  g.death = 0;
  w.reel = null;
  assert.equal(update(true), true);
  const version = p.version;
  g.clock += 1 / 60;
  assert.equal(update(true), false);
  assert.equal(
    p.version,
    version,
    "sleeping guard must not re-skin or re-upload when only clock advances",
  );
  g.clock += 1 / 60;
  g.active = true;
  assert.equal(update(true), true);
  assert.ok(p.version > version, "waking guard must re-skin immediately");
});

test("Both alternating blades reach the strike line and the brass key stays rigid", () => {
  const r = cast.data[1],
    key = r.details.find((row) => row[5] === 2);
  const [first, count] = key;
  const last = first + count - 1;
  const a = new T.Vector3(),
    b = new T.Vector3();
  const length = a
    .fromArray(r.rest, 3 * first)
    .distanceTo(b.fromArray(r.rest, 3 * last));
  for (const side of [-1, 1]) {
    const { g, update, mesh } = salon();
    const { position, blade } = mesh.geometry.attributes;
    // The right wrist is still raised for the close-up at this instant.
    // A strike must override that pose, even if the film was skipped.
    g.clock = 1.6;
    g.sting = side;
    g.attack = g.wind;
    update();
    let reach = 0;
    for (let i = 0; i < position.count; i++) {
      if (
        blade.getX(i) === 1 &&
        side * r.rest[3 * r.map[i]] > 0 &&
        position.getZ(i) > 0.91
      )
        reach = Math.max(reach, -position.getY(i));
    }
    assert(reach > 1.45 && reach < 1.9, "strike reach " + reach);
    const posed = a
      .fromBufferAttribute(position, r.map.indexOf(first))
      .distanceTo(b.fromBufferAttribute(position, r.map.indexOf(last)));
    assert(Math.abs(posed - length) < 0.0001);
    g.attack = 0;
    for (let frame = 1; frame <= 92; frame++) {
      g.death = frame / 60;
      update();
      let sole = Infinity;
      for (let j = 0; j < position.count; j++)
        if (blade.getX(j) === 0) sole = Math.min(sole, position.getZ(j));
      assert(
        Math.abs(sole + mesh.parent.position.z) < 0.027,
        "body lifted by steel on frame " + frame,
      );
    }
    g.death = 2.26;
    update();
    assert.equal(g.cast, null);
    assert.equal(mesh.parent.visible, false);
  }
});

test("Rendered and fallback head shots both interrupt the charge", () => {
  for (const live of [false, true]) {
    const { g, w, update } = salon();
    g.charge = 1.04;
    g.stride = 1;
    const estimate = NightShift.pose(g);
    if (live) update();
    const target = NightShift.pose(g);
    assert(Math.abs(target.headZ - estimate.headZ) < 0.07);
    w.player.yaw = w.player.aim = Math.atan2(target.headX, target.headY - 9);
    w.player.pitch = w.player.elevation = Math.atan2(
      target.headZ + QN.hallZ - w.eye().z,
      Math.hypot(target.headX, target.headY - 9),
    );
    assert(w.shoot());
    assert.equal(w.hall.events[0].kind, "head");
    assert.equal(g.charge, 0);
    assert.equal(g.contact != null, live);
  }
});
