import { BorealCut } from "../src/games/quiet-north/cuts.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Body04 as B } from "../src/games/quiet-north/body.js";
import { NightShift as sim } from "../src/games/quiet-north/hotel.js";
import { QN } from "../src/games/quiet-north/world.js";
import { afterimage } from "../src/games/quiet-north/photograph.js";
test("Only the flashlight grip is hidden across aspect ratios, actions, reloads and continuous turns", () => {
  const s = new T.Scene(),
    c = new T.PerspectiveCamera(56, 16 / 9, 0.023, 350);
  const b = B.create(T, s, c);
  const v = (...p) => new T.Vector3(...p);
  const dir = v(-0.08, 1, 0.19).normalize();
  const w = Object.assign(new QN.World("en"), {
    time: 1,
    player: { x: 0, y: 0, yaw: 0 },
    top: true,
    hall: sim.create(),
  });
  c.up.set(0, 0, 1);
  c.position.set(0, 0, 1.42);
  c.lookAt(dir.clone().add(c.position));
  b.update(w);
  assert(b.hands.every((h) => h.z < c.position.z - 0.3));
  assert(b.mesh.layers.isEnabled(0) && b.mesh.layers.isEnabled(1));
  const zs = b.hands.map((h) => h.z);
  // Watching the kilonova leaves both hands at rest below the sightline.
  for (const t of [3.48, 9, 10.8, 13.9]) {
    w.collapse = t;
    b.update(w);
    assert(
      b.hands.every(
        (h, i) => Number.isFinite(h.z) && Math.abs(h.z - zs[i]) < 0.01,
      ),
    );
  }
  for (const g of "curtain point cable knock swim grab knee pickup door torch signal".split(
    " ",
  )) {
    Object.assign(w, {
      gesture: g,
      top: false,
      collapse: -1,
      target: v(0.07, 0.44, 1.04),
      torn: true,
      wet: true,
      torchOwned: true,
    });
    for (let i = 0; i < 12; i++) {
      w.time += 0.115;
      w.gestureT = i * 0.115;
      b.update(w);
      assert(
        b.mesh.material.uniforms.frames.value.every((m) =>
          m.elements.every(Number.isFinite),
        ),
        g,
      );
    }
  }
  // The case, left hand and magazine must stay well-defined during pickup,
  // ADS, recoil and an empty reload, including the reduced motion setting.
  for (const reduced of [false, true]) {
    const H = sim.create(),
      Z = QN.hallZ;
    Object.assign(w, { reduced, hall: H, light: true, top: false, wet: false });
    Object.assign(w.player, {
      x: QN.hallX + 1.301,
      y: 194.04,
      pitch: -0.16,
      yaw: 0,
    });
    c.position.set(w.player.x, w.player.y, Z + 1.58);
    c.lookAt(w.player.x, 195.04, Z + 1.42);
    const finite = (x) => x.toArray().every(Number.isFinite);
    for (let i = 0; i < 288; i++) {
      const t = i / 60;
      w.time += 1 / 60;
      w.gestureT = t;
      w.gesture = t < 1.18 ? "pickup" : "";
      Object.assign(H, {
        picked: true,
        started: w.time - t,
        raise: Math.max(0, Math.min(1, (t - 0.445) * 2.83)),
        ads: Math.min(1, Math.max(0, (t - 1.3) * 5)),
        flash: i === 120 ? 1 : 0,
        kick: i >= 120 && i < 136 ? (136 - i) / 16 : 0,
        mag: i < 120 ? 1 : i < 218 ? 0 : 7,
        reload: t >= 2.45 && t < 3.94 ? t - 2.45 : 0,
      });
      b.update(w);
      assert(finite(b.muzzle) && finite(b.beam) && b.hands.every(finite));
      assert(
        b.mesh.material.uniforms.frames.value.every((m) =>
          m.elements.every(Number.isFinite),
        ),
      );
      assert.equal(b.mesh.material.uniforms.heat.value > 0, i === 120);
      if (i === 120)
        assert(
          b.mesh.material.uniforms.ember.value.distanceTo(b.muzzle) < 1e-5,
        );
    }
    Object.assign(H, { lowReady: 0, ads: 0 });
    b.update(w);
    const rest = b.muzzle.clone();
    H.lowReady = 1;
    b.update(w);
    assert(finite(b.muzzle) && b.muzzle.z < rest.z - 0.065);
    H.ads = 1;
    b.update(w);
    const aimed = b.muzzle.clone();
    H.lowReady = 0;
    b.update(w);
    assert(b.muzzle.distanceTo(aimed) < 1e-6);
  }
  assert(b.mesh.geometry.getAttribute("position").array.every(Number.isFinite));
  const tracks = [[], []];
  for (const [i, p] of tracks.entries())
    B.stamp(
      {
        save() {},
        restore() {},
        scale() {},
        translate() {},
        beginPath() {},
        moveTo(...a) {
          p.push(a);
        },
        lineTo() {},
        closePath() {},
        fill() {},
      },
      !i,
    );
  assert.equal(tracks[0].length, tracks[1].length - 1);
  assert.equal(b.mesh.material.uniforms.frames.value.length, 46); // Includes the pistol and excludes the discarded hand flare.
  // The flashlight grip stays below the frame. Check the actual index range,
  // not just whether the animation assigned a zero weight to a joint.
  {
    const g = b.mesh.geometry,
      frame = b.mesh.material.uniforms.frames.value;
    const flashlight = frame.length - 5,
      sidearm = frame.length - 3;
    const activeJoints = () =>
      new Set(
        Array.from(
          g.index.array.subarray(
            g.drawRange.start,
            g.drawRange.start + g.drawRange.count,
          ),
          (i) => g.attributes.joint.getX(i),
        ),
      );
    const sight = (x, y, z, i) => v(x, y, z).applyMatrix4(frame[i]).project(c);
    const h = sim.create();
    Object.assign(w, {
      intro: 12,
      gesture: "",
      light: true,
      torchOwned: true,
      top: false,
      wet: false,
      reduced: false,
      hall: h,
      swim: 0,
    });
    Object.assign(w.player, {
      x: -1,
      y: 31,
      pitch: 0,
      yaw: 0,
      pace: 0,
      runBlend: 0,
      gait: 0,
    });
    c.position.set(-1, 31, 1.64);
    for (const ratio of [4 / 3, 16 / 10, 16 / 9, 21 / 9]) {
      c.aspect = ratio;
      c.fov =
        (2 * Math.atan(0.955 / Math.min(1.85, Math.max(1.31, ratio))) * 180) /
        Math.PI;
      c.updateProjectionMatrix();
      for (const ads of [0, 0.25, 0.5, 0.75, 1]) {
        Object.assign(h, {
          picked: true,
          raise: 1,
          mag: 7,
          ads,
          reload: 0,
          kick: 0,
        });
        w.time += 0.35;
        c.lookAt(-1, 32, 1.64);
        c.updateMatrixWorld();
        b.update(w);
        const tail = sight(0, -0.1, 0, flashlight);
        assert(tail.y < -1, JSON.stringify({ ratio, ads, tail }));
        const dot = sight(0, 0.121, 0.086, sidearm);
        if (ads === 1)
          assert(
            Math.abs(dot.x) < 0.001 && Math.abs(dot.y) < 0.011,
            JSON.stringify(dot),
          );
        assert(
          [...activeJoints()].some((j) => j < flashlight) &&
            g.drawRange.start > 0,
          "expected the pistol arm only",
        );
        assert(
          b.hands[1].distanceTo(
            v(0.022, -0.009, -0.004).applyMatrix4(frame[sidearm]),
          ) < 0.00001,
          "pistol hand lost contact",
        );
      }
    }
    let last,
      largest = 0;
    Object.assign(h, { raise: 0, ads: 0, picked: false });
    for (let i = 0; i < 360; i++) {
      const a = i * 0.021;
      w.time += 1 / 60;
      Object.assign(w.player, {
        pace: 1,
        gait: i * 0.125,
        runBlend: Math.min(1, i / 180),
      });
      c.lookAt(Math.sin(a) - 1, 31 + Math.cos(a), 1.64 + 0.32 * Math.sin(a));
      c.updateMatrixWorld();
      b.update(w);
      if (!i)
        assert(
          [...activeJoints()].every((j) => j >= flashlight),
          "unexpected hand holding the flashlight",
        );
      const tip = b.beam.clone().project(c);
      if (last) largest = Math.max(largest, tip.distanceTo(last));
      last = tip;
      assert(Math.abs(1 - b.beamDir.length()) < 0.00001);
    }
    assert(largest < 0.016, "turn discontinuity " + largest);
    const place = (x, y) => {
      w.time += 1 / 60;
      c.position.set(x, y, 1.54);
      c.lookAt(x + 1, y, 1.54);
      c.updateMatrixWorld();
      b.update(w);
      return sight(0, 0.121, 0, flashlight);
    };
    Object.assign(w.player, { pace: 0, runBlend: 0 });
    w.reduced = true;
    const far = place(0.3, 3.2),
      near = place(3.3, 3.2);
    assert(
      far.distanceTo(near) < 0.0001,
      "moving from open space to the bookshelf displaced the flashlight",
    );
    w.gesture = "brace";
    w.bridge = { snatch: 0 };
    w.target = v(1, 3, 1.3);
    w.gestureT = 3.7;
    b.update(w);
    assert(
      [...activeJoints()].some((j) => j < flashlight),
      "lost the independent bridge reach",
    );
  }
});

