import { test } from "node:test";
import assert from "node:assert/strict";
import { QN } from "../src/games/quiet-north/world.js";
import { NightShift } from "../src/games/quiet-north/hotel.js";
import { BorealCut } from "../src/games/quiet-north/cuts.js";
import {
  afterimage,
  exposure,
  firstPlate,
  photograph,
  raiseCamera,
} from "../src/games/quiet-north/photograph.js";
import { cancelMove, counter } from "../src/games/quiet-north/pursuit.js";

function lobby(settings = {}) {
  const w = Object.assign(new QN.World("en"), {
    time: 35,
    intro: 8.6,
    directed: true,
    torchOwned: true,
    closedBehind: true,
    ...settings,
  });
  Object.assign(w.player, {
    x: -0.74,
    y: 193.68,
    yaw: 0.308,
    aim: 0.308,
    pitch: -0.167,
    elevation: -0.167,
  });
  Object.assign(w.hall, {
    age: 68,
    heard: true,
    answered: true,
    picked: true,
    sealed: true,
    register: true,
    fade: 1,
    raise: 1,
    started: 0,
    leaves: 0,
    bolt: 0,
  });
  const events = [];
  w.fx = (name) => events.push([name, w.time]);
  BorealCut.begin(w, "guest", true);
  return { w, g: w.hall.guards[0], events };
}
test("The photographer uses the actual gaze cone, in both axes and through the sights", () => {
  const face = [0, 5, 1.6],
    eye = { x: 0, y: 0, z: 1.6, pitch: 0, yaw: 0 };
  assert.equal(exposure(eye, face), 1);
  for (const axis of ["pitch", "yaw"]) {
    const near = { ...eye, [axis]: 0.295 };
    assert(Math.abs(exposure(near, face) - 0.5) < 0.01);
    assert(exposure(near, face, 1) < 0.1);
    assert.equal(exposure({ ...eye, [axis]: -0.51 }, face), 0);
  }
  assert.equal(exposure({ ...eye, yaw: Math.PI }, face), 0);
  assert.equal(exposure({ ...eye, yaw: Math.PI * 2 }, face), 1);
});
test("Skipping the introductory plate clears a sustained flash immediately", () => {
  for (const settings of [{}, { reduced: true }, { flashes: true }]) {
    const { w, events } = lobby(settings);
    const lines = [];
    w.play = (id) => lines.push([id, w.time]);
    while (w.reel.t < firstPlate - 0.04) w.step(1 / 60);
    assert.equal(afterimage(w), 0);
    for (let i = 0; i < 5; i++) w.step(1 / 60);
    assert.equal(afterimage(w), w.flashes ? 0 : 1);
    for (let i = 0; i < 31; i++) w.step(1 / 60);
    assert.equal(afterimage(w), w.flashes ? 0 : 1);
    const clicks = events.filter(([id]) => id === "shutter");
    assert.equal(clicks.length, 1);
    assert.equal(lines[0][0], w.reduced ? "presence" : "keys");
    assert(
      lines[0][1] - clicks[0][1] > 0.39,
      "The shutter should land before the observation",
    );
    BorealCut.skip(w);
    assert.equal(afterimage(w), 0);
    assert.equal(w.reel, null);
  }
});
test("A direct hit holds white for a second and clears continuously over two more, even across the cut", () => {
  for (const hz of [30, 60, 120]) {
    const { w, g } = lobby();
    while (w.reel && !w.hall.photo) w.step(1 / hz);
    assert(w.hall.photo);
    let previous = 1;
    let handedOver = false;
    for (let i = 0; i <= 3 * hz; i++) {
      const value = afterimage(w);
      if (i <= hz) assert.equal(value, 1);
      if (i === 2 * hz) assert(Math.abs(value - 0.5) < 1e-6);
      assert(value <= previous && previous - value < 0.8 / hz);
      if (!w.reel && !handedOver) {
        assert(value > 0.42 && value < 0.51);
        handedOver = true;
      }
      previous = value;
      w.step(1 / hz);
    }
    assert(handedOver && g.active);
    assert.equal(afterimage(w), 0);
  }
});
test("A peripheral shot leaves partial vision and the assist setting caps even a direct hit", () => {
  const { w, g } = lobby();
  BorealCut.skip(w);
  const eye = {
    x: QN.hallX,
    y: QN.hallY + 10,
    z: QN.hallZ + 1.62,
    yaw: 0.295,
    pitch: 0,
  };
  w.eye = () => eye;
  g.bulb = [0, 15, 1.62];
  const face = { headX: 0, headY: 15, headZ: 1.62 };
  photograph(w, g, face);
  assert(Math.abs(afterimage(w) - 0.5) < 0.01);
  eye.yaw = 0;
  w.time += 2;
  assert(Math.abs(afterimage(w) - 0.25) < 0.01);
  w.assist = true;
  photograph(w, g, face);
  assert.equal(afterimage(w), 0.76);
  w.flashes = true;
  assert.equal(afterimage(w), 0);
});
test("Live shutters repeat on the simulation clock, with an audible warning and no delayed hit", () => {
  for (const hz of [30, 60, 120]) {
    const { w, events, g } = lobby();
    BorealCut.skip(w);
    // Isolate ranged attacks. An unimpeded approach now reaches melee
    // before the second shutter.
    g.speed = 0;
    const base = w.time;
    let fired = 0,
      last = g.firedAt;
    for (let i = 0; i < 6 * hz; i++) {
      if (w.time - base > 3.13) w.player.yaw = w.player.aim = 1.32;
      w.step(1 / hz);
      if (g.firedAt === last) continue;
      assert(Math.abs(w.time - base - (2.66 + 3.08 * fired)) < 0.08);
      assert.equal(events.at(-1)[0], "shutter");
      const warning = events.findLast(([id]) => id === "plateWind");
      assert(warning && w.time - warning[1] > 0.55);
      assert.equal(afterimage(w), fired ? 0 : 1);
      last = g.firedAt;
      fired++;
    }
    assert.equal(fired, 2);
    w.player.yaw = w.player.aim = 0;
    assert.equal(afterimage(w), 0);
  }
});
test("The photographer closes the lobby after the shutter without taking away the sidestep", () => {
  for (const hz of [30, 60, 120]) {
    const { w, g } = lobby();
    BorealCut.skip(w);
    const start = w.time;
    while (w.time - start < 5 && g.attack < g.lock) w.step(1 / hz);
    assert(g.attack >= g.lock);
    assert(w.time - start < 3.7 && w.time - start > 3.36);
    assert.equal(w.hall.hp, 100);
    const keys = new Set(["KeyD", "ShiftLeft"]);
    for (let i = 0; i < hz; i++) w.step(1 / hz, keys);
    assert.equal(w.hall.hp, 100);
  }
});
test("Cover, interrupted wind-ups and killing the photographer prevent blind frames", () => {
  const { w, g } = lobby();
  BorealCut.skip(w);
  g.nextPhoto = w.time + 0.41;
  const face = NightShift.pose(g);
  assert(raiseCamera(w, g, face, true, 7));
  assert(counter(g, "wrist"));
  cancelMove(g, 0.94);
  assert.equal(g.charge, 0);
  assert(!counter(g, "wrist"));
  w.time += 0.6;
  assert.equal(raiseCamera(w, g, face, true, 7), false);
  assert.equal(afterimage(w), 0);
  g.stagger = g.rest = 0;
  g.nextPhoto = w.time;
  assert.equal(raiseCamera(w, g, face, false, 7), false);
  assert(!g.charge && g.nextPhoto > w.time);
  const e = {
    x: QN.hallX,
    y: QN.hallY + 10,
    z: QN.hallZ + 1.62,
    pitch: 0,
    yaw: -Math.PI / 2,
  };
  w.eye = () => e;
  g.bulb = [-7, 10, 1.62];
  photograph(w, g, { headX: -7, headY: 10, headZ: 1.62 });
  assert.equal(afterimage(w), 0);
  g.bulb = [-2, 10, 1.62];
  photograph(w, g, { headX: -2, headY: 10, headZ: 1.62 });
  assert.equal(afterimage(w), 1);
  g.death = 0.001;
  assert.equal(afterimage(w), 0);
});
