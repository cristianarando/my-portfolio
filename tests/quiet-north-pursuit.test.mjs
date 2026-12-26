import { test } from "node:test";
import assert from "node:assert/strict";
import { NightShift } from "../src/games/quiet-north/hotel.js";
import {
  cancelMove,
  chase,
  counter,
  moves,
  openValve,
} from "../src/games/quiet-north/pursuit.js";

// One clear stretch of carpet. Keep the real movement rules but replace the
// surrounding hotel with explicit obstacles. Distances are in metres.
function rehearsal(i, hz = 60, assist = false) {
  const h = NightShift.create();
  const g = h.guards[i];
  const p = { x: 0, y: 12, yaw: Math.PI, pitch: 0, vx: 0, vy: 0 };
  const sounds = [];
  const w = {
    player: p,
    hall: h,
    crouch: 0,
    time: 0,
    assist,
    fx: (name) => sounds.push(name),
  };
  h.guards = [g];
  h.picked = true;
  h.ads = 0;
  const set = { open: () => true, clear: () => true, hits: 0 };
  const act = chase({
    point: () => null,
    open: (...args) => set.open(...args),
    clear: (...args) => set.clear(...args),
    hurt: () => set.hits++,
  });
  function reset(distance = 2) {
    Object.assign(g, { x: 0, y: 10, yaw: 0, rest: 0, active: true, alert: 3 });
    Object.assign(p, { x: 0, y: 10 + distance, yaw: Math.PI, pitch: 0 });
    sounds.length = 0;
  }
  function tick() {
    const dx = p.x - g.x,
      dy = p.y - g.y;
    const dt = 1 / hz;
    w.time += dt;
    g.evadeRest = Math.max(0, g.evadeRest - dt);
    g.rest = Math.max(0, g.rest - dt);
    return act(
      w,
      g,
      dt,
      p.x,
      p.y,
      Math.hypot(dx, dy),
      Math.atan2(dx, dy),
      set.clear(g.x, g.y, p.x, p.y, 0.02, h),
    );
  }
  function until(done) {
    for (let i = 0; i < 6 * hz && !done(); i++) tick();
    assert(done(), "timeout in " + i + " at " + g.attack + " / " + g.dodge);
  }
  function aim(z) {
    h.ads = 1;
    p.yaw = Math.atan2(g.x - p.x, g.y - p.y);
    p.pitch = Math.atan2(z - 1.62, Math.hypot(p.x - g.x, p.y - g.y));
  }
  reset();
  return { h, g, p, sounds, set, tick, until, aim, reset };
}

test("A held sight line can be baited with an empty magazine, but a tap cannot trigger an evasion", () => {
  for (const hz of [30, 60, 120])
    for (const assisted of [true, false]) {
      for (const [i, height, type] of [
        [0, 1.28, "slip"],
        [1, 0.76, "dip"],
        [1, 0.24, "pivot"],
        [2, 1.21, "edge"],
      ]) {
        const { g, h, reset, aim, tick, until } = rehearsal(i, hz, assisted);
        reset(5);
        h.mag = 0;
        aim(height);
        const steps = Math.ceil(
          moves[i].turn * (assisted ? 1.4 : 1) * hz - 1e-6,
        );
        for (let k = 1; k < steps; k++) tick();
        assert.equal(g.dodge, 0);
        h.ads = 0;
        tick();
        aim(height);
        for (let k = 1; k < steps; k++) tick();
        assert.equal(g.dodge, 0);
        tick();
        assert.equal(g.evasion, type);
        assert.equal(g.evadeRest, moves[i].reset);
        until(() => !g.dodge);
        const shift = Math.hypot(g.x, g.y - 10);
        if (type === "dip") assert.equal(shift, 0);
        else assert(shift > 0.54 && shift < 0.89, type);
        aim(height);
        for (let k = 0; k < hz; k++) tick();
        assert(!g.dodge && g.evadeRest > 0);
      }
    }
});

test("The Photographer plants, sprints down a fixed lane and recovers before he can strike", () => {
  for (const hz of [30, 60, 120]) {
    const { g, p, tick, reset, sounds, set, until } = rehearsal(0, hz);
    reset(8);
    g.nextPhoto = 3;
    tick();
    assert(g.sprint && counter(g, "wrist"));
    assert.deepEqual(sounds, ["dragHeel"]);
    const { dx, dy } = g.sprint;
    for (let i = 0; i < Math.floor(0.18 * hz); i++) tick();
    assert.equal(g.y, 10);
    assert(g.sprint.lean > 0.8);
    p.x = -3;
    until(() => !g.sprint);
    assert(Math.abs(g.x - dx) < 1e-6 && Math.abs(g.y - 10 - dy) < 1e-6);
    assert(dx > 0.5 && dy > 3.5);
    assert(g.rest && !g.attack && !set.hits);
    assert.deepEqual(sounds, ["dragHeel", "stride", "stride"]);
    until(() => !g.rest);
    assert(!g.sprint);
    // A second charge across the carpet switches sides.
    p.x = g.x;
    p.y = 19.95;
    g.nextPhoto = 6;
    g.enraged = true;
    until(() => !!g.sprint);
    assert(g.sprint.dx < 0 && g.sprint.dy > dy);
    cancelMove(g, 0.94);
    assert(!g.sprint && !counter(g, "wrist"));
    assert(g.stagger >= 0.94);
  }
});

