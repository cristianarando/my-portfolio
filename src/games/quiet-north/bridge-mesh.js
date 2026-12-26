import { QN } from "./world.js";
import { clamp, lcg32, smooth as ease } from "./math.js";
import { disposeTree } from "./dispose.js";
import { createBridgeMaterial } from "./bridge-shader.js";
import Plates04 from "./data/plates.json" with { type: "json" };

export function createBridge(T, scene, U = {}, bridgeMath) {
  const {
    centre,
    entry,
    exit,
    gap,
    edge,
    liftSeconds,
    gives,
    height,
    railHeight,
  } = bridgeMath;

  const stage = new T.Group();
  stage.name = "North · suspension bridge";
  scene.add(stage);
  const vec = (x, y, z) => new T.Vector3(x, y, z);
  const metal = "#607983",
    iron = "#253c45",
    wood = "#74564c",
    oak = "#957468",
    brass = "#b0864b",
    snow = "#aecedc";
  const rnd = lcg32(9131);
  // Batch repeated details by shape and pivot, including the moving deck.
  const batches = new Map(),
    boxGeo = new T.BoxGeometry(),
    roundGeo = new T.CylinderGeometry(1, 1, 1, 16);
  const stamp = new T.Object3D();
  const clock = { value: 0 };
  const grade = (x, y) =>
    typeof QN !== "undefined" ? QN.ground(x, y) : height(y);
  // Material IDs are per instance. Keep one batch for all the mixed boards,
  // tie plates, ropes and frozen timber using the same geometry.
  const yarn = "#bca277",
    rope = "#776952",
    wire = "#576571",
    basalt = "#435969",
    rime = "#89adbf",
    paper = "#eee1bd",
    ember = "#ffa85d",
    pine = "#403528",
    lichen = "#6e6748",
    char = "#352c27";
  const surface = (c) =>
    c === wood || c === oak || c === pine || c === char
      ? 0
      : c === iron || c === metal
        ? 1
        : c === brass
          ? 2
          : c === wire || c === yarn || c === rope
            ? 3
            : c === basalt
              ? 4
              : c === snow
                ? 5
                : c === rime
                  ? 6
                  : c === paper
                    ? 7
                    : c === ember
                      ? 8
                      : 9;
  const lamp = vec(centre + 0.957, 89.595, 3.129);
  const frostLight = { value: 1 };
  const material = createBridgeMaterial(T, U, clock, lamp, frostLight, vec);
  function instance(parent, shape, color) {
    if (!batches.has(parent)) batches.set(parent, new Map());
    const batch = batches.get(parent);
    if (!batch.has(shape)) batch.set(shape, []);
    stamp.updateMatrix();
    batch
      .get(shape)
      .push([
        stamp.matrix.clone(),
        new T.Color(color).multiplyScalar(0.86 + rnd() * 0.24),
        surface(color),
      ]);
  }
  function box(
    parent,
    x,
    y,
    z,
    width,
    depth,
    h,
    color,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    stamp.position.set(x, y, z);
    stamp.scale.set(width, depth, h);
    stamp.rotation.set(rx, ry, rz);
    instance(parent, boxGeo, color);
  }
  function rod(parent, from, to, r, color) {
    const a = vec(...from),
      b = vec(...to);
    stamp.position.copy(a).lerp(b, 0.5);
    stamp.scale.set(r, a.distanceTo(b), r);
    stamp.quaternion.setFromUnitVectors(vec(0, 1, 0), b.sub(a).normalize());
    instance(parent, roundGeo, color);
  }
  function pivot(x, y, z) {
    const g = new T.Group();
    stage.add(g);
    g.position.set(x, y, z);
    return g;
  }
  const hinge = pivot(centre, 93.6, height(93.6));
  const fragments = gives.map((delay, i) => {
    const y = gap + (i - 4) * 0.3,
      side = i % 3 === 1 ? -1 : 1,
      x = centre + side * 0.55;
    return {
      delay,
      y,
      side,
      x,
      wood: pivot(x, y, height(y)),
      speed: 1.62 + ((i * 0.37) % 1.3),
    };
  });
  for (let i = 0; i < 60; i++) {
    const y = 90.15 + 0.3 * i;
    const g =
      i >= 12 && i < 25
        ? hinge
        : i >= 36 && i <= 44
          ? fragments[i - 36].wood
          : stage;
    const x = centre - g.position.x + (0.5 - rnd()) * 0.038,
      local = y - g.position.y,
      z = height(y) - g.position.z;
    const pitch = (height(y + 0.15) - height(y - 0.15)) / 0.3;
    box(
      g,
      x,
      local,
      z - 0.052,
      1.61 + rnd() * 0.078,
      0.281 + rnd() * 0.01,
      0.103,
      i % 4 ? wood : oak,
      pitch,
      0.004 * (rnd() - 0.5),
      0.005 * (rnd() - 0.5),
    );
    if (i % 4 === 0)
      box(g, x, local - 0.113, z - 0.003, 1.451, 0.013, 0.005, iron, pitch);
    for (const sign of [-1, 1]) {
      const side = x + sign * 0.559;
      rod(g, [side, local, z - 0.005], [side, local, z + 0.012], 0.027, metal);
      rod(g, [side, local, z + 0.012], [side, local, z + 0.023], 0.014, iron);
      box(g, side, local, z - 0.137, 0.084, 0.307, 0.082, iron, pitch);
    }
  }
  // Torn fibres travel with the individual boards. There is a
  // continuous load-bearing cable at boot height below each handrail.
  for (const [i, f] of fragments.entries()) {
    for (let k = 0; k < 7; k++) {
      const x = centre - f.x + (0.12 + rnd() * 0.63) * (k % 2 ? 1 : -1);
      box(
        f.wood,
        x,
        k % 2 ? 0.139 : -0.138,
        -0.045,
        0.013 + 0.027 * rnd(),
        0.026,
        0.072 + 0.098 * rnd(),
        k % 3 ? oak : wood,
        rnd() * 0.41 - 0.15,
        f.side * 0.67,
        0.18,
      );
    }
  }
  for (const s of [-1, 1]) {
    const x = centre + s * 0.638;
    for (let i = 0; i < 24; i++) {
      const y = 96.32 + i * 0.37,
        z = y + 0.37;
      rod(
        stage,
        [x, y, height(y) - 0.086],
        [x, z, height(z) - 0.086],
        0.037,
        wire,
      );
      rod(
        stage,
        [x - 0.008, y, height(y) - 0.126],
        [x - 0.008, z, height(z) - 0.126],
        0.018,
        iron,
      );
      if (i % 4 === 0)
        rod(
          stage,
          [x, y, height(y) - 0.133],
          [centre + s * 0.777, y, height(y) - 0.132],
          0.033,
          metal,
        );
    }
  }
  // Two different curves: overhead suspension and a continuous handline.
  function carrier(y) {
    const t = (y - entry) / 18;
    return 1.42 + 2.84 - 6.52 * t * (1 - t);
  }
  for (const sign of [-1, 1]) {
    const x = centre + sign * 0.777;
    for (let i = 0; i < 36; i++) {
      const a = entry + 0.5 * i,
        b = a + 0.5;
      rod(stage, [x, a, carrier(a)], [x, b, carrier(b)], 0.039, wire);
      for (const h of [0.62, 1.24]) {
        const line = (q) =>
          height(q) +
          h -
          (h > 1 ? 0.019 : 0.08) * Math.sin(((q - entry) * Math.PI) / 1.5) ** 2;
        rod(
          stage,
          [x, a, line(a)],
          [x, b, line(b)],
          h > 1 ? 0.028 : 0.013,
          h > 1 ? yarn : wire,
        );
      }
      if (i % 3 === 0) {
        rod(
          stage,
          [x, a, height(a) - 0.14],
          [x, a, carrier(a) + 0.026],
          0.017,
          metal,
        );
        for (const h of [1.24, 0])
          box(stage, x, a, height(a) + h, 0.075, 0.082, 0.067, iron);
        box(stage, x, a, carrier(a), 0.1, 0.06, 0.085, brass);
        for (const v of [-1, 1]) {
          rod(
            stage,
            [x, a + 0.044 * v, height(a) + 1.24],
            [x, a + 0.124 * v, height(a) + 1.24],
            0.032,
            rope,
          );
          rod(
            stage,
            [x, a + 0.046 * v, carrier(a)],
            [x, a + 0.108 * v, carrier(a + 0.108 * v)],
            0.043,
            iron,
          );
        }
        if (a !== entry) {
          const droop = 0.037 * Math.cos(a * 7.2);
          rod(
            stage,
            [x, a, height(a) + 0.31],
            [x + 0.08 * sign, a - 0.69, height(a - 0.69) + 0.09 + droop],
            0.008,
            wire,
          );
          rod(
            stage,
            [x + 0.08 * sign, a - 0.69, height(a - 0.69) + 0.09 + droop],
            [x, a - 1.5, height(a - 1.5) + 0.31],
            0.008,
            wire,
          );
        }
      }
    }
    for (const y of [entry, exit]) {
      const z = height(y);
      box(stage, x, y, z + 0.98, 0.195, 0.25, 4.12, wood);
      box(stage, x, y, z + 3.06, 0.229, 0.281, 0.075, snow);
      for (const h of [0.28, 1.29, 2.41, 2.93]) {
        box(stage, x, y, z + h, 0.222, 0.275, 0.095, iron);
        rod(stage, [x, y - 0.15, z + h], [x, y + 0.15, z + h], 0.035, metal);
      }
    }
  }
  // Angular granite abutments, windblown slivers of snow and tapered ice.
  const taper = new T.CylinderGeometry(0.99, 0.039, 1, 7);
  const stoneGeo = new T.IcosahedronGeometry(1, 2);
  const vertices = stoneGeo.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i);
    const q =
      0.944 +
      0.121 * Math.cos(x * 9.1 + y * 2.3 - z * 7.6) +
      0.061 * Math.sin(z * 4.42 + x * 4.3);
    vertices.setXYZ(
      i,
      x * q + 0.099 * z,
      y * q,
      Math.min(0.762 + 0.057 * x, z * q),
    );
  }
  const oldNormals = stoneGeo.attributes.normal.clone();
  stoneGeo.computeVertexNormals();
  const normal = stoneGeo.attributes.normal,
    normalVec = vec(0, 0, 0);
  for (let i = 0; i < normal.count; i++) {
    normalVec
      .fromBufferAttribute(normal, i)
      .lerp(vec().fromBufferAttribute(oldNormals, i), 0.65)
      .normalize();
    normal.setXYZ(i, normalVec.x, normalVec.y, normalVec.z);
  }
  function outcrop(x, y, z, w, d, h, color, rot = 0) {
    stamp.position.set(x, y, z);
    stamp.scale.set(w, d, h);
    stamp.rotation.set(0.21 * (rnd() - 0.5), 0.34 * (rnd() - 0.5), rot);
    instance(stage, stoneGeo, color);
  }
  function icicle(x, y, z, r, h) {
    stamp.position.set(x, y, z - h * 0.5);
    stamp.scale.set(r, h, r);
    stamp.rotation.set(
      Math.PI * 0.5 + (rnd() - 0.5) * 0.08,
      0,
      (rnd() - 0.5) * 0.107,
    );
    instance(stage, taper, rime);
  }
  const ringGeo = new T.TorusGeometry(1, 0.12, 6, 28);
  function ring(parent, x, y, z, r, angle = 0, yaw = 0) {
    stamp.position.set(x, y, z);
    stamp.scale.setScalar(r);
    stamp.rotation.set(Math.PI * 0.5, angle, yaw);
    instance(parent, ringGeo, metal);
  }
  const shadows = [];
  for (const dir of [-1, 1])
    for (const side of [-1, 1]) {
      const bank = dir < 0 ? entry : exit;
      const cliff = (offset, travel, s, h) => {
        const x = centre + side * offset,
          y = bank + dir * travel;
        const z = grade(x, bank + dir * Math.max(0.11, travel)) - 0.12 * h;
        outcrop(x, y, z, s, 0.72 * s, h, basalt, rnd() * 3.1);
        shadows.push([x, y, s, 0.88 * s]);
      };
      for (let i = 0; i < 23; i++) {
        const s = 0.33 + 1.15 * rnd();
        cliff(
          1.27 + s + rnd() * 6.91,
          rnd() * 1.51 - 0.81,
          s,
          s * (0.51 + 0.53 * rnd()),
        );
      }
      for (let j = 0; j < 14; j++) {
        const r = 0.082 + 0.31 * rnd(),
          a = 1.52 + r + 0.17 * rnd();
        cliff(a, 0.91 + rnd() * 3.42, r, r * (0.29 + 0.46 * rnd()));
      }
      // The iron pins emerge from real stone sockets. The collars sit above
      // the snow for visibility, with a second pair of retaining stays.
      const ax = centre + side * 2.34,
        ay = bank + dir * 2.9,
        az = grade(ax, ay);
      outcrop(ax, ay, az - 0.088, 0.68, 0.72, 0.62, basalt, 0.61 * side);
      shadows.push(
        [ax, ay, 0.81, 0.79],
        [centre + side * 0.82, bank + dir * 0.272, 0.54, 0.63],
      );
      const px = centre + side * 0.777;
      const a = [ax, ay, az + 0.482],
        b = [px, bank, carrier(bank)];
      rod(stage, [ax, ay, az - 0.08], a, 0.084, iron);
      box(stage, ax, ay, az + 0.327, 0.298, 0.293, 0.065, metal, 0.01);
      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI * 0.5 + 0.785;
        rod(
          stage,
          [
            ax + 0.139 * Math.cos(angle),
            ay + 0.139 * Math.sin(angle),
            az + 0.34,
          ],
          [
            ax + 0.139 * Math.cos(angle),
            ay + 0.139 * Math.sin(angle),
            az + 0.399,
          ],
          0.021,
          iron,
        );
      }
      const stay = (t) => [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t - 0.28 * t * (1 - t),
      ];
      for (let j = 0; j < 12; j++)
        rod(stage, stay(j / 12), stay((j + 1) / 12), 0.033, wire);
      for (const k of [0.085, 0.126, 0.71, 0.807, 0.879])
        rod(stage, stay(k), stay(k + 0.019), 0.049, k > 0.8 ? iron : brass);
      ring(stage, ...a, 0.09, Math.PI / 2, 0.46 * side);
      // Brace behind the housing, away from the brake and the logbook.
      box(
        stage,
        px + side * 0.32,
        bank,
        height(bank) + 0.631,
        0.123,
        0.126,
        1.61,
        pine,
        0,
        -side * 0.473,
      );
      for (let j = 0; j < 7; j++)
        icicle(
          px + 0.099 * side,
          bank + dir * (0.017 + j * 0.018),
          height(bank) + 3.034,
          0.017,
          0.051 + 0.156 * rnd(),
        );
      for (let k = 0; k < 10; k++) {
        const x = ax + 0.13 * side + rnd() * 0.47 * side,
          y = ay - 0.52 * dir;
        const z = grade(x, y),
          h = 0.19 + rnd() * 0.47;
        rod(
          stage,
          [x, y, z - 0.086],
          [x + side * (rnd() - 0.2) * 0.31, y + 0.08, z + h],
          0.007,
          lichen,
        );
      }
      // Remains of a low log retaining wall stacked beside the narrow approach.
      const x = centre + side * 1.7;
      for (let j = 0; j < 3; j++) {
        const dz = 0.144 * j,
          q = x + side * 0.025 * j;
        rod(
          stage,
          [q, bank - 0.22 * dir, height(bank) + 0.066 + dz],
          [
            q + 0.24 * side,
            bank + dir * (1.54 + rnd() * 0.081),
            height(bank) + 0.22 + dz,
          ],
          0.113,
          j === 1 ? char : wood,
        );
      }
    }
  // Fit the edge to the irregular height field just outside the terrain cut.
  // These two scarps continue down to the mist floor, closing even steep slopes.
  for (const y of [entry, exit]) {
    const z = height(y),
      dir = y === entry ? 1 : -1;
    box(stage, centre, y, z - 0.23, 1.83, 0.42, 0.33, wood);
    const xyz = [],
      uv = [],
      triangles = [];
    const section = [
      -0.46, 0, 0.04, 0.13, 0.29, 0.55, 0.91, 1.13, 1.53, 2.08, 2.53, 3.31,
      4.36, 5.48, 7.58, 14.4,
    ];
    const cols = 284,
      rows = section.length;
    for (let i = 0; i <= cols; i++) {
      const k = (i - cols / 2) * 0.205;
      const x = centre + k * (1 + 0.68 * (k / 26) ** 2);
      const delta = Math.abs(x - centre);
      const top = grade(x, y - dir * 0.06);
      const f = ease(clamp((delta - 1.22) / 3.1, 0, 1));
      const cap = z - 0.07 + f * (top - z + 0.06);
      const band =
        0.91 +
        0.29 * Math.sin(x * 1.29 + y) +
        0.19 * Math.sin(x * 3.73) +
        0.064 * Math.sin(x * 8.62);
      const bulge =
        f *
        (0.61 + Math.abs(Math.sin(x * 0.34 + dir)) ** 2 * 0.87 + 0.47 * band);
      const cove =
        clamp((delta - 7) / 22, 0, 1) * (0.86 + Math.sin(x * 0.36 + y) * 0.21);
      const shelf = Math.max(0.1, bulge + 8.76 * cove);
      for (let j = 0; j < rows; j++) {
        const depth = section[j];
        const strata =
          0.153 * Math.cos(x * 2.3 + depth * 3.14) +
          0.054 * Math.sin(x * 5.67 + depth * 6.2) +
          0.035 * rnd();
        // Deep rock beds converge gradually. Extrapolating the surface relief
        // down the entire wall made spikes in the mist when viewed edge-on.
        const ridge =
          depth * (0.97 + (0.79 * (band - 0.97)) / (1 + depth * 0.79));
        const offset =
          j < 2
            ? depth
            : shelf +
              0.179 * (f + 0.12) * Math.sin(ridge * 3.12) +
              depth * 0.061 +
              strata * (0.17 + f);
        const pz =
          j === 0
            ? grade(x, y - dir * 0.46) - 0.019
            : j === 1
              ? cap
              : j === 2
                ? cap + 0.035 * f
                : cap - ridge + 0.034 * rnd();
        xyz.push(x + (j < 3 ? 0 : 0.098 * (rnd() - 0.5)), y + dir * offset, pz);
        uv.push((x * 0.3) % 1, (depth * 0.51) % 1);
        if (i && j) {
          const a = i * rows + j,
            b = a - rows;
          if (dir === 1) triangles.push(b - 1, a - 1, a, b - 1, a, b);
          else triangles.push(b - 1, b, a, b - 1, a, a - 1);
        }
        if (j === 2 && delta > 1.52 && delta < 22 && rnd() < 0.32) {
          for (let n = 0; n < 5; n++) {
            const xx = x + n * 0.054,
              yy = y + dir * (offset + 0.006);
            icicle(xx, yy, pz, 0.015 + rnd() * 0.025, 0.16 + rnd() ** 2 * 0.74);
          }
        }
      }
    }
    const wall = new T.BufferGeometry();
    wall.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    wall.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    wall.setIndex(triangles);
    wall.computeVertexNormals();
    stamp.scale.setScalar(1);
    stamp.rotation.set(0, 0, 0);
    stamp.position.setScalar(0);
    instance(stage, wall, basalt);
    if (y === entry) {
      box(stage, centre, y, z + 2.59, 1.838, 0.14, 0.437, wood);
      box(stage, centre, y, z + 2.83, 1.88, 0.19, 0.06, snow);
    }
  }
  // The cut-outs have an alpha-tested face visible in reverse from the lake.
  // Physical pieces move from the notebook / box to individual sockets.
  const diskTextures = [];
  function disk(path) {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const pen = c.getContext("2d");
    pen.scale(4, 4);
    pen.lineJoin = pen.lineCap = "round";
    const patina = pen.createLinearGradient(0, 7, 50, 57);
    patina.addColorStop(0, "#647683");
    patina.addColorStop(0.37, "#d1c6a0");
    patina.addColorStop(1, "#887e64");
    pen.fillStyle = patina;
    pen.beginPath();
    pen.arc(32, 32, 31.5, 0, Math.PI * 2);
    pen.fill();
    for (let i = 0; i < 721; i++) {
      const x = rnd() * 64,
        y = rnd() * 64;
      if ((x - 32) ** 2 + (y - 32) ** 2 < 925) {
        pen.fillStyle = "#30201736";
        pen.fillRect(x, y, 0.69, 0.23);
      }
    }
    pen.strokeStyle = "#463d35";
    pen.lineWidth = 0.75;
    pen.beginPath();
    pen.arc(32, 32, 28.8, 0, Math.PI * 2);
    pen.stroke();
    pen.translate(3.5, 3.5);
    pen.scale(0.89, 0.89);
    pen.lineWidth = 3.6;
    pen.globalCompositeOperation = "destination-out";
    pen.stroke(new Path2D(path));
    const texture = new T.CanvasTexture(c);
    texture.anisotropy = 4;
    diskTextures.push(texture);
    return new T.MeshBasicMaterial({
      map: texture,
      color: "#a8c7da",
      side: T.DoubleSide,
      alphaTest: 0.46,
    });
  }
  const plateGeo = new T.PlaneGeometry(0.314, 0.314);
  const plates = Plates04.plates.map(({ id, path }) => {
    const m = new T.Mesh(plateGeo, disk(path));
    stage.add(m);
    m.name = id;
    return m;
  });
  const front = height(entry) + 2.59;
  for (let i = 0; i < 4; i++) {
    const x = centre + (i - 1.5) * 0.35;
    rod(stage, [x, 89.918, front], [x, 90.082, front], 0.159, iron);
    for (const sign of [-1, 1])
      rod(
        stage,
        [x + 0.146 * sign, 89.911, front + 0.16],
        [x + 0.146 * sign, 90.089, front + 0.16],
        0.022,
        brass,
      );
  }
  // One face on each side of the beam, representing the same perforated disc.
  const rear = plates.map((m) => {
    const r = m.clone();
    stage.add(r);
    return r;
  });
  const wx = centre - 0.8,
    wy = 89.78,
    wz = 1.41;
  box(stage, wx, wy, wz + 0.48, 0.535, 0.421, 1.21, wood);
  box(stage, wx, wy, wz + 1.1, 0.581, 0.46, 0.051, metal);
  rod(
    stage,
    [wx, wy - 0.22, wz + 0.81],
    [wx, wy - 0.253, wz + 0.81],
    0.169,
    iron,
  );
  const spool = pivot(wx, wy, wz + 1.37);
  rod(spool, [-0.32, 0, 0], [0.32, 0, 0], 0.104, metal);
  for (let i = -4; i <= 4; i++)
    rod(
      spool,
      [i * 0.036 - 0.015, 0, 0],
      [i * 0.036 + 0.016, 0, 0],
      0.138,
      brass,
    );
  for (const side of [-1, 1]) {
    rod(spool, [side * 0.19, 0, 0], [side * 0.235, 0, 0], 0.217, iron);
    rod(spool, [side * 0.235, 0, 0], [side * 0.25, 0, 0], 0.176, brass);
    box(stage, wx + side * 0.218, wy, wz + 1.23, 0.074, 0.21, 0.254, metal);
  }
  box(spool, 0.331, 0, 0.145, 0.046, 0.055, 0.357, brass);
  rod(spool, [0.332, 0, 0.31], [0.509, 0, 0.31], 0.042, wood);
  // Open notebook and two spare discs under the box lid.
  const bx = centre + 0.898,
    by = 89.74,
    bz = wz + 0.97;
  box(stage, bx, by, wz + 0.39, 0.77, 0.56, 1.09, wood);
  box(stage, bx, by, bz - 0.036, 0.841, 0.581, 0.103, oak);
  box(
    stage,
    bx - 0.136,
    by,
    bz + 0.024,
    0.479,
    0.349,
    0.037,
    iron,
    0,
    0,
    -0.07,
  );
  for (const side of [-1, 1])
    box(
      stage,
      bx - 0.136 + side * 0.115,
      by,
      bz + 0.055,
      0.224,
      0.341,
      0.022,
      "#eee1bd",
      0,
      0.056 * side,
      -0.07,
    );
  box(stage, bx + 0.246, by, bz + 0.041, 0.231, 0.401, 0.071, iron);
  const lid = pivot(bx + 0.246, by + 0.2, bz + 0.108);
  box(lid, 0, -0.2, 0, 0.237, 0.405, 0.031, brass);
  // Hoop-bound housings built from weathered staves. Recessed fasteners,
  // guide cheeks, a pawl and the small cage around the keeper's lamp.
  for (const [x, y, a, b, z] of [
    [wx, wy, 0.535, 0.421, 1.062],
    [bx, by, 0.77, 0.56, 0.902],
  ]) {
    const count = x === wx ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const cx = x + a * ((i + 0.5) / count - 0.5);
      box(
        stage,
        cx,
        y - b * 0.5 - 0.008,
        wz + z * 0.47,
        a / count - 0.004,
        0.017,
        z * 1.12,
        i % 2 ? pine : wood,
        0,
        0.004 * (rnd() - 0.5),
      );
      for (const side of [-1, 1])
        box(
          stage,
          x + side * (a * 0.5 + 0.006),
          y + b * ((i + 0.5) / count - 0.5),
          wz + z * 0.47,
          0.014,
          b / count - 0.004,
          z * 1.11,
          i % 2 ? wood : pine,
        );
    }
    for (const sign of [-1, 1]) {
      const side = x + sign * (a / 2 - 0.025);
      box(
        stage,
        side,
        y - b * 0.5 - 0.024,
        wz + 0.477,
        0.049,
        0.022,
        0.947,
        iron,
      );
      for (const elevation of [0.112, z * 0.39, z * 0.88]) {
        if (sign === -1)
          box(stage, x, y, wz + elevation, a + 0.047, b + 0.052, 0.041, metal);
        rod(
          stage,
          [side, y - b * 0.5 - 0.034, wz + elevation],
          [side, y - b * 0.5 - 0.054, wz + elevation],
          0.015,
          brass,
        );
      }
      outcrop(
        x + sign * 0.238,
        y - b * 0.53,
        grade(x, y) - 0.051,
        0.286,
        0.256,
        0.131,
        basalt,
      );
    }
    for (let j = 0; j < 10; j++) {
      const q = x + (rnd() - 0.5) * a;
      if (x === wx && Math.abs(q - x) < 0.18) continue;
      icicle(
        q,
        y - b / 2 - 0.035,
        wz + z + 0.052,
        0.009 + 0.014 * rnd(),
        0.066 + rnd() * 0.21,
      );
    }
    shadows.push([x, y, 0.59, 0.481]);
  }
  ring(stage, wx, wy - 0.252, wz + 0.81, 0.169);
  for (let i = 0; i < 19; i++) {
    const theta = (i * 2 * Math.PI) / 19;
    const y = Math.sin(theta),
      z = Math.cos(theta);
    box(spool, 0.197, y * 0.222, z * 0.222, 0.044, 0.041, 0.039, metal, -theta);
    if (i % 3 === 0) {
      rod(
        spool,
        [0.23, y * 0.136, z * 0.136],
        [0.273, y * 0.136, z * 0.136],
        0.019,
        iron,
      );
      rod(
        stage,
        [wx + 0.196 * y, wy - 0.237, wz + 0.81 + 0.196 * z],
        [wx + 0.196 * y, wy - 0.279, wz + 0.81 + 0.196 * z],
        0.012,
        brass,
      );
    }
  }
  for (let i = 0; i < 25; i++) {
    const x = i * 0.013 - 0.157;
    rod(spool, [x, 0, 0], [x + 0.012, 0, 0], 0.141, rope);
  }
  // Overhead sheave redirects the lift line above the hinge.
  const pulley = vec(wx - 0.069, 90.148, 3.74);
  rod(stage, [wx - 0.068, 89.69, wz + 1.46], pulley.toArray(), 0.022, wire);
  rod(
    stage,
    [wx - 0.19, pulley.y, pulley.z],
    [wx + 0.083, pulley.y, pulley.z],
    0.053,
    iron,
  );
  ring(stage, ...pulley.toArray(), 0.128, 0, Math.PI / 2);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const x = centre + side * (0.211 + rnd() * 0.57);
      icicle(
        x,
        89.925,
        front - 0.207,
        0.011 + 0.009 * rnd(),
        0.031 + 0.14 * rnd(),
      );
    }
    for (const j of [0, 1]) {
      const x = centre + side * (0.175 + 0.35 * j);
      for (const v of [-1, 1]) ring(stage, x, 90 + v * 0.086, front, 0.157);
    }
  }
  // The lamp is a fixed, low-power light at the logbook.
  const { x: lx, y: ly, z: lz } = lamp;
  box(stage, lx - 0.1, ly + 0.138, lz + 0.25, 0.051, 0.393, 0.052, iron);
  rod(stage, [lx - 0.105, ly, lz + 0.249], [lx, ly, lz + 0.249], 0.019, iron);
  ring(stage, lx, ly, lz + 0.184, 0.063);
  for (const j of [-1, 1]) {
    rod(stage, [lx, ly, lz + j * 0.104], [lx, ly, lz + j * 0.143], 0.106, iron);
    rod(
      stage,
      [lx, ly, lz + j * 0.096],
      [lx, ly, lz + j * 0.107],
      0.109,
      brass,
    );
  }
  rod(stage, [lx, ly, lz - 0.095], [lx, ly, lz + 0.095], 0.076, ember);
  for (let i = 0; i < 7; i++) {
    const x = lx + 0.08 * Math.sin((i * 6.283) / 7),
      y = ly + 0.08 * Math.cos((i * 6.283) / 7);
    rod(stage, [x, y, lz - 0.105], [x, y, lz + 0.104], 0.006, iron);
  }
  // The spare painter has been put away in a loose coil by the approach.
  // Pick up the adjacent snow surface along the turns, taper at the flaked end.
  const cx = centre + 1.258,
    cy = 88.84;
  shadows.push([cx, cy, 0.412, 0.315]);
  const coil = (t) => {
    const a = 6.283 * t + 0.44,
      r = 0.238 + 0.022 * Math.sin(a * 0.53) + 0.009 * Math.sin(a * 1.43);
    const x = cx + r * Math.cos(a),
      y = cy + r * 0.867 * Math.sin(a);
    return [x, y, grade(x, y) + 0.017 + 0.034 * t + 0.006 * Math.cos(2 * a)];
  };
  let end = coil(0);
  for (let j = 1; j <= 103; j++) {
    const p = coil(j / 23);
    rod(stage, end, p, 0.021, rope);
    end = p;
  }
  for (let j = 1; j <= 14; j++) {
    const t = j / 14,
      x = cx - 0.246 - 0.27 * t,
      y = cy - 0.083 - 0.7 * t;
    const p = [x, y, grade(x, y) + 0.015 + 0.141 * (1 - t) ** 4];
    rod(stage, end, p, 0.021, t > 0.88 ? yarn : rope);
    end = p;
  }
  const halo = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { heat: frostLight },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `varying vec2 offset;
      void main(){
        offset=position.xy;
        vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(c+vec4(position.xy,.099,0.));
      }`,
      fragmentShader: `varying vec2 offset;uniform float heat;
      void main(){
        float r=length(offset*vec2(1.07,.91));
        float halo=.32*exp(-r*5.)+.53*exp(-r*16.);
        gl_FragColor=vec4(1.,.352,.075,heat*halo*(1.-smoothstep(.57,.91,r)));
      }`,
    }),
  );
  halo.position.copy(lamp);
  stage.add(halo);
  // Each contact patch is sampled on the same height field as the walking
  // surface. One batch handles both abutments, boulders, anchors and posts.
  const shadeXYZ = [],
    shadeUV = [],
    shadeIDX = [];
  for (const [x, y, w, d] of shadows) {
    const bank = y < 99 ? 1 : -1;
    for (let j = 0; j < 9; j++)
      for (let i = 0; i < 9; i++) {
        const u = i / 4 - 1,
          v = j / 4 - 1;
        const dx = x + 1.52 * w * u,
          dy =
            bank === 1
              ? Math.min(89.992, y + 1.47 * d * v)
              : Math.max(108.008, y + 1.47 * d * v);
        const k = shadeXYZ.length / 3;
        shadeXYZ.push(dx, dy, grade(dx, dy) + 0.018);
        shadeUV.push(u, v);
        if (i && j) shadeIDX.push(k - 10, k - 9, k - 1, k - 1, k - 9, k);
      }
  }
  const shadowGeometry = new T.BufferGeometry();
  shadowGeometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(shadeXYZ, 3),
  );
  shadowGeometry.setAttribute("uv", new T.Float32BufferAttribute(shadeUV, 2));
  shadowGeometry.setIndex(shadeIDX);
  stage.add(
    new T.Mesh(
      shadowGeometry,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 off;varying float fade;
      void main(){off=uv;vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;fade=1.-smoothstep(8.,25.,-v.z);}
    `,
        fragmentShader: `varying vec2 off;varying float fade;void main(){
      gl_FragColor=vec4(.004,.008,.012,.66*fade*(1.-smoothstep(.22,.93,length(off))));
    }`,
      }),
    ),
  );
  const liftLine = roundGeo.clone();
  liftLine.setAttribute(
    "materialIndex",
    new T.InstancedBufferAttribute(new Float32Array([surface(wire)]), 1),
  );
  const hoist = new T.InstancedMesh(liftLine, material, 1);
  hoist.setMatrixAt(0, new T.Matrix4());
  hoist.setColorAt(0, new T.Color(wire));
  stage.add(hoist);
  for (const [parent, geometries] of batches) {
    for (const [geo, items] of geometries) {
      const g = geo.clone();
      g.setAttribute(
        "materialIndex",
        new T.InstancedBufferAttribute(
          new Float32Array(items.map((row) => row[2])),
          1,
        ),
      );
      const mesh = new T.InstancedMesh(g, material, items.length);
      items.forEach(([transform, color], i) => {
        mesh.setMatrixAt(i, transform);
        mesh.setColorAt(i, color);
      });
      parent.add(mesh);
    }
  }
  for (const geometries of batches.values())
    for (const geo of geometries.keys()) geo.dispose();
  boxGeo.dispose();
  roundGeo.dispose();
  taper.dispose();
  stoneGeo.dispose();
  ringGeo.dispose();
  // Horizontal banks of valley mist drift well below the deck. The top layer
  // thins near the planks so the falling section remains visible against it.
  const vapour = new T.ShaderMaterial({
    // Accumulate far to near. The last layer also seals the depth buffer
    // against ambient occlusion from submerged, invisible rock strata.
    uniforms: { windTime: clock },
    transparent: true,
    side: T.FrontSide,
    depthWrite: true,
    vertexShader: `varying vec3 point;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        point=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `varying vec3 point;uniform float windTime;
      float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){
        vec2 p=point.xy*vec2(.19,.38)+point.z*.85;
        float r=.64*n(p+vec2(.115,.02)*windTime)+.36*n(p*3.7+vec2(.36,.1)*windTime);
        float a=clamp(-point.z*.081+r*.29-.16,0.,.99);
        gl_FragColor=vec4(vec3(.062,.104,.151)*(.78+.44*r),a);
      }`,
  });
  const sheet = new T.PlaneGeometry(197, 18);
  for (const level of [-12.4, -5.41, -2.91, -1.43]) {
    const m = new T.Mesh(sheet, vapour);
    m.position.set(centre, 99, level);
    m.renderOrder = 20 + Math.round(level);
    stage.add(m);
  }
  // Spindrift beyond the broken boards. Test depth against the cables and
  // the figure. Thin out before crossing the sheet in either direction.
  const spindrift = new T.Mesh(
    new T.PlaneGeometry(29, 10),
    new T.ShaderMaterial({
      uniforms: { windMap: U.windMap, windTime: clock },
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 point;
      void main(){
        point=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D windMap;
      uniform float windTime;
      varying vec2 point;
      void main(){
        vec2 st=point*vec2(.034,.047)+vec2(windTime*.013,0.);
        float r=texture2D(windMap,st).r*.71+texture2D(windMap,st*3.7).r*.29;
        float skirt=1.-smoothstep(.25,1.,length(point*vec2(.072,.2)));
        float dist=109.-cameraPosition.y;
        float bank=smoothstep(2.,8.,dist)*(1.-smoothstep(27.,41.,dist));
        gl_FragColor=vec4(.124,.19,.232,bank*skirt*(.12+.36*r));
      }`,
    }),
  );
  spindrift.material.forceSinglePass = true;
  spindrift.rotation.x = Math.PI / 2;
  spindrift.position.set(centre, 109, 1.78);
  spindrift.renderOrder = 25;
  stage.add(spindrift);
  let disposed = false;
  function update(w) {
    if (disposed) return;
    const b = w?.bridge;
    if (b) clock.value = w.time || 0;
    stage.visible = !!b && w.player.y > 45 && w.player.y < 182;
    if (!stage.visible) return;
    spindrift.visible = w.player.y > 67 && w.player.y < 108;
    const palm = material.uniforms.railPalm.value;
    if (w.target && (w.gesture === "cable" || w.gesture === "brace")) {
      palm.copy(w.target);
      const a = w.gestureT || 0;
      palm.z +=
        w.gesture === "brace"
          ? 0.187 * clamp(Math.max(2.957 - a, a - 4.985) * 3.8, 0, 1)
          : 0.13 * clamp(1 - 2.75 * a, 0, 1);
    } else palm.set(0, 0, -66);
    const t = b.repaired ? 1 : ease(clamp(b.lifting / liftSeconds, 0, 1));
    hinge.rotation.x = -1.27 * (1 - t);
    spool.rotation.x = t * 14.6;
    lid.rotation.x = b.inspected ? -1.8 : 0;
    frostLight.value =
      0.62 + 0.018 * Math.sin(w.time * 2.33) + 0.036 * Math.cos(w.time * 3.71);
    const a = pulley,
      end = hinge.localToWorld(vec(-0.762, 3.85, -0.09));
    const distance = a.distanceTo(end);
    hoist.position.copy(a).lerp(end, 0.5);
    hoist.scale.set(0.023, distance, 0.023);
    hoist.quaternion.setFromUnitVectors(vec(0, 1, 0), end.sub(a).normalize());
    for (const [i, f] of fragments.entries()) {
      const p = f.wood,
        u = Math.max(0, b.splinter - f.delay);
      p.visible = u < 2.1;
      if (!p.visible) continue;
      const free = Math.max(0, u - 0.235);
      const angle = ease(Math.min(1, u / 0.288));
      p.rotation.y = -f.side * (1.193 * angle + free * f.speed);
      p.rotation.x =
        free * (i % 2 ? -0.86 : 1.31) +
        (u > 0 ? 0.058 * Math.sin(43 * u) * Math.max(0, 1 - u * 3) : 0);
      p.rotation.z = f.side * free * 0.293;
      p.position.z = height(f.y) - free * (4.905 * free + 0.72);
      p.position.x = f.x - f.side * free * 0.214;
      p.position.y = f.y + 0.108 * free * (i - 4);
    }
    plates.forEach((m, i) => {
      const j = b.slots.indexOf(m.name);
      rear[i].visible = j >= 0 && j < 4;
      if (j >= 0) {
        m.scale.setScalar(1);
        m.rotation.set(Math.PI / 2, 0, 0);
        if (j === 4) m.position.set(wx, wy - 0.257, wz + 0.81);
        else {
          const x = centre + (j - 1.5) * 0.35;
          m.position.set(x, 89.911, front);
          rear[i].position.set(x, 90.089, front);
          rear[i].rotation.set(Math.PI / 2, 0, 0);
        }
      } else {
        m.scale.setScalar(0.373);
        m.rotation.set(0, 0, -0.07);
        if (i < 3)
          m.position.set(
            bx - 0.289 + 0.152 * i,
            by + 0.03 * Math.cos(i * 3),
            bz + 0.082,
          );
        else
          m.position.set(
            bx + 0.246,
            by + 0.085 * (i === 3 ? -1 : 1),
            bz + 0.082,
          );
      }
    });
  }
  function release() {
    if (disposed) return;
    disposed = true;
    disposeTree(stage, {
      scene,
      extraMaterials: [material, vapour],
      extraTextures: diskTextures,
    });
    diskTextures.length = 0;
  }
  return { update, release, dispose: release };
}
