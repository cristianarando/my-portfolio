import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { passenger } from "../src/games/quiet-north/passenger.js";
import { QN } from "../src/games/quiet-north/world.js";
import { BorealCut } from "../src/games/quiet-north/cuts.js";
import { Chase } from "../src/games/quiet-north/chase.js";
function prepare() {
  const w = new QN.World("en", {});
  Object.assign(w, {
    directed: true,
    intro: 8.6,
    light: true,
    torchOwned: true,
    time: 321,
    trace: true,
    pine: 1000,
  });
  Object.assign(w.hall, { departed: true, picked: true, power: true, gate: 1 });
  Object.assign(w.player, { x: QN.trail(285.55), y: 285.55, pitch: 0, yaw: 0 });
  return w;
}

function race(
  hz,
  {
    delay = 0,
    glances = [],
    left = true,
    sprint = true,
    wait = false,
    assist = false,
    reduced = false,
  } = {},
) {
  const w = prepare(),
    p = w.player,
    events = [];
  w.play = (key) => events.push(key);
  w.fx = (key) => events.push(key);
  Object.assign(w, { assist, reduced, flashes: reduced });
  w.step(1 / hz, new Set(["KeyW", "ShiftLeft"]));
  for (let i = 0; i < hz && !w.reel; i++)
    w.step(1 / hz, new Set(["KeyW", "ShiftLeft"]));
  assert.equal(w.reel?.id, "tram");
  BorealCut.skip(w);
  assert.equal(p.y, Chase.firstStep);
  assert(w.line.hunt);
  const run = new Set(sprint ? ["KeyW", "ShiftLeft"] : ["KeyW"]),
    none = new Set();
  const seen = glances.map(() => 0);
  let roof = false;
  for (let i = 0; i < hz * 60 && !w.line.swept && !w.fall; i++) {
    if (left && p.y > 334.8 && p.y < 339 && p.x - QN.trail(p.y) > -0.95)
      run.add("KeyA");
    else run.delete("KeyA");
    if (w.line.shelter) roof = true;
    const halt = wait && p.y > 341.2 && w.line.slide >= 0 && w.line.slide < 12;
    const previousX = p.x;
    const t = i / hz;
    const glance = glances.findIndex((start) => t >= start && t < start + 1.3);
    if (glance >= 0) {
      // Release forward, turn around, look for 0.7 s and turn back.
      const elapsed = t - glances[glance];
      p.aim = -2.75 * Math.min(elapsed / 0.3, 1, (1.3 - elapsed) / 0.3);
      const r = w.line.hunt;
      if (r.speed > 0 && p.faces(r.x, r.y, 0.94)) seen[glance] += 1 / hz;
    } else if (glances.length) p.aim = 0;
    w.step(1 / hz, t < delay || halt || glance >= 0 ? none : run);
    if (assist && p.y > 332 && p.y < 349)
      assert(
        Math.abs(p.x - previousX) < 5 / hz,
        "Assist must not teleport a walker",
      );
  }
  return { w, events, roof, seen };
}
test("The optional call is recalled only if its brake was actually heard", () => {
  for (const listen of [0, 0.5, 3.2, 6]) {
    const w = prepare(),
      heard = listen > 3,
      sounds = [],
      lines = [];
    w.fx = (key) => sounds.push(key);
    w.play = (key) => lines.push(key);
    if (listen) {
      BorealCut.begin(w, "phone", true);
      for (let j = 0; j < Math.round(60 * listen) && w.reel; j++)
        w.step(1 / 60);
      if (w.reel) BorealCut.skip(w);
    }
    assert.equal(w.line.heard, heard);
    assert.equal(sounds.includes("phoneBrake"), heard);
    w.light = false;
    BorealCut.begin(w, "tram", true);
    while (w.reel) w.step(1 / 60);
    assert.equal(lines.includes("tramSound"), heard);
    assert.equal(lines.includes("tram"), !heard);
    assert.equal(sounds.filter((k) => k === "passengerLand").length, 1);
    assert.equal(w.light, false);
    assert(
      Math.abs(w.line.hunt.x - Chase.carriage(QN, Chase.duration).x) < 1e-6,
    );
    assert.equal(w.line.hunt.y, Chase.carriage(QN, Chase.duration).y);
  }
});
test("An immediate sprint still gets a pursuing cry before the avalanche warning", () => {
  for (const hz of [30, 60, 120]) {
    const { w, events } = race(hz);
    assert(w.line.swept && !w.fall);
    const warning = events.indexOf("fault");
    const intake = events.indexOf("airIntake");
    const cry = events.indexOf("passengerCry");
    assert(intake >= 0 && intake < cry && cry < warning);
    assert(events.slice(0, cry).filter((k) => k === "talon").length >= 4);
    assert.equal(events.includes("passengerLand"), false, "skipped the car");
    const after = events.slice(events.indexOf("cornice") + 1);
    for (const key of ["talon", "airIntake", "passengerCry"])
      assert.equal(after.includes(key), false);
  }
});
test("A sprint under cover clears both waves after a 1.5 second reaction window", () => {
  for (const hz of [30, 60, 120]) {
    const { w, events, roof } = race(hz, { delay: 1.5 });
    assert(!w.fall);
    assert(roof);
    assert.equal(w.line.swept, true);
    assert.equal(w.line.hunt, null);
    assert.equal(w.reel, null);
    assert.equal(w.light, true);
    assert(w.player.y > Chase.lip);
    for (const cue of ["cornice", "survived"])
      assert.equal(events.filter((k) => k === cue).length, 1);
    const lastSlab = events.slice(
      events.indexOf("cornice"),
      events.indexOf("survived"),
    );
    assert(lastSlab.length > 0 && !lastSlab.includes("breath"));
    for (let i = 0; i < hz * 3; i++) w.step(1 / hz, new Set(["KeyS"]));
    assert.equal(w.stowed(), 0);
    assert.equal(w.line.hunt, null);
    assert.equal(w.reel, null);
    assert(w.player.y < Chase.lip);
  }
});
test("Two quick looks back leave time to sprint to cover, but lingering gets you caught", () => {
  for (const hz of [30, 60, 120]) {
    const { w, roof, seen } = race(hz, { glances: [0, 5.2] });
    assert(seen.every((seconds) => seconds > 0.4));
    assert(roof && w.line.swept && !w.fall);
    assert.equal(race(hz, { delay: 4.2 }).w.fall?.kind, "passenger");
  }
});
test("Both waiting under the gallery and walking with Assist work", () => {
  for (const mode of [
    { wait: true },
    { sprint: false, assist: true, reduced: true },
  ]) {
    const { w, roof, events } = race(60, mode);
    assert(roof && w.line.swept && !w.fall);
    if (mode.wait) assert.equal(events.filter((k) => k === "canopy").length, 2);
  }
});
test("Assist guides a forward walk under the roof without a false burial", () => {
  for (const hz of [30, 60, 120]) {
    const { w, roof, events } = race(hz, {
      assist: true,
      sprint: false,
      left: false,
    });
    assert(roof && w.line.swept && !w.fall && !w.line.hit);
    assert(!events.includes("burial"));
  }
});
test("Being caught and crossing the exposed lane give independent, playable retries", () => {
  for (const [mode, kind, y] of [
    [{ sprint: false }, "passenger", Chase.firstStep],
    [{ left: false }, "slide", 330.44],
  ]) {
    const { w } = race(60, mode);
    assert.equal(w.fall?.kind, kind);
    const reset = [];
    w.clean = (preserveRun) => reset.push(preserveRun);
    while (w.fall) w.step(1 / 60);
    assert.deepEqual(reset, [true], "carry held movement through the retry");
    assert.equal(w.player.y, y);
    assert(w.line.hunt);
    assert.equal(w.line.slide, -1);
    for (let i = 0; i < 1500 && !w.fall && !w.reel; i++) {
      const p = w.player,
        keys = new Set(["KeyW", "ShiftLeft"]);
      if (p.y > 334.8 && p.y < 339 && p.x - QN.trail(p.y) > -0.95)
        keys.add("KeyA");
      w.step(1 / 60, keys);
    }
    assert.equal(w.reel?.id, "runout");
    w.light = false;
    BorealCut.skip(w);
    assert(w.line.swept && !w.line.hunt && !w.light);
  }
});
test("The folded passenger clears the tram and tumbles above the gallery roof in one draw", () => {
  const w = prepare(),
    root = new T.Group(),
    model = passenger(T, root, {}, QN);
  const mesh = root.children[0],
    skin = mesh.geometry.attributes,
    bones = mesh.material.uniforms.rig.value,
    p = new T.Vector3();
  assert.equal(bones.length, 28);
  assert(mesh.geometry.index.count / 3 < 75000);
  assert(root.children.length === 2);
  for (const [id, t] of [
    ["tram", 0.24],
    ["tram", 3.93],
    ["tram", 4.83],
    ["tram", 5.78],
    ["tram", 9.5],
    ["runout", 1.93],
    ["runout", 2.55],
    ["runout", 2.78],
    ["runout", 2.96],
    ["runout", 3.15],
  ]) {
    w.reel = { id, t };
    model.update(w);
    assert(mesh.visible);
    const a = QN.tramPose(t),
      inv = new T.Quaternion()
        .setFromEuler(new T.Euler(a.roll, a.angle, a.yaw, "ZYX"))
        .invert();
    const origin = new T.Vector3(a.x, a.y, a.z);
    for (let i = 0; i < skin.joint.count; i += 3) {
      p.fromBufferAttribute(skin.position, i).applyMatrix4(
        bones[skin.joint.getX(i)],
      );
      const dx = p.x - QN.trail(p.y),
        h = p.z - QN.altitude(p.y);
      if (id === "tram" && t < 5.06) {
        p.sub(origin).applyQuaternion(inv);
        assert(
          Math.abs(p.x) > 2 || Math.abs(p.y) > 0.959 || p.z <= -4.34,
          "Folded limb penetrates the cabin",
        );
      } else if (
        id === "runout" &&
        p.y > 337.51 &&
        p.y < 350.2 &&
        dx < -0.485 &&
        dx > -2.681
      ) {
        assert(h < 2.25 || h > 2.526, "Limb penetrates the roof");
      } else
        assert(
          p.z > QN.ground(p.x, p.y) - 0.14,
          "Visible joint below snow at " + t,
        );
    }
  }
  model.dispose();
  assert(!root.children.length);
});

