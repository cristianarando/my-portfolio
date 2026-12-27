// Exercise the real collision, interaction and recovery code without a renderer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NightShift as sim } from "../src/games/quiet-north/hotel.js";
import { QN } from "../src/games/quiet-north/world.js";
import { Bridge04 } from "../src/games/quiet-north/bridge.js";
import * as logic from "../src/games/quiet-north/plate-logic.js";
import copy from "../src/games/quiet-north/locales/en.json" with { type: "json" };

test("Room 13 has a clear shot from the doorway corner and solid window sills", () => {
  assert.ok(sim.open(16.694, 17.771));
  assert.ok(sim.clear(16.694, 17.771, 14.4, 19.2, 0.02));
  for (const side of [-1, 1]) {
    assert.ok(!sim.open(side * 17.39, 19.4));
    assert.ok(!sim.open(side * 14.33, 21.507));
    assert.ok(!sim.open(side * 5.61, 0.492));
    assert.ok(sim.open(side * 14.33, 20.81));
  }
});

test("Bridge accepts one of 120 layouts and supports crossing, falling, retry and assistance in both directions", () => {
  const game = Bridge04;
  const permutations = (a) =>
    a.length === 0
      ? [[]]
      : a.flatMap((id, i) =>
          permutations(a.filter((_, j) => i !== j)).map((r) => [id, ...r]),
        );
  const options = permutations(logic.plates);
  assert.equal(options.length, 120);
  const remaining = [0, 0, 0];
  for (const row of options) {
    const [a, b, c, d] = row;
    const animals = [a, d].sort().join("/") === "moose/wolf";
    const phase2 =
      (a === "moose" && c === "moon") || (d === "moose" && b === "moon");
    const phase3 = b === "pine" && c === "moon";
    if (animals) remaining[0]++;
    if (animals && phase2) remaining[1]++;
    if (animals && phase2 && phase3) remaining[2]++;
    const clues = logic.guardClues(row);
    assert.equal(clues[0], animals);
    if (animals) assert.equal(clues[1], phase2);
    if (animals && phase2) assert.equal(clues[2], phase3);
    const result = logic.inspectWinch(logic.fromOtherBank(row));
    assert.equal(result === "open", animals && phase2 && phase3);
  }
  assert.deepEqual(remaining, [12, 4, 1]);
  assert.deepEqual(
    options.filter((r) => logic.inspectWinch(r) === "open"),
    [["wolf", "moon", "pine", "moose", "peak"]],
  );

  function world() {
    const w = {
      time: 0,
      failed: null,
      lang: "en",
      copy,
      player: { x: -1.2, y: 88, yaw: 0 },
      fail(name) {
        this.failed = name;
      },
    };
    w.bridge = game.initialState();
    return w;
  }
  function frame(w, dt, keys) {
    const p = w.player,
      { x, y } = p;
    w.time += dt;
    p.y += keys.has("KeyW") ? dt * 3.9 * Math.cos(p.yaw) : 0;
    game.step(w, dt, keys, x, y);
  }
  function walk(w, seconds, hz, ...codes) {
    const keys = new Set(codes.map((code) => "Key" + code));
    for (let i = 0; i < seconds * hz && !w.failed; i++) frame(w, 1 / hz, keys);
  }
  function place(w, digits) {
    for (const key of digits) game.edit(w, "place", +key - 1);
  }
  const w = world();
  assert.equal(game.active(w), true);
  walk(w, 2, 60, "W");
  assert(w.player.y < 90);
  place(w, "442");
  game.edit(w, "remove", 0);
  assert.deepEqual([...w.bridge.slots], [null, "moose", null, null, null]);
  game.edit(w, "undo");
  game.edit(w, "clear");
  place(w, "25143");
  assert.equal(game.edit(w, "try"), "wrong-bank");
  game.edit(w, "remove", 4);
  game.edit(w, "remove", 3);
  place(w, "34");
  assert.equal(game.edit(w, "try"), "brake");
  assert.equal(w.bridge.slots[4], "wolf");
  game.edit(w, "clear");
  place(w, "45123");
  assert.equal(game.edit(w, "try"), "order");
  game.edit(w, "clear");
  for (const hz of [30, 60, 120]) {
    for (const mode of ["fall", "grip", "assist"]) {
      const w = world();
      place(w, "41523");
      assert.equal(game.edit(w, "try"), "open");
      walk(w, 2, hz, "W");
      assert(!w.bridge.repaired && w.player.y < 90);
      walk(w, 0.5, hz);
      assert(w.bridge.repaired);
      assert.equal(game.active(w), false);
      w.assist = mode === "assist";
      if (mode === "fall") {
        walk(w, 8, hz, "W");
        assert.equal(w.failed, "bridge");
        w.player.y = 89;
        w.failed = null;
        assert(w.bridge.repaired);
      }
      const keys = w.assist ? ["W"] : ["W", "E"];
      walk(w, 9, hz, ...keys);
      assert(w.player.y > 109 && w.bridge.broken && !w.failed);
      w.player.y = 107.9;
      w.player.yaw = Math.PI;
      walk(w, 8, hz, ...keys);
      assert(w.player.y < 90 && !w.failed);
    }
  }
});
test("Both floors, three encounters, equipment, cover and exit remain reachable at 30, 60 and 120 Hz", () => {
  const { hallX: X, hallY: Y, hallZ: Z } = QN;
  const near = (a, b, r = 0.01) =>
    assert(Math.abs(a - b) < r, a + " not near " + b);
  for (const [x, y] of [
    [0, 2],
    [0, 20],
    [-3.85, 6.6],
    [4.42, 6.6],
    [-5.1, 6.6],
    [5.18, 6.25],
    [-7.25, 11],
    [14, 11],
  ])
    assert(sim.open(x, y), String([x, y]));
  for (const [x, y] of [
    [0.2, 21.7],
    [0, 22.6],
    [-7.3, 6.6],
    [16.82, 10.23],
  ])
    assert(QN.walkable(X + x, Y + y, 1), String([x, y]));
  for (const [x, y] of [
    [4.42, 15.4],
    [-5.1, 15.4],
    [9, 22.18],
    [3.97, 8.74],
    [-4, 11],
    [-8.9, 4.2],
    [7.36, 18.9],
    [-10.4, 15.31],
    [17.99, 16],
  ])
    assert(!sim.open(x, y), String([x, y]));
  for (const o of sim.props) assert(!sim.open(o.x, o.y), o.kind);
  assert(sim.clear(0, 6.18, 5.14, 6.18));
  assert(!sim.clear(0, 9.5, 9, 9.5));
  assert(sim.trace(0, 8.8, 1.6, 1, 0, 0, 0).dist < 4);
  assert.equal(sim.trace(0, 16, 1.6, 0, 1, 0, 0).kind, "gate");
  assert.equal(sim.trace(0, 16, 1.6, 0, 1, 0, 1).kind, "air");
  for (const hz of [30, 60, 120])
    for (const easy of [false, true]) {
      function level(armed = true) {
        const w = new QN.World("en", copy),
          p = w.player,
          h = w.hall,
          events = [],
          spoken = [];
        w.intro = 8.6;
        w.time = 18;
        w.assist = easy;
        w.torchOwned = true;
        w.light = true;
        w.fx = (key, pos) => events.push([key, pos, w.time]);
        w.play = (id) => spoken.push(id);
        function at(x, y, a = 0, b = 0) {
          Object.assign(p, {
            x: X + x,
            y: Y + y,
            yaw: a,
            aim: a,
            pitch: b,
            elevation: b,
            vx: 0,
            vy: 0,
          });
        }
        const go = (t, ...keys) => {
          const down = new Set(keys);
          for (let i = 0; i < Math.round(t * hz); i++) w.step(1 / hz, down);
        };
        const arm = () =>
          Object.assign(w.hall, {
            picked: true,
            raise: 1,
            started: w.time - 12,
          });
        const target = (g, head = true) => {
          const r = sim.pose(g),
            dx = (head ? r.headX : g.x) + X - p.x,
            dy = (head ? r.headY : g.y) + Y - p.y;
          p.aim = p.yaw = Math.atan2(dx, dy);
          p.pitch = p.elevation = Math.atan2(
            (head ? r.headZ : 1.21 * r.scale) + Z - w.eye().z,
            Math.hypot(dx, dy),
          );
        };
        const active = (i, x, y) =>
          Object.assign(h.guards[i], {
            x,
            y,
            yaw: Math.PI,
            alert: 2,
            active: true,
          });
        const has = (id) => events.some((e) => e[0] === id);
        at(0, 3);
        if (armed) arm();
        return { w, p, h, go, at, arm, active, target, events, has, spoken };
      }
      {
        const { w, p, h, go, at, events, spoken } = level(false);
        Object.assign(h, { power: true, age: 32, heard: true });
        at(7.525, 7.22, -1.79, -0.325);
        go(0.44); // directory conceals the wire
        at(5.157, 6.61, 1.27, 0);
        go(0.44);
        at(5.157, 6.61, 1.27, -0.41);
        go(0.1);
        at(5.157, 6.61, -1.27, -0.41);
        go(0.22);
        assert(!h.phoneNoticed);
        at(5.157, 6.61, 1.27, -0.41);
        go(1.37);
        assert(h.phoneNoticed);
        assert.equal(spoken.filter((s) => s === "extension").length, 1);
        assert.equal(h.lowReady, 0);
        for (const g of h.guards) g.death = 2;
        h.kills = 3;
        Object.assign(h, { picked: true, raise: 1, started: w.time - 2 });
        go(0.51);
        assert(h.lowReady > 0.9 && sim.ready(w));
        go(0.22, "aim");
        assert(h.ads > 0.92 && h.lowReady < 0.06);
        go(0.94);
        assert(h.lowReady > 0.91 && w.shoot());
        sim.retry(w);
        assert(w.hall.phoneNoticed);
      }
      {
        const { h, go, at, events, spoken } = level(false);
        const rings = () => events.filter(([name]) => name === "concierge");
        h.heard = true; // The player has already passed the window on the shore.
        at(0, 2.8, 0, 0.2);
        go(2.44);
        assert.equal(rings().length, 1);
        const [x, y, z] = rings()[0][1];
        near(x, X + 2.792);
        near(y, Y + 4.554);
        near(z, Z + 1.131);
        at(1.883, 3.89, 1.11, -0.41);
        go(0.61);
        assert.equal(rings().length, 2);
        at(1.883, 3.89, 0.105, -0.68);
        go(2.02);
        assert.equal(rings().length, 2);
        at(1.883, 3.89, -1.1, 0);
        go(0.4);
        at(1.883, 3.89, 0.105, -0.68);
        go(1.1);
        // Looking at the signatures twice leaves the entrance line alone.
        assert.deepEqual(spoken, ["reception"]);
        assert.equal(
          h.guards.some((g) => g.active),
          false,
        );
      }
      {
        const { w, p, h, go, at, events, spoken } = level(false);
        assert.equal(w.shoot(), false);
        go(0.2);
        assert(!h.guards.some((g) => g.active));
        at(0.25, 3.3, 0.73, -0.35);
        assert.equal(w.action(), "pistol");
        w.use();
        assert(h.picked);
        assert.equal(w.shoot(), false);
        go(1.41, "aim");
        assert(h.ads > 0.89);
        assert.equal(h.kills, 0);
        assert(spoken.includes("reception") && spoken.includes("keys"));
        go(0.92);
        assert(h.guards[0].active);
        assert(!h.guards[1].active && !h.guards[2].active);
        at(0, 19.69);
        go(1.6, "KeyW", "ShiftLeft");
        assert(p.y <= 210.02 && p.y >= 209.65, "closed grille");
        at(0.5, -0.79);
        go(0.97);
        assert.equal(h.raise, 0);
        assert(!w.shoot());
        assert(h.ads < 0.01);
        assert(events.some(([id, a]) => id === "lensWake" && a?.length === 3));
      }
      {
        const { w, h, at, go, has } = level();
        at(0, 9.5, Math.PI / 2);
        Object.assign(h.guards[2], { x: 8, y: 9.5 });
        assert(w.shoot());
        assert(!w.shoot());
        assert(!h.events[0].hit);
        assert.equal(h.events[0].kind, "gallery");
        assert(has("ricochet"));
        assert.equal(h.hits, 0);
        assert(!h.guards[2].active);
        assert.equal(h.mag, 6);
        w.reload();
        assert(!w.shoot());
        go(0.97);
        assert.equal(h.mag, 6);
        go(0.56);
        assert.equal(h.mag, 7);
        assert.equal(h.spare, 32);
        at(1.89, 3.71, 0.31);
        assert.notEqual(w.action(), "rounds");
        at(1.89, 3.71, 0.31, -0.43);
        assert.equal(w.action(), "rounds");
        w.use();
        assert.equal(h.spare, 33);
        assert.notEqual(w.action(), "rounds");
        h.spare = h.mag = 0;
        assert(!w.shoot());
        assert(has("empty"));
        assert.equal(w.action(), "rounds");
        w.use();
        go(1.55);
        assert.equal(h.mag, 7);
        assert.equal(h.spare, 0);
        assert.equal(sim.nearbySupply(h, 0, 5), -1);
        assert.equal(sim.nearbySupply(h, -12, 15), 1);
        h.power = true;
        assert.equal(sim.nearbySupply(h, 12, 15), 2);
        h.caches[2] = true;
        assert.equal(sim.nearbySupply(h, 12, 15), -1);
        h.mag = 3;
        assert.equal(sim.nearbySupply(h, 12, 15), 2);
        assert.equal(sim.nearbySupply(h, 0, 5), 0);
      }
      {
        // Aligned hit volumes. The nearer torso must hide the second guard.
        const { w, h, at, go, target, active, has } = level();
        at(0, 3);
        const near = active(0, 0, 6),
          far = active(1, 0, 9);
        target(near, false);
        assert(w.shoot());
        assert.equal(h.events[0].kind, "coat");
        assert(near.hp < near.full && far.hp === far.full);
        go(0.35);
        target(near);
        assert(w.shoot());
        assert.equal(h.events[1].kind, "head");
        assert(!near.death);
        for (let k = 0; k < 8 && !near.death; k++) {
          go(0.28);
          if (!h.mag) {
            assert.equal(h.shots, 7);
            w.reload();
            go(1.53);
          }
          target(near);
          assert(w.shoot());
        }
        assert(near.death);
        assert.equal(h.shots, easy ? 3 : 10);
        assert.equal(h.kills, 1);
        assert(has("brassHit"));
        go(0.81);
        assert(has("bell0"));
        w.fail("hall");
        go(1.57);
        assert.equal(w.hall.kills, 1);
        assert(w.hall.guards[0].death);
        assert(w.hall.sealed && !w.hall.leaves && !w.hall.bolt);
        assert.equal(
          sim.trace(0, 2, 1.53, 0, -1, 0, 0, 8, w.hall).kind,
          "entrance",
        );
        at(0, 2, Math.PI);
        go(1.04, "KeyW", "ShiftLeft");
        assert(w.player.y >= 190.51 && w.player.y < 190.6);
        assert(w.hall.picked && w.hall.hp === 100);
        assert.equal(w.hall.mag, 7);
        assert(w.hall.shield > 0);
        assert.equal(w.hall.gate, 0);
      }
      {
        const { w, h, at, go, target, active, has } = level();
        at(0, 4);
        const g = active(0, 0, 10);
        // Follow the lowered face through his diagonal sprint.
        for (let k = 0; k < 0.91 * hz; k++) {
          target(g);
          go(1 / hz, "aim");
        }
        assert(g.stagger > 0 && has("burn"));
        assert.equal(g.sprint, null);
        w.light = false;
        g.x = 0;
        g.y = 5.27;
        g.rest = 0;
        g.stagger = 0;
        g.yaw = Math.PI;
        go(0.19);
        assert(g.attack > 0);
        assert(has("plateWind"));
        assert.equal(h.hp, 100);
        go(1.03);
        assert(h.hp < 100);
        assert(has("wound"));
        const before = h.hp;
        go(0.42);
        assert.equal(h.hp, before);
        h.hp = 1;
        go(2.58);
        assert(w.fall || w.hall !== h);
        go(1.55);
        assert(w.hall !== h && w.hall.hp === 100);
      }
      for (const evade of [true, false]) {
        const { w, h, at, go, active, has } = level();
        w.light = false;
        at(0, 6);
        h.guards[0].death = 50;
        const g = active(1, 0, 8.86);
        go(0.53 + (easy ? 0.27 : 0));
        assert(g.attack > g.lock && has("palmTap") && has("keyStop"));
        assert.equal(h.hp, 100);
        go(0.58, ...(evade ? ["KeyA", "ShiftLeft"] : []));
        go(0.42);
        assert(has("stride"));
        assert.equal(h.hp === 100, evade);
        assert(g.struck !== evade && g.attack >= g.wind + g.flight);
        assert(has("palmSlide"));
      }
      {
        const { h, at, go, active, target } = level();
        at(0, 6);
        h.guards[0].death = 50;
        const g = active(2, 0, 11);
        target(g);
        go(easy ? 0.5 : 0.398, "aim");
        assert(g.dodge > 0);
        go(0.38);
        assert(Math.abs(g.x) > 0.5);
      }
      {
        const { at, go, w, h, p, active, has } = level();
        at(0, 5.61);
        h.guards[0].death = 50;
        const g = active(1, 0, 8.46);
        go(0.21);
        assert(g.attack > 0);
        const y = g.y - 0.89 - 5.61;
        p.aim = p.yaw = Math.atan2(0.551, y);
        p.pitch = p.elevation = Math.atan2(
          Z + 0.114 - w.eye().z,
          Math.hypot(y, 0.551),
        );
        assert(w.shoot());
        assert.equal(h.events.at(-1).kind, "glove");
        assert(!g.attack && g.stagger > 0.9 && has("palmSlide"));
        assert(has("ivoryPrime") && !has("ivoryStrike"));
      }
      {
        const { w, h, at, go, active, target, has, spoken } = level();
        for (let i = 0; i < 3; i++) {
          at(0, 5.34);
          if (i === 2) sim.throwLever(w);
          const g = active(i, 0, 8.93);
          for (let j = 0; j < 17 && !g.death; j++) {
            if (!h.mag) {
              w.reload();
              // Back off during the Photographer's and the Well's first reload.
              if (j > 0 && i !== 1 && !easy) {
                go(0.79, "KeyS", "ShiftLeft");
                go(0.74);
              } else go(1.53);
            }
            target(g);
            assert(
              w.shoot(),
              JSON.stringify({
                i,
                j,
                hz,
                easy,
                hp: h.hp,
                health: g.hp,
                shots: h.shots,
                hits: h.hits,
                mag: h.mag,
                spare: h.spare,
                fall: w.fall,
              }),
            );
            go(0.27);
            if (!easy && j === 6)
              assert(!g.death, "a fresh magazine is required");
          }
          assert(g.death);
          assert.equal(h.kills, i + 1);
          assert.equal(h.gate, 0);
          go(0.65);
          assert(has("bell" + i));
          if (i < 2 && h.mag < 7) {
            w.reload();
            go(1.53);
          }
        }
        go(3.6);
        assert.equal(h.gate, 0);
        assert(spoken.includes("horrorGames") && spoken.includes("threeKeys"));
        at(0, 18.5, Math.PI);
        assert.notEqual(w.action(), "unlock");
        at(0, 18.5, 0, -0.15);
        assert.equal(w.action(), "unlock");
        w.use();
        assert(h.unlocked);
        assert.notEqual(w.action(), "unlock");
        at(0, 12, Math.PI);
        go(4.4);
        assert.equal(h.gate, 1);
        at(0, 12, Math.PI);
        go(1.1);
        assert(!h.heelStart, "steps wait for a sightline to the door");
        at(0, 12, 0, -0.39);
        go(0.9);
        assert(h.printCount >= 2 && h.printCount <= 4);
        go(6.1);
        assert(
          h.printCount >= 10 &&
            h.heelStart + 0.669 * (h.printCount - 1) < 21.83,
        );
        const count = h.printCount;
        go(1);
        assert.equal(h.printCount, count);
        at(0, 19.3);
        go(1.21, "KeyW", "ShiftLeft");
        assert(w.player.y > 212);
        assert(!w.shoot());
      }
    }
  // Approach from each reachable 10 cm cell in front and beside the counter.
  let approaches = 0;
  for (let ix = -7; ix <= 34; ix++)
    for (let iy = 24; iy <= 53; iy++) {
      const x = ix * 0.1,
        y = iy * 0.1;
      if (!sim.open(x, y)) continue;
      const w = new QN.World("en", copy),
        p = w.player;
      const look = Math.atan2(sim.station.x - x, sim.station.y - y);
      w.intro = 8.6;
      w.torchOwned = w.light = true;
      Object.assign(p, {
        x: x + X,
        y: y + Y,
        yaw: look,
        aim: look,
        pitch: -0.48,
        elevation: -0.48,
      });
      if (w.action() !== "pistol") continue;
      approaches++;
      w.use();
      const keys = new Set();
      for (let f = 0; f < 35; f++) {
        const [a, b] = [p.x, p.y];
        w.step(1 / 60, keys);
        assert(sim.open(p.x - X, p.y - Y), "collision at " + [x, y, f]);
        assert(Math.hypot(a - p.x, b - p.y) < 0.06, "teleport at " + [x, y, f]);
      }
      const reach = Math.hypot(
        p.x - X - sim.station.x,
        p.y - Y - sim.station.y,
      );
      assert(reach < 1.025, "outside reach even after leaning at " + [x, y]);
    }
  assert(approaches >= 500);
});
const near = (a, b, tolerance = 1e-5) =>
  assert(Math.abs(a - b) < tolerance, a + " expected near " + b);
