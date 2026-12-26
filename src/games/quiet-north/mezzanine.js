import { NightShift } from "./hotel.js";
import { flight } from "./hotel-map.js";

// The first-floor crossing spans the double-height nave. A raised landing
// has its own walk surface. The room below stays fully accessible.
function borealGallery(ctx, fit) {
  const {
    T,
    root,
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
    black,
  } = ctx;
  const {
    plate,
    sign,
    curtain,
    cabinet,
    green,
    rail,
    linen,
    cream,
    enamel,
    velour,
  } = fit;
  const { sin, cos, PI, min, max, abs } = Math,
    smooth = (v) => {
      v = min(1, max(0, v));
      return v * v * (3 - 2 * v);
    };
  const red = [0.265, 0.018, 0.01, 8],
    rubber = [0.021, 0.022, 0.023, 1],
    paint = [0.102, 0.162, 0.152, 8];
  const emerald = [0.025, 0.405, 0.245, 4],
    enamelled = [0.251, 0.199, 0.083, 2];
  const inset = [0.075, 0.025, 0.008, 8],
    aged = [0.177, 0.118, 0.065, 8];
  const H = flight.height,
    yc = flight.centre;
  const wingY = [14.12, 16.68];
  const posts = (x, y, z, size) => {
    bar(dark, [x, y, z], [x, y, z + 1.034], size, size * 0.73, 8);
    for (const h of [0.073, 0.158, 0.88, 0.988])
      bar(
        brass,
        [x, y, z + h],
        [x, y, z + h + 0.041],
        size * 1.15,
        size * 1.15,
      );
    bar(
      brass,
      [x, y, z + 1.038],
      [x, y, z + 1.12],
      size * 0.54,
      size * 1.31,
      11,
    );
    bar(brass, [x, y, z + 1.12], [x, y, z + 1.195], size * 1.31, 0.012, 11);
  };
  const stair = NightShift.elevation;
  const westBuf = makeBucket(),
    eastBuf = makeBucket(),
    centerBuf = makeBucket();
  for (const s of [-1, 1]) {
    const prevWing = swap(s < 0 ? westBuf : eastBuf);
    // Return flight. Deep apron, stepped nosing, worn wool and brass rods.
    for (let i = 0; i < flight.count; i++) {
      const pitch = (flight.foot - flight.top) / flight.count,
        up = H / flight.count,
        a = flight.foot - i * pitch,
        x = s * (a - pitch / 2),
        z = (i + 1) * up;
      box(wood, x, yc, z / 2, pitch + 0.001, flight.width, z);
      box(dark, x + 0.136 * s, yc, z - 0.024, 0.081, 2.52, 0.059);
      box(velour, x, yc, z + 0.003, pitch + 0.009, 1.432, 0.011);
      box(velour, s * (a + 0.005), yc, z - 0.082, 0.012, 1.431, 0.181);
      for (const q of [-1, 1])
        for (const d of [0.618, 0.682]) {
          box(aged, x, yc + q * d, z + 0.012, pitch, 0.019, 0.007);
          box(aged, s * (a + 0.014), yc + q * d, z - 0.084, 0.007, 0.019, up);
        }
      bar(
        rail,
        [s * (a - 0.3), yc - 0.79, z + 0.022],
        [s * (a - 0.3), yc + 0.79, z + 0.022],
        0.021,
        0.019,
      );
    }
    for (const q of [-1, 1]) {
      const y = yc + 1.23 * q;
      box(s < 0 ? aged : paint, 8.403 * s, y, 3.674, 8.074, 0.182, 7.401);
      for (const z of [1.04, 3.623])
        box(wood, 8.399 * s, y + q * 0.116, z, 8.197, 0.102, 0.113);
      for (let j = 0; j < 9; j++) {
        const x = s * (4.58 + j * 0.959);
        box(dark, x, y + q * 0.149, 2, 0.099, 0.109, 4);
        box(iron, x, y - 0.122 * q, 5.55, 0.105, 0.053, 3.98);
      }
      for (const h of [0.131, 0.919]) {
        const point = (x) => [x * s, y - 0.147 * q, stair(x) + h];
        bar(
          h < 0.5 ? dark : brass,
          point(4.53),
          point(12.39),
          h < 0.5 ? 0.103 : 0.038,
          h < 0.5 ? 0.088 : 0.038,
          9,
        );
      }
      for (let j = 0; j < 9; j++) {
        const u = 4.58 + j * 0.968;
        bar(
          rail,
          [s * u, y - 0.137 * q, stair(u) + 0.314],
          [s * u, y - 0.137 * q, stair(u) + 0.93],
          0.014,
        );
      }
      posts(s * 12.21, y - 0.098 * q, 0.073, 0.098);
      box(wood, s * 12.34, y, 1.568, 0.287, 0.202, 3.154);
      box(rail, s * 12.496, y, 1.364, 0.033, 0.071, 2.716);
    }
    // Gate header, return wall and boarded alcove beneath the balustrade.
    box(wood, s * 12.309, yc, 3.456, 0.37, 2.68, 1.018);
    box(brass, s * 12.511, yc, 2.952, 0.066, 2.765, 0.064);
    plate(s < 0 ? 17 : 2, s * 12.523, yc, 3.394, 1.41, 0.601, (s * PI) / 2);
    box(wood, s * 3.983, yc, 1.901, 0.55, 2.722, 3.866);
    box(inset, s * 3.695, yc, 1.72, 0.07, 2.449, 2.941);
    for (const y of [14.115, 16.685]) {
      box(dark, s * 3.584, y, 1.914, 0.31, 0.267, 3.823);
      box(rail, s * 3.408, y, 1.926, 0.063, 0.043, 3.813);
    }
    plate(s < 0 ? 13 : 23, s * 3.572, yc, 2.11, 1.87, 0.923, (-s * PI) / 2);
    for (const x of [5.3, 7.95, 10.6]) {
      const y = 14.33,
        z = stair(x) + 1.72;
      box(rail, s * x, y, z, 0.26, 0.103, 0.41);
      box(gold, s * x, y + 0.085, z, 0.171, 0.104, 0.321);
      for (const h of [-1, 1])
        box(wood, s * x, y + 0.092, z + 0.173 * h, 0.27, 0.19, 0.037);
      glow(s * x, y + 0.176, z, 0xffac56, 0.84, 0.139);
    }
    for (let k = 0; k < 3; k++)
      plate(
        [11, 13, 12][k],
        s * (5.83 + k * 2.43),
        16.501,
        stair(5.83 + k * 2.43) + 1.832,
        1.071,
        0.766,
      );
    for (const y of wingY) {
      box(dark, s * 4.037, y, 5.788, 0.96, 0.22, 3.2);
      box(brass, s * 3.513, y, 5.716, 0.079, 0.044, 2.926);
    }
    box(wood, s * 4.214, yc, 7.183, 1.086, 2.664, 0.394);
    swap(centerBuf);
    for (let j = 0; j <= 21; j++) {
      const x = ((j + 0.5) * 4.53) / 22;
      box(wood, x * s, yc, H - 0.11, 0.2055, 2.557, 0.22);
      box(velour, x * s, yc, H + 0.002, 0.205, 1.441, 0.013);
      for (const off of [-0.65, 0.65])
        box(aged, x * s, yc + off, H + 0.013, 0.205, 0.041, 0.008);
    }
    swap(prevWing);
  }
  const prevBridge = swap(centerBuf);
  for (const q of [-1, 1]) {
    const y = yc + 1.174 * q;
    box(dark, 0, y, H - 0.14, 8.757, 0.228, 0.336);
    for (const h of [-0.25, -0.08, 0.1, 1.03])
      box(
        h === 1.03 ? wood : brass,
        0,
        y,
        H + h,
        8.74,
        0.1,
        h === 1.03 ? 0.107 : 0.047,
      );
    for (let j = -14; j <= 14; j++) {
      const x = j * 0.293;
      if (j % 5 === 0) {
        posts(x, y, H, 0.071);
        continue;
      }
      bar(iron, [x, y, H + 0.12], [x, y, H + 1.006], 0.019);
      for (const s of [-1, 1]) {
        const p = [x + 0.124 * s, y, H + 0.524];
        bar(rail, [x, y, H + 0.342], p, 0.012);
        bar(rail, p, [x, y, H + 0.706], 0.012);
      }
    }
    for (let j = -3; j <= 3; j++)
      box(
        brass,
        j * 1.012,
        y + 0.124 * q,
        H - 0.155,
        0.123,
        0.043,
        0.122,
        0,
        PI / 4,
      );
  }
  for (let x of [-2.3, 0, 2.3]) box(wood, x, yc, H - 0.294, 0.19, 2.65, 0.22);
  swap(eastBuf);
  // Three staterooms, different depths on the opposite side of the hall.
  for (const o of NightShift.walls.filter((o) => o.kind === "suite")) {
    box(paint, o.x, o.y, 2.03, o.w, o.d, 4.08);
    box(green, o.x, o.y, 0.531, o.w + 0.044, o.d + 0.044, 1.065);
    for (const z of [0.11, 0.954, 1.07, 3.69])
      box(
        z === 1.07 ? rail : wood,
        o.x,
        o.y,
        z,
        o.w + 0.091,
        o.d + 0.091,
        0.074,
      );
  }
  for (const [x, y, id] of [
    [6.94, 13.969, 21],
    [10.049, 13.969, 22],
    [15.312, 17.446, 16],
  ]) {
    for (const q of [-1, 1]) {
      box(wood, x + q * 0.851, y, 1.31, 0.142, 0.309, 2.648);
      box(rail, x + q * 0.819, y - 0.165, 1.31, 0.041, 0.024, 2.626);
    }
    box(wood, x, y, 2.53, 1.821, 0.36, 0.191);
    if (id === 16) {
      box(paint, x, y, 3.307, 1.85, 0.205, 1.379);
      plate(id, x, y - 0.153, 3.064, 1.124, 0.61);
      box(gold, x, y - 0.227, 2.588, 0.384, 0.12, 0.109);
      glow(x, y - 0.252, 2.601, 0xff943a, 1.41, 0.143);
      // Both leaves are folded flat against the inside of the partition.
      // A leaf standing out into the ward would block the view of the Well
      // while shots and charges passed through the apparent cover.
      for (const s of [-1, 1]) {
        const centre = x + s * 1.344;
        box(dark, centre, y + 0.166, 1.217, 0.94, 0.081, 2.433);
        for (const z of [0.414, 1.221, 2.023])
          box(wood, centre, y + 0.211, z, 0.716, 0.019, 0.63);
        box(brass, centre + s * 0.324, y + 0.23, 1.081, 0.053, 0.031, 0.183);
      }
    } else {
      box(dark, x, y, 1.231, 1.626, 0.158, 2.455);
      for (let k = 0; k < 3; k++)
        box(wood, x, y - 0.11, 0.387 + 0.738 * k, 1.284, 0.057, 0.574);
      plate(id, x, y - 0.165, 1.696, 0.59, 0.287);
      box(brass, x + 0.663, y - 0.15, 1.088, 0.157, 0.071, 0.23);
      bar(
        brass,
        [x + 0.643, y - 0.199, 1.1],
        [x + 0.375, y - 0.199, 1.1],
        0.023,
      );
    }
  }
  for (const a of NightShift.props) {
    const { x, y, w, d, z, kind } = a;
    if (kind === "desk13") {
      swap(eastBuf);
      cabinet(a);
      // The bare pair reappears on the mountain. Put it at the player's edge
      // of the cabinet, where it can be seen from the stairs and the return.
      const bakelite = [0.042, 0.033, 0.028, 2],
        copper = [0.83, 0.39, 0.13, 2],
        bone = [0.84, 0.729, 0.498, 1];
      const disc = (mat, X, Y, Z, r, h, top = r, n = 20) => {
        bar(mat, [X, Y, Z], [X, Y, Z + h], r, top, n);
        bar(mat, [X, Y, Z + h], [X, Y, Z + h + 0.0007], top, 0, n);
      };
      const X = x - 0.129,
        Y = y + 0.028;
      box(bakelite, X, Y, z + 0.035, 0.32, 0.394, 0.069);
      box(rail, X, Y, z + 0.033, 0.33, 0.405, 0.009);
      box(bakelite, X, Y, z + 0.067, 0.306, 0.374, 0.036);
      box(bakelite, X + 0.08, Y, z + 0.111, 0.138, 0.337, 0.087);
      box(bakelite, X - 0.022, Y, z + 0.106, 0.179, 0.351, 0.056, 0, -0.305);
      const wheel = (mat, u, v, t, r, h, R = r, n = 22) => {
        const center = (f) => [
          X - 0.069 + u * 0.954 - 0.3 * f,
          Y + v,
          z + 0.126 + u * 0.3 + 0.954 * f,
        ];
        bar(mat, center(t), center(t + h), r, R, n);
        bar(mat, center(t + h), center(t + h + 0.0009), R, 0, n);
      };
      wheel(rail, 0, 0, 0, 0.111, 0.015, 0.103, 32);
      wheel(brass, 0, 0, 0.015, 0.101, 0.006, 0.098, 32);
      for (let k = 0; k < 10; k++)
        wheel(
          black,
          0.077 * cos(k * 0.56),
          0.077 * sin(k * 0.56),
          0.022,
          0.016,
          0.002,
          0.014,
          12,
        );
      wheel(bakelite, 0, 0, 0.022, 0.05, 0.006);
      wheel(bone, 0, 0, 0.028, 0.038, 0.003);
      box(brass, X - 0.097, Y - 0.069, z + 0.171, 0.017, 0.054, 0.009, -0.28);
      for (const s of [-1, 1]) {
        box(bakelite, X + 0.083, Y + s * 0.08, z + 0.173, 0.048, 0.029, 0.062);
        disc(bakelite, X + 0.08, Y + 0.151 * s, z + 0.135, 0.063, 0.018, 0.064);
        disc(rail, X + 0.08, Y + 0.151 * s, z + 0.153, 0.065, 0.008);
        disc(bakelite, X + 0.08, Y + 0.151 * s, z + 0.162, 0.064, 0.062, 0.041);
        disc(bakelite, X + 0.08, Y + 0.151 * s, z + 0.224, 0.041, 0.02, 0.03);
        bar(
          bakelite,
          [X + 0.08, Y + 0.16 * s, z + 0.217],
          [X + 0.08, Y + 0.076 * s, z + 0.239],
          0.037,
          0.025,
          16,
        );
      }
      bar(
        bakelite,
        [X + 0.08, Y - 0.078, z + 0.239],
        [X + 0.08, Y + 0.078, z + 0.239],
        0.025,
        0.025,
        16,
      );
      // A naturally uncoiling line with two conductors under the split braid.
      const cord = (t) => [
        X + 0.137 - 0.477 * t + 0.007 * sin(71 * t),
        Y - 0.148 - 0.17 * sin(PI * t) - 0.078 * t,
        z + 0.011 + 0.006 * cos(71 * t) + 0.145 * (1 - t) ** 6,
      ];
      for (let i = 0; i < 60; i++)
        bar(bakelite, cord(i / 60), cord((i + 1) / 60), 0.009, 0.009, 6);
      const [ex, ey] = cord(1);
      for (const s of [-1, 1]) {
        const tip = [ex - 0.06, ey + 0.034 + s * 0.016, z + 0.009];
        bar(
          s < 0 ? [0.691, 0.034, 0.012, 0] : bone,
          [ex, ey, z + 0.012],
          tip,
          0.006,
        );
        for (let i = -1; i <= 1; i++)
          bar(
            copper,
            tip,
            [
              ex - 0.1 - 0.004 * i,
              ey + 0.057 + s * 0.027 + 0.006 * i,
              z + 0.007 + 0.003 * i,
            ],
            0.002,
          );
      }
      // A weighted, double-sided hotel directory. The extension is readable
      // from either aisle even with the flashlight lowered.
      const sx = x + 0.299,
        sy = y - 0.268;
      for (const t of [-1, 1]) {
        box(rail, sx, sy + t * 0.213, z + 0.013, 0.186, 0.061, 0.026);
        bar(
          brass,
          [sx, sy + t * 0.213, z + 0.022],
          [sx, sy + t * 0.213, z + 0.206],
          0.013,
        );
      }
      box(rail, sx, sy, z + 0.239, 0.061, 0.606, 0.263);
      for (const t of [-1, 1])
        sign(19, sx + t * 0.032, sy, z + 0.239, 0.579, 0.238, (t * PI) / 2);
      // Brass reading lamp with a fluted amber shade.
      const L = x + 0.177,
        K = y + 0.574,
        amber = [0.871, 0.42, 0.122, 4];
      disc(rail, L, K, z, 0.134, 0.016, 0.133);
      disc(brass, L, K, z + 0.016, 0.127, 0.024, 0.068);
      disc(rail, L, K, z + 0.04, 0.032, 0.441, 0.019);
      for (const t of [0.065, 0.294, 0.373, 0.58])
        disc(brass, L, K, z + t, 0.037, 0.015, 0.033);
      bar(amber, [L, K, z + 0.412], [L, K, z + 0.571], 0.217, 0.113, 32);
      bar(
        [0.926, 0.612, 0.297, 4],
        [L, K, z + 0.407],
        [L, K, z + 0.408],
        0.215,
        0,
        32,
      );
      for (let i = 0; i < 20; i++) {
        const t = (i * PI) / 10,
          spoke = (r, f) => [L + r * cos(t), K + r * sin(t), z + f];
        bar(rail, spoke(0.217, 0.412), spoke(0.113, 0.573), 0.003, 0.002, 4);
      }
      bar(brass, [L, K, z + 0.405], [L, K, z + 0.419], 0.221, 0.218, 32);
      disc(rail, L, K, z + 0.569, 0.118, 0.011, 0.112);
      glow(L - 0.122, K - 0.11, z + 0.405, 0xffb365, 0.826, 0.19);
    }
    if (kind === "crib") {
      swap(eastBuf);
      box(iron, x, y, 0.42, w, d, 0.128);
      box(cream, x, y, 0.589, w * 0.94, d * 0.94, 0.266);
      for (const s of [-1, 1]) {
        for (const u of [-1, 1])
          bar(
            iron,
            [x + 0.98 * s, y + 0.53 * u, 0],
            [x + 0.98 * s, y + 0.53 * u, 1.21],
            0.034,
          );
        for (let k = -6; k <= 6; k++)
          bar(
            iron,
            [x + 0.146 * k, y + 0.531 * s, 0.511],
            [x + 0.146 * k, y + 0.531 * s, 1.05],
            0.017,
          );
        bar(
          iron,
          [x - 1, y + 0.531 * s, 1.05],
          [x + 1, y + 0.531 * s, 1.05],
          0.033,
        );
      }
    }
    if (kind === "trolley") {
      swap(x < 0 ? westBuf : eastBuf);
      const left = w < d;
      const p = (i, j, k) => [
        x + i * (left ? 0.24 : 0.78),
        y + j * (left ? 0.615 : 0.227),
        k,
      ];
      box(velour, x, y, 0.217, w, d, 0.157);
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          bar(rubber, p(i, j, 0.044), p(i, j, 0.173), 0.086);
          bar(brass, p(i, j, 0.271), p(i, j, z - 0.16), 0.024);
          bar(rail, p(i, j, z - 0.16), p(0, j, z), 0.021);
        }
      bar(brass, p(0, -1, z), p(0, 1, z), 0.027);
      for (let k = 0; k < 3; k++) {
        box(
          k === 0 ? wood : k === 1 ? inset : green,
          x,
          y,
          0.468 + k * 0.347,
          w * 0.88,
          d * 0.881,
          0.329,
          k * 0.051,
        );
        for (let j of [-1, 1])
          box(
            aged,
            x + j * 0.31 * w,
            y,
            0.468 + k * 0.347,
            0.046,
            0.936 * d,
            0.35,
          );
      }
    }
  }
  swap(westBuf);
  const galleryWest = batch("Boréal • west stair and trolleys");
  swap(eastBuf);
  const galleryEast = batch("Boréal • east stair and suites");
  swap(centerBuf);
  const galleryCenter = batch("Boréal • oak gallery and upper passage");
  swap(prevBridge);
  // Lever front and exposed porcelain insulators. Throw axis parallel to Y.
  const { x, y, z } = NightShift.lift;
  box(dark, x + 0.078, y, z + 0.118, 0.192, 0.683, 1.021);
  box(iron, x - 0.023, y, z + 0.103, 0.069, 0.629, 0.959);
  box(rail, x - 0.064, y, z + 0.131, 0.024, 0.518, 0.802);
  box(green, x - 0.084, y, z + 0.131, 0.038, 0.495, 0.771);
  for (const q of [-1, 1]) {
    for (const k of [-1, 1]) {
      bar(
        cream,
        [x - 0.107, y + 0.12 * q, z + 0.149 * k],
        [x - 0.162, y + 0.12 * q, z + 0.149 * k],
        0.037,
        0.034,
        24,
      );
      for (let k0 = 0; k0 < 3; k0++)
        bar(
          cream,
          [x - 0.111 - 0.013 * k0, y + 0.12 * q, z + 0.149 * k],
          [x - 0.12 - 0.013 * k0, y + 0.12 * q, z + 0.149 * k],
          0.043,
          0.038,
          24,
        );
      bar(
        brass,
        [x - 0.183, y + 0.198 * q, z + 0.298 * k + 0.068],
        [x - 0.105, y + 0.198 * q, z + 0.298 * k + 0.068],
        0.014,
        0.012,
        18,
      );
      box(
        dark,
        x - 0.184,
        y + 0.198 * q,
        z + 0.298 * k + 0.068,
        0.001,
        0.023,
        0.003,
      );
      bar(
        brass,
        [x - 0.16, y + 0.12 * q, z + 0.149 * k],
        [x - 0.181, y + 0.12 * q, z + 0.149 * k],
        0.025,
        0.017,
        11,
      );
      box(iron, x - 0.181, y + 0.119 * q, z + 0.207 * k, 0.04, 0.042, 0.122);
      box(brass, x - 0.198, y + 0.119 * q, z + 0.207 * k, 0.012, 0.048, 0.077);
      bar(
        dark,
        [x - 0.201, y + 0.119 * q, z + 0.207 * k],
        [x - 0.21, y + 0.119 * q, z + 0.207 * k],
        0.014,
        0.013,
        19,
      );
      box(rail, x - 0.21, y + 0.119 * q, z + 0.207 * k, 0.004, 0.018, 0.003);
    }
    bar(
      iron,
      [x - 0.086, y + 0.202 * q, z + 0.59],
      [x - 0.086, y + 0.202 * q, 3.704],
      0.018,
    );
  }
  bar(
    brass,
    [x - 0.106, y, z + 0.373],
    [x - 0.171, y, z + 0.373],
    0.077,
    0.061,
    23,
  );
  plate(18, x - 0.063, y, z + 0.759, 0.761, 0.346, -PI / 2);
  const control = batch("Glazed switchboard");
  // Knife handle pivots through an arc, the light changes on contact.
  for (const s of [-1, 1])
    box(brass, -0.088, 0.119 * s, 0, 0.199, 0.018, 0.026);
  bar(rubber, [-0.172, -0.148, 0], [-0.172, 0.148, 0], 0.029, 0.029, 18);
  for (const q of [-1, 1]) {
    bar(
      brass,
      [-0.172, 0.138 * q, 0],
      [-0.172, 0.151 * q, 0],
      0.033,
      0.033,
      23,
    );
    bar(dark, [-0.172, 0.151 * q, 0], [-0.172, 0.159 * q, 0], 0.027, 0.019, 21);
    bar(
      rubber,
      [-0.172, 0.079 * q, 0],
      [-0.172, 0.118 * q, 0],
      0.026,
      0.034,
      16,
    );
  }
  for (let j = -9; j <= 9; j++)
    bar(
      iron,
      [-0.172, j * 0.012, 0],
      [-0.172, j * 0.012 + 0.004, 0],
      0.03,
      0.03,
      14,
    );
  const lever = batch("Bakelite grip");
  lever.position.set(x - 0.143, y, z);
  bar(
    emerald,
    [x - 0.18, y, z + 0.373],
    [x - 0.2, y, z + 0.373],
    0.052,
    0.044,
    23,
  );
  const live = batch("Line voltage");
  const shutters = [];
  for (const [x, y] of [
    [-12.358, 15.4],
    [4.094, 6.6],
  ]) {
    const width = x < 0 ? 2.193 : 2.41;
    for (const q of [-1, 1]) {
      box(rail, x, y + q * width * 0.49, 1.393, 0.1, 0.083, 2.79);
      box(wood, x, y, 1.38 + q * 1.331, 0.118, width, 0.117);
    }
    for (let j = 0; j < 9; j++) {
      const z0 = 0.072 + 0.29 * j;
      for (let k = 0; k < 5; k++) {
        const a = y - width * 0.48 + k * width * 0.192,
          b = a + 0.191 * width;
        bar(iron, [x, a, z0], [x, b, z0 + 0.299], 0.019, 0.021, 5);
        bar(
          rail,
          [x - 0.047, b, z0],
          [x - 0.047, a, z0 + 0.299],
          0.019,
          0.02,
          5,
        );
      }
    }
    for (let i = 0; i < 6; i++)
      box(iron, x, y + width * (i * 0.192 - 0.48), 1.419, 0.051, 0.034, 2.628);
    shutters.push(batch("Concertina grille"));
  }
  const traveller = [];
  // A floor-to-gallery fire curtain parts on a sprung carriage. It prevents
  // a static view of the first guest standing in the corridor before the cue.
  for (const q of [-1, 1]) {
    const start = 1.715 * q;
    curtain(start, 15.864, 3.851, 3.47, 3.793, velour, 0, clothQuad);
    for (const y of [15.721, 16.019])
      for (const z of [0.129, 0.183, 3.677])
        box(rail, start, y, z, 3.383, 0.013, 0.024);
    const frame = batch("Velvet • draw rail");
    const cloth = flushCloth("Velvet • draw curtain");
    const part = cloth || frame;
    if (cloth) {
      part.geometry.translate(-start, -15.864, -3.851);
      frame.geometry.translate(-start, -15.864, -3.851);
      part.add(frame);
    } else {
      part.geometry.translate(-start, -15.864, -3.851);
    }
    part.position.set(start, 15.864, 3.851);
    traveller.push(part);
  }
  // Second door behind the organ. Its enamel light answers the phone outside.
  const shades = [];
  for (const q of [-1, 1]) {
    const x0 = 15.307 + q * 0.458;
    curtain(x0, 17.669, 2.519, 0.944, 2.44, linen, 0, clothQuad);
    const piece = flushCloth("XIII • linen screen");
    piece.geometry.translate(-x0, 0, 0);
    shades.push(piece);
  }
  return {
    update(w, near, showWest = near, showEast = near) {
      const h = w.hall,
        r = w.reel;
      const far = w.player.y > 140 && w.player.y < 252;
      galleryCenter.visible = near || far;
      galleryWest.visible = showWest || (far && !near);
      galleryEast.visible = showEast || (far && !near);
      control.visible = lever.visible = showWest;
      const pull = r?.id === "power" ? smooth((r.t - 0.56) / 0.32) : +h.power;
      live.visible = showWest && pull > 0.74;
      if (showWest) lever.rotation.y = 0.926 - 1.844 * pull;
      for (let i = 0; i < shutters.length; i++) {
        const o = shutters[i],
          k = smooth(i ? h.returnDoor : h.breaker);
        o.visible = (i ? showEast || near : showWest) && k < 0.999;
        if (o.visible) {
          o.scale.z = 1 - k;
          o.position.z = 2.811 * k;
        }
      }
      const curtainGap =
        r?.id === "guest"
          ? smooth((r.t - 0.446) / 1.034)
          : +((h.picked && !h.introPending) || h.guards[0].active);
      const wardGap =
        r?.id === "ward"
          ? smooth((r.t - 0.41) / 1.06)
          : +(h.guards[2].active || h.guards[2].death > 0);
      for (let i = 0; i < 2; i++) {
        const q = i * 2 - 1,
          c = traveller[i],
          s = shades[i];
        c.visible = galleryCenter.visible;
        if (c.visible) {
          c.position.x = q * (1.715 + 1.492 * curtainGap);
          c.scale.x = 1 - 0.939 * curtainGap;
          c.rotation.x =
            -0.034 *
            sin(h.guards[0].alert * 5.65) *
            Math.exp(-h.guards[0].alert * 1.13);
        }
        s.visible = showEast;
        if (s.visible) {
          s.position.x = 15.307 + q * (0.458 + 0.36 * wardGap);
          s.scale.x = 1 - 0.84 * wardGap;
        }
      }
    },
    dispose() {},
  };
}

export { borealGallery };