test("The Passenger is frustum-culled while behind the player during free chase", () => {
  const w = prepare(),
    root = new T.Group(),
    model = passenger(T, root, {}, QN);
  const mesh = root.children[0],
    shadow = root.children[1];
  w.reel = null;
  w.line.swept = false;
  w.line.hunt = {
    byShed: false,
    y: 309,
    x: QN.trail(309),
    age: 5,
    travel: 12,
    speed: 3.6,
    yaw: 0,
  };
  const cam = new T.PerspectiveCamera(60, 16 / 9, 0.1, 150);
  cam.up.set(0, 0, 1);
  cam.position.set(QN.trail(316), 316, QN.ground(QN.trail(316), 316) + 1.6);
  const pv = new T.Matrix4(),
    frustum = new T.Frustum();

  // Facing uphill away from the Passenger (+Y): culled.
  cam.lookAt(QN.trail(330), 330, QN.ground(QN.trail(330), 330) + 1.6);
  cam.updateMatrixWorld();
  pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  frustum.setFromProjectionMatrix(pv);
  model.update(w, frustum);
  assert.equal(mesh.visible, false);
  assert.equal(shadow.visible, false);

  // Turning back toward the Passenger (-Y): visible.
  cam.lookAt(QN.trail(309), 309, QN.ground(QN.trail(309), 309) + 1.4);
  cam.updateMatrixWorld();
  pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  frustum.setFromProjectionMatrix(pv);
  model.update(w, frustum);
  assert.equal(mesh.visible, true);

  model.dispose();
});