const pi = Math.PI,
  dt = 1 / 60;
function run({
  wet = false,
  sprint = false,
  retry = false,
  assist = false,
  slow = false,
} = {}) {
  const w = new QN.World("en", copy),
    p = w.player,
    fx = [],
    spoken = [],
    errors = [],
    panels = [];
  w.assist = assist;
  w.fx = (id, xyz) => fx.push({ id, xyz, t: w.time });
  w.play = (id, xyz) => spoken.push({ id, xyz, t: w.time });
  w.panel = (id) => {
    panels.push(id);
    if (id === "winch") w.bridge.inspected = true;
  };
  const clips = (id) => fx.filter((a) => a.id === id);
  const voices = (id) => spoken.filter((a) => a.id === id);
  const state = () =>
    JSON.stringify({
      x: p.x,
      y: p.y,
      yaw: p.yaw,
      z: w.eye().z,
      gesture: w.gesture,
      action: w.action(),
      snag: w.snag,
      bridge: w.bridge.prompt,
      grip: w.bridge.grip,
      swim: w.swim,
      can: w.canGrab,
      fall: w.fall,
      threats: w.hall.guards.map((g) => [g.i, g.x, g.y, g.path, g.hp]),
      gate: w.hall.gate,
      echo: w.echoed,
      read: w.bridge.inspected,
    });
  const north = sprint ? ["KeyW", "ShiftLeft"] : ["KeyW"];
  function frame(keys) {
    if (w.fall && w.fall.t < dt) errors.push(w.fall.kind);
    w.step(dt, keys);
    if (!Number.isFinite(p.x + p.y + w.eye().z))
      assert.fail("invalid pose " + state());
  }
  function hold(seconds, ...codes) {
    const keys = new Set(codes);
    for (let i = 0; i < Math.round(seconds * 60); i++) frame(keys);
  }
  function until(fn, limit, ...codes) {
    const keys = new Set(codes);
    for (let i = 0; i < limit * 60; i++) {
      if (fn()) return;
      frame(keys);
    }
    assert.fail("Timeout " + fn + " " + state());
  }
  function look(yaw, pitch = 0) {
    p.look((yaw - p.aim) / 0.00264, (p.elevation - pitch) / 0.00265);
    hold(0.32);
  }
  function use(name, ...codes) {
    assert.equal(w.action(), name, state());
    w.use(new Set(codes));
  }
  function forward(y, ...keys) {
    until(() => p.y >= y, Math.abs(y - p.y) * 2 + 7, ...north, ...keys);
  }
  function waitRetry(kind) {
    until(() => w.fall, 12, "KeyW");
    assert.equal(w.fall.kind, kind);
    until(() => !w.fall, 2);
    assert(w.bridge.repaired);
    assert.equal(w.queue.length, 0);
  }
  if (slow) hold(8.7);
  else w.intro = 8.6; // same skip as the desktop start control
  assert(!("dog" in w));
  if (slow) {
    look(pi / 2);
    hold(0.33);
    assert.equal(voices("board").length, 1);
    look(0);
  }
  until(() => p.y >= 3.15, 4, "KeyW");
  hold(0.25);
  if (slow) {
    look(pi / 2);
    w.use();
    assert.deepEqual(panels, []);
    look(0);
    use("curtain");
    hold(5);
    assert(!w.reach);
    assert.equal(w.action(), "");
    w.use();
    hold(0.34);
    assert.equal(w.windowOpen, 0);
    assert.equal(voices("skyline").length, 0);
    hold(1.21);
    assert.equal(voices("skyline").length, 1);
  }
  until(() => p.x < 1.05, 1.85, "KeyA");
  hold(0.29);
  if (slow) {
    look(-pi / 2);
    assert.equal(w.action(), "");
    look(0);
    assert.equal(w.gesture, "");
  }
  until(() => p.y >= 4.4, 2, "KeyW");
  look(-pi / 2, 0.08);
  use("door");
  hold(1.43);
  assert.equal(w.action(), "");
  assert(w.torchOwned && w.door > 0.96);
  until(() => p.x <= -1.02, 3, "KeyW");
  look(0);
  forward(6.31);
  forward(35);
  hold(2.36);
  assert.equal(voices(slow ? "outsideSeen" : "outside").length, 1);
  assert.equal(w.marks.length, 2);
  assert(!clips("paw").length && !clips("bark").length);
  if (slow) {
    look(0, -1.06);
    use("heel");
    hold(3.38);
    assert(w.examined);
    assert.equal(voices("heel").length, 1);
    look(0);
  }
  forward(68);
  forward(71.28, "ControlLeft");
  forward(81);
  assert(!w.gesture);
  assert(!clips("rip").length);
  assert.equal(clips("rockslide").length, 1);
  forward(88.35);
  hold(0.21);
  use("winch");
  for (const k of [4, 1, 5, 2, 3]) Bridge04.edit(w, "place", k - 1);
  assert.equal(Bridge04.edit(w, "try"), "open");
  hold(2, "KeyW");
  assert(!w.bridge.repaired && p.y < 90);
  hold(0.45);
  assert(w.bridge.repaired);
  if (retry) {
    forward(100);
    waitRetry("bridge");
    near(p.y, 89);
    assert.equal(Bridge04.edit(w, "try"), undefined);
  }
  forward(111, ...(assist ? [] : ["KeyE"]));
  assert(w.bridge.broken && !w.bridge.grip);
  assert.deepEqual(
    [...w.bridge.slots],
    ["wolf", "moon", "pine", "moose", "peak"],
  );
  forward(118);
  look(0, -0.61);
  use("knock");
  hold(0.87);
  use("knock");
  hold(1.98);
  assert.equal(clips("knock").length, 2);
  const echo = clips("echo");
  assert.equal(echo.length, 2);
  near(echo[1].t - echo[0].t, 0.87, 0.0334);
  assert.notDeepEqual(echo[0].xyz, echo[1].xyz);
  look(0);

  if (wet) {
    if (retry) {
      until(() => w.under, 35, ...north);
      until(() => w.fall, 36);
      assert.equal(w.fall.kind, "lake");
      until(() => !w.fall, 2);
      near(p.y, 114);
      assert(w.bridge.repaired && !w.wet);
    }
    until(() => w.under, 35, ...north);
    assert(w.wet && w.crack);
    until(() => w.canGrab, 35, ...north);
    use("grab");
    until(() => w.canGrab, 3, "KeyW");
    assert.equal(w.grabNum, 1);
    use("grab");
    until(() => !w.swim, 2);
    assert(!w.under);
    assert(w.knee > 0 && w.gesture === "knee");
    const edge = p.y;
    hold(1.229, "KeyW");
    assert(p.y > edge && p.y < 169.38);
    assert(w.eye().z < 2.19 && w.eye().z > 1.455);
    hold(3.03);
    assert(!w.gesture && p.y > 170 && w.eye().z > 2.947);
    assert.equal(clips("cough").length, 1);
    for (const id of ["shatterLip", "skidWet", "surface"])
      assert(clips(id).length, id);
  } else {
    until(() => p.x < -6, 7, "KeyA");
    forward(167.41);
    assert.equal(w.swim, 0);
    until(() => p.x > -2.2, 6, "KeyD");
    forward(171);
    assert(!w.wet && !clips("cough").length);
  }
  look(0);
  forward(192.83);
  hold(0.21);
  move(0.12, 3.32);
  look(Math.atan2(QN.hallX + 1.34 - p.x, 194.52 - p.y), -0.36);
  use("pistol");
  hold(1.14);
  function fireAt(i) {
    const g = w.hall.guards[i];
    let n = 0;
    while (!g.death && n++ < 27) {
      if (!w.hall.mag) {
        w.reload();
        if (i === 2) {
          // Retreat while the Well charges down the length of the room.
          hold(0.58, "KeyS", "ShiftLeft");
          hold(0.98);
        } else hold(1.56);
      }
      const pose = sim.pose(g),
        high = i >= 1 && n > 1;
      const dx = QN.hallX + (high ? pose.headX : g.x) - p.x,
        dy = QN.hallY + (high ? pose.headY : g.y) - p.y;
      p.look(
        (Math.atan2(dx, dy) - p.aim) / 0.00264,
        (p.elevation -
          Math.atan2(
            (high ? pose.headZ : g.size * 0.626) + QN.hallZ - w.eye().z,
            Math.hypot(dx, dy),
          )) /
          0.00265,
      );
      hold(0.28, "aim");
      assert(w.shoot(), state());
    }
    assert(g.death, "enemy " + i + " " + state());
  }
  function move(x, y) {
    const u = x + QN.hallX,
      v = y + QN.hallY;
    look(Math.atan2(u - p.x, v - p.y));
    until(
      () => Math.hypot(p.x - u, p.y - v) < (sprint ? 0.22 : 0.11),
      16,
      ...north,
    );
    hold(0.23);
  }
  fireAt(0);
  assert(w.hall.kills === 1);
  w.reload();
  hold(6);
  for (const id of ["horrorGames", "actuallyHere"])
    assert.equal(voices(id).length, 1);
  move(0, 6.58);
  move(-5.04, 6.58);
  move(-7.31, 6.58);
  until(() => w.hall.guards[1].x > -13.3, 14);
  const heavy = w.hall.guards[1];
  until(
    () => Math.hypot(heavy.x + QN.hallX - p.x, heavy.y + QN.hallY - p.y) < 6.8,
    18,
  );
  fireAt(1);
  w.reload();
  hold(1.68);
  move(-7.31, 12.27);
  move(-13.66, 12.27);
  // Pick up the music room supply before taking the stairs to room 13.
  move(-14.39, 17.5);
  look(Math.atan2(QN.hallX - 15.7 - p.x, QN.hallY + 18.54 - p.y), -0.4);
  use("rounds");
  assert(w.hall.caches[1]);
  move(-13.66, 14.21);
  look(Math.PI / 2, -0.28);
  use("breaker");
  hold(2.29);
  move(-13.752, 15.4);
  move(0, 15.4);
  assert(p.loft && w.eye().z > 8.85);
  move(13.23, 15.4);
  assert(!p.loft);
  until(() => w.hall.guards[2].alert > 1.16, 6);
  const last = w.hall.guards[2];
  until(
    () =>
      Math.hypot(last.x + QN.hallX - p.x, last.y + QN.hallY - p.y) < 4.8 &&
      sim.clear(last.x, last.y, p.x - QN.hallX, p.y - QN.hallY, 0.04),
    16,
  );
  fireAt(2);
  hold(4.54);
  assert.equal(w.hall.gate, 0);
  assert.equal(w.hall.kills, 3);
  assert.equal(w.hall.returnDoor, 1);
  // Return to the landing after dodging the charge.
  move(13.23, 15.4);
  if (wet) {
    move(0, 15.4);
    assert(p.loft);
    move(-13.55, 15.4);
    move(-13.51, 12.32);
    move(-7.31, 12.32);
    move(-7.32, 6.59);
  } else {
    move(12.635, 15.12);
    move(12.635, 12.35);
    move(7.19, 12.35);
    move(7.19, 10.166);
    move(5.203, 10.166);
    move(5.203, 6.58);
  }
  move(0, 6.59);
  move(0, 18.43);
  look(0, -0.1);
  use("unlock");
  hold(4.53);
  assert.equal(w.hall.gate, 1);
  look(0);
  forward(405);
  assert(w.top);
  assert.equal(w.action(), "");
  w.use();
  assert(!w.sitting);
  if (slow) {
    hold(6);
    assert.equal(voices("waiting").length, 1);
  }
  assert.equal(voices("behind").length, 0);
  assert.equal(voices("traceBack").length, slow ? 1 : 0);
  assert.equal(voices("shoreWet").length, wet ? 1 : 0);
  assert.equal(voices("shoreDry").length, wet ? 0 : 1);
  assert.equal(voices("quiet").length, 1);
  assert.equal(voices("outOfIce").length, wet ? 1 : 0);
  assert.equal(voices("trailEnd").length, 1);
  for (const v of spoken) assert(copy.lines[v.id]?.trim(), v.id);
  w.finish();
  hold(14);
  near(w.collapse, 14, 0.017);
  assert.equal(clips("kilonova").length, 1);
  assert.equal(
    voices("comet").length + clips("comet").length + clips("tidal").length,
    0,
  );
  assert.deepEqual(errors, retry ? ["bridge", ...(wet ? ["lake"] : [])] : []);
}
test(
  "End to end " + JSON.stringify({ wet: false, sprint: false, slow: true }),
  () => run({ wet: false, sprint: false, slow: true }),
);
test(
  "End to end " + JSON.stringify({ wet: true, sprint: true, retry: true }),
  () => run({ wet: true, sprint: true, retry: true }),
);
test(
  "End to end " + JSON.stringify({ wet: false, sprint: true, retry: true }),
  () => run({ wet: false, sprint: true, retry: true }),
);
test(
  "End to end " + JSON.stringify({ wet: true, sprint: false, assist: true }),
  () => run({ wet: true, sprint: false, assist: true }),
);

