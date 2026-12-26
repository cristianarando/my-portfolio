import { QN } from "./world.js";
import { Body04 } from "./body.js";
import { winterSpruce } from "./alpine.js";
import { clamp } from "./math.js";

// Metric terrain. Each band owns one shared mesh and can be discarded independently.
function winterPass(T, scene, material, add, forest, fixed, frustum, U) {
  const { ground, trail, altitude, lake } = QN;
  const random = (i) => {
    let k = Math.imul(i ^ (i >>> 15), 0x2c1b3c6d);
    k = Math.imul(k ^ (k >>> 12), 0x297a2d39);
    return ((k ^ (k >>> 15)) >>> 0) / 4294967296;
  };
  const geometry = (v, co, ix) => {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setAttribute("paint", new T.Uint8BufferAttribute(co, 4, true));
    g.setIndex(ix);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  };
  const parts = new Map();
  const distant = new Map();
  function sector(section, coarse = false) {
    const points = [],
      shades = [],
      idx = [];
    const first = 5.12 + 16 * section,
      n = 80,
      m = coarse ? 7 : 63;
    // Keep the same 81 vertices along every join. Every ninth row is
    // sufficient over the distant ice, including the rise to the hotel.
    const casters = coarse ? [] : nearShadow.get(section) || [];
    const detailed = !coarse && (section === 13 || section === 1),
      row0 = section === 1 ? 44 : 0;
    const unmarked = [];
    for (let j = 0; j <= m; j++) {
      const y = first + (j * 16) / m;
      for (let i = 0; i <= n; i++) {
        const t = (i * 2) / n - 1;
        const x = trail(y) + t * 7 + t ** 3 * 9 + t ** 7 * 65;
        // The last band runs under the lip of the fractured basin. Both
        // surfaces meet on the approach, independently of the eye position.
        const z =
          ground(x, y) -
          clamp((Math.abs(t) - 0.83) * 6) * 2 -
          Math.min(22, 0.716 * Math.max(0, y - 394.86) ** 2);
        let shade = 1;
        // Bake the local ground visibility into this streaming band. No shadow
        // render targets or camera-dependent popping as the hiker looks away.
        for (const a of casters) {
          if (Math.abs(a.y - y) > a.yr) continue;
          const dx = x - a.x,
            dy = y - a.y;
          if (Math.abs(dx) > a.xr) continue;
          const v = 1 - (dx * dx + dy * dy) * a.inv;
          if (v > 0) shade *= 1 - 0.84 * v * v;
          if (!a.long) continue;
          const ay = -dy * a.invY;
          if (ay < -0.03 || ay > 1) continue;
          const drift = dx - dy * 0.47,
            d = 1 - ay * ay;
          const elbow = 1 - drift * drift * a.invX;
          if (elbow > 0) shade *= 1 - 0.57 * d * elbow * elbow;
        }
        points.push(x, y, z);
        shades.push(Math.max(31, Math.round(255 * shade)), 209, 231, 19);
        if (i < n && j < m) {
          const k = j * (n + 1) + i;
          const sole =
            detailed && i >= 38 && i < 42 && j >= row0 && j < row0 + 5;
          (sole ? unmarked : idx).push(
            k,
            k + 1,
            k + n + 1,
            k + 1,
            k + n + 2,
            k + n + 1,
          );
        }
      }
    }
    // The exposure at the back porch resolves individual lugs. Refine only
    // the cells beneath the two soles, using exactly the parent triangles
    // on their edges. 64 px/m is sufficient for ordinary tracks further on.
    const baseCount = idx.length + unmarked.length;
    const printBounds = detailed ? new T.Box3() : null;
    if (detailed) {
      const cols = 104,
        rows = 222,
        start = points.length / 3,
        corner = new T.Vector3();
      for (let j = row0; j <= row0 + 5; j++)
        for (let i = 38; i <= 42; i++)
          printBounds.expandByPoint(
            corner.fromArray(points, (j * (n + 1) + i) * 3),
          );
      const imprint = document.createElement("canvas");
      imprint.width = 256;
      imprint.height = 192;
      const ctx = imprint.getContext("2d", { willReadFrequently: true });
      const centre =
        section === 1
          ? QN.firstPair
          : [
              [-1.318, 213.309],
              [-1.09, 213.971],
            ];
      const maps = centre.map((_, i) => {
        ctx.clearRect(0, 0, 256, 192);
        ctx.save();
        ctx.translate(128, 96);
        ctx.rotate(Math.PI / 2);
        ctx.scale(9, 9);
        Body04.stamp(ctx, i === 0);
        ctx.restore();
        return ctx.getImageData(0, 0, 256, 192).data;
      });
      const get = (axis, a, b) => {
        const i = Math.min(n - 1, Math.floor(a)),
          j = Math.min(m - 1, Math.floor(b)),
          u = a - i,
          v = b - j,
          o = j * (n + 1) + i;
        const f = (k) => points[3 * k + axis];
        return u + v < 1
          ? (1 - u - v) * f(o) + u * f(o + 1) + v * f(o + n + 1)
          : (u + v - 1) * f(o + n + 2) +
              (1 - u) * f(o + n + 1) +
              (1 - v) * f(o + 1);
      };
      for (let row = 0; row <= rows; row++)
        for (let col = 0; col <= cols; col++) {
          const u = 38 + (col * 4) / cols,
            v = row0 + (row * 5) / rows;
          const x = get(0, u, v),
            y = get(1, u, v),
            z = get(2, u, v);
          const stamp = y > (centre[0][1] + centre[1][1]) * 0.5 ? 1 : 0,
            xx = x - centre[stamp][0],
            yy = y - centre[stamp][1];
          const pix = Math.round(xx * 576 + 128),
            line = Math.round(yy * 576 + 96);
          const map = maps[stamp];
          const mask = (a, b) =>
            a < 0 || a > 255 || b < 0 || b > 191
              ? 0
              : map[4 * (a + 256 * b) + 3] / 255;
          const depth =
            0.62 * mask(pix, line) +
            0.095 *
              (mask(pix - 2, line) +
                mask(pix + 2, line) +
                mask(pix, line - 2) +
                mask(pix, line + 2));
          const ripple = random(133 + col * 3757 + row * 543);
          const edge =
            Math.hypot(
              (xx + 0.003 * Math.sin(yy * 48)) /
                (0.068 + 0.012 * Math.sin(yy * 31)),
              yy / 0.161,
            ) +
            0.048 * (ripple - 0.5);
          const base = clamp(1.6 - 1.19 * edge);
          let h =
            0.0094 *
              Math.exp(-((edge - 1.047) ** 2) * 99) *
              (0.69 + 0.58 * ripple) -
            base * 0.016 -
            depth * 0.0137;
          h -= 0.002 * (ripple - 0.5) * Math.min(1, base * 2);
          if (!col || col === cols || !row || row === rows) h = 0;
          const code = Math.round(clamp(105 + h * 2921, 0, 255));
          points.push(x, y, z);
          shades.push(255, code, stamp ? 104 : 48, 19);
          if (col < cols && row < rows) {
            const k = start + row * (cols + 1) + col;
            idx.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
          }
        }
    }
    // One draw, two ranges in one index buffer. Plain snow uses the first
    // 40 triangles, the close-up uses the last 46,176. Both share the rest
    // of the band. Keep the original normals on the detailed print seam.
    const geo = geometry(points, shades, idx);
    if (detailed) {
      geo.setIndex(unmarked.concat(idx));
      geo.userData.print = {
        start: unmarked.length,
        plain: baseCount,
        marked: idx.length,
        bounds: printBounds.expandByScalar(0.12),
      };
    }
    const mesh = add(geo);
    mesh.name = (coarse ? "Horizon " : "Terrain ") + section;
    mesh.geometry.computeBoundingBox();
    mesh.renderOrder = -2;
    return mesh;
  }
  // The lodge is visible beyond the streaming radius. Fill any missing
  // bands up to its foundations, even on the first frame after a cut.
  // Swap a whole band when its close mesh arrives, never draw both.
  function approach(eye, section, show) {
    const south = eye.y < QN.hallY;
    const first = south ? section + 1 : 11;
    const last = south ? 12 : section - 1;
    for (const [i, mesh] of distant) {
      if (!show || i < first || i > last || parts.has(i)) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        distant.delete(i);
      }
    }
    if (!show) return;
    for (let i = first; i <= last; i++) {
      if (parts.has(i)) continue;
      if (!distant.has(i)) distant.set(i, sector(i, true));
      const m = distant.get(i);
      m.visible = frustum.intersectsBox(m.geometry.boundingBox);
    }
  }
  // Local, hand-built silhouettes for distant conifers, granite, windfall and grass.
  const wood = [49, 41, 37, 2],
    snow = [181, 201, 218, 7],
    needle = [21, 45, 52, 11],
    rock = [62, 75, 87, 10];
  function template(mode) {
    const v = [],
      c = [],
      ix = [];
    let seed = 831;
    const rnd = () => random(seed++);
    function face(a, b, d, col) {
      const k = v.length / 3;
      v.push(...a, ...b, ...d);
      c.push(...col, ...col, ...col);
      ix.push(k, k + 1, k + 2);
    }
    function rings(rows, n, surface, rough) {
      let prev;
      for (const [z, r, dx, dy] of rows) {
        let curr = [];
        for (let j = 0; j < n; j++) {
          let a = (2 * Math.PI * j) / n,
            R = r * (1 + (rnd() - 0.5) * rough);
          curr.push([
            dx + Math.cos(a) * R,
            dy + Math.sin(a) * R,
            z + r * (rnd() - 0.5) * rough,
          ]);
        }
        if (prev)
          for (let j = 0; j < n; j++) {
            const k = (j + 1) % n,
              colour = surface(z, j);
            face(prev[j], prev[k], curr[j], colour);
            if (r > 0.0001) face(curr[j], prev[k], curr[k], colour);
          }
        prev = curr;
      }
    }
    if (mode === 1) {
      // A continuous mesh keeps the snow cap intact at grazing angles.
      const nz = 16,
        nr = 23;
      for (let j = 0; j <= nz; j++)
        for (let i = 0; i < nr; i++) {
          let a = (2 * Math.PI * i) / nr,
            h = -1.26 + ((Math.PI / 2 + 1.26) * j) / nz;
          let z = Math.sin(h),
            r = Math.cos(h);
          const s =
            0.87 +
            0.093 * Math.cos(a * 3 + 0.21) +
            0.046 * Math.sin(7 * a + h * 2) +
            0.027 * Math.cos(5 * a - 3.2 * h);
          const dx = Math.cos(a) * r,
            dy = Math.sin(a) * r;
          const x = s * dx + 0.139 * z,
            y = s * dy - 0.172 * z;
          const offset =
            0.046 * Math.cos(x * 7.9 + y * 5.3 + z * 3.2) +
            0.021 * Math.sin(y * 13 - x * 6.3 + z * 10);
          v.push(
            x + dx * offset,
            y + dy * offset,
            z * 0.85 + offset - 0.041 * dy,
          );
          c.push(...rock);
          if (j) {
            const k = j * nr + i,
              l = j * nr + ((i + 1) % nr);
            ix.push(k - nr, l - nr, k, k, l - nr, l);
          }
        }
    } else if (mode === 2) {
      rings(
        [
          [-0.16, 0.27, 0, 0],
          [0.29, 0.202, 0.01, 0],
          [0.59, 0.18, 0.027, 0],
          [0.64, 0.214, 0.03, 0],
          [0.7, 0.14, 0.024, 0],
          [0.72, 0, 0.02, 0],
        ],
        9,
        (z) => (z > 0.6 ? snow : wood),
        0.21,
      );
    } else if (mode === 3) {
      // Flat tapered ribbons with separate seed awns remain legible against blue snow.
      for (let i = 0; i < 24; i++) {
        const a = i * 2.4,
          r = 0.25 * Math.sqrt(rnd()),
          x = r * Math.cos(a),
          y = r * Math.sin(a);
        const lean = 0.047 + rnd() * 0.19,
          h = 0.18 + rnd() * 0.4,
          w = 0.004 + rnd() * 0.006;
        const stem = [72 + 42 * rnd(), 74 + 27 * rnd(), 57 + 29 * rnd(), 22],
          frost = [148, 165, 166, 22];
        const at = (t) => [
          x + x * t * 0.34 - lean * t * t,
          y + y * t * 0.51,
          h * t,
        ];
        const rib = (p, m) => [
          p[0] + w * m * Math.cos(a),
          p[1] + w * m * Math.sin(a),
          p[2],
        ];
        const foot = at(-0.29),
          elbow = at(0.63),
          tip = at(1);
        face(rib(foot, 1), rib(foot, -1), rib(elbow, 1), stem);
        face(rib(foot, -1), rib(elbow, -1), rib(elbow, 1), stem);
        face(rib(elbow, 1), rib(elbow, -1), tip, i % 5 ? stem : frost);
        if (i % 4 === 0)
          for (let n = 0; n < 5; n++) {
            const t = 0.87 + 0.034 * n,
              p = at(t);
            face(
              rib(p, 1),
              rib(p, -1),
              rib(at(t + 0.082), n % 2 ? 2.4 : -2.4),
              n % 3 ? [149, 125, 89, 22] : frost,
            );
          }
      }
    } else if (mode === 5) {
      // Low dwarf spruce. Build distinct fans of needles and small snow saddles.
      const bark = [74, 64, 58, 22],
        frost = [161, 194, 209, 22],
        fir = [43, 68, 67, 22];
      for (let i = 0; i < 8; i++) {
        const a = i * 2.39996,
          r = 0.24 + 0.31 * rnd(),
          height = 0.28 + 0.34 * rnd();
        const u = Math.cos(a),
          v = Math.sin(a);
        function twig(t, left = 0, up = 0) {
          return [
            u * r * t - v * left,
            v * r * t + u * left,
            -0.091 + t * height + 0.061 * Math.sin(t * 3.1) + up,
          ];
        }
        for (let j = 0; j < 5; j++) {
          const t = j * 0.2,
            w = 0.014 * (1.1 - t),
            s = 0.078 * (1.3 - t);
          face(twig(t, w), twig(t, -w), twig(t + 0.21), bark);
          face(twig(t, -w), twig(t + 0.21, -w), twig(t + 0.21), bark);
          if (j === 0) continue;
          for (const dir of [-1, 1]) {
            const end = twig(t + 0.136, dir * s, 0.047);
            face(twig(t), end, twig(t + 0.23, 0.54 * dir * s, 0.039), fir);
            face(
              twig(t + 0.082),
              end,
              twig(t + 0.15, dir * s, 0.011),
              [29, 52, 53, 22],
            );
            for (let k = 0; k < 3; k++) {
              const base = t + k * 0.055;
              face(
                twig(base),
                twig(base + 0.018, 0.018 * dir, 0.011),
                twig(
                  base + 0.18,
                  dir * s * (1 - k * 0.17),
                  0.043 + 0.051 * rnd(),
                ),
                fir,
              );
            }
          }
          if ((i + j) % 3) {
            const w = s * 0.81,
              left = twig(t + 0.128, w, 0.041),
              right = twig(t + 0.102, -w, 0.042);
            const front = twig(t - 0.04, 0, 0.024),
              back = twig(t + 0.24, 0, 0.076),
              hump = twig(t + 0.108, 0, 0.091);
            face(front, hump, left, frost);
            face(front, right, hump, frost);
            face(left, hump, back, frost);
            face(hump, right, back, frost);
          }
        }
      }
    } else {
      rings(
        [
          [-0.26, 0.16, 0, 0],
          [2.17, 0.112, -0.06, 0.06],
          [4.5, 0.067, 0.04, 0],
          [6.48, 0.012, 0.235, -0.024],
        ],
        6,
        () => wood,
        0.21,
      );
      for (let i = 0; i < 17; i++) {
        let a = 2.4 * i,
          z = 1.12 + i * 0.29,
          s = (6.48 - z) * 0.41;
        const end = [s * Math.cos(a), s * Math.sin(a), z + 0.38];
        face([0, 0, z], [0.018, 0.012, z + 0.18], end, wood);
        face([0.029, 0.0, z], [0, 0.082, z + 0.023], end, wood);
        face(
          end,
          [end[0] * 0.75, end[1] * 0.75, z + 0.28],
          [end[0] * 1.06, end[1] * 1.06, z + 0.88],
          wood,
        );
      }
    }
    return geometry(v, c, ix);
  }
  const batches = winterSpruce(T, U, random);
  for (let i = 0; i < batches.length; i++) scene.add(batches[i]);
  const inventory = [];
  // Decode the footprint of each Blender outcrop, including its snow cap.
  // Split normals and colours duplicate vertices, so weld by position first.
  const obstacles = [];
  function outcrops(g) {
    const pos = g.attributes.position.array,
      paint = g.attributes.paint.array;
    const weld = new Map(),
      parent = new Map();
    function root(k) {
      if (parent.get(k) !== k) parent.set(k, root(parent.get(k)));
      return parent.get(k);
    }
    function vertex(i) {
      const key = pos[3 * i] + "/" + pos[3 * i + 1] + "/" + pos[3 * i + 2];
      if (!weld.has(key)) {
        weld.set(key, i);
        parent.set(i, i);
      }
      return root(weld.get(key));
    }
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i],
        tag = paint[a * 4 + 3];
      if (pos[a * 3 + 1] < 6.7 || (tag !== 10 && tag !== 7)) continue;
      const r = vertex(a);
      parent.set(vertex(ix[i + 1]), r);
      parent.set(vertex(ix[i + 2]), r);
    }
    const groups = new Map();
    for (const i of parent.keys()) {
      const id = root(i);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(i);
    }
    for (const ids of groups.values()) {
      if (!ids.some((i) => paint[4 * i + 3] === 10)) continue;
      const xs = ids.map((i) => pos[3 * i]),
        ys = ids.map((i) => pos[3 * i + 1]);
      const x = (Math.max(...xs) + Math.min(...xs)) / 2,
        y = (Math.max(...ys) + Math.min(...ys)) / 2;
      const r = Math.max(...xs.map((u, i) => Math.hypot(u - x, ys[i] - y)));
      obstacles.push({ x, y, r, kind: "outcrop" });
    }
  }
  outcrops(fixed.field.geometry);
  const matrix = new T.Matrix4(),
    rotation = new T.Quaternion(),
    ofs = new T.Vector3(),
    scale = new T.Vector3(),
    angles = new T.Euler();
  function plant(x, y, size, type, seed) {
    if (y > 241 && y < 249 && x > trail(245) - 4.37 && x < trail(245) - 0.23)
      return;
    if (
      y > 282 &&
      y < 303 &&
      Math.abs(y - 294 - (x - trail(294)) * 0.213) <
        (type === 6 ? 3.12 : 4.63) &&
      Math.abs(x - trail(294)) < 28
    )
      return;
    if (y > 328 && y < 354 && x > trail(y) - 5.61 && x < trail(y) + 18.9)
      return;
    if (y > 184 && y < 218 && Math.abs(x - QN.hallX) < 19.84) return;
    if (
      type !== 8 &&
      QN.sentries.some(
        (s) => Math.abs(s.y - y) < 1.5 && Math.abs(s.x - x) < 1.28,
      )
    )
      return;
    if (
      y > 62 &&
      y < 72 &&
      x < trail(70) - 1.39 &&
      x > trail(70) - 11.7 &&
      (type !== 8 || y > 65.1)
    )
      return;
    if ((y > 89 && y < 109) || (y > 166 && y < 185 && x > -16 && x < 12))
      return;
    if (y > 81 && y < 115 && Math.abs(x + 1.2) < (type === 6 ? 6.7 : 4.9))
      return;
    const z = ground(x, y) - (type === 6 ? 0.145 : 0.059),
      angle = random(seed + 11) * Math.PI * 2;
    rotation.setFromEuler(
      angles.set(
        (random(seed + 5) - 0.5) * 0.11,
        (random(seed + 7) - 0.5) * 0.12,
        angle,
      ),
    );
    scale.set(
      size,
      type === 6 ? size * 0.79 : size,
      type === 6 ? size * (0.58 + random(seed + 3)) : size,
    );
    matrix.compose(ofs.set(x, y, z), rotation, scale);
    inventory.push({ x, y, z, size, type, mat: matrix.clone() });
  }
  for (let group = 0; group < forest.length; group++) {
    for (const a of forest[group]) {
      if (
        a[13] < 32 &&
        Math.abs(a[12]) < 15 &&
        Math.abs(a[12] - trail(a[13])) > 2.26
      )
        inventory.push({
          x: a[12],
          y: a[13],
          z: a[14],
          type: group,
          size: matrix.fromArray(a).getMaxScaleOnAxis(),
          mat: new T.Matrix4().fromArray(a),
        });
    }
    // Only transforms are packed for the animated conifers.
  }
  for (let k = 0; k < 5900; k++) {
    const j = 31 * k + 4356,
      y = 25 + random(j) * 389,
      side = random(j + 1) > 0.5 ? 1 : -1;
    const far = 2.91 + random(j + 2) ** 1.65 * 28;
    const x = trail(y) + side * far;
    if (far < 19 * lake(y) + 1.5 || y > 396) continue;
    if (y > 195 && y < 209 && far < 7.9) continue;
    if (y > 47 && y < 62 && side < 0 && far < 5.6) continue;
    const choice = random(j + 3),
      alpine = clamp((y - 306) / 88);
    if (choice < 0.48) {
      if (random(j + 8) < alpine) continue;
      if (far < 4.34) continue;
      plant(
        x,
        y,
        (0.43 + random(j + 4) ** 0.8 * 1.05) * (1 - alpine * 0.6),
        choice < 0.045 ? 9 : 3 + (j % 2),
        j,
      );
    } else if (choice < 0.66)
      plant(x, y, 0.31 + random(j + 5) ** 2 * Math.min(far * 0.37, 2.36), 6, j);
    else if (choice < 0.72 && y < 325) plant(x, y, 0.63 + random(j + 4), 7, j);
    else if (far < 9) plant(x, y, 0.42 + random(j + 4), 8, j);
  }
  // Windswept shoulders and conifers at the edges of the chasm. Keep the
  // sightline between the two bridgeheads clear all the way to the lake.
  for (let side of [-1, 1])
    for (let n = 0; n < 51; n++) {
      const k = 9242 + n * 71 + side * 423;
      const y = (n % 2 ? 87.94 : 109.51) + (n % 2 ? -1 : 1) * random(k) * 2.77;
      const x = trail(y) + side * (4.24 + random(k + 2) * 23);
      const type = n % 3 ? 3 + (n % 2) : 6;
      plant(
        x,
        y,
        type === 6 ? 0.38 + random(k + 4) : 0.58 + 0.83 * random(k + 4),
        type,
        k,
      );
    }
  // Keep the snow clear on exposed ice, and preserve both encounter sight lines.
  for (let n = 0; n < 310; n++) {
    const j = 470034 + n * 63,
      side = random(j + 1) > 0.5 ? -1 : 1;
    const y0 = 7.83 + random(j) * 363,
      far = 1.62 + random(j + 2) * 1.34;
    if (
      (y0 > 104 && y0 < 192) ||
      (y0 > 192 && y0 < 210) ||
      (y0 > 45 && y0 < 63 && side < 0)
    )
      continue;
    const alpine = clamp((y0 - 288) / 87);
    const size = (0.58 + 0.43 * random(j + 3)) * (1 - 0.63 * alpine);
    if (n % 4 === 0 && alpine < 0.71)
      plant(trail(y0) + side * (far + 1.1), y0, size, 10, j + 26);
    for (let k = 0; k < 3; k++) {
      const y = y0 + random(j + 4 + k) * 0.87;
      const x = trail(y) + side * (far + random(j + 7 + k) * 0.54);
      plant(x, y, size * (0.61 + 0.59 * random(j + 14 + k)), 8, j + 38 + k);
    }
  }
  const nearShadow = new Map();
  function bakeCaster(x, y, r, long) {
    const s = {
      x,
      y,
      inv: 1 / (r * r),
      xr: r * (long ? 3.5 : 1),
      yr: r * (long ? 5.2 : 1),
      invY: 1 / (5.2 * r),
      invX: 1 / (r * r * 1.83),
      long,
    };
    for (
      let j = Math.floor((y - s.yr - 5.12) / 16);
      j <= Math.floor((y + s.yr - 5.12) / 16);
      j++
    ) {
      if (!nearShadow.has(j)) nearShadow.set(j, []);
      nearShadow.get(j).push(s);
    }
  }
  for (const p of inventory) {
    if (p.type === 8 || Math.abs(p.x - trail(p.y)) > 16) continue;
    const type = p.type < 6 || p.type === 9;
    bakeCaster(
      p.x,
      p.y,
      p.size * (type ? 1.31 : p.type === 6 ? 1.5 : 0.67),
      type,
    );
  }
  for (const p of obstacles)
    if (p.kind === "outcrop") bakeCaster(p.x, p.y, p.r * 1.44, false);
  for (const y of [89.92, 108.12])
    for (const side of [-1, 1]) {
      bakeCaster(-1.2 + 0.87 * side, y, 1.21, true);
      bakeCaster(
        -1.2 + 2.62 * side,
        y + (y < 100 ? -1 : 1) * 0.65,
        1.73,
        false,
      );
    }
  const sphere = new T.Sphere();
  const bandBox = new T.Box3();
  const bins = new Map();
  let maxBin = 0;
  for (const p of inventory) {
    const k = Math.floor(p.y / 16);
    if (k > maxBin) maxBin = k;
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(p);
  }
  const typeCounts = new Map();
  for (let k = 0; k <= maxBin; k++) {
    for (const m of [1, 2, 3, 4, 5]) {
      const t = m + 5;
      let sum = 0;
      for (let j = k - 4; j <= k + 4; j++) {
        const list = bins.get(j);
        if (list)
          for (let q = 0; q < list.length; q++) if (list[q].type === t) sum++;
      }
      if (sum > (typeCounts.get(m) || 0)) typeCounts.set(m, sum);
    }
  }
  for (const i of [1, 2, 3, 4, 5]) {
    const m = new T.InstancedMesh(
      template(i),
      material,
      Math.max(16, typeCounts.get(i) || 16),
    );
    m.frustumCulled = false;
    scene.add(m);
    batches.push(m);
  }
  for (let i = 0; i < batches.length; i++)
    if (i <= 6 || i === 9) batches[i].layers.enable(2);
  const lastCam = new Float64Array(16);
  let lastStorm = -1,
    lastDrop = -1,
    lastHidden = null,
    lastPeep = null,
    lastLow = null,
    lastShow = null,
    lastFov = -1,
    lastAspect = -1,
    lastZone = -999;
  function update(
    camera,
    show,
    storm,
    collapse = -1,
    hidden = false,
    northPeepOnly = false,
    lowDetail = false,
  ) {
    const eye = camera.position;
    const section = Math.max(0, Math.floor((eye.y - 5.12) / 16));
    const radius = lowDetail ? 3 : 4;
    for (let [idx, m] of parts)
      if (!show || Math.abs(idx - section) > radius) {
        scene.remove(m);
        m.geometry.dispose();
        parts.delete(idx);
      }
    const vista =
      show && !hidden && !northPeepOnly && eye.y > 73 && eye.y < 302;
    if (!show) {
      approach(eye, section, false);
      for (let i = 0; i < batches.length; i++) {
        batches[i].count = 0;
        batches[i].visible = false;
      }
      lastShow = false;
      return;
    }
    if (hidden) {
      approach(eye, section, false);
      for (const m of parts.values()) m.visible = false;
      for (let i = 0; i < batches.length; i++) batches[i].visible = false;
      lastHidden = true;
      return;
    }
    if (!parts.has(section)) parts.set(section, sector(section));
    let built = 0;
    for (let d = 1; d <= radius && !built; d++) {
      for (const sgn of [1, -1]) {
        const i = section + d * sgn;
        if (i >= 0 && i <= 24 && !parts.has(i)) {
          parts.set(i, sector(i));
          built++;
          break;
        }
      }
    }
    approach(eye, section, vista);
    // The switchback subducts below the rear fault as the ridge breaks.
    const drop = 70 * clamp((collapse - 8.1) / 2.7) ** 2;
    // A strip can be 160 m wide but only 16 m deep. Sphere culling
    // alone still submits every band behind the camera on a northward walk.
    for (const [idx, m] of parts) {
      m.position.z = -drop;
      bandBox.copy(m.geometry.boundingBox);
      bandBox.min.z -= drop;
      bandBox.max.z -= drop;
      m.visible =
        (!northPeepOnly || idx === 12 || idx === 13) &&
        frustum.intersectsBox(bandBox);
      const print = m.geometry.userData.print;
      if (m.visible && print) {
        const close =
          U.leaving?.value >= 2.18 && frustum.intersectsBox(print.bounds);
        m.geometry.setDrawRange(
          close ? print.start : 0,
          close ? print.marked : print.plain,
        );
      }
    }
    const zone = Math.floor(eye.y / 16);
    const camEl = camera.matrixWorldInverse.elements;
    let camSame =
      lastShow === true &&
      lastHidden === false &&
      lastPeep === northPeepOnly &&
      lastLow === lowDetail &&
      zone === lastZone &&
      drop === lastDrop &&
      Math.abs(storm - lastStorm) < 1e-3 &&
      camera.fov === lastFov &&
      camera.aspect === lastAspect;
    if (camSame) {
      for (let i = 0; i < 16; i++)
        if (Math.abs(camEl[i] - lastCam[i]) > 1e-4) {
          camSame = false;
          break;
        }
    }
    if (camSame) return;
    lastShow = true;
    lastHidden = false;
    lastPeep = northPeepOnly;
    lastLow = lowDetail;
    lastZone = zone;
    lastDrop = drop;
    lastStorm = storm;
    lastFov = camera.fov;
    lastAspect = camera.aspect;
    lastCam.set(camEl);
    for (let i = 0; i < batches.length; i++) batches[i].count = 0;
    const minBin = northPeepOnly ? 13 : zone - radius;
    const lakeView = vista && eye.y < 174;
    const maxBin = northPeepOnly
      ? 14
      : lakeView
        ? Math.max(12, zone + radius)
        : zone + radius;
    const maxD2 = northPeepOnly
      ? 820
      : (lowDetail ? 2000 : 3190) * (1 - 0.33 * storm);
    const nearLod = lowDetail ? 64 : 113;
    const midLod = lowDetail ? 320 : 552;
    for (let k = minBin; k <= maxBin; k++) {
      const list = bins.get(k);
      if (!list) continue;
      for (let idx = 0; idx < list.length; idx++) {
        const p = list[idx];
        if (northPeepOnly && (p.y < 211.2 || Math.abs(p.x - QN.hallX) > 13))
          continue;
        const dx = p.x - eye.x,
          dy = p.y - eye.y,
          d2 = dx * dx + dy * dy;
        // A sparse fringe of the cheapest spruces breaks the line of the
        // far bank. Do not extend the range of rocks or the dense forest.
        if (
          d2 > maxD2 &&
          !(lakeView && p.type < 6 && p.y > 159 && p.y < 202 && p.size > 0.91)
        )
          continue;
        if (d2 > 544 && p.type >= 6 && p.type !== 9) continue;
        const tall = p.type < 6 || p.type === 9;
        sphere.center.set(p.x, p.y, p.z - drop + (tall ? 3.9 : 0.25) * p.size);
        sphere.radius = p.size * (tall ? 4.55 : 1.45);
        if (!frustum.intersectsSphere(sphere)) continue;
        const type =
          p.type >= 6
            ? p.type
            : northPeepOnly && d2 > 220
              ? 5
              : d2 < nearLod
                ? p.type < 3
                  ? p.type
                  : 3 + (p.type % 2)
                : d2 < midLod && p.type !== 5
                  ? 3 + (p.type % 2)
                  : 5;
        const m = batches[type];
        if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, p.mat);
      }
    }
    for (let i = 0; i < batches.length; i++) {
      const m = batches[i];
      m.visible = m.count > 0;
      m.position.z = -drop;
      if (m.visible) {
        m.instanceMatrix.clearUpdateRanges();
        m.instanceMatrix.addUpdateRange(0, 16 * m.count);
        m.instanceMatrix.needsUpdate = true;
      }
    }
  }
  return update;
}
export { winterPass };