function arriveAtGate() {
  const w = new QN.World("en");
  Object.assign(w, {
    time: 420,
    intro: 8.6,
    directed: true,
    torchOwned: true,
    light: true,
  });
  Object.assign(w.hall, {
    kills: 3,
    raise: 1,
    picked: true,
    age: 80,
    started: 311,
    power: true,
    sealed: true,
  });
  for (const g of w.hall.guards) Object.assign(g, { hp: 0, death: 12 });
  Object.assign(w.player, { x: QN.hallX, y: 209.34, aim: 0, yaw: 0 });
  return w;
}

test("All three keys, the Photographer's return and the fall through the gate share one timeline", () => {
  for (const hz of [30, 60, 120])
    for (const reduced of [false, true]) {
      const w = arriveAtGate(),
        h = w.hall;
      w.reduced = reduced;
      if (reduced) h.mag = 0;
      const lines = [],
        heard = [];
      w.fx = (id, pos) => heard.push([id, w.reel?.t, pos]);
      w.play = (id) => lines.push(id);
      assert.equal(sim.action(w), "unlock");
      assert.ok(sim.ready(w));
      sim.use(w, "unlock");
      const r = w.reel;
      const witnessed = new Set();
      for (let i = 0; i < hz * 18 && w.reel; i++) {
        w.step(1 / hz);
        const t = r.t;
        if (t > 4.07 && t < 4.21) {
          assert.ok(h.returning.y + QN.hallY < w.player.y);
          assert.notEqual(h.returning, h.guards[0]);
          assert.equal(h.returning.i, 0);
          witnessed.add("behind");
        }
        if (t > 5.5 && t < 6.33) {
          assert.equal(h.raise, 1);
          assert.equal(r.theft.empty, reduced);
          assert.ok(!h.disarmed && h.gate === 1 && r.theft.grip === 1);
          witnessed.add("grip");
        }
        if (t > 6.56 && t < 6.895) {
          assert.equal(r.theft.open, 1);
          assert.ok(h.disarmed && h.picked && h.raise === 0);
          witnessed.add("pull");
        }
        if (t > 9.39 && t < 9.88) {
          assert.ok(w.player.y > 212.4 && Math.cos(w.player.yaw) < -0.95);
          // A short recoil lifts the fallen camera 7.4 cm off its resting mark.
          const height = r.view.eye.z - QN.ground(w.player.x, w.player.y);
          assert.ok(height >= 0.497 && height <= 0.573);
          if (t > 9.85) assert.ok(height < 0.499);
          assert.equal(h.gate, 1);
          assert.ok(!h.crushed);
          witnessed.add("fall");
        }
        if (t > 10.81 && t < 11.03) {
          assert.ok(h.crushed && h.gate < 0.02);
          witnessed.add("crush");
        }
        if (t >= 10.87) assert.equal(h.gate, 0);
        if (reduced && t >= 0) assert.equal(r.view.roll, 0);
      }
      assert.equal(w.reel, null);
      assert.equal(witnessed.size, 5);
      assert.equal(h.gate, 0);
      assert.ok(
        h.crushed && !h.departed && w.player.y > 212 && w.player.y < 212.4,
      );
      assert.ok(h.guards.every((g) => g.hp === 0 && g.death > 0));
      assert.equal(h.kills, 3);
      assert.deepEqual(lines, ["blindedAgain"]);
      const order = [
        "drawAgain",
        "shutter",
        "gateStop",
        "gripSteel",
        "wrench",
        "fling",
        "walnut",
        "clink",
        "lensRage",
        "shutter",
        "lensPain",
        "gateStop",
        "plateDrop",
        "lensDeath",
      ];
      assert.deepEqual(
        heard.map((e) => e[0]).filter((id) => order.includes(id)),
        order,
      );
      const table = sim.props.find((o) => o.kind === "console");
      for (const [name, , [x, y, z]] of heard.filter((e) =>
        ["walnut", "clink"].includes(e[0]),
      )) {
        assert.ok(x - QN.hallX > table.x0 && x - QN.hallX < table.x1, name);
        assert.ok(y - QN.hallY > table.y0 && y - QN.hallY < table.y1, name);
        assert.ok(y < 208 && Math.abs(z - QN.hallZ - table.z) < 0.04);
      }
      assert.equal(h.mag + h.spare, 0);
      Object.assign(h, { raise: 1, mag: 1, spare: 3 });
      assert.equal(sim.shoot(w), false);
      sim.reload(w);
      assert.equal(h.reload, 0);
      assert.equal(sim.ready(w), false);
      assert.equal(h.shots, 0);
    }
});