test("Closed East Service Grille blocks AI routing/LOS and stair exit clears riser AABB", () => {
  const closed = sim.create();
  assert.equal(sim.open(4.014, 6.6, 0.245, closed), false);
  assert.equal(sim.clear(2, 6.6, 5.35, 6.6, 0.33, closed), false);
  const hop = sim.route(2, 6.6, 5.35, 6.6, closed);
  assert.ok(
    hop[0] < 3.7,
    "Lobby AI must stay west of closed East Service Grille",
  );
  const eastHop = sim.route(5.35, 6.6, 2, 6.6, closed);
  assert.ok(
    eastHop[0] > 4.3,
    "East Wing AI must stay east of closed East Service Grille",
  );

  // Default null hall retains raw open-floor query semantics, and opening returnDoor unblocks it.
  assert.equal(sim.open(4.014, 6.6, 0.245), true);
  closed.returnDoor = 1;
  assert.equal(sim.open(4.014, 6.6, 0.245, closed), true);
  assert.equal(sim.clear(2, 6.6, 5.35, 6.6, 0.33, closed), true);
  assert.deepEqual(sim.route(2, 6.6, 5.35, 6.6, closed), [5.35, 6.6]);

  // Stair top/bottom threshold 12.395 clears riser AABB (12.1465 + 0.245 = 12.3915).
  assert.equal(sim.elevation(12.395), 0);
  assert.ok(sim.elevation(12.3915) > 0);
  assert.equal(sim.open(12.395, 15.4), true);
});

