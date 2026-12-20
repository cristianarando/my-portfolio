import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Body04 as B } from "../src/games/quiet-north/body.js";
import { NightShift as sim } from "../src/games/quiet-north/hotel.js";
import { QN } from "../src/games/quiet-north/world.js";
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
  w.collapse = 9;
  b.update(w);
  assert(b.hands.every((h, i) => Number.isFinite(h.z) && h.z > zs[i]));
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
