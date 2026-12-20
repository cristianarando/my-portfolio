import { QN } from "./world.js";
import { NightShift } from "./hotel.js";
import { Bridge04 } from "./bridge.js";

// One articulated first-person mesh, including both hands and carried props.
// Pattern dimensions are in millimetres, transform origins in metres. +Y is forward.
const Body04 = (() => {
  const { sin, cos, PI, sqrt, min, max, abs, atan2 } = Math;
  const clamp = (t) => max(0, min(1, t)),
    mix = (a, b, t) => a + (b - a) * t;
  const ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
  const rise = (t, a, b) => ease((t - a) / (b - a));
  const envelope = (t, a, b, c, d) => rise(t, a, b) * (1 - rise(t, c, d));
  // Both rubber outsole and track use the same lug outline. The diagonal void in
  // the outer row of the left heel can be recognised without any colour cue.
  function tread(left, draw) {
    const rows = [
      [-83, 41],
      [-49, 46],
      [-14, 41],
      [22, 42],
      [57, 52],
      [94, 55],
      [130, 53],
      [161, 40],
    ];
    rows.forEach(([x, w], i) => {
      for (const side of [-1, 1]) {
        if (left && i === 0 && side < 0) continue;
        const b = i < 2 ? -8 : 8;
        draw([
          [x - 12, side * 5],
          [x + 9, side * 5],
          [x + 10 + b, side * (w - 8)],
          [x + 3 + b, side * w],
          [x - 12 + b, side * (w - 3)],
        ]);
      }
    });
  }
  function stamp(pen, left) {
    pen.save();
    pen.scale(0.064, 0.064);
    pen.translate(-40, 0);
    pen.fillStyle = "rgb(170,0,25)";
    tread(left, (pts) => {
      pen.beginPath();
      pts.forEach(([x, y], i) => (i ? pen.lineTo(x, -y) : pen.moveTo(x, -y)));
      pen.closePath();
      pen.fill();
    });
    pen.restore();
  }
  function create(T, scene, camera, U = {}, negative = null) {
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
          stretch *
            (0.057 * roll - 0.099 * crease + 0.014 * sin(13 * a + t * 6))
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
      const pleat =
        max(0, cos(31 * t - 1.73 * sin(a * 3) + 6 * sin(a + 1))) ** 4;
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
    const slots = limbs.map((l) => [
      l.hand.userData.slot,
      l.thigh.userData.slot,
    ]);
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
    const uniforms = {
      weave04: U.fleece || { value: null },
      tailor: { value: U.fleece ? 1 : 0 },
      frames: { value: bones.map((b) => b.matrixWorld) },
      panel: U.pulse || { value: 0 },
      opening: U.opening || { value: 1 },
      barrel: { value: V(0, 0, -72) },
      along: { value: V(0, 1, 0) },
      carried: { value: 0 },
      beamStrength: U.light04 || { value: 0 },
      contactPt: { value: V() },
      soak: { value: 0 },
      indoors: { value: 1 },
      ember: { value: V() },
      heat: { value: 0 },
    };
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms,
      vertexShader: `
        attribute float joint; attribute vec4 softJoint,sew04;
        attribute vec4 dye;
        uniform mat4 frames[${bones.length}];
        uniform float carried;
        varying vec4 fabric;
        varying vec3 N,W,P;
        void main(){
          mat4 pose=frames[int(joint)];
          W=(pose*vec4(position,1.)).xyz;
          P=position*1000.;
          N=normalize(mat3(pose)*normal);
          if(softJoint.w!=0.)P.y=softJoint.w;
          if(softJoint.y>0.){
            mat4 dest=frames[int(softJoint.x)];
            // Root flexes about its own pivot in the palm's basis. Both frames
            // share the same translation after the pivot has been removed.
            vec3 end=softJoint.z<0.?pose[3].xyz+mat3(dest)*position
              :(dest*vec4(position-vec3(0.,softJoint.z,0.),1.)).xyz;
            W=mix(W,end,softJoint.y);
            N=normalize(mix(N,mat3(dest)*normal,softJoint.y));
          }
          fabric=dye;
          if(abs(joint-${torso.userData.slot}.)<.1 && dye.w<.5 && position.z<.62)fabric.w=-1.;
          if(sew04.z>0.){
            mat4 a=frames[int(sew04.x)],b=frames[int(sew04.y)];
            vec3 p=position-vec3(0.,0.,sew04.z);
            W=mix((a*vec4(position,1.)).xyz,(b*vec4(p,1.)).xyz,sew04.w);
            N=normalize(mix(mat3(a)*normal,mat3(b)*normal,sew04.w));
            fabric.w=-2.;
          }
          gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
          // Only the held items use the foreground depth band. World-space
          // anchors, the uncollected weapon, glass, and the sight stay put.
          if(joint>=${torch.userData.slot}.&&joint<${pistol.userData.slot}.)
            gl_Position.z-=carried*.095*gl_Position.w;
        }`,
      fragmentShader: `
        varying vec4 fabric;
        varying vec3 N,W,P;
        uniform float panel,opening,indoors,heat,soak,tailor,beamStrength;
        uniform vec3 contactPt;
        uniform sampler2D weave04;
        uniform vec3 ember,barrel,along;
        float hash(vec2 p){return fract(52.98*fract(dot(floor(p),vec2(.06711,.005837))));}
        float fibre(vec2 p){
          vec2 k=floor(p),f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hash(k),hash(k+vec2(1.,0.)),f.x),mix(hash(k+vec2(0.,1.)),hash(k+1.),f.x),f.y);
        }
        float bell(float x){return exp(-x*x);}
        void main(){
          vec3 v=normalize(cameraPosition-W),n=normalize(N);
          vec2 uv=vec2(P.x+.622*P.y,P.z-.47*P.y);
          float scale=max(fwidth(uv.x),fwidth(uv.y));
          float detail=1.-smoothstep(1.3,4.3,scale);
          float grain=mix(.5,hash(uv*1.48),detail);
          float skin=step(.5,fabric.w)*(1.-step(1.9,fabric.w));
          float metal=step(1.99,fabric.w)*(1.-step(2.5,fabric.w));
          float cloth=1.-step(.5,fabric.w);
          float nail=step(1.35,fabric.w)*skin;
          float bump=detail*mix(.041,.13,cloth);
          n=normalize(n+bump*vec3(grain-.5,hash(uv*1.6)-.5,hash(uv.yx)-.5));
          if(dot(n,v)<0.)n=-n;
          vec3 key=normalize(vec3(-.46,.79,.69)),fill=normalize(vec3(.6,-.5,.48));
          vec3 sky=mix(vec3(.41,.67,1.),vec3(.32,.912,1.)+opening*vec3(.27,.23,.46),indoors);
          vec3 ceiling=normalize(vec3(1.88,2.53,2.93)-W);
          vec3 glow=ember-W;
          float fire=heat/(.057+dot(glow,glow));
          float fresnel=pow(1.-max(.0,dot(v,n)),3.);
          float kd=max(.0,dot(n,key)),kf=max(.0,dot(n,fill));
          float spec=pow(max(.0,dot(n,normalize(v+key))),48.);

          float wet=soak*(1.-.67*cloth);

          float yarn=fibre(uv*.185);
          float weave=(1.-smoothstep(.49,1.63,scale))*(.67*cos(uv.y*3.18+.68*sin(uv.x*4.21))+.42*sin(uv.x*3.71));
          float selvedge=bell((P.z-302.)/1.4)*step(1.,length(P.xy)/34.);
          float spin=atan(P.z,P.x+.001)*57.;
          float knurl=cos(spin+P.y*1.71)*cos(P.y*1.71-spin);
          float scuff=fibre(vec2(uv.x*.137,uv.y*3.12));

          vec3 albedo=fabric.rgb*(1.+.22*(grain-.5)+.07*weave*cloth)*(1.-.33*wet);
          float tuck=sin(P.z*.027+1.55*sin(P.x*.037)+sin(.041*P.y));
          float ribbing=cos(P.z*.65+P.x*.076);
          float velour=(.91+.09*smoothstep(-1.,.24,tuck))*(1.+detail*.06*ribbing);
          albedo*=mix(1.,velour*(.84+.34*yarn+.15*weave+.34*selvedge),cloth);
          if(tailor>.5 && fabric.w<-.5){
            float bib=1.-step(1.5,-fabric.w);
            vec2 topUV=vec2(.5035-P.x*.00188,.016+.0016*P.z);
            vec2 armUV=vec2(.069+.047*sin(atan(P.y,P.x)+.28),.817-.00096*P.z);
            vec2 sewUV=clamp(mix(armUV,topUV,bib),.016,.988);
            float fleecy=texture2D(weave04,sewUV).g;
            float surface=mix(.69,smoothstep(.0,54.,P.y)*(1.-smoothstep(532.,638.,P.z)),bib);
            vec3 canvas=vec3(.91,.94,1.01)*pow(fleecy,1.9)*(.77+.19*grain);
            float ash=bell((P.x-1.)/3.7)*bib*smoothstep(25.,95.,P.y)*(1.-smoothstep(517.,564.,P.z));
            canvas+=vec3(.063,.066,.067)*ash*(.7+.27*cos(P.z*2.03));
            float shoulder=1.-smoothstep(-24.,80.,P.z);
            canvas=mix(canvas,mix(vec3(.034,.037,.04),canvas,.18),shoulder*(1.-bib));
            float piping=bell((abs(P.x)-152.+.26*(P.z-461.))/2.2)*smoothstep(385.,421.,P.z)*bib;
            float doubleSeam=bell((abs(P.x)-17.)/1.6)*bib*smoothstep(104.,131.,P.y);
            albedo=mix(albedo,canvas*(1.-wet*.34),surface*.82);
            albedo+=vec3(.012,.014,.016)*(piping+doubleSeam)*(.6+.4*sin(P.z*1.54));
          }
          albedo*=mix(1.,.92+.22*yarn+.11*knurl*detail+.09*scuff,metal);
          albedo*=1.+skin*.09*sin(.065*P.x+.084*P.y);
          float tip=smoothstep(62.,92.,P.y);
          float knuckle=bell((P.y-41.)/6.)+.7*bell((P.y-67.)/4.);
          float crease=bell((P.y-40.-.04*P.x*P.x)/.59)+bell((P.y-66.-.05*P.x*P.x)/.57);
          albedo*=1.+skin*(.127*(yarn-.5)-.271*crease*detail);
          albedo+=skin*vec3(.047,.009,.008)*(tip+.46*knuckle);
          albedo+=vec3(-.036,.024,.011)*skin*bell((P.x-4.+5.*sin(P.y*.076))/1.3)*smoothstep(8.,43.,P.y);
          vec3 diffuse=sky*(.081+.33*kd)+vec3(.079,.098,.165)*(.51+kf)*(1.-.37*indoors);
          diffuse+=vec3(.77,.87,.94)*max(0.,dot(n,ceiling))*panel*indoors;
          vec3 slant=normalize(vec3(.24,-.33,.91));
          float wrap=max(0.,dot(n,slant)*.68+.32);
          diffuse+=vec3(.074,.118,.155)*(.6+wrap)*cloth;
          diffuse+=vec3(.018,.037,.079)*skin*wrap;
          vec3 col=albedo*diffuse;
          float bounce=beamStrength*(1.-smoothstep(.061,.214,distance(contactPt,W)));
          col+=albedo*bounce*vec3(1.,.921,.831)*(.52+.85*max(0.,dot(n,v)));
          col*=1.+.076*cloth+.23*metal;
          col*=1.+skin*indoors*vec3(.17,.17,.14);
          float threadSheen=cloth*(.4+.6*grain)*(.62+.38*tuck);
          col+=sky*((.003+.011*kd+.042*wet+.027*threadSheen)*fresnel+(.008+.018*nail+.094*wet)*spec);
          col+=vec3(.023,.012,.008)*skin*(.38+.62*kf)*max(0.,dot(-key,n)+.39);
          float sheen=pow(max(0.,dot(n,normalize(v+fill))),42.);
          col+=vec3(.11,.224,.201)*sheen*(.028+metal*.59+.09*skin);
          col+=sky*metal*(.119+.11*knurl*detail)*pow(max(0.,dot(n,normalize(v+slant))),28.);
          col+=metal*sky*.048*pow(fresnel,.46)*(.78+.35*scuff);
          col+=skin*vec3(.012,.008,.006)*(1.-wrap);
          // Secondary skin folds shift over the tendons as the hand clenches.
          float wrinkles=.89*bell((P.y-37.9-.025*P.x*P.x-.47*yarn)/.39)+.61*bell((P.y-42.6-.021*P.x*P.x+.56*yarn)/.47)
             +.72*bell((P.y-64.-.03*P.x*P.x-.46*yarn)/.43);
          float valley=smoothstep(6.4,10.9,abs(P.x))*(1.-smoothstep(10.98,14.,abs(P.x)));
          col*=1.-skin*(1.-nail)*(.16*wrinkles*detail+.18*valley+.11*knuckle);
          col=mix(col,col*vec3(1.13,1.16,1.24)+.012*spec,nail);
          float grip=skin*smoothstep(.28,.85,abs(n.z));
          col*=1.-.09*grip;
          col+=cloth*vec3(.01,.012,.017)*smoothstep(.31,.76,wrap)*threadSheen;
          if(W.y>190.&&W.y<212.){
            col*=mix(vec3(.47,.48,.54),vec3(.78,.735,.59),metal);
            vec3 B=vec3(.623,194.945,4.57)-W;
            float k=1./(1.+8.*dot(B,B));
            vec3 R=normalize(B);
            col+=vec3(.44,.701,.553)*k*(albedo*max(dot(n,R),0.)+metal*.54*pow(max(dot(n,normalize(v+R)),0.),17.));
          }
          col+=fire*vec3(.721,.105,.036)*(albedo*(.08+max(0.,dot(n,normalize(glow+vec3(0.,0.,.001)))))+.022*fresnel);
          // Reflected window light is stopped by the torso on its far side.
          float slit=smoothstep(.19,.85,n.y+.25*n.z);
          float relief=(.52+.47*slit+.18*wrap);
          col*=mix(vec3(1.),vec3(1.02,.86,.77)*relief,indoors*cloth);
          col*=mix(vec3(1.),vec3(1.03,.82,.78)*(.65+.37*slit+.19*wrap),indoors*skin);
          col+=indoors*cloth*vec3(.006,.014,.017)*slit*fresnel;
          if(wet>.01&&W.y>117.&&W.y<174.){
            float sheen=pow(max(0.,dot(n,normalize(v+normalize(vec3(.19,.48,.77))))),24.);
            col+=vec3(.046,.076,.102)*wet*(.19*skin+.68*sheen+.176*wrap);
          }
          if(metal>.01){
             vec3 D=W-barrel;
             float a=dot(D,along);
             float span=1.-smoothstep(-.078,.019,a);
             if(fabric.w>2.32){
               // Subtle brushed facets on the grip, with a warm edge only
               // at the front lip when the emitter is powered.
               col*=vec3(.68,.637,.60);
               col+=vec3(.047,.045,.039)*spec*.65;
               col+=vec3(.335,.39,.361)*smoothstep(.115,.12,a)*beamStrength*(.12+fresnel);
             }
             col*=1.-.32*span*(1.-smoothstep(.022,.037,length(D-along*a)));
           }
           if(fabric.w>2.5)col=fabric.rgb;
          gl_FragColor=vec4(col,1.);
        }`,
    });
    const mesh = new T.Mesh(geo, material);
    mesh.name = "Visitor • shared pose";
    mesh.frustumCulled = false;
    mesh.layers.enable(1);
    mesh.visible = false;
    scene.add(mesh);
    const tip = V(),
      beam = V(),
      hands = [V(), V()],
      nailPosition = V();
    const axes = V(0, 1, 0),
      beamDir = V();
    // The thumb wraps around the bridge handline.
    const thumbFrame = (x, y, z) => {
      const axis = V(x, y, z).normalize(),
        edge = V()
          .crossVectors(axis, V(-1, 0, 0.09))
          .normalize();
      return Q().setFromRotationMatrix(
        new T.Matrix4().makeBasis(edge, axis, V().crossVectors(edge, axis)),
      );
    };
    function wrapThumb(a, b, c, d) {
      const base = thumbFrame(a, b, -1);
      return [
        base,
        base
          .clone()
          .invert()
          .multiply(thumbFrame(c, d, -1)),
      ];
    }
    const [railBase, railEnd] = wrapThumb(-0.711, -0.514, -0.417, 0.467);
    const print = negative ? negative(T, mesh, limbs, uniforms) : null;
    const railGrip = [
      [1.217, 0.471, 0.829],
      [1.313, 0.518, 0.78],
      [1.243, 0.47, 0.81],
      [1.025, 0.415, 0.927],
    ];
    const sDelta = V(),
      sAxis = V(),
      sJoint = V(),
      sX = V(),
      sY = V(),
      sZ = V(),
      sSight = V(),
      sEye = V(),
      sFlat = V(),
      sAlign = Q(),
      sView = Q(),
      sEuler = new T.Euler(0, 0, 0, "ZXY"),
      sMat = new T.Matrix4();
    const setRot = (out, x = 0, y = 0, z = 0) =>
      out.setFromEuler(sEuler.set(x, y, z, "ZXY"));
    function segment(b, a, end, length) {
      sDelta.subVectors(end, a);
      b.position.copy(a);
      b.scale.z = max(0.01, sDelta.length() / length);
      b.quaternion.setFromUnitVectors(Z, sDelta.normalize());
    }
    function solve(a, end, upper, lower, l1, l2, pole) {
      sAxis.subVectors(end, a);
      const d = max(0.001, sAxis.length());
      sAxis.normalize();
      const s = (d * d + l1 * l1 - l2 * l2) / (2 * d);
      const h = sqrt(max(0.0001, l1 * l1 - s * s));
      pole.addScaledVector(sAxis, -pole.dot(sAxis)).normalize();
      sJoint.copy(a).addScaledVector(sAxis, s).addScaledVector(pole, h);
      segment(upper, a, sJoint, l1);
      segment(lower, sJoint, end, l2);
      return sJoint;
    }
    function pose(l, curl, point = 0, lift = 0, thumbUp = 0, bend = 0) {
      l.fingers.forEach((chain, j) => {
        const squeeze = (j === 0 ? 1 - point : 1) * curl;
        const offset = [0.98, 1, 1.045, 1.08][j];
        chain[0].rotation.set(
          -1.39 * squeeze * offset + lift + 0.1 * bend,
          0.06 * (j - 1.4),
          (0.06 + 0.07 * lift) * (1.5 - j) * (1 - squeeze),
        );
        chain[1].rotation.x = -1.66 * squeeze * offset + 0.08 * bend;
        chain[2].rotation.x = -1.01 * squeeze * offset + 0.07 * bend;
      });
      l.thumb[0].rotation.set(
        mix(-0.34 - 0.56 * curl, -0.04, thumbUp),
        mix(-0.54 + curl * 0.35, 0, thumbUp),
        mix(0.76 - 0.94 * curl, 0.56, thumbUp),
        "ZXY",
      );
      l.thumb[1].rotation.x = mix(-0.13 - 0.76 * curl, 0.08, thumbUp);
    }
    // Dimensions remain tied to each prop's grip centre in local space.
    const visible = (b, state) => b.scale.setScalar(state ? 1 : 0.00001);
    let previous = null,
      heading = 0,
      lastTime = 0;
    let delayedPitch = 0,
      delayedYaw = 0,
      nearFocus = 3.16;
    // Use the ballistic trace for near-field focus, including the moving doors.
    function focusRange(eye, d, p, h) {
      if (eye.y > 190.04 && eye.y < 211.1 && h) {
        const localX = eye.x - QN.hallX,
          localY = eye.y - QN.hallY;
        const z =
          eye.z - QN.hallZ - (p.loft ? NightShift.elevation(localX) : 0);
        const ray = NightShift.trace(
          localX,
          localY,
          z,
          d.x,
          d.y,
          d.z,
          h.gate,
          3.16,
          h,
        );
        return max(0.245, ray.dist - (ray.kind === "gate" ? 0.167 : 0));
      }
      if (eye.x > 0 && eye.y < 5.05 && eye.y > 0) {
        let nearest = 3.16;
        for (const [gap, rate] of [
          [4 - eye.x, d.x],
          [eye.x, -d.x],
          [5 - eye.y, d.y],
          [eye.y, -d.y],
          [eye.z, -d.z],
        ]) {
          if (rate > 0.01) nearest = min(nearest, gap / rate);
        }
        if (d.x > 0.01) {
          const hit = (3.55 - eye.x) / d.x,
            y = eye.y + d.y * hit;
          if (hit > 0 && y > 2.41 && y < 3.57 && eye.z + d.z * hit < 1.85)
            nearest = min(nearest, hit);
        }
        return max(0.245, nearest);
      }
      return 3.16;
    }
    const lean = V();
    function contact(w) {
      if (w.target && w.gesture) {
        const point = V().copy(w.target);
        return point;
      }
      return null;
    }
    // Lean only the viewpoint and upper body, leaving the controller, facing
    // and pitch untouched.
    function approach(w, e) {
      if (!w || !e) return e;
      const g = w.gesture,
        t = w.gestureT || 0,
        dest = contact(w);
      const action = {
        door: [0.297, 1.35, 0.506, 0.347],
        box: [0.421, 1.1, 0.436, 0.336],
        torch: [0.301, 0.8, 0.411, 0.316],
        pickup: [0.545, 1.18, 0.492, 0.361],
        grab: [0.25, 0.72, 0.365, 0.392],
      }[g];
      lean.set(0, 0, 0);
      if (action && dest && !w.top && !(g === "grab" && w.haul)) {
        const [when, duration, m, clearance] = action;
        const amount =
          rise(t, 0, when) * (1 - rise(t, duration * 0.612, duration));
        const flat = sFlat.set(dest.x - e.x, dest.y - e.y, 0);
        const dist = flat.length();
        if (dist > m)
          lean
            .copy(flat)
            .multiplyScalar(
              (g === "pickup" ? min(0.412, dist - m) : dist - m) / dist,
            );
        if (g === "door") {
          lean.x = max(0.024 - e.x, lean.x);
          lean.y = min(4.866 - e.y, lean.y);
        }
        lean.z =
          g === "pickup"
            ? dest.z + clearance - e.z
            : min(0, dest.z + clearance - e.z);
        lean.multiplyScalar(amount);
        if (g === "pickup") {
          const a = atan2(flat.x, flat.y) - e.yaw,
            b = atan2(
              dest.z - e.z - lean.z,
              max(0.32, dist - Math.hypot(lean.x, lean.y)),
            );
          const follow = rise(t, 0.017, 0.47) * (1 - rise(t, 0.67, 1.18));
          e.yaw += atan2(sin(a), cos(a)) * follow;
          e.pitch += (b + 0.029 - e.pitch) * follow;
        }
      }
      e.x += lean.x;
      e.y += lean.y;
      e.z += lean.z;
      return e;
    }
    function update(w) {
      mesh.visible = !!w;
      if (!w) return;
      const fixed = w.reel?.view?.eye && !w.reel.view.hide ? w.eye() : null;
      const eye = fixed ? sEye.set(fixed.x, fixed.y, fixed.z) : camera.position,
        p = w.player || {},
        intro = w.intro ?? 9,
        awake = intro < 8.6;
      const time = w.time ?? intro,
        c = w.collapse ?? -1,
        top = !!w.top || c >= 0;
      const action = w.gesture || "",
        t = w.gestureT || 0,
        target = contact(w);
      const speed = p.runBlend ?? (p.running ? 1 : 0),
        pace = p.pace ?? (p.moving ? 1 : 0);
      const crouch = w.crouch || 0,
        sit = ease(p.sit || 0),
        rest = ease(w.rest || 0);
      const breath = sin(2.061 * time);
      const sight = camera.getWorldDirection(sSight);
      const yaw = fixed?.yaw ?? atan2(sight.x, sight.y),
        pitch = fixed?.pitch ?? Math.asin(max(-1, min(1, sight.z)));
      const dt = max(0, min(0.1, time - lastTime));
      const forward = top ? 0 : yaw;
      const delta = atan2(sin(forward - heading), cos(forward - heading));
      const cut =
        previous !== w ||
        time < lastTime ||
        time - lastTime > 0.24 ||
        top ||
        awake ||
        w.reach ||
        action ||
        sit > 0.001;
      // Keep a small difference between where the eyes and the shoulders
      // point. A single rapid turn never leaves the head behind the torso.
      if (cut) heading = forward;
      else
        heading =
          forward -
          max(-0.49, min(0.49, delta * Math.exp(-dt * (pace > 0.12 ? 19 : 9))));
      const settle = cut || w.reduced ? 0 : Math.exp(-dt * 12.5);
      const trailYaw = atan2(sin(delayedYaw - yaw), cos(delayedYaw - yaw));
      delayedYaw = yaw + max(-0.18, min(0.18, trailYaw * settle));
      delayedPitch =
        pitch + max(-0.16, min(0.16, (delayedPitch - pitch) * settle));
      previous = w;
      lastTime = time;
      const align = setRot(sAlign, 0, 0, -heading),
        view = setRot(sView, pitch, 0, -yaw);
      const local = (x, y, z, q = align, base = eye) =>
        V(x, y, z).applyQuaternion(q).add(base);
      const aimed = (x, y, z) => local(x, y, z, view);
      const dir = (x = 0, y = 0, z = 0, q = align) =>
        q.clone().multiply(rot(x, y, z));
      const floor = (x, y) =>
        p.loft
          ? QN.hallZ + NightShift.elevation(x - QN.hallX)
          : typeof QN !== "undefined" && QN.ground
            ? QN.ground(x, y)
            : 0;
      const floorZ = floor(eye.x, eye.y);
      const phase = p.gait ?? (p.distance || 0) * 4.65;
      const walking = pace * (1 - sit) * (top ? 0 : 1);
      const introFrame = intro < 1.8 ? intro : 1.8 + (intro - 1.8) * 0.844;
      const lean = rise(introFrame, 5.59, 6.31),
        stand = rise(introFrame, 6.06, 7.48);
      const rising = awake && stand < 0.999;
      const seated = sit > 0.02 && p.seated === "desk";
      const inBed = sit > 0.02 && p.seated === "bed";
      const leanAway =
        (awake ? 0.061 : 0.158) *
        rise(-pitch, 0.51, 1.37) *
        (1 - sit) *
        (top ? 0 : 1);
      const hip = local(
        0,
        -0.113 - 0.043 * crouch - leanAway,
        -0.714 + 0.033 * crouch,
      );
      const squat =
        rise(1.1 - eye.z + floorZ, 0, 0.38) * (awake || top || sit ? 0 : 1);
      if (squat > 0) hip.add(V(0, -0.219 * squat, 0).applyQuaternion(align));
      if (rising)
        hip.set(
          1.615 + 0.052 * lean + 0.357 * stand,
          1.01,
          0.552 + 0.408 * stand,
        );
      if (seated) hip.lerp(V(3.018, 0.877, 0.53), sit);
      if (inBed) hip.lerp(V(1.16, 1.07, 0.59), sit);
      if (action === "knee") hip.z = max(floorZ + 0.355, hip.z);
      else if (!w.swim && !w.fall && !top && !awake && !sit)
        hip.z = max(floorZ + 0.378, hip.z);
      const relax =
        (awake || top || sit || action || w.reach ? 0 : 1) *
        max(0, 1 - walking);
      const shoulder = local(
        -0.009 * relax,
        -0.065 - leanAway * 0.73,
        -0.24 + relax * (0.005 * breath - 0.001),
      );
      const torsoEnd = local(
        -0.003 * relax,
        -0.079 - leanAway + relax * (0.008 + 0.003 * breath),
        -0.144 + relax * 0.005 * breath,
      );
      segment(torso, hip, torsoEnd, 0.668);
      torso.quaternion.multiply(align);
      const reveal = rise(introFrame, 2.95, 3.68);
      torso.scale.x = torso.scale.y = inBed ? 1 - sit : reveal;
      if (reveal < 0.95) torso.scale.setScalar(0.00001);
      const occupied =
        top ||
        ["swim", "grab", "knee"].includes(action) ||
        (action === "plunge" && w.swim > 0.317) ||
        w.reach;
      const stow = max(w.stowed(), rise(p.y || 0, 401.4, 404.88));
      const torchOut = w.torchOwned && !occupied && stow < 1;
      const station = w.hall,
        armed = action === "pickup" || (station?.raise || 0) > 0;
      const travelling =
        p.y > 14 && !action && !w.swim && !w.fall && !w.reach && !top && !sit;
      const legsBelowFrame = travelling && pitch > -0.39;
      const loadTime = armed ? station.reload || 0 : 0;
      const regrip = envelope(loadTime, 0.385, 0.542, 1.083, 1.247);
      const carry = torchOut || action === "torch";
      const useLeft = !carry || regrip > 0.001;
      const useRight =
        armed ||
        !carry ||
        (!!action && action !== "torch") ||
        w.reel?.id === "threshold";
      const start = useLeft ? 0 : useRight ? rightArm : equipment;
      geo.setDrawRange(start, (legsBelowFrame ? torsoStart : all) - start);
      const halfHeight = 1 / camera.projectionMatrix.elements[5];
      visible(
        pistol,
        armed || (!!station && !station.picked && p.y > 180 && p.y < 215),
      );
      const getGun = action === "pickup" ? rise(t, 0.572, 1.117) : 1;
      const closing =
        action === "pickup"
          ? rise(t, 0.398, 0.577)
          : armed
            ? rise(station.raise, 0.01, 0.38)
            : 0;
      uniforms.carried.value = +!!torchOut;
      if (station && (!station.picked || action === "pickup")) {
        pistol.position.set(QN.hallX + 1.301, 194.513, QN.hallZ + 1.102);
        pistol.quaternion.copy(rot(0, -PI / 2, 1.491));
      }
      slide.position.y = 0;
      magazine.position.z = 0;
      visible(torch, torchOut);
      visible(bulb, torchOut && w.light);
      beamDir.set(0, 0, 0);
      uniforms.soak.value = w.wet ? 1 : 0;
      if (target && w.light && (action === "brace" || action === "turnKey"))
        uniforms.contactPt.value.copy(target);
      else uniforms.contactPt.value.set(0, 0, -33);
      uniforms.indoors.value = eye.x > 0 && eye.y < 5.1 ? 1 : 0;
      const press = rise(c, 8.4, 9.97) * (1 - rise(c, 9.98, 10.24));
      const detach = rise(c, 10.15, 10.58);
      const sling = envelope(loadTime, 0.044, 0.311, 1.22, 1.469);
      if (armed) {
        const h = station.raise,
          aim = station.ads || 0,
          reload = station.reload || 0;
        const shot = station.kick || 0,
          back = 1 - shot;
        const kick = sin(PI * back ** 0.39) * shot * (w.reduced ? 0.27 : 1);
        const change = envelope(reload, 0, 0.33, 1.09, 1.49),
          lock = envelope(reload, 1.09, 1.24, 1.25, 1.4);
        const tremor =
          (w.reduced
            ? 0
            : 0.0009 * sin(3.7 * time) + 0.003 * pace * sin(phase)) *
          (1 - 0.96 * aim);
        const drift = 1 - aim,
          run = speed * drift;
        const low = (station.lowReady || 0) * drift * (1 - shot) * (1 - change);
        const handPos = aimed(
          0.131 * drift + tremor + 0.009 * change + 0.026 * run + 0.032 * low,
          0.447 +
            0.079 * h -
            0.046 * kick -
            0.073 * change -
            0.077 * run -
            0.105 * low,
          -0.175 +
            0.089 * aim -
            0.45 * (1 - ease(h)) +
            0.021 * kick +
            0.003 * breath * drift +
            tremor +
            0.078 * change -
            0.064 * run +
            0.007 * lock -
            0.101 * low,
        );
        const q = view
          .clone()
          .multiply(
            rot(
              0.094 * drift +
                0.271 * kick -
                0.46 * (1 - h) +
                0.17 * change -
                0.41 * run -
                0.369 * low,
              -0.082 * drift + 0.746 * change + 0.08 * kick - 0.161 * low,
              0.19 * drift + 0.21 * run + 0.232 * change + 0.077 * low,
            ),
          );
        pistol.position.lerp(handPos, getGun);
        pistol.quaternion.slerp(q, getGun);
        if (action === "pickup") pistol.position.z += 0.163 * sin(PI * getGun);
        slide.position.y =
          -0.038 *
          max(
            envelope(back, 0, 0.113, 0.18, 0.46),
            lock,
            station.mag === 0 && !reload ? 0.99 : 0,
          );
        // Empty magazine clears the well before it falls below the frame.
        // Seat the replacement just below frame on the sound.
        const leave = rise(reload, 0.178, 0.469),
          seat = rise(reload, 0.52, 0.919);
        magazine.position.z = -0.319 * (leave - seat);
        magazine.position.x =
          -0.034 * envelope(reload, 0.531, 0.641, 0.658, 0.755);
        magazine.position.y = 0.19 * magazine.position.z;
        muzzle.copy(local(0, 0.163, 0.067, pistol.quaternion, pistol.position));
      }
      for (const [k, l] of limbs.entries()) {
        const s = l.side,
          right = s > 0;
        const phaseShift = phase + (right ? PI : 0);
        const lift = walking * max(0, sin(phaseShift));
        const hipSocket = local(s * 0.094, 0, 0, align, hip);
        const foot = local(
          s * 0.102,
          0.048 + walking * cos(phaseShift) * (0.31 + 0.136 * speed),
          0,
        );
        foot.z = floor(foot.x, foot.y) + 0.101 + lift * (0.082 + 0.096 * speed);
        const angle = 0.09 * s;
        let footQ = dir(-lift * 0.3, 0, -angle);
        if (Math.hypot(p.vx || 0, p.vy || 0) > 0.05 && walking > 0.05) {
          const travel = V(p.vx || 0, p.vy || 0, 0).normalize();
          foot
            .copy(local(s * 0.102, 0.023, 0))
            .addScaledVector(
              travel,
              cos(phaseShift) * (0.31 + 0.14 * speed) * walking,
            );
          foot.z =
            floor(foot.x, foot.y) + 0.101 + lift * (0.084 + 0.12 * speed);
        }
        // Synchronise stance to the same controller event that commits a
        // footprint. A planted sole stays in world space until toe-off.
        const last = p.contacts?.at(-1);
        if (
          last &&
          Number.isFinite(p.nextStep) &&
          walking > 0.001 &&
          !top &&
          !awake
        ) {
          const stride = 0.646 + 0.39 * speed;
          const q = clamp(1 - (p.nextStep - p.distance) / stride);
          const planted = (last.left ? -1 : 1) === s;
          const cycle = planted ? q : q + 1;
          const u = clamp((cycle - 0.48) / 1.52);
          const sweep = sin(u * PI);
          const along = (ease(u) * 2 - cycle) * stride;
          const travel = V(p.vx || 0, p.vy || 0, 0);
          if (travel.length() < 0.05) travel.copy(axes).applyQuaternion(align);
          travel.normalize();
          const next = local(0.101 * s, -0.04, 0).addScaledVector(
            travel,
            along,
          );
          if (planted) {
            const fixed = V(
              last.x - 0.04 * cos(last.angle),
              last.y - 0.04 * sin(last.angle),
              0,
            );
            next.lerp(fixed, 1 - rise(cycle, 0.48, 0.839));
          }
          next.z =
            floor(next.x, next.y) +
            0.101 +
            sweep * sweep * (0.093 + 0.132 * speed);
          foot.lerp(next, walking);
          footQ.slerp(
            dir(-0.35 * sweep * cos(PI * u), 0, -angle * sweep),
            walking,
          );
        }
        if (top) {
          foot.copy(
            local(
              s * (0.143 + 0.024 * rest),
              mix(s * 0.087, 0.368, rest),
              -1.519 + 0.411 * rest,
            ),
          );
          footQ = dir(-0.4 * detach, 0, -angle);
        }
        if (awake) {
          const step = rise(
            introFrame,
            3.69 + (right ? 0.3 : 0),
            4.82 + (right ? 0.3 : 0),
          );
          const a = V(
            2.104 + s * 0.031 + 0.134 * (1 - step),
            1.012 - s * 0.105,
            0.101 + 0.161 * (1 - step),
          );
          a.lerp(foot, rise(introFrame, 6.65, 7.51));
          foot.copy(a);
          footQ = rot(-0.198 * (1 - step), 0, -PI / 2 - s * 0.052).slerp(
            footQ,
            rise(introFrame, 6.49, 7.46),
          );
        }
        if (seated) foot.lerp(V(3.018 + s * 0.129, 1.36, 0.101), sit);
        if (inBed) foot.lerp(V(1.16 + s * 0.112, 1.957, 0.703), sit);
        if (action === "brace") {
          if (right)
            foot.lerp(
              V(
                -0.804,
                p.y + 0.169,
                QN.ground(p.x, p.y) + 0.077 - 0.64 * w.bridge.snatch,
              ),
              envelope(t, 2.164, 2.93, 4.64, 5.816),
            );
          else
            foot.lerp(
              V(-1.182, 100.575, QN.ground(p.x, p.y) + 0.038),
              envelope(t, 2.227, 2.75, 4.169, 5.748),
            );
        }
        if (action === "cable") {
          const f = ((p.y - 100.19) * Math.PI) / 0.284 + (right ? 0 : Math.PI);
          const advance = 0.154 * Math.cos(f);
          const step = V(
            -0.562 + s * 0.058,
            p.y + advance,
            QN.ground(p.x, p.y) + 0.002 + 0.077 * Math.max(0, Math.sin(f)),
          );
          foot.lerp(step, rise(t, 0, 0.633));
        }
        if (action === "knee") {
          const tuck = rise(t, right ? 2.081 : 2.424, right ? 2.94 : 3.361);
          const base = V(foot.x, p.y - 0.783 - 0.186 * s, eye.z - 0.789);
          base.lerp(
            local(
              0.142 * s,
              -0.32 + 0.386 * (right ? 1 : 0),
              floorZ + 0.09 - eye.z,
            ),
            tuck,
          );
          foot.lerp(base, 1 - rise(t, 3.016, 3.768));
        }
        if (action === "swim" || w.swim || action === "grab")
          foot.copy(local(s * 0.14, -0.792, -0.63 + 0.17 * sin(6 * time + s)));
        l.shoe.position.copy(foot);
        l.shoe.quaternion.copy(footQ);
        const kneePole = V((0.12 + 1.14 * squat) * s, 1, 0).applyQuaternion(
          awake ? rot(0, 0, -PI / 2) : align,
        );
        const knee = solve(
          hipSocket,
          foot,
          l.thigh,
          l.calf,
          0.424,
          0.436,
          kneePole,
        );
        if (action === "knee" && !right) {
          knee.lerp(
            local(-0.126, 0.093, 0.086 + floorZ - eye.z),
            envelope(t, 1.75, 2.24, 2.97, 3.682),
          );
          segment(l.thigh, hipSocket, knee, 0.424);
          segment(l.calf, knee, foot, 0.436);
        }
        const legs = reveal * (inBed ? 1 - sit : 1);
        l.shoe.scale.setScalar(legs);
        l.thigh.scale.x =
          l.thigh.scale.y =
          l.calf.scale.x =
          l.calf.scale.y =
            legs;
        // Default relaxed posture. Hands swing in opposition to the legs.
        let center = local(
          s * 0.252 - relax * (0.038 * s + 0.006 + 0.008 * sin(time * 0.86)),
          0.073 -
            0.225 * cos(phaseShift) * walking +
            0.086 * speed +
            relax * (0.032 * s + 0.008 * breath - 0.081),
          -0.836 +
            0.21 * speed +
            0.18 * crouch +
            relax * (-0.014 + 0.018 * s + 0.0055 * breath),
        );
        let orient = dir(
          -1.29 + 0.31 * speed - 0.18 * walking * cos(phaseShift),
          s * (1.13 - 0.13 * relax),
          0.08 * s,
        );
        let curl =
          0.211 +
          0.026 * sin(time * 1.67 + s) +
          speed * 0.19 +
          relax * (0.075 - 0.027 * s);
        let point = 0,
          thumb = 0,
          fingersUp = 0,
          railHold = 0;
        const blend = (dest, q, grip, a) => {
          center.lerp(dest, a);
          orient.slerp(q, a);
          curl = mix(curl, grip, a);
        };
        if (sit && seated)
          blend(
            knee.clone().add(V(0, -0.12, 0.088)),
            dir(-0.15, 0.1 * s),
            0.074,
            sit,
          );
        if (rest)
          blend(
            knee.clone().add(V(0.009 * s, -0.073, 0.107)),
            dir(-0.22, 0.4 * s, 0.165 * s),
            0.25,
            rest,
          );
        if (awake) {
          const plant = envelope(intro, 4.06, 4.58, 6.38, 7.3),
            cup = envelope(intro, 4.75, 5.64, 6.24, 7.05);
          const cold = w.reduced
            ? 0
            : sin(intro * 27.1) * envelope(intro, 4.46, 4.72, 5.14, 5.57);
          const palm = right
            ? V(1.687, 0.758, 0.606)
            : knee
                .clone()
                .add(
                  V(
                    -0.15 + 0.056 * plant - 0.014 * cup,
                    0.014 + 0.008 * cup + 0.0016 * cold,
                    0.159 - 0.052 * plant + 0.007 * cup + 0.0019 * cold,
                  ),
                );
          const weight = envelope(introFrame, 2.61, 3.95, 5.92, 7.37);
          const tense = envelope(introFrame, 4.61, 5.53, 5.81, 6.48);
          palm.x -= 0.013 * tense;
          palm.z -= 0.006 * tense;
          palm.y += s * 0.01 * tense;
          blend(
            palm,
            rot(
              -0.028 - 0.053 * tense + 0.098 * (1 - plant),
              s * (0.081 + 0.119 * cup) + 0.014 * cold,
              -1.378 + s * 0.115 * tense,
            ),
            0.101 + 0.086 * tense,
            weight,
          );
          fingersUp = 0.109 * weight * (1 - tense);
          thumb = 0.19 * weight;
        }
        if (!right && torchOut) {
          // Only the bezel and the upper tube enter the shot, always from
          // the bottom left. World contacts steer the light, never the prop.
          const natural = w.reduced ? 0 : 1 - stow;
          const stride = walking * natural;
          const step = stride * (0.0021 + 0.0018 * speed) * sin(phase - 0.52);
          const bounce =
            stride * (0.0013 + 0.0018 * speed) * sin(phase * 2 - 0.72);
          const tilt = (delayedPitch - pitch) * natural,
            turn = (delayedYaw - yaw) * natural;
          const tuck = armed ? station.ads || 0 : 0;
          const draw = action === "torch" ? 1 - rise(t, 0.44, 0.804) : 0;
          const dip =
            action === "brace"
              ? envelope(t, 2.44, 2.89, 4.88, 5.75)
              : w.reel?.id === "threshold"
                ? envelope(w.reel.t, 0.6, 1.35, 1.69, 2.38)
                : 0;
          const tube = aimed(
            -0.177 - 0.013 * tuck - 0.013 * draw + step + 0.012 * turn,
            0.249 + 0.42 * bounce,
            -0.235 * halfHeight -
              0.044 * tuck -
              0.064 * sling -
              0.116 * dip -
              0.147 * draw -
              0.43 * stow +
              0.00094 * breath * natural +
              bounce -
              0.011 * speed * natural +
              0.012 * tilt,
          );
          const q = view
            .clone()
            .multiply(
              rot(
                0.068 -
                  0.35 * stow -
                  0.14 * draw +
                  0.058 * tilt +
                  0.003 * stride * sin(phase * 2 - 0.49),
                -0.035 * turn,
                -0.09 - 0.068 * turn + 0.56 * step,
              ),
            );
          torch.position.copy(tube);
          torch.quaternion.copy(q);
          beam.copy(local(0, 0.126, 0, q, tube));
          beamDir.copy(axes).applyQuaternion(q);
          const live = w.reel ? 1 - rise(w.reel.t, -0.36, 0) : 1;
          const focus =
            live && !action ? focusRange(eye, sight, p, station) : 3.16;
          nearFocus = cut
            ? focus
            : mix(nearFocus, focus, 1 - Math.exp(-dt * 19));
          const convergence =
            live * (1 - rise(nearFocus, 1.06, 3.15)) * (1 - stow);
          if (convergence > 0.001 && !action) {
            const depth = beam.clone().sub(eye).dot(sight);
            const behind = max(0, depth + 0.112 - min(focus, nearFocus));
            if (behind > 0) beam.addScaledVector(sight, -behind);
            beamDir
              .lerp(
                aimed(0.002, 0.008 + nearFocus, -0.003)
                  .sub(beam)
                  .normalize(),
                convergence,
              )
              .normalize();
          }
          // Follow explicit subjects in the insert shots. The barrel never
          // crosses the horizon to follow a lock beside the camera.
          const direct = (subject, a) => {
            if (a > 0)
              beamDir.lerp(subject.sub(beam).normalize(), a).normalize();
          };
          if (target && action === "brace")
            direct(
              target.clone().add(V(-0.018, 0.041, 0.046)),
              envelope(t, 2.44, 3.18, 4.73, 5.828),
            );
          if (w.reel?.id === "threshold") {
            const age = w.reel.t;
            direct(
              V(0.118, 4.882, 1.417 - 0.109 * rise(age, 1.465, 1.85)),
              envelope(age, 0.32, 1.078, 1.961, 2.679),
            );
          }
          if (w.reel?.id === "unlock") {
            const side = rise(t, 0.899, 1.438) + rise(t, 1.932, 2.459) - 1;
            direct(
              V(-1.2 + 0.224 * side, 210.429, 4.558),
              envelope(w.reel.t, 0.008, 0.334, 3.286, 4.177),
            );
          }
        }
        if (!(right ? useRight : useLeft)) {
          l.hand.scale.setScalar(0);
          continue;
        }
        if (right && armed) {
          const taking = action === "pickup",
            a = taking ? rise(t, 0.135, 0.52) : closing;
          const draw = local(
            0.022,
            -0.009,
            -0.004,
            pistol.quaternion,
            pistol.position,
          );
          if (taking) {
            // Approach from above the tray, not through the front of the desk.
            center.z += 0.321 * envelope(t, 0.087, 0.28, 0.303, 0.513);
            draw.z +=
              0.154 * envelope(t, 0.146, 0.308, 0.362, 0.511) +
              0.007 * (1 - getGun);
          }
          blend(
            draw,
            pistol.quaternion.clone().multiply(rot(0, PI / 2)),
            0.19 + 0.65 * closing,
            a,
          );
        }
        if (!right && regrip > 0.001) {
          const tilt = pistol.quaternion;
          const off = magazine.position;
          const palm = local(
            off.x - 0.036,
            off.y - 0.003,
            off.z - 0.045,
            tilt,
            pistol.position,
          );
          palm.add(
            V(-0.084, 0, -0.32)
              .applyQuaternion(view)
              .multiplyScalar(rise(station.reload, 0.964, 1.163)),
          );
          blend(
            palm,
            tilt.clone().multiply(rot(-0.29, -PI / 2, 0.14)),
            0.76,
            regrip,
          );
        }
        if (w.reach?.edges) {
          const a = w.reach.t - (right ? 0.38 : 2.02);
          const grip = envelope(a, -0.31, 0, 1.4, 1.74);
          const seam = w.reach.edges[right ? 0 : 1].clone();
          seam.x += s * (0.019 - 0.018 * rise(a, 0, 1.46));
          seam.y -= 0.026;
          seam.z += 0.024 * sin(PI * rise(a, 0, 1.46));
          blend(
            seam,
            rot(1.36, s * 0.21, s * 0.37),
            0.69 * grip,
            envelope(a, -0.71, 0, 1.452, 1.982),
          );
        }
        if (right && target && action === "receiver") {
          const k = w.line.grab,
            grip = envelope(t, 0.362, 0.549, 4.569, 4.849),
            ear = envelope(t, 0.65, 1.39, 3.475, 4.64);
          const palm = target.clone();
          palm.z += 0.047 * (1 - ear);
          palm.x += 0.026 * (1 - grip);
          blend(
            palm,
            dir(
              0.031 + 0.457 * ear,
              -0.126 - 0.941 * ear,
              -0.231 + 0.626 * ear,
            ),
            0.101 + 0.749 * grip,
            k,
          );
          thumb = grip * 0.412;
        }
        if (right && target && action === "turnKey") {
          const u = t - Math.min(2, Math.floor((t + 0.006) / 1.02)) * 1.02;
          const grip = envelope(t, 0.058, 0.368, 2.973, 3.39),
            close = envelope(u, 0.17, 0.396, 0.832, 1.007);
          const turn = station.twist || 0;
          const wrist = target
            .clone()
            .add(
              V(
                0.027 - 0.027 * turn,
                -0.046 - 0.053 * (1 - close),
                0.004 + 0.012 * turn - 0.176 * (1 - close),
              ),
            );
          blend(
            wrist,
            dir(
              0.018 + 0.096 * turn,
              0.34 + 1.286 * turn,
              0.197 - 0.068 * turn,
            ),
            0.329 + 0.49 * close,
            grip,
          );
          thumb = 0.34 * close;
        }
        if (right && target && action === "breaker") {
          const g = envelope(t, 0.145, 0.529, 1.047, 1.465),
            curl = envelope(t, 0.426, 0.585, 0.915, 1.198);
          const wrist = target.clone();
          wrist.x -= 0.099 - 0.069 * curl;
          wrist.z += 0.152 - 0.096 * curl;
          wrist.y += 0.023;
          const roll = rise(t, 0.541, 0.905);
          blend(
            wrist,
            dir(
              -0.084 - 0.073 * roll,
              0.123 - 0.09 * roll,
              0.126 - 0.08 * roll,
            ),
            0.088 + 0.759 * curl,
            g,
          );
          thumb = 0.359 * curl;
        }
        if (right && target && (action === "brace" || action === "cable")) {
          const reflex = action === "brace";
          const reach = reflex
            ? envelope(t, 2.409, 2.812, 4.984, 5.854)
            : rise(t, 0.002, 0.357);
          const close = reflex
            ? envelope(t, 2.743, 2.998, 4.932, 5.431)
            : rise(t, 0.225, 0.401);
          railHold = reach * close;
          const slope =
            typeof Bridge04 === "undefined"
              ? 0
              : atan2(
                  Bridge04.railHeight(target.y + 0.035) -
                    Bridge04.railHeight(target.y - 0.035),
                  0.07,
                );
          const around = rot(slope)
            .multiply(rot(0, 0, -PI / 2))
            .multiply(
              rot(
                0.265 +
                  0.116 * close +
                  0.156 * (reflex ? w.bridge?.snatch || 0 : 0),
              ),
            );
          const grip = local(0, -0.0066, 0.043, around, target);
          grip.z += 0.104 * (1 - close);
          if (reflex) {
            grip.y -= 0.104 * (1 - close);
            grip.z -= 0.203 * envelope(t, 2.395, 2.535, 2.581, 2.721);
          }
          // Palm across the line, fingertips curling around the far edge.
          blend(grip, around, 0.096 + 0.804 * close, reach);
          thumb = close * 0.321;
          fingersUp = (1 - close) * reach * 0.252;
        }
        if (right && target && action === "door") {
          const touch = rise(t, 0, 0.38) * (1 - rise(t, 0.999, 1.35));
          const destination = target
            .clone()
            .add(local(0, -0.026, 0.033, align, V()));
          if (w.reel) {
            const seat = rise(t, 0.235, 0.414) * (1 - rise(t, 0.854, 1.136));
            const roll = rise(t, 0.36, 0.59) * (1 - rise(t, 0.84, 1.09));
            destination.x += 0.034 - 0.032 * seat;
            destination.y -= 0.023 * roll;
            center.z += 0.052 * envelope(t, 0, 0.16, 0.29, 0.51);
            destination.z += 0.058 * (1 - seat) + 0.004 * seat;
            blend(
              destination,
              dir(
                -0.34 + 0.24 * seat,
                0.169 + 0.222 * roll,
                0.159 + 0.112 * roll,
              ),
              0.132 + 0.614 * seat,
              touch,
            );
            thumb = 0.27 * seat;
          } else blend(destination, dir(0.02, 0.41, -0.14), 0.781, touch);
        }
        if (right && w.reel?.id === "threshold") {
          const age = w.reel.t,
            k = envelope(age, 1.176, 1.521, 1.677, 2.398);
          const retract = rise(age, 1.393, 1.895);
          blend(
            aimed(
              0.138 + 0.073 * retract,
              0.314 - 0.063 * retract,
              -0.071 - 0.067 * retract,
            ),
            view.clone().multiply(rot(0.713 - 0.44 * retract, 1.89, -0.194)),
            0.113 + 0.074 * retract,
            k,
          );
          fingersUp = 0.262 * k;
        }
        if (right && action === "point") {
          const a = envelope(t, 0, 0.34, 0.71, 1.1);
          const toward = target
            ? target.clone().sub(shoulder).normalize()
            : sight.clone();
          const q = Q().setFromUnitVectors(axes, toward);
          blend(
            local(0.125, 0, -0.076, align, shoulder).addScaledVector(
              toward,
              0.607,
            ),
            q,
            0.74,
            a,
          );
          point = a;
        }
        if (right && action === "knock") {
          const strike = envelope(t, 0, 0.2, 0.218, 0.45);
          const ice = target?.clone() || local(0.098, 0.47, 0);
          ice.z = target ? target.z : floor(ice.x, ice.y);
          blend(
            ice.add(V(0, 0, 0.046 + (1 - strike) * 0.195)),
            dir(-0.41, 0.26),
            0.97,
            envelope(t, 0, 0.155, 0.266, 0.45),
          );
        }
        if (action === "plunge") {
          const e = rise(t, right ? 0.044 : 0.257, right ? 0.297 : 0.479);
          const punch = envelope(t, 0.107, 0.313, 0.526, 0.969);
          const palm = aimed(
            s * (0.287 + 0.063 * punch),
            0.388 + 0.074 * punch,
            -0.098 + 0.145 * punch,
          );
          blend(
            palm,
            view
              .clone()
              .multiply(rot(-0.136 + 0.251 * e, 0.13 * s, -0.184 * s)),
            0.074,
            e,
          );
          fingersUp = 0.24 * punch;
          thumb = 0.191 * e;
        }
        if (action === "swim") {
          const cycle = time * 3.88 + s * PI * 0.42;
          blend(
            aimed(
              s * (0.292 + 0.108 * sin(cycle)),
              0.428 + 0.202 * cos(cycle),
              -0.095 + 0.109 * sin(cycle),
            ),
            view.clone().multiply(rot(0.24 * sin(cycle), s * 0.42, -s * 0.49)),
            0.04,
            1,
          );
        }
        if (action === "grab" || action === "knee") {
          if (w.hole && w.haul) {
            const [x, y] = w.hole,
              k = action === "knee",
              u = k ? t : 0;
            const contact = k
              ? 1
              : rise(t, right ? 0.017 : 0.157, right ? 0.403 : 0.631);
            const a = rise(u, right ? 0.672 : 1.042, right ? 1.191 : 1.739);
            const b = rise(u, right ? 1.703 : 2.011, right ? 2.364 : 2.624);
            const off = right ? 0.167 : -0.203;
            const slip = envelope(u, 0.497, 0.856, 0.918, 1.22);
            const z =
              1.421 +
              0.094 * rise(u, 0, 0.427) -
              0.046 * slip +
              0.064 * a -
              0.098 * b;
            const dest = V(
              x + off + 0.051 * s * a - 0.029 * slip,
              y +
                0.069 +
                0.084 * rise(u, 0.153, 0.633) -
                0.129 * slip +
                0.473 * a +
                0.666 * b,
              z + 0.095 * sin(PI * a) + 0.11 * sin(PI * b),
            );
            if (!k) dest.z += 0.089 * sin(PI * contact);
            const ext = k
              ? 1 - rise(u, right ? 2.273 : 2.826, right ? 3.087 : 3.466)
              : contact;
            const load = rise(k ? 1 : t, 0.337, 0.64) * (1 - 0.729 * slip);
            if (!k)
              blend(
                aimed(s * 0.297, 0.252, -0.14),
                view.clone().multiply(rot(0.31, 0.28 * s, -0.24 * s)),
                0.079,
                1,
              );
            blend(
              dest,
              rot(0.093 - 0.271 * load + 0.19 * slip, 0.119 * s, -s * 0.233),
              0.064 + 0.245 * load,
              ext,
            );
            thumb = 0.229 * load;
            fingersUp = 0.194 * (1 - load) * ext;
            if (k && right) {
              const check = envelope(t, 2.593, 3.098, 3.411, 4.04);
              const shiver = w.reduced ? 0 : 0.014 * sin(41 * u);
              blend(
                aimed(0.103 + shiver * 0.436, 0.419, -0.061 + shiver * 0.432),
                view.clone().multiply(rot(0.48, -2.61 + shiver, -0.39)),
                0.259 + shiver * 3.4,
                check,
              );
              thumb += 0.161 * check;
            }
          } else {
            const dest = target?.clone() || local(0.0, 0.463, floorZ - eye.z);
            dest.add(V(s * 0.165, 0.027, 0.031));
            blend(
              dest,
              dir(-0.089, s * 0.056, -0.17 * s),
              0.162,
              action === "knee" ? 1 - rise(t, 0.863, 1.35) : rise(t, 0, 0.27),
            );
          }
        }
        if (top) {
          // Lose balance as the ridge shears away. Both hands reach for air.
          const brace = rise(c, 7.76 + (right ? 0.19 : 0), 9.25);
          const recoil = rise(c, 9.31, 10.34);
          blend(
            local(
              s * (0.26 + 0.053 * recoil),
              0.465 + 0.086 * recoil,
              -0.42 + 0.144 * recoil,
            ),
            rot(0.17 + 0.54 * recoil, -0.21 * s, 0.23 * s),
            0.09,
            brace,
          );
          fingersUp = 0.19 * brace + 0.12 * recoil;
          if (detach > 0) {
            const release = rise(c, 10.48, 12.39),
              drop = rise(c, 12.33, 13.77);
            const wind = local(
              s * (0.219 + 0.081 * drop),
              0.624 - 0.185 * release,
              -0.209 + 0.347 * release - 0.514 * drop,
            );
            blend(
              wind,
              rot(0.42 * release, -0.13 * s, s * 0.17),
              0.178,
              detach,
            );
            fingersUp *= 1 - release;
          }
        }
        pose(l, curl, point, fingersUp, thumb, 0.13 * breath);
        if (awake && !right) {
          // The hand lands heel first. The little finger takes the weight
          // last and is the first to release when the hips come forward.
          const put = envelope(intro, 3.48, 4.35, 6.46, 7.34);
          l.fingers.forEach((chain, j) => {
            const settle = rise(intro, 4.33 + 0.065 * j, 4.65 + 0.057 * j);
            const squeeze = envelope(
              intro,
              4.99 + 0.107 * j,
              5.73 + 0.086 * j,
              6.43 - 0.083 * j,
              6.92 - 0.091 * j,
            );
            const twitch = w.reduced
              ? 0
              : sin(19.73 * intro + j * 0.91) *
                envelope(intro, 4.27, 4.63, 4.96, 5.26);
            const curve = 0.105 + 0.052 * Math.abs(j - 1.2) + 0.029 * j;
            chain[0].rotation.x = mix(
              chain[0].rotation.x,
              0.212 * (1 - settle) -
                curve * settle -
                0.07 * squeeze +
                0.044 * twitch,
              put,
            );
            chain[0].rotation.z = mix(
              chain[0].rotation.z,
              [0.157, 0.046, -0.044, -0.172][j] * (1 - 0.43 * squeeze),
              put,
            );
            chain[1].rotation.x = mix(
              chain[1].rotation.x,
              -0.194 -
                0.057 * j -
                (0.27 + 0.061 * j) * squeeze +
                0.052 * twitch,
              put,
            );
            chain[2].rotation.x = mix(
              chain[2].rotation.x,
              -0.047 - 0.061 * j - 0.143 * squeeze,
              put,
            );
          });
          const tense = envelope(intro, 5.28, 5.98, 6.21, 6.86);
          l.thumb[0].rotation.set(
            -0.23 - 0.25 * tense,
            -0.68 - 0.42 * tense,
            0.97 - 0.213 * tense,
            "ZXY",
          );
          l.thumb[1].rotation.x = -0.201 - 0.162 * tense;
        }
        if (top && c >= 8.15 && !w.reduced) {
          const flex = envelope(c, right ? 9.06 : 8.35, 9.88, 10.42, 11.13);
          const pull = envelope(c, 10.39, 11.57, 12.64, 13.39);
          l.fingers.forEach((chain, j) => {
            const grip = envelope(
              c,
              9.19 + 0.123 * j,
              9.87 + 0.117 * j,
              10.26 + 0.13 * j,
              10.79 + 0.129 * j,
            );
            chain[0].rotation.z += (0.081 * flex + 0.177 * pull) * (1.34 - j);
            chain[0].rotation.x += 0.21 * pull - 0.14 * grip;
            chain[1].rotation.x -=
              (0.34 + 0.17 * j) * grip + 0.128 * sin(c * 4 + j) * pull;
            chain[2].rotation.x -= 0.46 * grip;
          });
          l.thumb[0].rotation.z += 0.309 * pull - 0.22 * flex;
        }
        if (right && armed && !railHold) {
          const angles = [
            [0.38 + 0.18 * (station.kick || 0), 0.73, 0.87],
            [1.339, 1.105, 0.785],
            [1.236, 1.198, 0.831],
            [1.05, 1.275, 1.04],
          ];
          l.fingers.forEach((chain, j) =>
            chain.forEach((ph, i) => {
              ph.rotation.x = mix(ph.rotation.x, -angles[j][i], closing);
            }),
          );
          const base = Q().setFromUnitVectors(
            axes,
            V(-0.37, 0.45, -0.99).normalize(),
          );
          const end = base
            .clone()
            .invert()
            .multiply(
              Q().setFromUnitVectors(axes, V(0.18, 0.91, -0.33).normalize()),
            );
          l.thumb[0].quaternion.slerp(base, closing);
          l.thumb[1].quaternion.slerp(end, closing);
        }
        if (railHold > 0) {
          l.fingers.forEach((chain, j) =>
            chain.forEach((ph, i) => {
              ph.rotation.x = mix(ph.rotation.x, -railGrip[j][i], railHold);
              ph.rotation.y *= 1 - railHold;
              ph.rotation.z *= 1 - railHold;
            }),
          );
          l.thumb[0].quaternion.slerp(railBase, railHold);
          l.thumb[1].quaternion.slerp(railEnd, railHold);
        }
        const wrist = local(0, -0.06, 0, orient, center);
        const liftShoulder = 0;
        const socket = local(
          s * (0.173 - 0.013 * relax * (1 - liftShoulder)),
          relax * mix(0.016 + 0.009 * s, 0.012 + 0.007 * s, liftShoulder),
          relax *
            (mix(-0.024 + 0.009 * s, 0.007 * s, liftShoulder) +
              0.005 * sin(time * 1.73 + s)),
          align,
          shoulder,
        );
        const reach = wrist.distanceTo(socket);
        // Scale only unreachable data from optional props. Summit and keyboard
        // contacts use world anchors even if the camera is looking elsewhere.
        if (
          reach > 0.725 &&
          !top &&
          !w.reach &&
          action !== "grab" &&
          action !== "knee" &&
          action !== "swim" &&
          !railHold &&
          !(right && armed) &&
          !(regrip > 0.001 && !right)
        )
          wrist.lerp(socket, 1 - 0.725 / reach);
        const elbowPole = V(
          s * (0.473 - 0.186 * relax),
          -0.28 - 0.41 * relax,
          -1,
        ).applyQuaternion(align);
        solve(socket, wrist, l.upper, l.fore, 0.337, 0.31, elbowPole);
        // The shortest rotation from +Z is singular for a hanging sleeve.
        // Give the sleeve a stable forward axis even at rest.
        for (const bone of [l.upper, l.fore, l.calf, l.thigh]) {
          sZ.set(0, 0, 1).applyQuaternion(bone.quaternion);
          sX.set(-1, 0, 0).applyQuaternion(align);
          sY.crossVectors(sZ, sX);
          if (sY.lengthSq() > 0.008) {
            sY.normalize();
            sX.crossVectors(sY, sZ);
            bone.quaternion.setFromRotationMatrix(sMat.makeBasis(sX, sY, sZ));
          }
        }
        l.hand.position.copy(wrist);
        l.hand.quaternion.copy(orient);
        const enabled = reveal * (inBed ? 1 - sit : 1);
        l.hand.scale.set(s * enabled, enabled, enabled);
        l.fore.scale.x =
          l.fore.scale.y =
          l.upper.scale.x =
          l.upper.scale.y =
            enabled;
        hands[k].copy(local(0, 0.06, 0, orient, wrist));
      }
      if (torchOut) {
        uniforms.barrel.value.copy(torch.position);
        uniforms.along.value.copy(axes).applyQuaternion(torch.quaternion);
      } else uniforms.barrel.value.set(0, 0, -72);
      uniforms.ember.value.copy(tip);
      uniforms.heat.value = 0;
      if (armed && station.flash) {
        uniforms.ember.value.copy(muzzle);
        uniforms.heat.value = (w.flashes ? 0.011 : 0.086) * station.flash;
      }
      root.updateMatrixWorld(true);
      print?.(useRight);
      nailPosition
        .set(0, 0.018, 0.009)
        .applyMatrix4(limbs[1].thumb[1].matrixWorld);
    }
    return {
      update,
      approach,
      mesh,
      tip,
      beam,
      beamDir,
      muzzle,
      nail: nailPosition,
      hands,
      get heading() {
        return heading;
      },
    };
  }
  return { create, stamp };
})();

export { Body04 };