test("A sprint respects cover, moving obstacles, camera preparation and Assist", () => {
  for (const hz of [30, 60, 120]) {
    const quiet = rehearsal(0, hz, true);
    quiet.reset(8);
    assert.equal(quiet.tick(), false);
    const { g, reset, set, tick, until, p } = rehearsal(0, hz);
    reset(8);
    g.nextPhoto = 0.8;
    assert.equal(tick(), false);
    g.nextPhoto = 3;
    set.clear = (_x, _y, _u, _v, r) => r < 0.25;
    assert.equal(tick(), false);
    assert(!g.sprint);
    set.clear = () => true;
    until(() => !!g.sprint);
    set.open = (_x, y) => y < 11.45;
    until(() => !g.sprint);
    assert(g.y >= 11.35 && g.y < 11.45);
    assert.equal(set.hits, 0);
    set.open = () => true;
    g.nextPhoto = 7;
    until(() => !!g.sprint);
    p.x = g.x + g.sprint.dx * 0.5;
    p.y = g.y + g.sprint.dy * 0.5;
    until(() => !g.sprint);
    assert(g.y < p.y && Math.hypot(p.x - g.x, p.y - g.y) >= 0.69);
    assert.equal(set.hits, 0);
  }
});

test("A rush makes the photographer back away only when there is room", () => {
  for (const free of [false, true]) {
    const { g, p, set, reset, tick, until } = rehearsal(0);
    reset(1.54);
    p.vy = -2;
    set.open = () => free;
    tick();
    if (free) {
      assert.equal(g.evasion, "back");
      until(() => !g.dodge);
      assert(Math.abs(g.y - 9.41) < 1e-5);
    } else {
      assert.equal(g.y, 10);
      assert(!g.dodge && g.attack);
    }
  }
});

test("The shutter, last tap and second knock commit to one line and one hit at most", () => {
  for (const hz of [30, 60, 120])
    for (const assisted of [true, false])
      for (const dodge of [true, false])
        for (const i of [0, 1, 2]) {
          const { g, p, set, sounds, reset, until, tick } = rehearsal(
            i,
            hz,
            assisted,
          );
          reset([2.47, 2.88, 1.69][i]);
          tick();
          until(() => g.attack >= g.lock);
          const actor = ["lens", "ivory", "well"][i];
          assert(sounds.includes(actor + "Prime"));
          assert(!sounds.includes(actor + "Strike"));
          const bearing = g.line,
            locked = g.yaw;
          assert.equal(sounds.at(-1), ["shutter", "keyStop", "knock"][i]);
          assert(g.wind - g.lock >= [0.399, 0.479, 0.599][i]);
          if (dodge) p.x = g.x > 0 ? -1.65 : 1.65;
          until(() => g.attack > g.wind + g.flight);
          assert.equal(sounds.filter((k) => k === actor + "Strike").length, 1);
          assert.equal(g.yaw, locked);
          assert.equal(g.line, bearing);
          assert.equal(set.hits, dodge ? 0 : 1);
          assert.equal(
            sounds.at(-1),
            ["plateDrop", "palmSlide", "shellSlam"][i],
          );
          if (i === 2) {
            assert(openValve(g));
            assert(g.recover > NightShift.reloadTime);
          }
          until(() => g.attack === 0);
          assert(!openValve(g));
          assert.equal(set.hits, dodge ? 0 : 1);
        }
});

test("Interrupting a wind-up preserves the next attack cry across a phase change", () => {
  for (const [i, actor] of ["lens", "ivory", "well"].entries()) {
    const { g, reset, sounds, until } = rehearsal(i);
    reset(1.88);
    until(() => g.attack >= g.wind);
    assert.ok(sounds.includes(actor + "Strike"));
    until(() => !g.attack);
    reset(1.88);
    until(() => g.attack > 0);
    cancelMove(g, 0.39);
    g.enraged = true;
    assert.ok(!sounds.some((k) => /Strike|Rush/.test(k)));
    until(() => g.attack >= g.wind);
    assert.deepEqual(
      sounds.filter((k) => /Strike|Rush/.test(k)),
      [actor + "Rush"],
    );
  }
});