test("The last negative clears before the grille lands and respects Reduced flashes", () => {
  for (const hz of [30, 60, 120])
    for (const flashes of [false, true]) {
      const w = arriveAtGate();
      w.flashes = flashes;
      const voice = [];
      w.play = (id) => voice.push(id);
      sim.use(w, "unlock");
      let first = 0,
        end = 0,
        peak = 0,
        previous = 1;
      while (w.reel) {
        w.step(1 / hz);
        const t = w.reel?.t ?? 16;
        const light = afterimage(w);
        if (light > 0) {
          assert(
            !flashes &&
              w.hall.disarmed &&
              w.hall.guards[0].death &&
              w.hall.photo.memory,
          );
          if (!first) first = t;
          end = t;
          peak = Math.max(peak, light);
          assert(light <= previous);
          previous = light;
        }
        if (t >= 10.4) assert.equal(light, 0);
      }
      if (flashes) assert.equal(peak, 0);
      else {
        assert(Math.abs(first - 9.48) < 1 / hz);
        assert(Math.abs(end - 10.34) < 1 / hz);
        assert.equal(peak, 1);
      }
      assert.equal(w.hall.photo, null);
      assert.deepEqual(voice, [flashes ? "disarmed" : "blindedAgain"]);
    }
});

test("Skipping before or after the throw preserves the closed gate, the corpse and the trail", () => {
  for (const mark of [
    -1, 1.2, 5.99, 6.65, 7.4, 7.9, 9.5, 10.5, 11.72, 13.01, 15.1,
  ]) {
    const w = arriveAtGate(),
      lines = [];
    w.play = (id) => lines.push(id);
    sim.use(w, "unlock");
    while (w.reel.t < mark) w.step(1 / 60);
    BorealCut.skip(w);
    assert.equal(w.reel, null);
    const h = w.hall;
    assert.ok(h.picked && h.disarmed && h.unlocked && h.crushed && !w.gesture);
    assert.equal(h.gate, 0);
    assert.equal(h.returning.exitTime, BorealCut.seconds.unlock);
    const reaction = mark >= 12.662 ? "blindedAgain" : "disarmed";
    assert.deepEqual(lines, [reaction]);
    assert.equal(h.photo, null);
    assert.equal(sim.crossing(w.player, h, 0, 20.8), false);
    const back = new Set(["KeyS"]),
      forward = new Set(["KeyW"]);
    for (let i = 0; i < 96; i++) w.step(1 / 60, back);
    assert.equal(w.reel, null);
    assert.ok(w.player.y >= 211.5 && w.player.y < 212.16);
    assert.equal(h.raise, 0);
    assert.notEqual(sim.action(w), "unlock");
    for (let i = 0; i < 180 && !w.reel; i++) w.step(1 / 60, forward);
    assert.equal(w.reel?.id, "depart");
    BorealCut.skip(w);
    assert.ok(h.disarmed && w.player.y > 215 && !sim.ready(w));
    assert.ok(h.departed && h.crushed && h.gate === 0);
    assert.ok(w.marks.some((m) => m.relief && m.y > 213.3));
    for (let i = 0; i < 120; i++) w.step(1 / 60, forward);
    assert.equal(w.reel, null);
    assert.ok(w.player.y > 216.2);
    assert.deepEqual(
      lines.filter((l) => l === "disarmed" || l === "blindedAgain"),
      [reaction],
    );
  }
});
