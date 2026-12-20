import { Chase } from "./chase.js";

// The carrier has no passengers inside. Its undercarriage is the animal's
// resting place. Build the folded figure once and pose it with 28 matrices.
// No mesh streaming, CPU skinning, shadow pass or per-limb draw calls.
export function passenger(T, root, U, q) {
  const { sin, cos, max, min, hypot, PI, sqrt } = Math,
    tau = PI * 2;
  const V = (...a) => new T.Vector3(...a);
  const M = () => new T.Matrix4();
  const mix = (a, b, t) => a + (b - a) * t;
  const vec = [],
    paint = [],
    bone = [],
    tri = [];
  const bones = Array.from({ length: 28 }, M);
  let seed = 513991,
    slot = 0;
  const rnd = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  // Material channels are linear albedo and surface wetness.
  const husk = [0.097, 0.082, 0.079, 0.655],
    skin = [0.266, 0.149, 0.127, 0.716],
    ash = [0.34, 0.281, 0.237, 0.634],
    charcoal = [0.032, 0.031, 0.033, 0.73],
    steel = [0.053, 0.061, 0.068, 0.88],
    horn = [0.144, 0.113, 0.094, 0.85],
    tooth = [0.417, 0.392, 0.303, 0.864],
    seam = [0.118, 0.009, 0.005, 0.92],
    tissue = [0.133, 0.02, 0.019, 0.94],
    gum = [0.116, 0.021, 0.028, 0.94],
    strand = [0.31, 0.196, 0.143, 0.71],
    throat = [0.012, 0.0014, 0.0012, 0.22],
    lacquer = [0.017, 0.012, 0.009, 0.983];
  function rings(rows, n, dye, point) {
    const i = bone.length;
    for (let j = 0; j <= rows; j++)
      for (let k = 0; k < n; k++) {
        const p = point(j / rows, (k / n) * tau);
        const m = p[3] ?? 1;
        vec.push(p[0], p[1], p[2]);
        paint.push(dye[0] * m, dye[1] * m, dye[2] * m, dye[3]);
        bone.push(slot);
        if (j < rows) {
          const a = i + j * n + k,
            b = i + j * n + ((k + 1) % n);
          tri.push(a, b, a + n, b, b + n, a + n);
        }
      }
  }
  function oval(d, x, y, z, w, l, h, detail = 10, bend = null) {
    rings(max(4, Math.floor(detail * 0.66)), detail, d, (s, a) => {
      const b = (s - 0.5) * PI,
        t = cos(b),
        i = t * cos(a),
        j = t * sin(a),
        k = sin(b);
      return bend
        ? bend(i, j, k)
        : [x + w * i, y + l * j, z + h * k, 0.91 + 0.09 * k];
    });
  }
  // Parallel-transport the ring around a varying-radius spline. The same
  // sampler makes the spine, bound wires, finger bones and the hooked teeth.
  const cNorm = V(),
    cSide = V(),
    cAxisX = V(1, 0, 0),
    cAxisY = V(0, 1, 0);
  function cord(d, path, n = 7, slices = 0, ridge = 0) {
    const curve = new T.CatmullRomCurve3(path.map((a) => V(...a.slice(0, 3))));
    let p,
      hasNormal = false,
      tangent,
      r,
      width,
      c;
    const steps = slices || (path.length - 1) * 2;
    rings(steps, n, d, (u, a) => {
      if (a === 0) {
        p = curve.getPoint(u);
        tangent = curve.getTangent(u);
        if (!hasNormal) {
          cNorm.copy(Math.abs(tangent.x) < 0.86 ? cAxisX : cAxisY);
          hasNormal = true;
        }
        cSide.crossVectors(tangent, cNorm).normalize();
        cNorm.crossVectors(cSide, tangent).normalize();
        const k = u * (path.length - 1),
          j = min(path.length - 2, Math.floor(k)),
          p0 = path[j],
          p1 = path[j + 1];
        r = mix(p0[3], p1[3], k - j);
        width = mix(p0[4] ?? p0[3], p1[4] ?? p1[3], k - j);
        c = mix(p0[5] ?? 1, p1[5] ?? 1, k - j);
      }
      const stria =
        1 + ridge * (0.58 * sin(a * 5 + u * 3.4) + 0.42 * cos(u * 42 + a * 3));
      const i = r * cos(a) * stria,
        j = width * sin(a) * stria;
      return [
        p.x + cNorm.x * i + cSide.x * j,
        p.y + cNorm.y * i + cSide.y * j,
        p.z + cNorm.z * i + cSide.z * j,
        c * (1 - 0.91 * ridge + 0.098 * cos(a * 3 + u * 7)),
      ];
    });
  }
  // A barrel chest narrowing into a rope-bound waist. Open spaces between
  // pairs of ribs let the snow and backlight through its silhouette.
  cord(
    husk,
    [
      [0, -1.24, 0.06, 0.003],
      [0, -1.086, 0.04, 0.211, 0.173],
      [0, -0.863, 0.064, 0.379, 0.212],
      [0.06, -0.541, 0.024, 0.337, 0.245],
      [0.047, -0.171, -0.018, 0.427, 0.294],
      [0, 0.143, -0.02, 0.496, 0.325],
      [0, 0.392, -0.05, 0.469, 0.282],
      [0, 0.62, -0.094, 0.28, 0.221],
      [0, 0.718, -0.089, 0.001],
    ],
    24,
    27,
    0.056,
  );
  for (let j = 0; j < 15; j++) {
    const v = j / 14,
      y = -1.08 + v * 1.65,
      z = 0.227 + 0.111 * sin(v * PI);
    const x = 0.044 * sin(v * 4.8);
    oval(j % 3 === 0 ? ash : skin, x, y, z, 0.115, 0.085, 0.093, 9);
    cord(charcoal, [
      [x, y, z, 0.036],
      [x + 0.013, y - 0.13, z + 0.119, 0.041],
      [x - 0.024, y - 0.204, z + 0.138, 0.003],
    ]);
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 9; j++) {
      const y = -0.87 + 0.157 * j,
        sw = 0.31 + 0.23 * sin((j + 1) * 0.277);
      cord(
        j % 2 === 0 ? skin : ash,
        [
          [s * 0.057, y, 0.198, 0.037],
          [s * (sw - 0.115), y - 0.074, 0.231, 0.066, 0.054],
          [s * sw, y - 0.094, 0.044, 0.067, 0.058],
          [s * (sw + 0.028), y - 0.035, -0.176, 0.043],
          [s * (sw - 0.123), y + 0.014, -0.347, 0.037],
          [s * (sw - 0.247), y - 0.039, -0.444 - 0.034 * sin(j * 3), 0.004],
        ],
        9,
        12,
        0.061,
      );
      if (j % 2 === 0)
        cord(seam, [
          [s * (sw - 0.025), y, 0.123, 0.023],
          [s * (sw - 0.004), y, -0.26, 0.031],
          [s * 0.071, y + 0.17, -0.304, 0.003],
        ]);
    }
    for (let k = 0; k < 12; k++) {
      const j = k * 0.024,
        sag = 0.11 + rnd() * 0.26;
      cord(
        k % 4 === 0 ? steel : k % 2 ? charcoal : strand,
        [
          [s * (0.319 + j * 0.61), 0.462, 0.091, 0.02],
          [s * (0.417 + j * 0.68), 0.12, -sag * 0.9, 0.015],
          [s * (0.38 - j * 0.56), -0.58, -sag, 0.014],
          [s * (0.293 - j * 0.62), -1.04, -0.102, 0.015],
          [s * (0.18 - j * 0.64), -1.499, -0.01, 0.003],
        ],
        4,
        12,
      );
    }
    // Tension bands and old throttle cables pin the haunches in place.
    for (let j = 0; j < 5; j++)
      cord(
        j % 2 === 0 ? steel : charcoal,
        [
          [s * 0.084, -0.875, -0.02, 0.037],
          [s * 0.34, -1.03, 0.127, 0.039],
          [s * (0.523 + 0.043 * j), -0.77, 0.21 - 0.033 * j, 0.03],
          [s * 0.62, -0.439, -0.077, 0.023],
          [s * 0.353, -0.322, -0.29, 0.027],
          [s * 0.017, -0.383, -0.205, 0.019],
        ],
        6,
        14,
      );
  }
  // The neck, cranium and lower jaw have independent axes. The temple seams
  // never change colour to signal an attack. The teeth part before the sound.
  slot = 1;
  cord(
    skin,
    [
      [0, -0.126, -0.03, 0.216],
      [0, 0.072, 0.052, 0.322, 0.24],
      [0, 0.368, 0.066, 0.23, 0.237],
      [0, 0.584, -0.037, 0.244, 0.198],
      [0, 0.679, -0.084, 0.105],
    ],
    15,
    14,
    0.087,
  );
  for (let j = 0; j < 12; j++) {
    let a = (tau * j) / 12,
      x = cos(a),
      z = sin(a);
    cord(
      j % 2 === 0 ? tissue : husk,
      [
        [x * 0.227, 0.012, z * 0.21, 0.047],
        [x * 0.297, 0.173, z * 0.232, 0.058],
        [x * 0.247, 0.368, z * 0.241, 0.031],
        [x * 0.107, 0.607, z * 0.19 - 0.019, 0.012],
      ],
      7,
    );
  }
  slot = 2;
  oval(ash, 0, 0, 0, 1, 1, 1, 36, (i, j, k) => {
    // A broad sutured occiput. No readable human eyes.
    const orbit = Math.exp(
      -(((Math.abs(i) - 0.48) * 6.1) ** 2 + (k * 8 - 0.32) ** 2),
    );
    const plane =
      1 - 0.241 * j - 0.26 * max(-k, 0) + 0.091 * sin(12 * k + 4 * i + 2 * j);
    const tear =
      0.86 + 0.087 * sin(i * 28 + k * 7) + 0.061 * sin(i * 41 + j * 17);
    return [
      0.301 * i * plane,
      0.116 + 0.36 * j - 0.089 * orbit + 0.012 * cos(k * 19 + i * 11),
      0.112 + 0.357 * k + 0.027 * cos(i * 9 + 3 * j),
      tear * (1 - 0.922 * orbit) * (0.72 + 0.28 * k),
    ];
  });
  oval(throat, 0, 0.236, -0.113, 0.201, 0.109, 0.217, 22);
  // Split palate and dark throat behind the tendons. Keep the glint broken
  // along the gum line, especially at grazing flashlight angles.
  for (let k = 0; k < 13; k++) {
    const u = (k - 6) * 0.025;
    cord(
      k % 3 === 1 ? tissue : seam,
      [
        [u * 0.86, 0.206, -0.1, 0.014],
        [u * 0.91, 0.257, -0.057, 0.022],
        [u, 0.388, -0.023, 0.023],
        [u * 0.75, 0.423, -0.041, 0.008],
      ],
      7,
    );
  }
  for (const s of [-1, 1]) {
    cord(
      ash,
      [
        [s * 0.137, -0.154, 0.098, 0.073],
        [s * 0.286, 0.067, 0.037, 0.091],
        [s * 0.237, 0.277, -0.047, 0.079],
        [s * 0.166, 0.408, -0.118, 0.049],
        [s * 0.114, 0.433, -0.14, 0.017],
      ],
      11,
      12,
      0.112,
    );
    cord(
      charcoal,
      [
        [s * 0.046, 0.397, 0.171, 0.024],
        [s * 0.152, 0.357, 0.12, 0.065, 0.037],
        [s * 0.249, 0.251, 0.085, 0.047],
        [s * 0.285, 0.112, 0.101, 0.007],
      ],
      10,
    );
    cord(
      husk,
      [
        [s * 0.013, 0.477, 0.156, 0.013],
        [s * 0.087, 0.431, 0.177, 0.045],
        [s * 0.207, 0.343, 0.181, 0.047],
        [s * 0.311, 0.139, 0.213, 0.018],
      ],
      9,
      12,
    );
    for (let k = 0; k < 5; k++) {
      const z = 0.124 + k * 0.029;
      cord(
        k === 0 ? tissue : skin,
        [
          [s * 0.113, 0.419, z - 0.038, 0.006],
          [s * 0.206, 0.343, z, 0.014],
          [s * 0.248, 0.084, z + 0.032, 0.028],
          [s * 0.133, -0.181, z + 0.014, 0.001],
        ],
        6,
        9,
      );
    }
    // Two free mandibles sweep backwards into the cable shroud.
    cord(
      horn,
      [
        [s * 0.217, 0.101, -0.071, 0.086],
        [s * 0.313, 0.221, -0.097, 0.054],
        [s * 0.349, 0.378, -0.166, 0.036],
        [s * 0.271, 0.512, -0.289, 0.024],
        [s * 0.199, 0.594, -0.485 + 0.063 * s, 0.002],
      ],
      11,
      16,
      0.084,
    );
    for (let k = 0; k < 17; k++) {
      const d = rnd(),
        x = s * (0.168 + rnd() * 0.101),
        z = 0.115 + rnd() * 0.14;
      cord(
        k % 11 === 0 ? strand : k % 3 === 0 ? seam : charcoal,
        [
          [x, 0.146, z, 0.02],
          [x * 1.28, 0.013, z - 0.09, 0.018],
          [x * 1.39, -0.113, z - 0.204, 0.016],
          [
            x * 1.51 + 0.043 * sin(k),
            -0.22 - 0.23 * d,
            z - 0.273 - 0.231 * d,
            0.012,
          ],
          [x * 1.263, -0.451 - 0.31 * d, z - 0.42 - 0.363 * d, 0.001],
        ],
        4,
        10,
      );
    }
  }
  cord(
    tissue,
    [
      [0.011, -0.18, 0.24, 0.008],
      [0.019, 0.029, 0.361, 0.014],
      [-0.006, 0.134, 0.361, 0.015],
      [0.009, 0.324, 0.283, 0.014],
      [0, 0.475, 0.114, 0.016],
      [0.006, 0.473, 0.035, 0.009],
    ],
    7,
    18,
    0.27,
  );
  for (const s of [-1, 1])
    for (let k = 0; k < 14; k++) {
      const j = k / 14,
        xt = s * (0.062 + 0.151 * j),
        y = 0.471 - 0.103 * j * j;
      const h = 0.139 + 0.118 * rnd(),
        z = 0.248 + 0.105 * sin(j * 4) + 0.036 * rnd();
      cord(
        k % 3 === 0 ? tissue : k % 2 ? charcoal : husk,
        [
          [xt * 0.56, y - 0.136, z, 0.006],
          [xt * 0.87, y - 0.065, z - 0.076, 0.022],
          [xt, y, 0.175 + 0.032 * sin(k * 3.41), 0.011],
          [xt * 1.08, y + 0.009, 0.103 - (0.016 * k) / 14, 0.004],
        ],
        6,
        8,
      );
      if (k % 2 === 0) {
        cord(
          k % 4 === 2 ? lacquer : seam,
          [
            [xt * 0.45, y - 0.07, z, 0.011],
            [xt * 0.81, y - 0.023, z - 0.061, 0.023],
            [xt * 1.049, y + 0.043, z - h, 0.016],
            [xt + 0.031 * s, y + 0.023, z - h - 0.178, 0.009],
            [xt + 0.037 * s, y + 0.042, z - h - 0.411 * rnd() - 0.18, 0.001],
          ],
          6,
          11,
        );
      }
    }
  for (let j = 0; j < 7; j++) {
    const z = 0.252 - j * 0.033;
    const y = 0.379 + 0.092 * sin(1.1 * (0.24 + j / 4));
    cord(
      lacquer,
      [
        [-0.035, y - 0.012, z, 0.004],
        [0.006, y + 0.017, z - 0.004, 0.006],
        [0.042, y - 0.014, z - 0.014, 0.002],
      ],
      5,
    );
  }
  for (const lower of [false, true]) {
    slot = lower ? 3 : 2;
    const d = lower ? -1 : 1;
    const z = lower ? -0.122 : -0.056;
    if (lower) {
      oval(tissue, 0, 0.233, -0.146, 0.215, 0.249, 0.077, 19);
      for (const s of [-1, 1])
        cord(
          husk,
          [
            [s * 0.223, 0.043, -0.044, 0.056],
            [s * 0.219, 0.189, -0.102, 0.07],
            [s * 0.179, 0.361, -0.173, 0.048],
            [s * 0.044, 0.492, -0.17, 0.043],
            [0, 0.495, -0.157, 0.021],
          ],
          9,
          10,
          0.094,
        );
    }
    for (let j = 0; j < 28; j++) {
      const a = ((j - 13.5 + 0.358 * sin(j * 8)) / 13.5) * 1.38,
        c = cos(a),
        u = sin(a),
        x = 0.2 * u + 0.006 * sin(j * 21),
        y = 0.262 + 0.223 * c + 0.035 * rnd(),
        h =
          (0.021 + 0.114 * rnd()) * (lower ? 0.907 : 1) +
          0.056 * max(0, Math.abs(u) - 0.41);
      const gumZ =
        z + 0.044 * d + 0.017 * sin(1.066 * j) + 0.021 * u - 0.04 * (1 - c) * d;
      const r = 0.009 + 0.014 * rnd(),
        stain = j % 6 === 0 || rnd() < 0.163;
      oval(
        j % 4 === 0 ? tissue : gum,
        x,
        y - 0.034,
        gumZ,
        0.038,
        0.057,
        0.039,
        6,
      );
      cord(
        stain ? horn : tooth,
        [
          [x, y - 0.013, gumZ + 0.012 * d, r * 1.23],
          [x * 0.986, y + 0.009, gumZ - 0.031 * d, r],
          [x * 0.927, y + 0.024, z - h * 0.671 * d, r * 0.41],
          [x * 0.816 + 0.014 * sin(j * 17), y + 0.029, z - h * d, 0.001],
        ],
        5,
        5,
        0.166,
      );
      if (j % 4 === 1)
        cord(
          seam,
          [
            [x, y + 0.012, gumZ, 0.014],
            [x * 0.986, y + 0.018, gumZ - 0.031 * d, 0.007],
            [x * 0.92, y + 0.027, z - h * 0.69 * d, 0.003],
          ],
          5,
        );
    }
    if (lower) {
      // Tendons trailing from the moving jaw.
      for (let j = 0; j < 19; j++) {
        const x = rnd() * 0.268 - 0.134;
        cord(
          j % 2 === 0 ? seam : charcoal,
          [
            [x, 0.316, -0.127, 0.022],
            [x, 0.346, -0.208, 0.017],
            [x + 0.029, 0.461, -0.249, 0.009],
            [x + 0.057, 0.602 + 0.172 * rnd(), -0.367 - 0.059 * rnd(), 0.006],
            [x + 0.036, 0.65 + rnd() * 0.213, -0.433 - rnd() * 0.269, 0.001],
          ],
          4,
          9,
        );
      }
    }
  }
  // Three pairs of legs. The first pair has a longer grasp, the middle
  // pair carries weight while the rear hocks complete the spring.
  for (let i = 0; i < 6; i++) {
    const row = i >> 1,
      s = i % 2 === 0 ? -1 : 1,
      f = 1 - row * 0.113;
    const id = 4 + i * 4;
    for (let j = 0; j < 3; j++) {
      slot = id + j;
      const thick = [0.196, 0.116, 0.076][j] * f;
      const radii = [
        [1, 0.92, 0.793, 0.672, 0.43, 0.56],
        [1.21, 0.753, 0.422, 0.549, 0.418, 0.577],
        [1.01, 0.92, 0.53, 0.41, 0.8, 1.1],
      ][j];
      const section = radii.map((v, k) => [
        0.039 * s * sin((PI * k) / 5),
        0.02 * cos(k * 0.8),
        k / 5,
        thick * v,
        thick * v * 0.9,
        0.81 + 0.21 * sin(k),
      ]);
      cord(j === 0 ? skin : husk, section, 12, 14, 0.147);
      oval(j === 0 ? husk : ash, 0, 0, 0, thick, thick * 0.93, 0.136, 10);
      for (let v = 0; v < 5; v++) {
        const angle = (v * tau) / 5,
          ox = cos(angle) * thick,
          oy = sin(angle) * thick;
        cord(
          v === 0 ? seam : v % 2 ? strand : charcoal,
          section.map(([x, y, z], k) => [
            x + ox * radii[k] * 0.976,
            y + oy * radii[k] * 0.917,
            z,
            min(0.031, thick * 0.164),
          ]),
          4,
          7,
          0.19,
        );
      }
      if (j < 2) {
        for (let k = 0; k < 3; k++) {
          const z = 0.295 + 0.047 * k,
            r = thick * (j ? 0.723 : 0.97);
          cord(
            steel,
            Array.from({ length: 10 }, (_, u) => [
              r * cos((u * tau) / 9) + 0.032 * s,
              r * sin((u * tau) / 9),
              z + (0.047 * u) / 10,
              0.016,
            ]),
            4,
            7,
          );
        }
        cord(ash, [
          [s * thick * 0.7, 0, 0.17, 0.053],
          [s * thick * 1.37, -0.049, -0.029, 0.044],
          [s * thick * 1.674, -0.087, -0.169, 0.005],
        ]);
      }
    }
    slot = id + 3;
    oval(husk, 0, 0.021, 0, 0.135 * f, 0.194 * f, 0.097, 10);
    for (const j of [-1.5, -0.5, 0.5, 1.5]) {
      const x = j * 0.054,
        y = 0.287 + 0.063 * cos(j * 1.94);
      cord(
        skin,
        [
          [x, -0.052, 0.052, 0.045],
          [x * 1.094, 0.105, 0.038, 0.051],
          [x * 1.476, y - 0.056, 0.012, 0.042],
          [x * 1.981, y, -0.044, 0.029],
          [x * 2.19, y + 0.061, -0.084, 0.024],
        ],
        8,
        11,
        0.133,
      );
      cord(
        horn,
        [
          [x * 1.983, y, -0.044, 0.036],
          [x * 2.124, y + 0.056, -0.087, 0.029],
          [x * 2.063, y + 0.138, -0.124, 0.018],
          [x * 1.734, y + 0.203, -0.158, 0.001],
        ],
        7,
        7,
      );
    }
    cord(ash, [
      [s * 0.063, -0.087, 0.04, 0.056],
      [s * 0.223, -0.179, -0.02, 0.042],
      [s * 0.254, -0.264, -0.126, 0.011],
    ]);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vec, 3));
  geo.setAttribute("colour", new T.Float32BufferAttribute(paint, 4));
  geo.setAttribute("joint", new T.Uint8BufferAttribute(bone, 1));
  geo.setIndex(tri);
  geo.computeVertexNormals();
  const dark = { value: 0 },
    haze = { value: 0 },
    snowKey = { value: 0 };
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      rig: { value: bones },
      grainMap: U.slate,
      snowKey,
      led: U.light04,
      beams: U.beams,
      directions: U.directions,
      dark,
      haze,
    },
    vertexShader: `
      attribute vec4 colour;
      attribute float joint;
      uniform mat4 rig[28];
      varying vec4 dye;
      varying vec3 P,N,S;
      void main(){
        mat4 b=rig[int(joint)];
        mat3 m=mat3(b);
        vec3 n=normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
        N=normalize(m*n);
        P=(b*vec4(position,1.)).xyz;
        S=position+vec3(joint*.37,joint*.647,joint*.132);
        dye=colour;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader: `
      uniform sampler2D grainMap;
      uniform float snowKey;
      uniform vec3 beams[2],directions[2];
      uniform float led,dark,haze;
      varying vec4 dye;
      varying vec3 P,N,S;
      void main(){
        vec3 V=normalize(cameraPosition-P);
        vec3 n=normalize(N);
        if(dot(V,n)<0.) n=-n;
        vec2 st=vec2(S.x+S.y*.619,S.z+S.y*.227);
        float a=texture2D(grainMap,st*vec2(1.732,1.477)).r;
        float b=texture2D(grainMap,st.yx*.71+vec2(.098,.434)).g;
        float c=texture2D(grainMap,st*vec2(.278,.333)+.123).b;
        float m=texture2D(grainMap,vec2(S.y+.36*S.x,S.z+.88*S.x)*4.183).r;
        float fleck=sin(st.x*67.+a*6.443)+cos(st.y*193.+b*4.73);
        float ridge=abs(sin(32.*st.x+sin(27.*st.y+2.3*b)+b*1.19+c*6.8+m*.81));
        float veins=1.-smoothstep(0.,.22,ridge);
        float blemish=smoothstep(.417,.67,c+.32*(b-.5)+.071*fleck);
        vec3 matter=dye.rgb*mix(vec3(.459,.114,.086),vec3(.947,1.,1.029),blemish);
        matter=mix(matter,vec3(.066,.007,.007),veins*(1.-blemish)*.716);
        float pit=clamp(.43+.824*(a-.4)+.22*fleck,0.,1.);
        n=normalize(n+(vec3(a,b,m)-.5)*vec3(.574,.477,.52)+vec3(.094,-.031,.043)*fleck);
        vec3 light=beams[0]-P;
        float reach=length(light);
        light/=max(.0001,reach);
        float beam=led*(smoothstep(.933,.994,-dot(light,directions[0]))+.18*smoothstep(.801,.968,-dot(light,directions[0])))/(1.+.032*reach*reach);
        float edge=pow(1.-clamp(dot(n,V),0.,1.),3.);
        vec3 moon=normalize(vec3(-.59,.27,.74));
        vec3 cable=normalize(vec3(.64,-.22,.78));
        float rim=pow(max(0.,dot(n,moon)),1.4);
        float facing=max(0.,dot(n,light));
        float leak=.017+.197*max(0.,dot(n,cable))*dark;
        float sliver=max(0.,dot(n,normalize(vec3(-.643,-.616,-.395))));
        float bounce=max(0.,dot(n,normalize(vec3(.684,.566,.12))));
        float broken=(.52+.58*c+.23*b);
        vec3 fill=vec3(.027,.043,.078)+vec3(.221,.341,.475)*rim;
        fill+=sliver*dark*vec3(.24,.236,.203)+snowKey*bounce*vec3(.499,.612,.717);
        fill+=vec3(.726,.332,.12)*leak+vec3(.877,.928,1.)*beam*(.142+1.516*pow(facing,1.23));
        vec3 finish=matter*fill*broken;
        float wet=pow(max(0.,dot(n,normalize(light+V))),9.+38.*pit);
        finish+=vec3(.97,.98,1.)*wet*beam*dye.a*dye.a*(.141+.857*pit);
        finish+=vec3(.12,.172,.191)*pow(max(0.,dot(n,normalize(V+vec3(-.21,-.25,.47)))),14.)*dye.a*broken*dark;
        finish+=vec3(.119,.183,.273)*pow(max(0.,dot(n,normalize(moon+V))),25.)*dye.a*broken;
        finish+=vec3(.055,.091,.135)*edge*(.31+rim+.45*beam)*broken;
        float fog=smoothstep(6.,47.,distance(P,cameraPosition));
        gl_FragColor=vec4(mix(finish,vec3(.038,.068,.095),min(1.,haze+fog)),1.);
      }`,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.name = "The Passenger • jaws, wire and six folding limbs";
  root.add(mesh);
  // The contact patch follows the surface of the measured trail.
  const shadowMaterial = new T.ShaderMaterial({
    uniforms: { weight: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;uniform float weight;void main(){float f=clamp(1.-dot(p,p),0.,1.);
      gl_FragColor=vec4(.00062,.00071,.0012,f*f*weight);}`,
  });
  const patch = new T.PlaneGeometry(1, 1, 5, 5);
  const shadow = new T.Mesh(patch, shadowMaterial);
  shadow.frustumCulled = false;
  shadow.renderOrder = -2;
  root.add(shadow);
  const pAttr = patch.attributes.position,
    uv = patch.attributes.uv;
  const rotation = new T.Euler(0, 0, 0, "ZYX"),
    unit = V(1, 1, 1),
    quat = new T.Quaternion();
  const from = V(),
    to = V(),
    mid = V(),
    heel = V(),
    up = V(0, 0, 1),
    v = V(),
    pole = V();
  const inverse = new T.Matrix4(),
    pad = V(),
    toeRotation = new T.Quaternion(),
    padRotation = new T.Quaternion(),
    padUnit = V(1, 1, 1);
  const attach = (id, parent, x, y, z, pitch, bank, yaw) => {
    const part = bones[id];
    part.makeRotationFromEuler(rotation.set(pitch, bank, yaw, "ZYX"));
    part.setPosition(x, y, z);
    if (id) part.premultiply(bones[parent]);
  };
  const joint = (id, a, b) => {
    v.subVectors(b, a);
    unit.z = max(0.0003, v.length());
    quat.setFromUnitVectors(up, v.normalize());
    bones[id].compose(a, quat, unit).premultiply(bones[0]);
  };
  function move(a, snow) {
    const {
      x,
      y,
      z,
      yaw,
      tilt,
      roll,
      grip,
      run,
      turn,
      cry,
      lift,
      phase,
      clock,
    } = a;
    dark.value = grip;
    snowKey.value = (1 - grip) * (0.231 + 0.72 * lift + 0.087 * sin(clock * 4));
    haze.value = snow;
    const tremor = sin(clock * 4.1) * 0.04 + sin(phase * 2) * 0.08 * run;
    attach(0, 0, x, y, z, tilt, roll, yaw);
    attach(
      1,
      0,
      0,
      0.367,
      -0.023,
      -0.179 + tremor - 0.184 * grip + 0.144 * cry,
      0,
      turn * 0.52,
    );
    attach(
      2,
      1,
      0,
      0.403,
      0.017,
      0.103 - 0.137 * grip - 0.085 * lift + tremor,
      -0.238 + 0.48 * turn + 0.139 * sin(clock * 5.4),
      turn * 0.49,
    );
    attach(3, 2, 0, 0, 0, -0.147 - 0.751 * cry - 0.037 * sin(8 * clock), 0, 0);
    inverse.copy(bones[0]).invert();
    const az = cos(yaw),
      bz = sin(yaw);
    for (let i = 0; i < 6; i++) {
      const row = i >> 1,
        s = i % 2 === 0 ? -1 : 1;
      const id = 4 + 4 * i;
      const part = row === 0 ? 1 : row === 2 ? -1 : 0;
      const cycle = (phase / tau + (i % 2 === 0 ? 0.5 : 0) + row * 0.34) % 1;
      // The planted foot travels back exactly half a stride during stance.
      const swing = cycle > 0.5 ? sin((cycle - 0.5) * tau) : 0;
      const push =
        run *
        (cycle < 0.5 ? 0.6 - 2.4 * cycle : -0.6 * cos((cycle - 0.5) * tau));
      const reach = a.reach * (row === 0 ? 1 : 0) * (0.54 - 0.41 * s);
      const distance = 1.16 + 0.088 * row - 0.103 * run;
      const toeX =
        s *
        (distance +
          0.114 * lift +
          0.09 * swing +
          0.14 * sin(phase + i) * a.spin * (1 - a.spin));
      const toeY = part * (1.226 + 0.278 * lift) + push + 0.028 * s;
      // Sample the heel, pad and both long claws in world space. Leaning
      // the chest into a slope must not drive the downhill claws through it.
      const xx = x + az * toeX - bz * toeY,
        yy = y + bz * toeX + az * toeY;
      const angle = yaw - s * 0.498,
        sideX = cos(angle),
        sideY = sin(angle);
      const surface = (along, across) =>
        q.ground(
          xx - sideY * along + sideX * across,
          yy + sideX * along + sideY * across,
        );
      const base = q.ground(xx, yy);
      const pitch = Math.atan2(surface(0.51, 0) - surface(-0.25, 0), 0.76);
      const bank = Math.atan2(surface(0, -0.22) - surface(0, 0.22), 0.44);
      const height = base + 0.148 + run * swing * 0.524;
      pad.set(xx, yy, height).applyMatrix4(inverse);
      // Bent forearms wind around the rail. Uncurl individual claws first.
      // During either jump the target comes off the terrain with the body.
      const lock = grip * (1 - 0.84 * reach);
      const airborne =
        -0.753 + 0.243 * part + 0.346 * lift + 0.212 * sin(clock * 12 + i);
      const plant = a.settle;
      to.set(
        mix(toeX, s * (1.815 - 0.304 * row), lock),
        mix(toeY, part * 0.69, lock),
        mix(airborne, 0.401 + 0.063 * a.reach, lock),
      ).lerp(pad, plant);
      from.set(
        s * (0.311 + 0.074 * (1 - Math.abs(part))),
        part * 0.611 - 0.08,
        0.039 + part * 0.052,
      );
      heel.copy(to);
      heel.x -= s * mix(0.11, 0.193, lock);
      heel.y -= 0.194 + 0.096 * part;
      heel.z += mix(0.384, -0.345, lock);
      // Two-bone solution with offset poles keeps knees clear of the ribs.
      v.subVectors(heel, from);
      const len = v.length();
      v.normalize();
      pole.set(
        s * (0.76 + 0.38 * run),
        -part * 0.61 - 0.38 + 0.083 * sin(clock * 5.01 + i),
        mix(0.84, -0.854, lock),
      );
      pole.addScaledVector(v, -pole.dot(v)).normalize();
      const reachLength = 0.927 + part * 0.071;
      const flex = sqrt(
        max(0.069, reachLength * reachLength - len * len * 0.25),
      );
      mid.copy(from).lerp(heel, 0.511).addScaledVector(pole, flex);
      joint(id, from, mid);
      joint(id + 1, mid, heel);
      joint(id + 2, heel, to);
      // Palms rotate around the wrist before stripping off the truck.
      attach(
        id + 3,
        0,
        to.x,
        to.y,
        to.z,
        0.101 * run - tremor,
        lock * PI,
        -s * mix(0.498, 1.576, lock),
      );
      const palm = bones[id + 3];
      if (plant > 0) {
        toeRotation.setFromRotationMatrix(palm);
        padRotation.setFromEuler(
          rotation.set(pitch + 0.093 * run * swing, bank, angle, "ZYX"),
        );
        v.setFromMatrixPosition(palm);
        palm.compose(v, toeRotation.slerp(padRotation, plant), padUnit);
      }
    }
    const h = q.ground(x, y);
    const weight = max(0, min(0.78, 1.396 - 0.37 * (z - h))) * (1 - snow);
    shadow.visible = weight > 0.035;
    if (shadow.visible) {
      shadowMaterial.uniforms.weight.value = weight;
      for (let k = 0; k < pAttr.count; k++) {
        const px = x + (uv.getX(k) - 0.5) * 4.216;
        const py = y + (uv.getY(k) - 0.5) * 4.653;
        pAttr.setXYZ(k, px, py, q.ground(px, py) + 0.034);
      }
      pAttr.needsUpdate = true;
    }
  }
  const boundCenter = V(),
    boundSphere = new T.Sphere(boundCenter, 4.8);
  mesh.visible = shadow.visible = false;
  return {
    update(w, frustum = null) {
      mesh.visible = shadow.visible = false;
      const r = w.reel,
        t = r?.t ?? 0;
      if (r?.id === "tram" && t >= 0) {
        mesh.visible = true;
        move(Chase.carriage(q, t), 0);
      } else if (r?.id === "runout" && t >= 0) {
        if (t < Chase.impact + 0.96) {
          mesh.visible = true;
          move(
            Chase.sweep(q, t),
            min(1, max(0, (t - Chase.impact - 0.23) * 1.616)),
          );
        }
      } else if (w.line.hunt && !w.line.swept) {
        const pose = Chase.free(q, w.line.hunt, w.time);
        if (frustum) {
          boundCenter.set(pose.x, pose.y, pose.z);
          if (!frustum.intersectsSphere(boundSphere)) return;
        }
        mesh.visible = true;
        move(pose, 0);
      }
    },
    dispose() {
      root.remove(shadow, mesh);
      for (const resource of [geo, patch, material, shadowMaterial])
        resource.dispose();
    },
  };
}