test("Two real retreats change the photographer's approach. Sliding across the carpet does not", () => {
  for (const direction of ["across", "back", "blocked"]) {
    const { g, p, set, reset, tick, until } = rehearsal(0);
    for (let n = 0; n < 2; n++) {
      reset(2.52);
      tick();
      until(() => g.attack > g.lock);
      if (direction === "across") p.x += 2.4;
      if (direction === "back") p.y += 1.08;
      if (direction === "blocked") set.clear = () => false;
      until(() => !g.attack);
      set.clear = () => true;
    }
    assert.equal(g.backSteps, direction === "back" ? 2 : 0);
    reset(2.52);
    const stopped = tick();
    if (direction === "back") {
      assert(
        !stopped && !g.attack,
        "a third identical retreat calls for a closer stalking step",
      );
      p.y = 12;
      tick();
      assert(g.attack && g.backSteps === 0 && g.wind === 0.72);
    } else assert(stopped && g.attack);
  }
});

test("The pianist can leap down a clear lane, with a locked bearing and a hittable landing", () => {
  for (const hz of [30, 60, 120]) {
    for (const sidestep of [false, true]) {
      const { g, p, reset, tick, until, sounds, set } = rehearsal(1, hz);
      reset(4.85);
      assert(tick());
      assert(g.drive > 3.7 && g.flight < 0.34);
      until(() => g.attack >= g.lock);
      assert.deepEqual(
        sounds.filter((s) => ["palmTap", "keyStop"].includes(s)),
        ["palmTap", "palmTap", "keyStop"],
      );
      assert(counter(g, "glove"));
      if (sidestep) p.x += 1.5;
      until(() => g.attack > g.wind + g.flight);
      assert.equal(set.hits, sidestep ? 0 : 1);
      assert.equal(g.x, 0);
      assert(Math.abs(p.y - g.y - 1.02) < 0.01);
      assert(NightShift.pose(g).headY < p.y - 0.21);
    }
    const assisted = rehearsal(1, hz, true);
    assisted.reset(4.85);
    assert.equal(assisted.tick(), false);
    assert.equal(assisted.g.attack, 0);
    const blocked = rehearsal(1, hz);
    blocked.reset(4.85);
    blocked.set.clear = (x, y, tx, ty, radius) => !radius;
    assert.equal(blocked.tick(), false);
    assert.equal(blocked.g.attack, 0);
    blocked.set.clear = () => true;
    blocked.tick();
    blocked.until(() => blocked.g.attack >= blocked.g.lock);
    // A new obstruction narrower than a frame of travel cannot be skipped.
    blocked.set.open = (x, y) => y < 11.73 || y > 11.85;
    blocked.until(() => blocked.g.attack >= blocked.g.wind + blocked.g.flight);
    assert(blocked.g.blocked && blocked.g.y < 11.73);
    assert.equal(blocked.set.hits, 0);
  }
});

test("The pianist reads a repeated sidestep, feints once and forgets a broken pattern", () => {
  const { g, p, sounds, tick, reset, until } = rehearsal(1);
  for (const dir of [1, 1, -1, -1]) {
    reset(2.58);
    const previous = g.lastSide;
    const feint = g.round % 2 === 1;
    tick();
    if (feint) {
      assert(g.feint > 0 && !g.attack);
      until(() => !!g.attack);
    }
    until(() => g.attack >= g.lock);
    assert.equal(sounds.filter((s) => s === "palmTap").length, feint ? 3 : 2);
    p.x = dir * 1.44;
    until(() => !g.attack);
    assert.equal(g.arc, previous === dir ? dir : 0);
  }
});

test("The Well always leaves one escape lane. Its late knock shifts the whole attack", () => {
  for (const free of [true, false]) {
    const { g, p, set, sounds, reset, tick, until } = rehearsal(2);
    g.enraged = true;
    for (let n = 0; n < 3; n++) {
      reset(1.93);
      p.vx = 2;
      set.open = (x) => free || x > -0.91;
      tick();
      assert.equal(!!g.moveX, free);
      assert.equal(g.lock, 0.21 + (n % 2 ? 0.27 : 0));
      assert(Math.abs(g.wind - g.lock - 0.47) < 1e-6);
      assert(counter(g, "legs"));
      until(() => g.attack >= g.lock);
      assert(!counter(g, "legs"));
      assert.equal(sounds.filter((x) => x === "knock").length, 2);
      assert.equal(g.x > 0, free);
      until(() => !g.attack);
      assert.ok(sounds.includes(n % 2 ? "wellRush" : "wellStrike"));
    }
  }
});
