import { lcg32 } from "./math.js";

// Hotel Boréal, built in three campaigns around a limestone inn.
// World axes are Z up. All distances here are local to the central nave.
// The silhouette, balconies, eaves and individual slats share one opaque
// batch with the facade. No extra textures, light sources or scene copies.
function borealLodge({
  box,
  bar,
  quad,
  rand,
  wood,
  iron,
  dark,
  ash,
  stone,
  frost,
  glass,
  black,
}) {
  const { abs, sin, cos, hypot, atan2, PI } = Math;
  const rnd = lcg32(9536);
  const cedar = [0.128, 0.064, 0.038, 1],
    burnt = [0.052, 0.034, 0.023, 1],
    shale = [0.064, 0.073, 0.089, 9];
  const rime = [0.57, 0.655, 0.701, 10],
    snow = [0.68, 0.755, 0.829, 10],
    ice = [0.35, 0.502, 0.563, 10];
  const tin = [0.148, 0.172, 0.151, 2],
    brick = [0.227, 0.134, 0.086, 0],
    tar = [0.023, 0.038, 0.042, 2];
  // The western addition sits further down the slope. Stepped footings
  // and the stone cheeks of the drive disappear into the actual snow.
  box(ash, -9.4, -2.34, -0.53, 7.02, 3.48, 1.69);
  for (const s of [-1, 1]) {
    box(ash, s * 9.78, -0.33, -0.61, 16.27, 1.02, 1.57);
    for (let i = 0; i < 6; i++) {
      const x = s * (2.87 + i * 0.19);
      const y = -2.38 - i * 1.48;
      const z = 0.59 - i * 0.139;
      box(ash, x, y, z - 0.79, 0.56, 1.6, 1.52, 0.128 * s);
      box(stone, x, y, z, 0.68, 1.57, 0.16, 0.128 * s);
      box(snow, x, y, z + 0.106, 0.69, 1.6, 0.106, 0.128 * s);
    }
    const x = s * 3.82,
      y = -9.8;
    box(stone, x, y, -0.61, 1.03, 1.06, 1.84);
    box(ash, x, y, 0.31, 1.19, 1.21, 0.21);
    box(snow, x, y, 0.43, 1.2, 1.22, 0.13);
    bar(iron, [x, y, 0.41], [x, y, 1.61], 0.118, 0.064, 8);
    for (const h of [1.51, 2.13]) box(tin, x, y, h, 0.47, 0.47, 0.076);
    box([1.53, 0.63, 0.156, 4], x, y, 1.82, 0.312, 0.312, 0.57);
    for (const a of [-0.17, 0.17])
      for (const b of [-0.17, 0.17])
        box(iron, x + a, y + b, 1.82, 0.042, 0.042, 0.61);
    bar(iron, [x, y, 2.15], [x, y, 2.4], 0.374, 0.04, 4);
    bar(snow, [x, y, 2.21], [x, y, 2.45], 0.339, 0.02, 4);
  }
  function timber(c, y, x0, z0, x1, z1, h = 0.114, w = 0.084) {
    box(
      c,
      (x0 + x1) * 0.5,
      y,
      (z0 + z1) * 0.5,
      hypot(x0 - x1, z0 - z1),
      w,
      h,
      0,
      -atan2(z1 - z0, x1 - x0),
    );
  }
  function icicles(a, b, z, y, k, count) {
    for (let i = 0; i < count; i++) {
      const x = a + (b - a) * rnd(),
        h = 0.09 + k * rnd() ** 3,
        r = 0.012 + 0.044 * rnd();
      bar(
        ice,
        [x, y, z],
        [x + 0.029 * rnd(), y + 0.031 * rnd(), z - h],
        r,
        0.001,
        4,
      );
    }
  }
  // A steep, low-eaved slate roof, ridge running across the hill.
  // The east corner caved in long ago. Its purlins are bare to the sky.
  function shed(x0, x1, z0, z1, front, back) {
    const dir = front < back ? -1 : 1;
    const face = (c, a, b, d, e) =>
      dir < 0 ? quad(c, a, b, d, e) : quad(c, a, e, d, b);
    const P = (x, q, offset = 0) => [
      x,
      front + q * (back - front),
      z0 + q * (z1 - z0) + offset,
    ];
    face(shale, P(x0, 0), P(x1, 0), P(x1, 1), P(x0, 1));
    for (const x of [x0, x1]) {
      quad(burnt, P(x, 0), P(x, 1), [x, back, 8.67], [x, front, 8.67]);
    }
    const n = Math.round((x1 - x0) * 1.42);
    for (let i = 0; i < n; i++) {
      const a = x0 + ((x1 - x0) * i) / n,
        b = x0 + ((x1 - x0) * (i + 1)) / n;
      const d = 0.019 + rnd() * 0.12,
        f = 0.01 + rnd() ** 3 * 0.27;
      face(
        rime,
        P(a, f, d),
        P(b, f * 0.65, d + 0.02),
        P(b, 1, d + 0.012),
        P(a, 1, d),
      );
      if (i % 2 === 0)
        bar(tin, P(a, 0, 0.021), P(a, 1, 0.027), 0.037, 0.033, 4);
    }
    box(burnt, (x0 + x1) * 0.5, front, z0 - 0.126, x1 - x0, 0.23, 0.37);
    box(
      tin,
      (x0 + x1) * 0.5,
      front + dir * 0.138,
      z0 + 0.025,
      x1 - x0,
      0.112,
      0.127,
    );
    box(
      snow,
      (x0 + x1) * 0.5,
      front + dir * 0.18,
      z0 + 0.11,
      x1 - x0,
      0.265,
      0.134,
    );
    box(iron, (x0 + x1) * 0.5, back, z1, x1 - x0, 0.29, 0.186);
    icicles(x0, x1, z0, front + dir * 0.13, 0.731, Math.ceil((x1 - x0) * 1.41));
  }
  shed(-18.67, 11.81, 9.23, 13.29, -1.44, 4.32);
  shed(11.81, 18.68, 9.23, 11.02, -1.44, 4.32);
  shed(-18.68, 18.68, 9.23, 12.79, 23.51, 17.31);
  box(shale, -0.05, 10.94, 11.62, 36.91, 13.6, 0.34);
  box(rime, -0.05, 10.86, 11.87, 36.91, 13.69, 0.24);
  for (const x of [11.76, -18.47]) box(burnt, x, 11, 12.3, 0.16, 13.35, 1.96);
  for (const j of [-1, 1])
    box(burnt, -3.3, 10.85 + j * 6.45, 12.3, 30.19, 0.22, 1.91);
  for (let i = 0; i < 7; i++) {
    const x = 11.9 + i * 0.96;
    bar(
      burnt,
      [x, -1.49, 9.23],
      [x + 0.15 * rnd(), 4.4, 13.29 - 0.54 * rnd()],
      0.11,
      0.112,
      4,
    );
  }
  bar(cedar, [11.8, 4.18, 13.27], [17.96, 4.56, 12.77], 0.141, 0.109, 4);
  bar(iron, [12.86, -1.43, 9.32], [14.71, 5.17, 13.17], 0.067, 0.072, 5);
  // Timber-framed cross gables, deep enough to overlap the slope.
  function gable(x, y, w, base, height, depth, attic = false) {
    const peak = base + height;
    const p = (a, b, z) => [x + a, y + b, z];
    for (const s of [-1, 1]) {
      const e = w * s;
      const face = [
        p(0, 0, base),
        p(e, 0, base),
        p(e * 0.003, 0, peak - 0.011),
        p(0, 0, peak),
      ];
      if (s < 0) quad(cedar, face[0], face[3], face[2], face[1]);
      else quad(cedar, ...face);
      if (s > 0)
        quad(
          ash,
          p(e, 0, base),
          p(e, 0, base - 0.67),
          p(e, depth, base - 0.67),
          p(e, depth, base),
        );
      else
        quad(
          ash,
          p(e, 0, base),
          p(e, depth, base),
          p(e, depth, base - 0.67),
          p(e, 0, base - 0.67),
        );
      const v = e + s * 0.24;
      if (s > 0) {
        quad(
          shale,
          p(v, -0.47, base - 0.11),
          p(v, depth, base - 0.11),
          p(0, depth, peak + 0.22),
          p(0, -0.47, peak + 0.22),
        );
        quad(
          rime,
          p(v, -0.41, base),
          p(v, depth, base),
          p(0, depth, peak + 0.34),
          p(0, -0.41, peak + 0.34),
        );
      } else {
        quad(
          shale,
          p(v, -0.47, base - 0.11),
          p(0, -0.47, peak + 0.22),
          p(0, depth, peak + 0.22),
          p(v, depth, base - 0.11),
        );
        quad(
          rime,
          p(v, -0.41, base),
          p(0, -0.41, peak + 0.34),
          p(0, depth, peak + 0.34),
          p(v, depth, base),
        );
      }
      timber(burnt, y - 0.49, x + v, base - 0.17, x, peak + 0.18, 0.28, 0.272);
      timber(
        cedar,
        y - 0.64,
        x + v,
        base - 0.133,
        x,
        peak + 0.18,
        0.089,
        0.061,
      );
      timber(
        snow,
        y - 0.502,
        x + v,
        base - 0.012,
        x,
        peak + 0.305,
        0.12,
        0.269,
      );
      timber(burnt, y - 0.128, x + e * 0.86, base, x, peak - 0.52, 0.175, 0.15);
      bar(
        ice,
        p(v, -0.36, base - 0.18),
        p(v, -0.36, base - 0.41 - rnd() * 0.52),
        0.062,
        0.005,
        5,
      );
    }
    if (height > 2.2)
      for (let i = 1; i <= 4; i++) {
        const z = base + (i * (height - 0.63)) / 5;
        box(dark, x, y - 0.056, z, 2 * w * (1 - i * 0.18), 0.09, 0.062);
      }
    box(iron, x, y + depth * 0.48, peak + 0.201, 0.21, depth + 0.63, 0.39);
    box(burnt, x, y - 0.135, base + 0.13, 2 * w, 0.221, 0.225);
    if (height < 1.6) return;
    const r = attic ? 0.91 : 0.48,
      h = attic ? 1.92 : height * 0.391,
      z = base + h * 0.5 + 0.34;
    box(black, x, y - 0.181, z, r * 2, 0.176, h);
    if (attic) {
      for (const side of [-1, 1])
        box(glass, x + side * 0.427, y - 0.275, z, 0.743, 0.053, h - 0.176);
    }
    for (const u of [-1, 0, 1])
      box(cedar, x + u * r, y - 0.32, z, 0.109, 0.118, h + 0.101);
    for (const u of [-1, 0, 1])
      box(
        u ? cedar : dark,
        x,
        y - 0.391,
        z + 0.5 * h * u,
        r * 2 + 0.21,
        0.104,
        u ? 0.108 : 0.057,
      );
    box(snow, x, y - 0.403, z - h * 0.48, r * 2 + 0.26, 0.32, 0.084);
    if (!attic)
      for (let i = 0; i < 5; i++)
        box(tar, x, y - 0.412, z + h * (i - 2) * 0.152, r * 1.73, 0.047, 0.069);
    if (height > 3) box(burnt, x, y - 0.194, peak - 0.69, 0.14, 0.191, 1.52);
  }
  // Deep west bay, built over the original front wall. Its lower sash
  // is boarded. Just one upper room has current.
  const x = -9.396,
    y = -3.68;
  box(ash, x, -2.136, 4.46, 6.61, 3.13, 9.46);
  box(stone, x, y, 0.35, 6.97, 0.37, 0.94);
  for (const z of [4.17, 8.53, 8.93]) {
    box(burnt, x, y - 0.19, z, 6.92, 0.53, 0.257);
    box(snow, x, y - 0.339, z + 0.179, 7.02, 0.46, 0.102);
  }
  for (const i of [-1, 0, 1])
    for (const tier of [0, 1]) {
      const a = x + i * 2.087,
        z = 2.37 + tier * 3.98;
      box(black, a, y - 0.094, z, 1.55, 0.214, 2.81);
      box(
        tier && i === 0 ? [0.66, 0.23, 0.063, 3] : glass,
        a,
        y - 0.218,
        z,
        1.291,
        0.103,
        2.61,
      );
      for (const u of [-1, 0, 1])
        box(
          u ? cedar : iron,
          a + 0.69 * u,
          y - 0.301,
          z,
          u ? 0.139 : 0.06,
          0.147,
          2.68,
        );
      for (const u of [-1, 0, 1]) {
        box(
          u ? wood : burnt,
          a,
          y - 0.31,
          z + u * 1.36,
          1.724,
          0.179,
          u ? 0.117 : 0.076,
        );
      }
      box(frost, a, y - 0.324, z - 1.28, 1.82, 0.37, 0.097);
      if (!tier && i !== 1)
        for (let j = -2; j <= 2; j++)
          box(
            j % 2 ? wood : dark,
            a,
            y - 0.479,
            z + j * 0.463,
            1.79,
            0.113,
            0.291,
            0,
            (rnd() - 0.5) * 0.341,
          );
    }
  for (const u of [-1, 1]) {
    box(burnt, x + u * 3.26, y - 0.26, 4.48, 0.288, 0.331, 9.07);
    box(iron, x + u * 3.11, -2.477, 8.91, 0.76, 3.49, 0.32);
  }
  gable(x, y - 0.23, 3.53, 9.07, 6.17, 9.39, true);
  gable(0, -1.23, 2.7, 9.68, 4.74, 8.81, true);
  for (const a of [-16.25, -4.1, 4.29, 7.21, 10.08]) {
    box(dark, a, -0.078, 10.18, 1.79, 1.897, 1.85);
    box(glass, a, -1.04, 10.128, 1.02, 0.097, 1.24);
    for (let j = -1; j <= 1; j++)
      box(cedar, a + j * 0.58, -1.14, 10.14, 0.084, 0.132, 1.27);
    box(snow, a, -1.24, 9.51, 1.48, 0.322, 0.143);
    gable(a, -1.042, 1.086, 10.83, 1.38, 4.27);
  }
  // Raised stacks and chipped terra-cotta chimney pots.
  for (const [x, y, top, w] of [
    [-13.74, 2.63, 16.43, 1.129],
    [-4.15, 11.26, 14.63, 0.82],
    [6.01, 6.29, 15.31, 1.32],
    [15.69, 12.94, 13.69, 0.763],
  ]) {
    box(brick, x, y, (top + 9) * 0.5, w, 1.29, top - 9);
    for (const z of [top - 0.67, top - 0.32, top])
      box(ash, x, y, z, w + 0.198, 1.5, 0.137);
    box(snow, x, y, top + 0.071, w + 0.31, 1.62, 0.114);
    for (const j of [-1, 1])
      for (const s of [-1, 1]) {
        const a = x + w * 0.28 * j,
          b = y + 0.33 * s,
          k = 0.19 + 0.41 * rnd();
        bar(burnt, [a, b, top], [a, b, top + k], 0.162, 0.128, 8);
        bar(
          tin,
          [a, b, top + k - 0.041],
          [a, b, top + k + 0.035],
          0.152,
          0.149,
          8,
        );
      }
  }
  // Snow-covered balcony with missing panels, posts, diagonal braces
  // and flat-capped rails. Broken verticals interrupt the silhouette.
  function gallery(a, b, y, broken) {
    const m = (a + b) * 0.5,
      L = b - a,
      n = Math.ceil(L / 0.237);
    box(burnt, m, y + 0.649, 4.052, L, 1.526, 0.286);
    box(snow, m, y + 0.557, 4.24, L + 0.17, 1.556, 0.113);
    for (let i = 0; i <= n; i++) {
      const x = a + (L * i) / n,
        h = broken && i > n * 0.431 && i < n * 0.633 ? 0.93 * rnd() : 1.04;
      box(
        i % 4 ? burnt : wood,
        x,
        y,
        4.25 + h / 2,
        i % 4 ? 0.069 : 0.129,
        0.104,
        h,
        0,
        h < 1 ? (rnd() - 0.5) * 0.35 : 0,
      );
      if (i % 3 === 0)
        box(cedar, x, y + 0.29, 3.52, 0.15, 0.147, 1.28, 0, -0.78);
    }
    for (const [u, v] of broken
      ? [
          [a, a + L * 0.433],
          [a + L * 0.64, b],
        ]
      : [[a, b]]) {
      box(cedar, (u + v) * 0.5, y, 5.31, v - u + 0.1, 0.168, 0.117);
      box(snow, (u + v) * 0.5, y, 5.39, v - u + 0.123, 0.166, 0.076);
    }
    if (broken)
      timber(wood, y, a + L * 0.43, 5.31, a + L * 0.564, 4.44, 0.099, 0.115);
    icicles(a, b, 3.92, y - 0.09, 0.48, Math.floor(L * 1.77));
  }
  gallery(-12.87, -5.99, -5.306, false);
  gallery(2.21, 15.91, -2.274, true);
  for (const x of [-12.75, -6.06, 2.46, 6.91, 12.66, 15.76]) {
    const y = x < 0 ? -5.247 : -2.23;
    box(wood, x, y, 1.94, 0.216, 0.198, 4.094);
    for (const s of [-1, 1])
      timber(cedar, y, x, 2.96, x + s * 0.771, 3.94, 0.098, 0.134);
    box(ash, x, y, 0.39, 0.5, 0.5, 1.26);
    box(stone, x, y, 1.068, 0.55, 0.48, 0.134);
  }
  for (const [x, z, r] of [
    [7.88, 6.4, 1],
    [10.69, 2.45, -1],
    [-5.47, 2.4, -1],
    [16.5, 6.11, 1],
    [2.86, 2.44, -1],
  ]) {
    const a = x + r * 1.039;
    box(dark, a, -1.133, z, 0.538, 0.162, 2.361, 0.26 * r, 0.087 * r);
    for (let i = -5; i <= 5; i++)
      box(
        cedar,
        a - i * 0.017 * r,
        -1.251,
        z + 0.198 * i,
        0.546,
        0.098,
        0.105,
        0.26 * r,
        0.087 * r,
      );
    if (x > 6)
      timber(wood, -1.13, x - 0.89, z - 0.27, x + 0.78, z + 0.14, 0.218, 0.074);
  }
  // Bronze gutters and patched downpipes. A wire hangs slack off its hook.
  for (const x of [-16.98, -6.22, 6.833, 12.623, 17.866]) {
    bar(tin, [x, -1.174, 0.096], [x, -1.151, 8.95], 0.072, 0.087, 7);
    for (let i = 0; i < 4; i++)
      box(iron, x, -1.14, 0.74 + 2.377 * i, 0.266, 0.225, 0.064);
  }
  for (let j = 0; j < 2; j++) {
    const at = (t) => [
      -6.23 + 17.93 * t,
      -1.79 - 2.12 * (1 - t) - 0.58 * sin(t * PI),
      9.03 - 1.97 * sin(PI * t) - 0.139 * j - 0.21 * t,
    ];
    for (let i = 0; i < 14; i++)
      bar(tar, at(i / 14), at((i + 1) / 14), 0.024, 0.024, 4);
  }
}

export { borealLodge };
