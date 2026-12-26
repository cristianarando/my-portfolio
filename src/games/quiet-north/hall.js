import { thresholdBlood } from "./threshold-blood.js";
import { QN } from "./world.js";
import { Body04 } from "./body.js";
import { borealLodge } from "./lodge.js";
import { borealRooms } from "./wings.js";
import { bellKeepers } from "./keepers.js";
import { NightShift } from "./hotel.js";
import { clamp as sat, lcg32, smooth as fade } from "./math.js";
import { disposeTree, uploadAndReleaseCanvas } from "./dispose.js";
import { createHallMaterial } from "./hall-shader.js";
import { hotelLights } from "./hall-lights.js";

// Hotel Boréal • central nave and clock. All dimensions are local metres.
// The static irradiance on the tiled nave is independent of the moving pool of light.
function transitHall(T, scene, U, cast) {
  const { sin, cos, PI, abs, min, max, hypot } = Math,
    tau = 2 * PI;
  const V = (...p) => new T.Vector3(...p);
  const root = new T.Scene();
  scene.add(root);
  root.position.set(QN.hallX, 190, QN.hallZ);
  const rand = lcg32(8481);
  const lamp = V(),
    dir = V(),
    flare = V();
  // Reuse the physical player's tread, including the missing left heel lug.
  // Only two stamps in a 256 x 128 atlas. The marks light with the carpet
  // and the torch. No per-step mesh, canvas upload or separate draw call.
  const printCanvas = document.createElement("canvas");
  printCanvas.width = 256;
  printCanvas.height = 128;
  const ctxPrint = printCanvas.getContext("2d");
  for (let foot = 0; foot < 2; foot++) {
    ctxPrint.save();
    ctxPrint.translate(64 + 128 * foot, 64);
    ctxPrint.scale(5.84, 9.55);
    Body04.stamp(ctxPrint, !foot);
    ctxPrint.restore();
  }
  const traceInk = new T.CanvasTexture(printCanvas);
  traceInk.flipY = false;
  traceInk.anisotropy = 4;
  const uniforms = {
    current: U.hotelPower,
    mains: { value: 0 },
    inCase: { value: 1 },
    bootInk: { value: traceInk },
    spillCount: { value: 0 },
    spills: { value: Array.from({ length: 12 }, () => new T.Vector4()) },
    otherWalk: { value: new T.Vector2(0, -1) },
    windowTime: { value: -1 },
    slate: U.slate,
    bark: U.bark,
    t: U.tm,
    lit: U.light04,
    bo: { value: lamp },
    bd: { value: dir },
    blackout: { value: V() },
    breaker: { value: V() },
    returnLamp: { value: new T.Vector4(0, 0, 0, 0) },
    lastPlate: { value: 0 },
    droppedGun: { value: new T.Vector4() },
    droppedHeight: { value: 0 },
    blockers: { value: [V(), V(), V()] },
    prints: { value: [V(), V(), V(), V()] },
    dread: { value: 0 },
    wickPos: { value: V() },
    wickPower: { value: 0 },
    spark: { value: flare },
    heat: { value: 0 },
    move: { value: 0 },
    fog: { value: 0 },
    surge: { value: 0 },
  };
  const mat = createHallMaterial(T, uniforms);
  const clothMat = mat.clone();
  clothMat.uniforms = uniforms;
  clothMat.side = T.DoubleSide;
  const stone = [0.24, 0.225, 0.195, 0],
    ash = [0.144, 0.165, 0.17, 0],
    dark = [0.048, 0.036, 0.027, 1],
    wood = [0.224, 0.102, 0.051, 1],
    iron = [0.041, 0.062, 0.074, 2],
    brass = [0.53, 0.28, 0.078, 2],
    frost = [0.73, 0.84, 0.9, 0],
    gold = [1, 0.44, 0.09, 4],
    glass = [0.067, 0.216, 0.33, 3],
    red = [0.51, 0.029, 0.012, 1],
    inlay = [0.97, 0.68, 0.27, 6],
    black = [0.014, 0.012, 0.009, 7],
    flat = [0.053, 0.032, 0.026, 5];
  let xyz = [],
    norm = [],
    ink = [],
    index = [],
    baked = [];
  function vertex(p, n, c, k) {
    xyz.push(...p);
    norm.push(...n);
    ink.push(c[0] * k, c[1] * k, c[2] * k, c[3]);
    const [x, y, z] = p;
    const indoor =
      fade((y + 0.1) * 2) * fade((22.1 - y) * 2) * fade((9.5 - z) * 0.83);
    const alcove = abs(sin((PI * y) / 4.4));
    const moon = 0.11 + 0.39 * max(0, 0.27 * n[0] - 0.54 * n[1] + 0.88 * n[2]);
    const blue =
      0.019 +
      0.17 * alcove ** 4 * (0.29 + abs(x) * 0.12) * (0.53 + 0.47 * n[2]) +
      0.18 * fade((z - 4) * 0.18);
    const beam =
      0.52 * (1 - fade(abs(x) * 0.42)) * (1 - fade(min(y, 22 - y) * 0.21));
    const warm =
      (0.064 +
        0.63 /
          (1 +
            ((abs(x) - 3.94) ** 2 +
              (z - 2.35) ** 2 +
              min(y % 4.4, 4.4 - (y % 4.4)) ** 2) *
              2.1)) *
      (0.55 + 0.45 * alcove);
    const b = (1 - indoor) * moon + indoor * (blue + beam);
    const ao =
      1 -
      0.69 *
        indoor *
        (1 - fade(abs(z) * 1.5)) *
        (0.92 * fade((abs(x) - 2.9) * 0.9));
    baked.push(
      ao * (0.29 * b + indoor * warm),
      ao * (0.55 * b + 0.38 * indoor * warm),
      ao * (0.88 * b + 0.13 * indoor * warm),
    );
  }
  function quad(c, a, b, d, e, k = 1) {
    const o = xyz.length / 3;
    let n = V(...b)
      .sub(V(...a))
      .cross(V(...d).sub(V(...a)))
      .normalize()
      .toArray();
    for (let p of [a, b, d, e]) vertex(p, n, c, k);
    index.push(o, o + 1, o + 2, o + 2, o + 3, o);
  }
  function box(c, x, y, z, w, h, d, a = 0, b = 0) {
    const p = [],
      k = 0.78 + rand() * 0.37;
    for (let i = 0; i < 8; i++) {
      let u = (i & 1 ? 0.5 : -0.5) * w,
        v = (i & 2 ? 0.5 : -0.5) * h,
        f = (i & 4 ? 0.5 : -0.5) * d;
      const xx = u * cos(b) + f * sin(b);
      p.push([
        x + xx * cos(a) - v * sin(a),
        y + xx * sin(a) + v * cos(a),
        z + f * cos(b) - u * sin(b),
      ]);
    }
    for (const [i, j, l, r] of [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [2, 6, 7, 3],
      [0, 4, 6, 2],
      [1, 3, 7, 5],
    ])
      quad(c, p[i], p[j], p[l], p[r], k);
  }
  function bar(c, a, b, r, end = r, sides = 7) {
    let line = V(...b)
        .sub(V(...a))
        .normalize(),
      u = V(0, 0, 1);
    if (abs(line.z) > 0.9) u.set(1, 0, 0);
    u.cross(line).normalize();
    const v = line.clone().cross(u);
    function s(i) {
      let q = (i * tau) / sides,
        d = u.clone().multiplyScalar(cos(q)).addScaledVector(v, sin(q));
      return [
        V(...a)
          .addScaledVector(d, r)
          .toArray(),
        V(...b)
          .addScaledVector(d, end)
          .toArray(),
      ];
    }
    let prev = s(0);
    for (let i = 1; i <= sides; i++) {
      let next = s(i);
      quad(c, prev[0], next[0], next[1], prev[1]);
      prev = next;
    }
  }
  function arc(c, x, y, z, r, w, side = false, full = false, n = 22) {
    const point = (a) => [
      x + (side ? 0 : r * cos(a)),
      y + (side ? r * cos(a) : 0),
      z + r * sin(a),
    ];
    let last = point(0);
    for (let i = 1; i <= n; i++) {
      let a = point((i * PI * (full ? 2 : 1)) / n);
      bar(c, last, a, w, w, 6);
      last = a;
    }
  }
  let clothXyz = [],
    clothNorm = [],
    clothInk = [],
    clothIndex = [],
    clothBaked = [];
  function makeBucket() {
    return { xyz: [], norm: [], ink: [], index: [], baked: [] };
  }
  function swap(next) {
    const prev = { xyz, norm, ink, index, baked };
    xyz = next.xyz;
    norm = next.norm;
    ink = next.ink;
    index = next.index;
    baked = next.baked;
    return prev;
  }
  function clothQuad(c, a, b, d, e, k = 1) {
    const prev = swap({
      xyz: clothXyz,
      norm: clothNorm,
      ink: clothInk,
      index: clothIndex,
      baked: clothBaked,
    });
    quad(c, a, b, d, e, k);
    swap(prev);
  }
  function flushCloth(name) {
    if (!clothIndex.length) return null;
    const prev = swap({
      xyz: clothXyz,
      norm: clothNorm,
      ink: clothInk,
      index: clothIndex,
      baked: clothBaked,
    });
    const m = batch(name, clothMat);
    clothXyz = [];
    clothNorm = [];
    clothInk = [];
    clothIndex = [];
    clothBaked = [];
    swap(prev);
    return m;
  }
  function batch(name, material = mat) {
    const g = new T.BufferGeometry();
    for (const [a, b, k] of [
      ["position", xyz, 3],
      ["normal", norm, 3],
      ["ink", ink, 4],
      ["irradiance", baked, 3],
    ])
      g.setAttribute(a, new T.Float32BufferAttribute(b, k));
    g.setIndex(index);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, material);
    m.renderOrder = -12;
    m.name = name;
    root.add(m);
    xyz = [];
    norm = [];
    ink = [];
    index = [];
    baked = [];
    return m;
  }
  function dial(y, z, r, moving) {
    bar(iron, [0, y + 0.18, z], [0, y, z], r, 0.0001, 64);
    for (const [s, w, c] of [
      [1, 0.069, brass],
      [0.91, 0.018, brass],
      [0.66, 0.015, brass],
      [0.59, 0.007, brass],
    ])
      arc(c, 0, y - 0.018, z, r * s, w, false, true, 56);
    for (let i = 0; i < 60; i++) {
      const a = (tau * i) / 60,
        main = i % 5 === 0;
      box(
        main ? inlay : brass,
        r * 0.82 * sin(a),
        y - 0.04,
        z + r * 0.82 * cos(a),
        main ? 0.047 : 0.011,
        0.03,
        (main ? 0.152 : 0.052) * r,
        0,
        a,
      );
      if (main)
        box(
          brass,
          r * 0.56 * sin(a),
          y - 0.042,
          z + r * 0.56 * cos(a),
          0.054,
          0.04,
          0.054,
          0,
          PI * 0.25,
        );
    }
    if (!moving) {
      box(inlay, 0, y - 0.072, z + r * 0.39, 0.04, 0.04, r * 0.79);
      box(
        inlay,
        r * 0.188,
        y - 0.073,
        z + r * 0.254,
        0.06,
        0.04,
        r * 0.65,
        0,
        0.63,
      );
    }
  }
  // Masonry common to the old inn and its later wings.
  for (let side of [-1, 1]) {
    const y = side < 0 ? 0 : 22;
    for (const s of [-1, 1]) {
      box(ash, s * 7.1, y + 0.28 * side, 4.58, 11.1, 0.78, 9.32);
      box(stone, s * 7, y + 0.72 * side, 0.6, 11, 0.12, 1.3);
      for (let j = 0; j < 4; j++) {
        const x = s * (2.86 + j * 2.61);
        for (let tier = 0; tier < 2; tier++) {
          const z = 2.45 + 3.89 * tier;
          box(iron, x, y + 0.712 * side, z, 1.58, 0.13, 2.62);
          box(
            j === 1 && tier && side < 0 && s === 1
              ? [0.59, 0.25, 0.054, 3]
              : glass,
            x,
            y + 0.789 * side,
            z,
            1.26,
            0.024,
            2.26,
          );
          for (let dx of [-0.71, 0, 0.71])
            box(
              dx ? stone : iron,
              x + dx,
              y + 0.85 * side,
              z,
              dx ? 0.13 : 0.058,
              0.17,
              2.66,
            );
          for (let dz of [-1.37, -0.47, 0.48, 1.37])
            box(
              abs(dz) > 1 ? stone : iron,
              x,
              y + 0.877 * side,
              z + dz,
              1.78,
              0.26,
              abs(dz) > 1 ? 0.14 : 0.059,
            );
          box(frost, x, y + 0.9 * side, z - 1.22, 1.92, 0.41, 0.086);
          arc(
            stone,
            x,
            y + 0.842 * side,
            z + 1.06,
            0.76,
            0.081,
            false,
            false,
            10,
          );
        }
        box(stone, x + 1.18 * s, y + 0.73 * side, 4.48, 0.36, 0.32, 9.16);
      }
      for (let z of [4.31, 8.55, 8.74, 9.11]) {
        box(stone, s * 7.1, y + 0.68 * side, z, 11.2, 0.8, 0.16);
        box(frost, s * 7.1, y + 0.687 * side, z + 0.134, 11.38, 0.86, 0.138);
      }
      box(stone, 1.73 * s, y + side * 0.59, 2.24, 0.44, 1.28, 4.48);
      for (let h of [0.22, 0.61, 3.92, 4.15])
        box(ash, s * 1.73, y + side * 0.64, h, 0.69, 1.46, 0.16);
      box(gold, 2.02 * s, y + side * 1.21, 2.16, 0.15, 0.14, 0.39);
    }
    box(stone, 0, y, 6.26, 3.26, 0.94, 3.16);
    arc(stone, 0, y + 0.71 * side, 3.33, 1.69, 0.295);
    arc(brass, 0, y + 0.982 * side, 3.33, 1.5, 0.05);
    for (let i = -13; i <= 13; i++) {
      let dx = i * 0.123,
        h = 4.94 - (3.28 + Math.sqrt(max(0, 2.17 - dx * dx)));
      box(ash, dx, y, 4.94 - h / 2, 0.13, 0.99, h);
    }
  }
  box(ash, 0, 0, 7.43, 4.25, 2.1, 4.58);
  for (let z of [5.56, 9.66]) box(stone, 0, 0, z, 4.86, 2.6, 0.22);
  dial(-1.264, 7.61, 1.65, false);
  borealLodge({
    box,
    bar,
    quad,
    wood,
    iron,
    dark,
    ash,
    stone,
    frost,
    glass,
    black,
  });
  for (const s of [-1, 1]) {
    box(ash, 12.33 * s, 11, 6.59, 0.53, 22, 4.89);
    box(frost, 6.32 * s, 11, 10.54, 13.48, 22.5, 0.33, 0, 0.236 * s);
    box(iron, 6.32 * s, 11, 10.28, 13.48, 22.5, 0.36, 0, 0.236 * s);
  }
  // Radial stone courses above the two arched entrances.
  for (let i = 0; i < 19; i++) {
    const a = ((i + 0.5) * PI) / 19;
    box(
      ash,
      1.75 * cos(a),
      -1.025,
      3.33 + 1.75 * sin(a),
      0.51,
      0.141,
      0.277,
      0,
      -a,
    );
  }
  const outer = batch("Transit • porticos", clothMat);
  outer.userData.noShadow = true;
  outer.layers.enable(2);
  // Once outside, stop submitting the entire lobby through a bounding
  // sphere that reaches well beyond the walls. Leave the ice reflection
  // and the camera inside the hotel independent of this visibility test.
  outer.geometry.computeBoundingBox();
  const lodgeBounds = outer.geometry.boundingBox
    .clone()
    .translate(root.position)
    .expandByScalar(1.5);
  // A single indexed batch for the ground, threshold, stone dust and carpet.
  box(black, 0, 11, 0.001, 8.25, 22, 0.002);
  for (let j = 0; j < 33; j++)
    for (let i = -6; i < 6; i++) {
      let x = (i + 0.5) * 0.669,
        y = (j + 0.5) * 0.667;
      const c = (i + j) % 2 ? flat : [0.145, 0.131, 0.116, 5];
      quad(
        c,
        [x - 0.332, y - 0.332, 0.004],
        [x + 0.332, y - 0.332, 0.004],
        [x + 0.332, y + 0.332, 0.004],
        [x - 0.332, y + 0.332, 0.004],
        0.72 + 0.48 * rand(),
      );
    }
  box([0.17, 0.016, 0.013, 1], 0, 11, 0.014, 1.6, 20, 0.014);
  for (let s of [-1, 1]) {
    for (let k of [0.66, 0.704, 0.78])
      box([0.37, 0.205, 0.072, 1], k * s, 11, 0.022, 0.019, 20, 0.004);
    for (let j = 0; j < 53; j++)
      box(
        [0.255, 0.115, 0.047, 1],
        s * 0.59,
        1.22 + 0.376 * j,
        0.023,
        0.071,
        0.073,
        0.007,
        PI * 0.25,
      );
    for (let i = 0; i < 155; i++) {
      const x = s * (rand() ** 0.43 * 3.87),
        y = rand() * 22,
        r = rand() ** 2 * 0.086 + 0.007;
      box(
        i % 3 ? ash : stone,
        x,
        y,
        0.018,
        r * 1.9,
        r * 0.79,
        0.026 + r * 0.19,
        rand() * 6,
        rand() * 0.21,
      );
    }
    for (let i = 0; i < 18; i++) {
      let x = s * (rand() * 1.32 + 2.49),
        y = rand() * 22;
      box(
        wood,
        x,
        y,
        0.037 + 0.034 * rand(),
        0.13,
        0.51 + rand(),
        0.048,
        rand() * 2,
      );
    }
  }
  const floor = batch("Transit • wet stone");
  floor.userData.noShadow = true;
  // The winter garden. Arched lights, timber soffits, brass rails and ribs.
  for (let s of [-1, 1]) {
    for (const [a, b] of [
      [-0.035, 14.16],
      [16.64, 22.035],
    ])
      box(ash, s * 4.29, (a + b) / 2, 6.05, 0.39, b - a, 6.02);
    box(ash, s * 4.29, 15.4, 8.12, 0.39, 2.48, 1.96);
    box(ash, s * 4.29, 15.4, 3.56, 0.39, 2.48, 1.14);
    for (const [lo, hi] of [
      [0, 5.32],
      [7.88, 14.12],
      [16.68, 22],
    ]) {
      const len = hi - lo,
        mid = (hi + lo) * 0.5;
      box(ash, s * 4.29, mid, 1.5, 0.39, len, 3.08);
      box(wood, s * 4.01, mid, 0.68, 0.16, len, 1.39);
      for (let z of [0.21, 1.31, 1.43])
        box(z === 1.31 ? brass : dark, s * 3.987, mid, z, 0.245, len, 0.087);
    }
    for (let z of [4.12, 4.27, 8.87])
      box(dark, s * 3.987, 11, z, 0.245, 22, 0.087);
    for (let j = 0; j < 5; j++) {
      let y = j * 4.4 + 2.2;
      if (j === 3) continue;
      for (let tier = j % 2; tier < 2; tier++) {
        const z = tier ? 6.66 : 2.71;
        box(iron, 4.03 * s, y, z, 0.116, 2.84, 2.46);
        for (let q = -2; q <= 2; q++) {
          let h = (tier ? 2.79 : 2.14) + 0.23 * cos(q * 1.3),
            offset = 0.54 * q;
          box(
            rand() > 0.16 ? glass : iron,
            3.953 * s,
            y + offset,
            z + h * 0.5 - 1.12,
            0.056,
            0.509,
            h,
          );
        }
        for (let k = 0; k < 4; k++)
          box(iron, 3.89 * s, y, z - 0.73 + k * 0.713, 0.089, 2.85, 0.048);
        arc(stone, 3.91 * s, y, z + 0.57, 1.35, 0.094, true, false, 18);
        for (let side of [-1, 1])
          box(stone, 3.914 * s, y + 1.38 * side, z - 0.35, 0.25, 0.13, 2.12);
      }
      box(dark, s * 3.48, y, 4.12, 1.27, 4.4, 0.27);
      box(brass, s * 2.87, y, 5.32, 0.096, 4.42, 0.08);
      box(iron, s * 2.87, y, 4.41, 0.087, 4.41, 0.071);
      for (let i = 0; i < 18; i++)
        box(iron, s * 2.87, y - 2.09 + 0.246 * i, 4.82, 0.033, 0.03, 0.94);
      if (j % 2 === 0)
        for (let i = 0; i < 7; i++) {
          let a = y - 1.86 + i * 0.62;
          for (let z of [0.21, 1.16])
            box(wood, s * 3.867, a, z, 0.08, 0.571, 0.06);
          box(dark, s * 3.867, a - 0.27, 0.68, 0.094, 0.044, 1);
        }
    }
    for (let j = 0; j <= 5; j++) {
      let y = j * 4.4;
      bar(stone, [3.79 * s, y, 0], [3.79 * s, y, 4.1], 0.272, 0.2, 14);
      for (let z of [0.21, 0.58, 3.73, 3.91])
        box(dark, s * 3.746, y, z, 0.58, 0.61, 0.139);
      bar(iron, [2.92 * s, y, 4.14], [2.92 * s, y, 6.07], 0.154, 0.126, 12);
      bar(brass, [3.73 * s, y, 2.03], [3.39 * s, y, 2.36], 0.032);
      box(gold, 3.39 * s, y, 2.47, 0.124, 0.124, 0.343);
      for (let z of [2.29, 2.65])
        box(brass, 3.39 * s, y, z, 0.232, 0.24, 0.061);
      if (s < 0) {
        arc(wood, 0, y, 5.91, 2.93, 0.151);
        arc(brass, 0, y - 0.156, 5.91, 2.84, 0.029);
        box(dark, 0, y, 8.96, 8.18, 0.28, 0.18);
      }
    }
  }
  box(ash, 0, 11, 9.16, 8.3, 22, 0.32);
  // Walnut console below the last sconce. Its top is the landing plane
  // for the pistol and its footprint is part of the hotel collision map.
  box(wood, -2.84, 17.51, 0.819, 1.34, 0.68, 0.082);
  box(brass, -2.84, 17.51, 0.806, 1.344, 0.685, 0.012);
  box(dark, -2.84, 17.51, 0.697, 1.241, 0.578, 0.171);
  for (const i of [-1, 1]) {
    const x = -2.84 + 0.304 * i;
    box(wood, x, 17.807, 0.697, 0.582, 0.024, 0.129);
    bar(brass, [x, 17.82, 0.697], [x, 17.873, 0.697], 0.021, 0.029);
    for (const j of [-1, 1]) {
      const leg = -2.84 + i * 0.573,
        y = 17.51 + 0.238 * j;
      bar(wood, [leg, y, 0.018], [leg, y, 0.66], 0.034, 0.057, 10);
      for (const z of [0.053, 0.492, 0.582])
        bar(brass, [leg, y, z], [leg, y, z + 0.026], z < 0.1 ? 0.042 : 0.059);
    }
  }
  batch("Transit • lobby and balconies");
  const pendants = [];
  for (let y of [2.2, 6.6, 11, 15.4, 19.8]) {
    const z = y === 15.4 ? 7.76 : 5.51 + 0.44 * rand();
    bar(iron, [0, y, 9], [0, y, z], 0.021);
    for (let i = 0; i < 10; i++) {
      const pt = (k) => [
        0.86 * cos((k * tau) / 10),
        y + 0.86 * sin((k * tau) / 10),
        z,
      ];
      let a = pt(i);
      bar(brass, a, pt(i + 1), 0.04);
      if (i % 2 === 0) bar(iron, a, [0, y, z + 1.37], 0.014);
      bar(brass, a, [a[0], a[1], z + 0.26], 0.041, 0.054);
      if (i % 3 && y !== 15.4)
        bar(gold, [a[0], a[1], z + 0.217], [a[0], a[1], z + 0.38], 0.031, 0.01);
    }
    const ring = batch("Suspended chandelier");
    ring.geometry.translate(0, -y, -9);
    ring.position.set(0, y, 9);
    pendants.push(ring);
  }
  for (let s of [-1, 1]) {
    box(iron, s * 2.8, 20.79, 2.52, 2.7, 0.54, 5.1);
    box(stone, 2.08 * s, 20.41, 2.9, 0.44, 0.64, 5.91);
    for (let z of [1, 3.85, 5.48])
      box(brass, s * 2.08, 20.37, z, 0.55, 0.78, 0.15);
  }
  box(ash, 0, 20.92, 6.07, 8.11, 0.56, 5.97);
  dial(20.43, 4.82, 1.35, true);
  // Broken transoms. A faded split banner hangs from the mezzanine.
  for (let [s, y] of [
    [-1, 2.2],
    [1, 11],
    [-1, 11],
    [1, 19.8],
  ]) {
    for (let k = 0; k < 3; k++) {
      const height = 1.91 + k * 0.48;
      bar(
        wood,
        [s * 3.84, y - 1.4, height],
        [s * 3.87, y + 1.47, height + 0.73 * rand() - 0.43],
        0.095,
        0.068,
        4,
      );
    }
    bar(iron, [s * 2.88, y - 0.81, 4.16], [s * 2.88, y + 0.81, 4.16], 0.033);
    let pt = (i, t) => [
      s * (2.86 - 0.09 * cos(i * 0.77) - 0.21 * t * t),
      y - 0.68 + (1.36 * i) / 28,
      4.15 -
        (1.58 +
          0.29 * cos(0.3 * i) +
          0.78 * sin(0.04 * i) +
          0.19 * sin(i * 13)) *
          t,
    ];
    for (let i = 0; i < 28; i++) {
      if (i === 8 || i === 24) continue;
      for (let j = 0; j < 6; j++)
        clothQuad(
          i === 1 || i === 26 ? brass : [0.173, 0.026, 0.015, 1],
          pt(i, j / 6),
          pt(i + 1, j / 6),
          pt(i + 1, (j + 1) / 6),
          pt(i, (j + 1) / 6),
        );
    }
  }
  flushCloth("Transit • nave banners");
  for (let y of [4.4, 13.2, 17.6]) {
    let pt = (t) => [
      5.8 * t - 2.9,
      y + 0.43 * t,
      5.24 - (y === 4.4 ? 0.41 : 1.62) * sin(t * PI),
    ];
    for (let i = 0; i < 24; i++) bar(iron, pt(i / 24), pt((i + 1) / 24), 0.016);
  }
  // Inlaid hour numbers. The thirteenth is hidden beneath the minute hand.
  for (let i = 0; i < 12; i++) {
    let a = (i * PI) / 6,
      sign = [
        "XII",
        "I",
        "II",
        "III",
        "IV",
        "V",
        "VI",
        "VII",
        "VIII",
        "IX",
        "X",
        "XI",
      ][i];
    let line = (x, b, u, c) => {
      const pt = (d, e) => [
        (0.997 + e) * sin(a) + d * cos(a),
        20.376,
        4.82 + (0.997 + e) * cos(a) - d * sin(a),
      ];
      bar(brass, pt(x, b), pt(u, c), 0.011);
    };
    for (let k = 0; k < sign.length; k++) {
      const off = (k - (sign.length - 1) * 0.5) * 0.078,
        ch = sign[k];
      if (ch === "I") line(off, -0.068, off, 0.068);
      else {
        line(off - 0.035, 0.069, off + (ch === "X" ? 0.035 : 0), -0.069);
        line(off + 0.035, 0.069, off - (ch === "X" ? 0.035 : 0), -0.069);
      }
    }
  }
  const interior = batch("Transit • iron gallery");
  for (let i = -7; i <= 7; i++) {
    const x = i * 0.19;
    box(iron, x, 0, 1.62, 0.051, 0.12, 3.24);
    box(brass, x, -0.062, 1.75, 0.081, 0.085, 0.081, 0, PI * 0.25);
  }
  for (let z of [0.18, 1.75, 2.91]) box(iron, 0, 0, z, 3.15, 0.13, 0.094);
  // Triple mortise lock. The three numbered brass tags come from the
  // guests' coats. The bits travel with the hand, then remain in the gate.
  const patina = [0.28, 0.147, 0.059, 2],
    polish = [0.74, 0.472, 0.16, 2],
    ebony = [0.026, 0.016, 0.013, 1];
  box(iron, 0, -0.061, 1.439, 0.878, 0.09, 0.44);
  box(patina, 0, -0.116, 1.439, 0.852, 0.032, 0.405);
  box(ebony, 0, -0.138, 1.439, 0.828, 0.022, 0.389);
  for (const s of [-1, 1]) {
    box(brass, 0, -0.149, 1.439 + 0.188 * s, 0.832, 0.011, 0.007);
    box(brass, s * 0.403, -0.149, 1.439, 0.008, 0.011, 0.381);
    for (let i = 0; i < 8; i++) {
      const x = -0.351 + 0.1 * i,
        z = 1.439 + 0.171 * s;
      bar(brass, [x, -0.158, z], [x, -0.151, z], 0.004, 0.007, 8);
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.245;
    box(patina, x, -0.151, 1.439, 0.177, 0.018, 0.298);
    box(iron, x, -0.164, 1.439, 0.167, 0.014, 0.283);
    box(brass, x, -0.172, 1.528, 0.131, 0.008, 0.072);
    box(ebony, x, -0.18, 1.528, 0.124, 0.01, 0.066);
    for (let j = 0; j <= i; j++) {
      const u = x + (j - i * 0.5) * 0.023;
      box(polish, u, -0.187, 1.528, 0.006, 0.005, 0.043);
      for (let s of [-1, 1])
        box(polish, u, -0.187, 1.528 + 0.022 * s, 0.015, 0.005, 0.003);
    }
    for (let s of [-1, 1])
      for (let j of [-1, 1])
        box(
          brass,
          x + s * 0.064,
          -0.175,
          1.439 + j * 0.121,
          0.011,
          0.009,
          0.011,
          0,
          0.7854,
        );
    for (const [r, d, c] of [
      [0.069, 0.004, patina],
      [0.045, 0.006, brass],
      [0.036, 0.003, polish],
      [0.022, 0.002, brass],
    ])
      arc(c, x, -0.181, 1.39, r, d, false, true, 28);
    box(black, x, -0.18, 1.39, 0.012, 0.019, 0.047);
    box(black, x, -0.18, 1.403, 0.021, 0.019, 0.017, 0, 0.7854);
  }
  const grille = batch("Transit • portcullis");
  grille.position.y = 20.61;
  const spray = thresholdBlood(
    T,
    root,
    uniforms.lastPlate,
    uniforms.returnLamp,
  );
  const tumblers = Array.from({ length: 3 }, (_, i) => {
    bar(patina, [0, 0, 0], [0, 0.127, 0], 0.008, 0.007, 12);
    for (const y of [0.084, 0.094, 0.129])
      bar(polish, [0, y, 0], [0, y + 0.011, 0], 0.012, 0.012, 12);
    arc(polish, 0, 0, 0, 0.038, 0.006, false, true, 27);
    arc(patina, 0, 0, 0, 0.029, 0.004, false, true, 21);
    for (const s of [-1, 1])
      arc(brass, 0.026 * s, 0, 0, 0.019, 0.0035, false, true, 14);
    box(patina, 0, -0.004, 0, 0.038, 0.01, 0.041, 0, 0.785398);
    for (let k = 0; k <= i; k++)
      box(polish, (k - i * 0.5) * 0.009, -0.011, 0, 0.004, 0.003, 0.019);
    const key = batch("Boreal • " + "I".repeat(i + 1) + " • bit");
    grille.add(key);
    key.position.set((i - 1) * 0.245, -0.28, 1.39);
    return key;
  });
  box(inlay, 0, 0, 0.48, 0.046, 0.065, 1.13);
  box(brass, 0, 0, 0.29, 0.098, 0.058, 0.55);
  const minute = batch("Transit • minute");
  minute.position.set(0, 20.33, 4.82);
  box(inlay, 0, 0, 0.34, 0.086, 0.054, 0.749);
  const hour = batch("Transit • hour");
  hour.position.set(0, 20.29, 4.82);
  const pixels = new Uint8Array(64 * 64);
  for (let i = 0; i < pixels.length; i++)
    pixels[i] =
      255 *
      Math.exp(
        -((((i % 64) - 31.5) ** 2 + (Math.floor(i / 64) - 31.5) ** 2) / 138),
      );
  const halo = new T.DataTexture(
    Uint8Array.from({ length: 64 * 64 * 4 }, (_, i) =>
      i % 4 === 3 ? pixels[i >> 2] : 255,
    ),
    64,
    64,
  );
  halo.needsUpdate = true;
  halo.magFilter = halo.minFilter = T.LinearFilter;
  const glows = [];
  function glow(x, y, z, color, r, alpha) {
    const g = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: alpha,
      }),
    );
    root.add(g);
    g.position.set(x, y, z);
    g.scale.setScalar(r);
    g.userData.alpha = alpha;
    glows.push(g);
    return g;
  }
  const hint = glow(1.34, 4.52, 1.14, 0xffd296, 0.72, 0.54);
  for (const side of [-1, 1]) {
    glow(side * 3.82, -10.04, 1.82, 0xffad55, 3.9, 0.56);
  }
  const optic = glow(0, 20.22, 4.82, 0xffb25a, 4.77, 0.23);
  const ctx = {
    T,
    V,
    root,
    mat,
    clothMat,
    uniforms,
    box,
    bar,
    quad,
    clothQuad,
    flushCloth,
    batch,
    makeBucket,
    swap,
    arc,
    glow,
    rand,
    wood,
    dark,
    iron,
    brass,
    glass,
    ash,
    stone,
    inlay,
    gold,
    frost,
    red,
    flat,
    black,
    halo,
  };
  const wings = borealRooms(ctx);
  // The fanlight stays still. A physical bolt withdraws into the right
  // leaf before the double doors swing. One batch per moving rigid part.
  const leaves = [],
    railY = 0.16,
    half = 1.318;
  const oak = [0.176, 0.068, 0.031, 1],
    bead = [0.394, 0.192, 0.063, 2],
    pane = [0.123, 0.077, 0.031, 3];
  box(wood, 0, railY, 3.289, 2.77, 0.187, 0.17);
  for (let k = 0; k <= 14; k++) {
    const a = (PI * k) / 14;
    bar(
      k % 2 ? bead : iron,
      [0.258 * cos(a), railY, 3.31 + 0.258 * sin(a)],
      [1.45 * cos(a), railY, 3.31 + 1.45 * sin(a)],
      k % 2 ? 0.014 : 0.026,
    );
  }
  for (let r of [0.28, 0.62, 1.19, 1.425])
    arc(bead, 0, railY, 3.31, r, 0.018, false, false, 32);
  for (const s of [-1, 1]) {
    box(dark, s * 1.416, railY, 1.666, 0.214, 0.176, 3.39);
    box(bead, s * 1.347, railY - 0.105, 1.66, 0.03, 0.048, 3.36);
  }
  const transom = batch("1908 • fanlight");
  for (const s of [-1, 1]) {
    const u = s * 0.655;
    const plank = (material, x, y, z, a, b, c, angle = 0) =>
      box(material, x, railY + y, z, a, b, c, 0, angle);
    for (const x of [s * 0.08, s * 1.227])
      plank(oak, x, 0, 1.614, 0.15, 0.129, 3.22);
    for (const z of [0.124, 0.955, 3.111])
      plank(oak, u, 0, z, 1.18, 0.13, 0.205);
    plank(dark, u, 0, 0.535, 1.035, 0.07, 0.658);
    plank(oak, u, 0, 0.534, 0.881, 0.095, 0.462);
    plank(pane, u, 0, 2.036, 1.033, 0.045, 1.995);
    for (const x of [s * 0.148, s * 1.159])
      plank(bead, x, 0, 1.665, 0.022, 0.14, 3.11);
    for (const j of [-1, 1]) {
      const z = j * 0.068;
      for (const h of [0.288, 0.785, 1.081, 2.977])
        plank(bead, u, z, h, 1.025, 0.02, 0.022);
      for (const k of [-1, 0, 1]) {
        plank(iron, u + 0.245 * k, z, 2.036, 0.021, 0.024, 1.881);
        for (const b of [1.353, 2.605]) {
          for (let r = 0; r < 4; r++) {
            const a = PI * 0.5 * r;
            const at = (t) => [
              u + 0.244 * k + 0.113 * cos(t),
              railY + z * 1.07,
              b + 0.239 * sin(t),
            ];
            bar(bead, at(a), at(a + PI / 2), 0.009, 0.009, 5);
          }
        }
      }
      for (const b of [1.59, 2.366]) plank(iron, u, z, b, 1.011, 0.03, 0.024);
      // Worn lock plate, escutcheon and the bent tubular pull.
      plank(iron, s * 0.082, j * 0.078, 1.31, 0.122, 0.028, 0.619);
      plank(bead, s * 0.082, j * 0.097, 1.31, 0.087, 0.018, 0.525);
      for (const h of [1.143, 1.482]) {
        bar(
          brass,
          [s * 0.082, railY + j * 0.09, h],
          [s * 0.082, railY + j * 0.173, h],
          0.039,
          0.021,
          16,
        );
        bar(
          iron,
          [s * 0.082, railY + j * 0.173, h - 0.019],
          [s * 0.082, railY + j * 0.173, h + 0.019],
          0.024,
          0.024,
          16,
        );
      }
      bar(
        brass,
        [s * 0.082, railY + j * 0.173, 1.135],
        [s * 0.082, railY + j * 0.173, 1.49],
        0.018,
        0.018,
        16,
      );
      for (const h of [1.19, 1.213, 1.413, 1.437])
        bar(
          bead,
          [s * 0.082, railY + j * 0.173, h],
          [s * 0.082, railY + j * 0.173, h + 0.012],
          0.021,
          0.021,
          14,
        );
      plank(iron, u, z, 0.545, 0.154, 0.032, 0.154, PI * 0.25);
      plank(bead, u, z * 1.2, 0.545, 0.103, 0.024, 0.103, PI * 0.25);
    }
    plank(iron, s * 0.15, -0.089, 0.951, 0.27, 0.069, 0.087);
    for (const h of [0.332, 1.644, 2.926])
      bar(
        bead,
        [s * half, railY, h - 0.093],
        [s * half, railY, h + 0.093],
        0.047,
        0.047,
        12,
      );
    const leaf = batch("1908 • leaf " + s);
    leaf.geometry.translate(-s * half, -railY, 0);
    leaf.position.set(s * half, railY, 0);
    leaves.push(leaf);
  }
  bar(
    brass,
    [-0.216, railY - 0.122, 0.953],
    [0.225, railY - 0.122, 0.953],
    0.025,
    0.025,
    18,
  );
  bar(
    brass,
    [0.042, railY - 0.124, 0.953],
    [0.042, railY - 0.206, 0.953],
    0.018,
    0.023,
    16,
  );
  const doorBolt = batch("1908 • slide");
  doorBolt.geometry.translate(-half, -railY, 0);
  leaves[1].add(doorBolt);
  const lampShadows = hotelLights(T, root, uniforms, mat, clothMat);
  const portals = {
    westDoor: new T.Box3(
      V(QN.hallX - 4.6, 195.2, QN.hallZ),
      V(QN.hallX - 3.5, 198.0, QN.hallZ + 3.2),
    ),
    eastDoor: new T.Box3(
      V(QN.hallX + 3.5, 195.2, QN.hallZ),
      V(QN.hallX + 4.6, 198.0, QN.hallZ + 3.2),
    ),
    westStair: new T.Box3(
      V(QN.hallX - 4.8, 204.0, QN.hallZ + 4.0),
      V(QN.hallX - 3.5, 206.8, QN.hallZ + 7.4),
    ),
    eastStair: new T.Box3(
      V(QN.hallX + 3.5, 204.0, QN.hallZ + 4.0),
      V(QN.hallX + 4.8, 206.8, QN.hallZ + 7.4),
    ),
  };
  let disposed = false;
  // Cast uniforms share the completed torch projection, including its depth map.
  let shift = bellKeepers(ctx, cast);
  const motes = new T.BufferGeometry();
  motes.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 2430 }, () => [
        (rand() - 0.5) * 35.2,
        rand() * 21.8,
        0.2 + rand() * 3.91,
      ]).flat(),
      3,
    ),
  );
  const dust = new T.Points(
    motes,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float t,lit,heat;uniform vec3 bo,bd;varying vec3 shade;
 void main(){
 vec3 p=position+vec3(.14*sin(position.y+t*.4),.2*cos(position.z+t*.23),.2*sin(position.x+t*.5));
 vec3 w=(modelMatrix*vec4(p,1.)).xyz;
 float a=dot(normalize(w-bo),bd);
 shade=vec3(.5,.68,.75)*(.031+lit*smoothstep(.92,.994,a))+vec3(.49,.107,.025)*heat;
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 gl_PointSize=clamp(15./gl_Position.w,1.,5.);
 }`,
      fragmentShader: `varying vec3 shade;void main(){gl_FragColor=vec4(shade,.56*(1.-smoothstep(.08,.49,distance(gl_PointCoord,vec2(.5)))));}`,
    }),
  );
  root.add(dust);
  function release() {
    if (disposed) return;
    disposed = true;
    disposeTree(root, {
      scene,
      extraMaterials: [mat, clothMat],
      extraTextures: [traceInk],
    });
    wings.dispose();
    shift?.dispose();
    shift = null;
    cast.data.length = 0;
    cast.skins.length = 0;
    lampShadows.dispose();
    halo.dispose();
  }
  return {
    uploadSkins(renderer) {
      if (disposed) return;
      uploadAndReleaseCanvas(renderer, [[traceInk, printCanvas]]);
      wings.releaseAtlas(renderer);
      for (const map of cast.skins) renderer.initTexture(map);
    },
    release,
    update(w, camera, body, renderer, frustum) {
      if (disposed) return;
      const p = w.player,
        y = p.y,
        h = w.hall,
        t = w.time;
      root.visible =
        y > 79 &&
        y < 299 &&
        (!h.crushed ||
          !frustum ||
          y < 214 ||
          frustum.intersectsBox(lodgeBounds));
      if (!root.visible) return;
      root.position.z = QN.hallZ;
      uniforms.windowTime.value = h.windowAt == null ? -1 : w.time - h.windowAt;
      uniforms.mains.value = h.breaker || 0;
      const south =
        h.leaves ??
        (h.age || h.picked ? 1 : w.directed ? 0 : fade((y - 185.94) / 3.47));
      transom.visible = y < 226;
      for (let i = 0; i < 2; i++) {
        leaves[i].visible = y < 226;
        leaves[i].rotation.z =
          (i === 0 ? 1 : -1) *
          (i === 0 ? 1.494 : 1.452) *
          fade(south * (i === 0 ? 1.13 : 1));
      }
      doorBolt.position.x = (h.bolt ?? south) * 0.313;
      const near = y >= 173 && y < 238;
      const inHotel = y > 190 && y < 212;
      const localX = p.x - QN.hallX,
        localY = y - 190;
      const camLocalX = camera.position.x - QN.hallX;
      const inWestDeep = inHotel && (localX < -4.29 || camLocalX < -4.29);
      const inEastDeep = inHotel && (localX > 4.29 || camLocalX > 4.29);
      const checkBox = (box) => !frustum || frustum.intersectsBox(box);
      const showWest =
        near &&
        (inWestDeep ||
          (inEastDeep
            ? (localY > 4.2 &&
                localY < 8.8 &&
                (checkBox(portals.westDoor) || checkBox(portals.westStair))) ||
              (!!p.loft && checkBox(portals.westStair))
            : checkBox(portals.westDoor) || checkBox(portals.westStair)));
      const showEast =
        near &&
        (inEastDeep ||
          (inWestDeep
            ? (localY > 4.2 &&
                localY < 8.8 &&
                (checkBox(portals.eastDoor) || checkBox(portals.eastStair))) ||
              (!!p.loft && checkBox(portals.eastStair))
            : checkBox(portals.eastDoor) || checkBox(portals.eastStair)));
      const enclosed =
        y > 191.2 && y < 210.8 && !!h.sealed && !south && h.gate < 0.01;
      outer.visible = !enclosed;
      // Both portals are open sightlines. The nave, dial and gate must occlude
      // the sky for exactly as long as their facade is visible. Only cull FX.
      dust.visible = near;
      const { blackout, breaker } = uniforms;
      for (const g of h.guards) {
        const a = g.alert,
          leaving = g.death > 0 ? 1 - fade(g.death / 1.96) : 1;
        const flicker =
          (w.flashes ? 0.46 : 1) *
          fade(a / 0.64) *
          (1 - fade((a - 2.74) / 1.48));
        blackout.value.setComponent(
          g.i,
          leaving * flicker * (0.86 + 0.104 * cos(5.5 * a)),
        );
        breaker.value.setComponent(g.i, w.flashes ? 0 : fade(a / 1.64));
      }
      for (let i = 0; i < glows.length; i++) {
        const g = glows[i];
        const k = Math.abs(g.position.x) < 4.29 ? 0 : g.position.x < 0 ? 1 : 2;
        g.visible =
          g.position.y < 0
            ? y < 191
            : k === 0
              ? near
              : k === 1
                ? showWest
                : showEast;
        if (g.visible)
          g.material.opacity =
            g.userData.alpha *
            (1 - 0.89 * blackout.value.getComponent(k)) *
            0.47 *
            U.hotelPower.value;
      }
      lamp.copy(body.beam);
      dir.copy(U.directions.value[0]);
      let shock = 0;
      for (let i = 0; i < h.guards.length; i++) {
        const d = h.guards[i].death;
        if (d) shock += Math.exp(-0.93 * d) * sin(3.54 * d);
      }
      for (let i = 0; i < pendants.length; i++) {
        const e = pendants[i],
          a = Math.max(0, t - (h.chime ?? -10) - 0.14 * i);
        e.visible = y > 159 && y < 248;
        if (!e.visible) continue;
        const wave = 0.093 * Math.exp(-0.38 * a) * sin(a * (1.69 + i * 0.036));
        e.rotation.y =
          (0.008 * sin(t * 1.71 + i) + wave + 0.063 * shock) * (i % 2 ? -1 : 1);
        e.rotation.x = 0.008 * cos(t * 1.48 - 0.56 * i) + 0.042 * shock;
      }
      uniforms.spillCount.value = h.stains.length;
      for (let i = 0; i < h.stains.length; i++) {
        const { x, y, z, time, size } = h.stains[i];
        const grow = fade((w.time - time) / (size > 0.59 ? 2.19 : 0.18));
        uniforms.spills.value[i].set(x, y, z, size * grow);
      }
      uniforms.otherWalk.value.set(h.heelStart || 0, h.heelTime || -1);
      uniforms.fog.value = U.squall.value;
      let maxAlert = -1,
        maxFade = 0;
      for (let i = 0; i < h.guards.length; i++) {
        const g = h.guards[i];
        if (g.active && !g.death) {
          if (g.alert > maxAlert) maxAlert = g.alert;
        } else if (g.death) {
          const f = 1 - fade(g.death / 2.11);
          if (f > maxFade) maxFade = f;
        }
      }
      uniforms.dread.value = maxAlert >= 0 ? fade(maxAlert / 1.4) : maxFade;
      uniforms.move.value = h.pulse * 0.72 * (w.flashes ? 0.24 : 1);
      let minutes = 0;
      for (const g of h.guards) {
        minutes += fade(g.death / 0.97);
        uniforms.blockers.value[g.i].set(g.x, g.y, 1 - fade(g.death / 1.59));
      }
      minute.rotation.y = (-minutes * tau) / 3;
      hour.rotation.y = 0.524 * (1 - minutes / 3);
      grille.position.z = 3.22 * h.gate;
      uniforms.lastPlate.value = h.returning?.exitTime ?? 0;
      spray.visible = near && uniforms.lastPlate.value > 10.459 && y < 219;
      if (h.returning) {
        uniforms.blockers.value[0].set(h.returning.x, h.returning.y, 1);
        if (body.discard && h.returning.exitTime > 7.21) {
          uniforms.droppedGun.value.copy(body.discard);
          uniforms.droppedHeight.value = body.discardZ;
        }
      } else uniforms.returnLamp.value.w = 0;
      for (let i = 0; i < 3; i++) {
        const key = tumblers[i],
          u = h.turnTime - 1.02 * i;
        key.visible = u > 0.247;
        if (!key.visible) continue;
        key.position.y = -0.284 - 0.117 * (1 - fade((u - 0.309) / 0.247));
        key.rotation.y =
          PI * 0.52 * fade((u - 0.592) / 0.273) -
          0.031 * fade((u - 0.865) / 0.109);
        key.scale.setScalar(fade((u - 0.247) / 0.087));
      }
      hint.visible = !h.picked && near;
      uniforms.inCase.value = h.picked
        ? 1 - fade((t - h.started - 0.57) / 0.142)
        : 1;
      hint.material.opacity =
        (0.149 + 0.062 * sin(3 * t)) *
        fade((Math.hypot(p.x - 0.14, p.y - 194.52) - 1.52) / 1.91);
      optic.material.opacity = 0.041 + h.gate * 0.094;
      uniforms.heat.value = h.flash * (w.flashes ? 0.13 : 1);
      if (body.muzzle) flare.copy(body.muzzle);
      uniforms.surge.value = w.flashes ? 0 : h.flash;
      wings.update(w, near, enclosed, showWest, showEast);
      const guardDirty = shift?.update(
        w,
        camera,
        body,
        near,
        showWest,
        showEast,
      );
      for (let i = 0; i < 2; i++) {
        const f = ((i === 0 && h.returning) || h.guards[i]).feet;
        if (f)
          for (let side = 0; side < 2; side++)
            uniforms.prints.value[2 * i + side].fromArray(f, side * 3);
      }
      const curtainState =
        (w.reel ? 1 : 0) |
        ((h.picked && !h.introPending) || h.guards[0].active ? 2 : 0) |
        (h.guards[2].active || h.guards[2].death > 0 ? 4 : 0);
      const sceneMask =
        (showWest ? 1 : 0) | (showEast ? 2 : 0) | (curtainState << 2);
      lampShadows.project(renderer, w, south, guardDirty, sceneMask);
    },
    dispose() {
      release();
    },
  };
}
export { transitHall };