test("World regressions: shortest-arc stand, beamPose reach/knee gating, reduced eye stillness, clamped knockDelay and winch slip", () => {
  const w = new QN.World("en", copy);
  w.intro = 9;
  w.player.savedYaw = Math.PI - 0.05;
  w.player.yaw = -Math.PI + 0.05;
  w.player.savedPitch = 0;
  w.player.settle("stand");
  assert.ok(
    Math.abs(w.player.aim - w.player.yaw) < 0.2,
    "Stand transition should unwind across pi via shortest angular path",
  );

  w.torchOwned = true;
  w.light = true;
  w.reach = "grab";
  assert.equal(w.beamPose().lit, false);
  w.reach = "";
  w.knee = 3.95;
  assert.equal(w.beamPose().lit, false);
  w.knee = 4.07;
  assert.equal(w.beamPose().lit, true);
  w.knee = 0;

  w.reduced = true;
  w.player.pace = 1;
  w.player.runBlend = 1;
  w.player.gait = 0.7;
  const eyeA = w.eye();
  w.time += 0.43;
  w.player.gait = 2.1;
  const eyeB = w.eye();
  assert.equal(eyeA.z, eyeB.z);
  assert.equal(eyeA.lens, 19);

  w.tap();
  w.time += 10;
  w.tap();
  assert.equal(w.knockDelay, 2.2);

  // Winch prompt formatting and b.slip before fall callback
  const bWorld = {
    time: 0,
    lang: "en",
    copy,
    assist: false,
    player: { x: -1.2, y: 88.5, vx: 0, vy: 0, yaw: 0 },
    bridge: Bridge04.initialState(),
    failed: null,
    slipAtFail: 0,
    fail(name) {
      this.failed = name;
      this.slipAtFail = this.bridge.slip;
    },
  };
  Bridge04.step(bWorld, 1 / 60, new Set(), bWorld.player.x, bWorld.player.y);
  assert.ok(bWorld.bridge.prompt.startsWith("E   ·   "));

  bWorld.bridge.repaired = true;
  bWorld.bridge.broken = true;
  bWorld.bridge.prompt = "";
  bWorld.player.x = -1.2;
  bWorld.player.y = 100.7;
  for (let i = 0; i < 80 && !bWorld.failed; i++) {
    bWorld.time += 1 / 60;
    const prevY = bWorld.player.y;
    bWorld.player.y += 0.05;
    Bridge04.step(bWorld, 1 / 60, new Set(), -1.2, prevY);
  }
  assert.equal(bWorld.failed, "bridge");
  assert.equal(bWorld.slipAtFail, 1);

  // Narrative triggers: outside vs outsideSeen, whoThere, doorTime without facing back, live timber
  for (const draped of [false, true]) {
    const nw = new QN.World("en", copy),
      np = nw.player,
      heard = [];
    nw.intro = 9;
    nw.drapeStarted = draped;
    nw.play = (id) => heard.push(id);
    np.x = 1;
    np.y = 4.45;
    np.aim = np.yaw = -Math.PI / 2;
    nw.use();
    assert.equal(nw.doorStarted, true);
    for (let i = 0; i < 65; i++) nw.step(1 / 60, new Set());
    assert.ok(heard.includes("whoThere"));
    np.x = -0.6;
    np.y = 4.5;
    nw.step(1 / 60, new Set());
    assert.ok(heard.includes(draped ? "outsideSeen" : "outside"));
    np.x = -1.2;
    np.y = 8;
    np.aim = np.yaw = 0;
    for (let i = 0; i < 160; i++) nw.step(1 / 60, new Set());
    assert.ok(heard.includes("doorTime"));
    np.y = 55;
    for (let i = 0; i < 260; i++) nw.step(1 / 60, new Set());
    assert.ok(heard.includes("timber"));
  }
});
