import { createBodyMaterial } from "./body-shader.js";
import { clamp, mix, ramp as rise } from "./math.js";

const { sin, cos, PI, sqrt, min, max, abs, atan2 } = Math;

export function buildBodyMesh(T, scene, U, tread, negative = null) {
  const V = (...p) => new T.Vector3(...p),
    Q = () => new T.Quaternion();
  const rot = (x = 0, y = 0, z = 0) =>
    Q().setFromEuler(new T.Euler(x, y, z, "ZXY"));
  const Z = V(0, 0, 1),
    X = V(1, 0, 0);
  const stitches04 = [],
    soft = [],
    root = new T.Object3D(),
    bones = [],
    pos = [],
    joints = [],
    ink = [],
    idx = [];
  function part(parent = root, x = 0, y = 0, z = 0) {
    const b = new T.Object3D();
    b.position.set(x / 1000, y / 1000, z / 1000);
    b.userData.slot = bones.length;
    bones.push(b);
    parent.add(b);
    return b;
  }
  const black = [0.03, 0.0315, 0.033, 0],
    cuff = [0.036, 0.036, 0.038, 0],
    trim = [0.051, 0.052, 0.054, 0];
  const rubber = [0.016, 0.02, 0.027, 2],
    leather = [0.034, 0.039, 0.049, 2],
    metal = [0.087, 0.099, 0.121, 2];
  const skin = [0.392, 0.176, 0.125, 1],
    nail = [0.397, 0.207, 0.159, 1.5];
  const red = [0.43, 0.036, 0.018, 2],
    white = [0.61, 0.665, 0.69, 2];
  function vertex(b, c, x, y, z) {
    soft.push(b.userData.slot, 0, 0, 0);
    pos.push(x * 0.001, y * 0.001, z * 0.001);
    joints.push(b.userData.slot);
    ink.push(...c);
  }
  function ring(b, c, rows, n = 16, alongY = false, texture = null) {
    const base = pos.length / 3;
    rows.forEach(([z, w, h = w, x = 0, y = 0], i) => {
      for (let j = 0; j < n; j++) {
        const a = (j * 2 * PI) / n,
          s = texture ? texture(a, i / (rows.length - 1)) : 1;
        const xx = x + cos(a) * w * s,
          yy = y + sin(a) * h * s;
        vertex(b, c, xx, alongY ? z : yy, alongY ? yy : z);
        if (i) {
          const p = base + (i - 1) * n + j,
            q = j + 1 === n ? p - j : p + 1;
          idx.push(p, q, p + n, q, q + n, p + n);
        }
      }
    });
  }
  function ball(b, c, x, y, z, w, h, d, n = 12) {
    ring(
      b,
      c,
      Array.from({ length: 11 }, (_, i) => {
        const a = PI * (i / 10 - 0.5);
        return [z + d * sin(a), w * cos(a), h * cos(a), x, y];
      }),
      n,
    );
  }
  function cord(b, c, points, r, n = 7) {
    let basis = V(0.1, 0.41, 0.8),
      o = pos.length / 3;
    const a = points.map((point) => V(...point));
    a.forEach((p, i) => {
      const dir = a[min(a.length - 1, i + 1)]
        .clone()
        .sub(a[max(0, i - 1)])
        .normalize();
      const v = dir.clone().cross(basis).normalize();
      basis = v.clone().cross(dir).normalize();
      for (let j = 0; j < n; j++) {
        const ang = (2 * PI * j) / n;
        const q = p
          .clone()
          .addScaledVector(basis, r * cos(ang))
          .addScaledVector(v, r * sin(ang));
        vertex(b, c, q.x, q.y, q.z);
        if (i) {
          const m = o + (i - 1) * n + j,
            k = j + 1 === n ? m - j : m + 1;
          idx.push(m, k, m + n, k, k + n, m + n);
        }
      }
    });
  }
  function fabric(length, shape, phase, groove = false) {
    const divisions = 48;
    const g = part(),
      rows = Array.from({ length: divisions + 1 }, (_, i) => {
        const a = (i / divisions) * (shape.length - 1),
          j = min(shape.length - 2, Math.floor(a));
        const r = mix(shape[j], shape[j + 1], a - j);
        return [(length * i) / divisions, r, 0.967 * r];
      });
    // Long folds hang with the arm. Gather the excess jersey at the
    // inside of the elbow and wrist rather than wrapping it in rings.
    const folds = (a, t) => {
      const stretch = groove
        ? 0.58 + 0.56 * cos(t * 3.2) ** 4
        : 0.35 + 0.77 * t * t;
      const drift = 0.72 * sin(a * 2.1 + phase) + 0.38 * cos(4 * a - 3 * t);
      const fan = (t - 0.12 * sin(a + phase)) * 21 + 1.75 * drift;
      const roll = sin(fan) + 0.25 * sin(2 * fan + 0.83);
      const crease =
        max(0, cos(t * 35 + 2.33 * sin(a + phase) - 3 * t + phase)) ** 5;
      return (
        1 +
        0.028 * sin(5 * a + 4 * t + phase) +
        0.016 * cos(9 * a - 3 * t) +
        stretch * (0.057 * roll - 0.099 * crease + 0.014 * sin(13 * a + t * 6))
      );
    };
    g.userData.first = pos.length / 3;
    // Extend the sleeve over the deltoid in the same topology and
    // UV space. Shared normals avoid a bright ring around the shoulder.
    if (length === 337) {
      const crown = Array.from({ length: 10 }, (_, j) => {
        const a = (j * PI) / 20;
        return [-39 * cos(a), shape[0] * sin(a), shape[0] * 0.967 * sin(a)];
      });
      ring(g, black, crown.concat(rows), 42, false, (a, t) =>
        folds(a, max(0, (t * 58 - 10) / 48)),
      );
    } else ring(g, black, rows, 42, false, folds);
    g.userData.end = pos.length / 3;
    const seam = rows.map(([z, r], i) => [r * folds(0, i / divisions), 0, z]);
    cord(g, cuff, seam, 1.35);
    const stitches = [];
    for (let i = 0; i <= divisions; i++) {
      const [x, , z] = seam[i];
      stitches.push([x - 0.22, 2.6, z]);
      if (i % 2) cord(g, trim, stitches.slice(-2), 0.54, 5);
    }
    if (groove) {
      const r = shape.at(-1);
      ring(
        g,
        cuff,
        [
          [-48, r + 6],
          [-44, r + 9],
          [-38, r + 7],
          [-32, r + 6],
          [-12, r + 3],
          [-7, r + 4],
          [-4, r + 5],
          [1, r + 4],
          [4, r - 8],
          [4, 0],
        ].map(([z, w]) => [z + length, w]),
        72,
        false,
        (a) => 1 + 0.015 * cos(33 * a),
      );
    }
    return g;
  }
  const torso = part();
  const trunk = [
    [-45, 154, 112],
    [0, 168, 118],
    [34, 169, 117],
    [60, 173, 122],
    [98, 177, 124],
    [139, 167, 121],
    [181, 163, 120],
    [220, 163, 119],
    [266, 167, 122],
    [310, 173, 127],
    [363, 177, 132],
    [420, 187, 137],
    [460, 191, 139],
    [503, 201, 140],
    [535, 214, 131],
    [567, 207, 118],
    [587, 186, 106],
    [604, 161, 94],
    [622, 141, 84],
    [636, 82, 66],
    [641, 46, 44],
    [645, 0, 0],
  ];
  const panels = [];
  for (let i = 0; i < trunk.length - 1; i++)
    for (let j = 0; j < 4; j++)
      panels.push(trunk[i].map((x, k) => mix(x, trunk[i + 1][k], j * 0.25)));
  panels.push(trunk.at(-1));
  ring(torso, black, panels, 88, false, (a, t) => {
    const grab = max(0, cos(a * 2 + 0.65)) * 0.48 + 0.57;
    const tension = sin(a * 5 + sin(a * 3 + 1) * t * 2.3 + 2 * t);
    const sweep = sin(t * 24 + 3.9 * sin(a + 2.1 * t) + 0.68 * cos(a * 4));
    const pleat = max(0, cos(31 * t - 1.73 * sin(a * 3) + 6 * sin(a + 1))) ** 4;
    return (
      1 +
      0.046 * tension +
      0.023 * cos(8 * a - 3 * t) +
      (0.059 * sweep - 0.062 * pleat) * grab * (1 - rise(t, 0.42, 0.8))
    );
  });
  ring(
    torso,
    cuff,
    [
      [7, 161, 110],
      [8, 168, 116],
      [39, 175, 119],
      [44, 175, 118],
    ],
    124,
    false,
    (a) => 1 + 0.012 * cos(55 * a),
  );
  function boot(left) {
    const b = part();
    const shape = [
      [-99, 1, 0],
      [-91, 31],
      [-74, 43],
      [-47, 48],
      [-8, 46],
      [24, 45],
      [53, 54],
      [95, 59],
      [132, 58],
      [164, 48],
      [180, 33],
      [187, 4, 0],
    ];
    function shell(c, lo, hi, s) {
      ring(
        b,
        c,
        shape.map(([y, r]) => {
          const z = lo + max(0, y - 133) * 0.12;
          return [y, r * s, (hi - lo) / 2, 0, z + (hi - lo) / 2];
        }),
        22,
        true,
        (a) => Math.pow(abs(cos(a)) ** 6 + abs(sin(a)) ** 6, -1 / 6),
      );
    }
    shell(rubber, -95, -57, 1);
    shell(metal, -74, -67, 1.012);
    ring(
      b,
      leather,
      [
        [-96, 2, 0, 0, -49],
        [-84, 35, 29, 0, -39],
        [-61, 46, 58, 0, -9],
        [-24, 48, 69, 0, -1],
        [9, 44, 68, 0, -2],
        [39, 45, 58, 0, -12],
        [67, 49, 48, 0, -21],
        [105, 56, 38, 0, -30],
        [144, 54, 34, 0, -34],
        [171, 39, 23, 0, -41],
        [184, 1, 0, 0, -49],
      ],
      24,
      true,
    );
    ring(
      b,
      rubber,
      [
        [107, 57, 14, 0, -57],
        [135, 57, 25, 0, -45],
        [160, 49, 27, 0, -41],
        [176, 36, 20, 0, -41],
        [187, 3, 0, 0, -49],
      ],
      24,
      true,
    );
    ring(
      b,
      cuff,
      [
        [-30, 51, 69, 0, -11],
        [34, 56, 68, 0, -12],
        [58, 54, 59, 0, -15],
        [62, 47, 55, 0, -15],
      ],
      28,
    );
    for (let i = 0; i < 5; i++) {
      const y = 27 + i * 17,
        z = 56 - i * 11;
      for (const s of [-1, 1]) {
        ball(b, metal, s * 27, y, z - 9, 6, 5, 4, 8);
        cord(
          b,
          trim,
          [
            [s * 27, y, z - 7],
            [s * 15, y + 5, z + 3],
            [0, y + 9, z + 4],
            [-s * 16, y + 13, z - 5],
            [-s * 29, y + 16, z - 15],
          ],
          2.8,
        );
      }
    }
    tread(left, (pts) => {
      const base = pos.length / 3;
      for (const z of [-101, -91])
        for (const [y, x] of pts)
          vertex(b, rubber, x, y, z + max(0, y - 133) * 0.12);
      for (let i = 0; i < 5; i++) {
        const j = (i + 1) % 5;
        idx.push(
          base + i,
          base + j,
          base + j + 5,
          base + i,
          base + j + 5,
          base + i + 5,
        );
        if (i > 1) idx.push(base, base + i - 1, base + i);
      }
    });
    return b;
  }
  // A single skin runs over each chain. The transform on either side of a
  // crease blends over a short length so flexion never opens a knuckle.
  function digit(parent, x, y, z, w, lengths) {
    const chain = lengths.map(() => null),
      starts = [];
    let L = 0;
    for (let i = 0; i < chain.length; i++) {
      starts.push(L);
      chain[i] = part(
        i ? chain[i - 1] : parent,
        ...(i ? [0, lengths[i - 1], 0] : [x, y, z]),
      );
      L += lengths[i];
    }
    const thumb = chain.length === 2,
      base = pos.length / 3,
      cols = 18;
    const bell = (t) => Math.exp(-t * t);
    const cuts = [-16, -11, -8, -5, -3, 0];
    for (let i = 0; i < lengths.length; i++) {
      const count = Math.ceil(lengths[i] / 2);
      for (let j = 1; j <= count; j++)
        cuts.push(starts[i] + (lengths[i] * j) / count);
    }
    for (let i = 0; i < cuts.length; i++) {
      const along = cuts[i],
        k = clamp(along / L);
      let slot = 0;
      while (slot + 1 < starts.length && along > starts[slot + 1] + 8) slot++;
      const next = min(slot + 1, chain.length - 1),
        delta = starts[next] - starts[slot];
      const weight =
        next === slot ? 0 : rise(along, starts[next] - 8, starts[next] + 8);
      const crease =
        bell((along - starts[1]) / 4) +
        (thumb ? 0 : bell((along - starts[2]) / 3));
      const tip = clamp((along - (L - 8)) / 8);
      const sw =
        (0.61 + 0.39 * rise(along, -14, -4)) *
        w *
        (1 - 0.237 * k + 0.072 * crease + 0.06 * bell((along - L + 11) / 5)) *
        sqrt(1 - tip * tip);
      const ht = sw * (0.938 + 0.103 * k),
        pad = bell((along - L + 8) / 9);
      for (let j = 0; j < cols; j++) {
        const a = (j * 2 * PI) / cols,
          u = cos(a),
          v = sin(a);
        const rgb = skin.slice();
        rgb[0] *= 1 + 0.08 * crease;
        rgb[1] *= 1 - 0.14 * crease;
        rgb[2] *= 1 - 0.13 * crease;
        const depth = ht * v - (v < 0 ? 1.05 * pad : 0) - 0.82 * k;
        vertex(chain[slot], rgb, u * sw, along - starts[slot], depth);
        const last = soft.length - 4;
        soft[last] = chain[next].userData.slot;
        soft[last + 1] = weight;
        soft[last + 2] = delta * 0.001;
        soft[last + 3] = along;
        if (slot === 0 && along < 11) {
          soft[last] = parent.userData.slot;
          soft[last + 1] = 1 - rise(along, -11, thumb ? 21 : 12);
          soft[last + 2] = -1;
        }
        if (i) {
          const p = base + (i - 1) * cols + j,
            q = j === cols - 1 ? p - j : p + 1;
          idx.push(p, q, p + cols, q, q + cols, p + cols);
        }
      }
    }
    // Flush nail plate with rounded corners and a narrow free edge.
    const g = chain.at(-1),
      last = lengths.at(-1),
      root = pos.length / 3;
    for (let i = 0; i <= 9; i++)
      for (let j = 0; j <= 10; j++) {
        const u = j * 0.2 - 1,
          t = i / 9;
        const a = last - 15 + 12 * t + u * u * (1.9 - 3.1 * t),
          r = w * 0.808;
        const px = 0.59 * u * r * (0.8 + 0.2 * sin(PI * t)),
          tip = clamp((a - last + 8) / 8);
        const z =
          (r * sqrt(1 - tip * tip) - 0.67) * sqrt(max(0, 1 - (px / r) ** 2));
        vertex(
          g,
          i === 9 ? [0.368, 0.241, 0.18, 1.5] : nail,
          px,
          a,
          z + 0.46 * sin(t * PI) + 0.58,
        );
        if (i && j) {
          const p = root + 11 * i + j;
          idx.push(p - 12, p - 11, p, p - 12, p, p - 1);
        }
      }
    return chain;
  }
  function limb(side) {
    const hand = part();
    hand.scale.x = side;
    const rows = [
      [-27, 26, 14],
      [-15, 30, 16],
      [-2, 32, 17],
      [10, 34, 18],
      [22, 38, 20],
      [34, 42, 21],
      [43, 42, 21],
      [55, 43, 19],
      [64, 43, 18],
      [73, 43, 17],
      [82, 42, 15],
      [87, 41, 14],
      [91, 38, 12],
      [95, 31, 9],
      [99, 19, 4],
      [101, 0, 0],
    ];
    // Tendons and metacarpals share the dorsal surface with the palm.
    const start = pos.length / 3,
      cols = 54,
      bell = (t) => Math.exp(-t * t);
    rows.forEach(([y, r, h], i) => {
      for (let j = 0; j < cols; j++) {
        const a = (j * PI * 2) / cols,
          x = r * cos(a),
          v = sin(a);
        let z = h * Math.sign(v) * Math.pow(abs(v), 0.61);
        if (v > 0) {
          for (const c of [-30, -9, 12, 31]) {
            z += 2.3 * bell((x - c) / 7.2) * bell((y - 86) / 9.1);
            z +=
              1.09 *
              bell((x - mix(0.46, 1, clamp(y / 82)) * c) / 2.4) *
              bell((y - 52) / 42);
          }
        } else
          z -=
            11 * bell((x + 22) / 21) * bell((y - 37) / 26) +
            5 * bell((x - 23) / 14) * bell((y - 41) / 20);
        vertex(hand, skin, x, y, z);
        if (i) {
          const p = start + (i - 1) * cols + j,
            q = j === cols - 1 ? p - j : p + 1;
          idx.push(p, q, p + cols, q, q + cols, p + cols);
        }
      }
    });
    const fingers = [
      digit(hand, -30, 91, 2, 10.9, [40, 24, 18]),
      digit(hand, -9, 94, 3, 11.1, [44, 27, 18]),
      digit(hand, 12, 91, 2, 10.45, [41, 24, 18]),
      digit(hand, 31, 84, -1, 9.1, [33, 20, 16]),
    ];
    const thumb = digit(hand, -28, 37, -9, 13.6, [34, 24]);

    return {
      hand,
      fingers,
      thumb,
      side,
      upper: fabric(337, [60, 70, 73, 72, 69, 66, 63], side),
      fore: fabric(310, [63, 69, 65, 63, 56, 52, 46, 37], side + 2, true),
      thigh: fabric(424, [89, 105, 98, 96, 91, 81, 77, 72], side + 3),
      calf: fabric(436, [70, 72, 76, 74, 63, 59, 57, 53, 49], side + 1, true),
      shoe: boot(side < 0),
    };
  }
  const limbs = [limb(-1), limb(1)];
  // One uninterrupted sleeve per arm. Both sides of the elbow share the
  // same edge loop and the same joint weights, including during a reach.
  for (const l of limbs) {
    for (const [a, b, len] of [
      [l.upper, l.fore, 0.337],
      [l.thigh, l.calf, 0.424],
    ]) {
      for (const bone of [a, b]) {
        const { first, end } = bone.userData;
        for (let j = first; j < end; j++) {
          const z = pos[3 * j + 2],
            dist = z - (bone === a ? len : 0);
          let mix = rise(dist, -0.059, 0.059);
          stitches04[j] = [a.userData.slot, b.userData.slot, len, mix];
          if (bone === b) pos[3 * j + 2] += len;
        }
      }
      for (let i = 0; i < 42; i++) {
        const u = a.userData.end - 42 + i,
          k = b.userData.first + i;
        for (let j = 0; j < 3; j++) pos[k * 3 + j] = pos[u * 3 + j];
      }
    }
  }
  const torch = part(),
    bulb = part(torch);
  // A single turned, hard-anodized body with a raised bezel. The centre
  // stays cylindrical under the palm, without sharp ribs under the pads.
  const oxide = [0.022, 0.023, 0.027, 2.35],
    polish = [0.056, 0.055, 0.052, 2.35];
  ring(
    torch,
    oxide,
    [
      [-108, 0],
      [-108, 19.2],
      [-107, 20.7],
      [-104, 21.2],
      [-89, 21.2],
      [-87, 20.1],
      [-86, 19.8],
      [-85, 20.2],
      [-76, 20.2],
      [-75, 19.5],
      [43, 19.5],
      [49, 20],
      [56, 22.6],
      [61, 23.6],
      [66, 24],
      [76, 28.5],
      [81, 29.1],
      [97, 29.1],
      [101, 29.6],
      [117, 29.6],
      [119, 29],
      [120, 27],
      [120, 0],
    ],
    64,
    true,
  );
  for (const [y, r] of [
    [-95, 21.2],
    [-92, 21.2],
    [-82, 20.2],
    [-79.6, 20.2],
    [51, 21.2],
    [57, 23.1],
    [61, 23.65],
    [76, 28.5],
    [79, 29],
    [110, 29.6],
    [113, 29.6],
  ]) {
    ring(
      torch,
      oxide,
      [
        [y - 0.65, r - 0.6],
        [y - 0.25, r + 0.38],
        [y + 0.52, r + 0.38],
        [y + 1, r - 0.51],
      ],
      64,
      true,
    );
  }
  ring(
    torch,
    rubber,
    [
      [-111, 0],
      [-111, 15.8],
      [-109.8, 17.9],
      [-108, 18.7],
    ],
    48,
    true,
  );
  ring(
    torch,
    polish,
    [
      [-108.2, 17],
      [-107, 20.7],
      [-106, 21.2],
      [-105.5, 21],
    ],
    56,
    true,
  );
  ring(
    torch,
    polish,
    [
      [69, 25],
      [70, 26.56],
      [71.6, 27.24],
      [72.4, 26.45],
    ],
    64,
    true,
  );
  ring(
    torch,
    oxide,
    [
      [81, 29],
      [83, 29.76],
      [95, 29.76],
      [97, 29],
    ],
    108,
    true,
    (a) => 1 + 0.008 * cos(54 * a),
  );
  ring(
    torch,
    polish,
    [
      [117, 29.5],
      [118, 30.1],
      [119, 29.97],
      [120.1, 28.84],
      [120.1, 27.7],
    ],
    72,
    true,
  );
  // The rubber switch sits on the top of the barrel under the thumb.
  ball(torch, oxide, 0, 41, 18.2, 8, 10, 3, 20);
  ball(torch, rubber, 0, 41, 20, 6.8, 9.2, 1.6, 20);
  ball(bulb, [1.6, 1.78, 1.95, 3], 0, 120, 0, 27, 3, 27, 20);
  // Blued steel and chequered walnut. One prop from desk to hand.
  const pistol = part(),
    slide = part(pistol),
    magazine = part(pistol),
    muzzle = V();
  const bronze = [0.384, 0.205, 0.069, 2],
    blue = [0.061, 0.077, 0.108, 2.2],
    walnut = [0.146, 0.056, 0.029, 2],
    nickel = [0.219, 0.242, 0.252, 2.2];
  const bead = [1.41, 0.79, 0.32, 3];
  function billet(parent, c, x, y, z, w, h, d, r = 0.75) {
    // Rounded rectangular section with bevels to catch the moving light.
    const o = pos.length / 3,
      n = 28;
    for (let k = 0; k < 6; k++) {
      const q = k === 0 || k === 5 ? 0 : k === 1 || k === 4 ? 0.88 : 1;
      const t =
        k < 2
          ? -h * 0.5
          : k === 2
            ? -h * 0.5 + r
            : k === 3
              ? h * 0.5 - r
              : h * 0.5;
      for (let i = 0; i < n; i++) {
        const a = (2 * PI * i) / n;
        const power = (f) => Math.sign(f) * abs(f) ** 0.238;
        vertex(
          parent,
          c,
          x + power(cos(a)) * w * 0.5 * q,
          y + t,
          z + power(sin(a)) * d * 0.5 * q,
        );
        if (k) {
          const j = o + (k - 1) * n + i,
            u = i === n - 1 ? j - i : j + 1;
          idx.push(j, u, j + n, u, u + n, j + n);
        }
      }
    }
  }
  ring(
    pistol,
    blue,
    [
      [-62, 0],
      [-61, 18, 26, 0, -17],
      [-52, 19, 25, 0, -15],
      [33, 16, 25, 0, 1],
      [48, 17, 28, 0, 2],
      [49, 0],
    ],
    36,
  );
  for (const s of [-1, 1]) {
    ring(
      pistol,
      walnut,
      [
        [-56, 0, 0, s * 13, -16],
        [-54, 6, 21, s * 13, -16],
        [23, 5, 18, s * 13, -1],
        [27, 0, 0, s * 13, 0],
      ],
      30,
      false,
      (a) => 1 + 0.07 * cos(11 * a),
    );
    for (let j = 0; j < 10; j++)
      cord(
        pistol,
        bronze,
        [
          [s * 18, 10 - 2 * j, 18],
          [s * 19, -7 - 2 * j, -49],
        ],
        0.38,
      );
    for (const z of [16, -47])
      ball(pistol, nickel, 18 * s, -7 + z * 0.19, z, 1.5, 3.1, 3.1);
    billet(pistol, nickel, 15 * s, -9, 46, 3, 34, 3);
  }
  billet(magazine, metal, 0, -16, -63, 37, 54, 6);
  billet(magazine, blue, 0, -14, -15, 25, 35, 91);
  billet(pistol, blue, 0, 32, 46, 33, 135, 14);
  billet(slide, blue, 0, 49, 66, 32, 195, 29, 1.71);
  billet(slide, metal, 0, 50, 79, 23, 190, 6);
  for (let i = 0; i < 11; i++)
    for (const s of [-1, 1]) {
      const y = -45 + i * 2.91;
      cord(
        slide,
        i % 2 ? rubber : metal,
        [
          [s * 15.9, y, 57],
          [s * 16.19, y + 4, 75],
          [s * 14, y + 5, 79],
        ],
        0.84,
        6,
      );
    }
  for (let s of [-1, 1]) {
    billet(slide, nickel, s * 14.6, 50, 55, 2.5, 181, 2);
    billet(slide, blue, s * 7.66, -27, 84, 9.7, 12, 10);
    ball(slide, bead, s * 6.16, -33.05, 85, 1.05, 0.55, 1.05);
    billet(slide, nickel, s * 9, -49, 63, 1.23, 1.62, 11);
  }
  billet(slide, blue, 0, 126, 84, 4.7, 9, 10);
  ball(slide, bead, 0, 121.1, 86, 1.11, 0.65, 1.44);
  ring(
    pistol,
    nickel,
    [
      [118, 9, 9, 0, 67],
      [149, 9, 9, 0, 67],
      [150, 7, 7, 0, 67],
      [150, 5.5, 5.5, 0, 67],
      [133, 5, 5, 0, 67],
    ],
    30,
    true,
  );
  ball(pistol, rubber, 0, -49, 66, 6, 1.91, 6);
  ball(pistol, nickel, 0, -51, 65, 2, 1.1, 2);
  cord(
    pistol,
    metal,
    [
      [0, -30, 43],
      [0, -45, 52],
      [0, -53, 67],
      [0, -58, 71],
    ],
    4.1,
  );
  cord(
    pistol,
    blue,
    [
      [0, 16, 5],
      [0, 47, 7],
      [0, 58, 14],
      [0, 60, 28],
      [0, 57, 43],
    ],
    3.2,
  );
  cord(
    pistol,
    bronze,
    [
      [0, 35, 44],
      [0, 29, 33],
      [0, 30, 25],
      [0, 34, 20],
    ],
    2.69,
  );
  const geo = new T.BufferGeometry();
  for (const [name, values, width] of [
    ["softJoint", soft, 4],
    ["position", pos, 3],
    ["joint", joints, 1],
    ["dye", ink, 4],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(values, width));
  const pivot = new Float32Array(joints.length * 4);
  stitches04.forEach((data, i) => pivot.set(data, i * 4));
  geo.setAttribute("sew04", new T.BufferAttribute(pivot, 4));
  // Keep the arms separable. Only the torch uses a concealed grip.
  // Pistol, reload and contact poses retain the articulated hands.
  const slots = limbs.map((l) => [l.hand.userData.slot, l.thigh.userData.slot]);
  const indices = [[], [], [], []];
  for (let j = 0; j < idx.length; j += 3) {
    const slot = joints[idx[j]];
    if (negative && ink[idx[j] * 4 + 3] >= 1 && ink[idx[j] * 4 + 3] < 1.9)
      continue;
    const block =
      slot >= torch.userData.slot
        ? 2
        : slot >= slots[0][0] && slot < slots[0][1]
          ? 0
          : slot >= slots[1][0] && slot < slots[1][1]
            ? 1
            : 3;
    indices[block].push(idx[j], idx[j + 1], idx[j + 2]);
  }
  const rightArm = indices[0].length,
    equipment = rightArm + indices[1].length;
  const torsoStart = equipment + indices[2].length,
    all = torsoStart + indices[3].length;
  geo.setIndex(indices.flat());
  // Adjacent segments are in distinct joint coordinate frames. Compute
  // normals on the uninterrupted digit first, then restore joint space.
  const rest = geo.getAttribute("position").array;
  for (let i = 0; i < rest.length / 3; i++)
    if (soft[i * 4 + 3]) rest[i * 3 + 1] = soft[i * 4 + 3] * 0.001;
  geo.computeVertexNormals();
  rest.set(pos);
  const { uniforms, material } = createBodyMaterial(T, U, bones, V, {
    torso,
    torch,
    pistol,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.name = "Visitor • shared pose";
  mesh.frustumCulled = false;
  mesh.layers.enable(1);
  mesh.visible = false;
  scene.add(mesh);
  return {
    root,
    bones,
    torso,
    rightArm,
    torsoStart,
    limbs,
    torch,
    bulb,
    pistol,
    slide,
    magazine,
    muzzle,
    geo,
    equipment,
    all,
    rest,
    uniforms,
    mesh,
    Z,
    V,
    Q,
    rot,
  };
}
