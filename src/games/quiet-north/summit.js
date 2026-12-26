import { QN } from "./world.js";
import { kilonova } from "./timeline.js";
import { clamp, lcg32, mix, smoothRange as smooth } from "./math.js";
import { disposeTree } from "./dispose.js";
import { common, skycode, snowpack, surface } from "./summit-shaders.js";

// The Quiet North · the basin above the pass. +Y north, +Z up.
const Summit04 = (() => {
  const { abs, PI, sin, cos, min, max, pow, hypot, floor, exp } = Math;
  function create(T, scene, road = {}) {
    const moonMap = road.skyMap?.value;
    const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const root = new T.Group();
    root.name = "Summit · basin under the kilonova";
    root.visible = false;
    scene.add(root);
    const worldX = QN.trail(405),
      worldZ = QN.ground(worldX, 405);
    const origin = V(worldX, 405, worldZ);
    root.position.copy(origin);
    const marker = V(-0.111, 0.945, 0.31).normalize();
    const { yaw, pitch } = kilonova;
    const pole = V(sin(yaw) * cos(pitch), cos(yaw) * cos(pitch), sin(pitch));
    const rng = (n = 314159) => lcg32(n);
    const rnd = rng();
    const noise = new Uint8Array(256 * 256);
    for (let i = 0; i < noise.length; i++) noise[i] = floor(rnd() * 256);
    // Red is the terrain noise. Green stores the next slice of the same
    // lattice, so a single bilinear lookup interpolates all eight corners.
    const slices = new Uint8Array(noise.length * 2);
    for (let i = 0; i < noise.length; i++) {
      slices[2 * i] = noise[i];
      slices[2 * i + 1] =
        noise[((i + 37) & 255) + ((((i >> 8) + 17) & 255) << 8)];
    }
    const field = new T.DataTexture(slices, 256, 256, T.RGFormat);
    field.wrapS = field.wrapT = T.RepeatWrapping;
    field.magFilter = field.minFilter = T.LinearFilter;
    field.needsUpdate = true;
    const st = new Uint8Array(2048 * 1024);
    for (let i = 0; i < 39530; i++) {
      const x = floor(rnd() * 2048),
        y = floor(rnd() * 1024);
      const b = 26 + 226 * pow(rnd(), 8),
        scale = 1 - 0.33 * rnd(),
        w = rnd();
      st[y * 2048 + x] = Math.round(b * (w < 0.83 ? 0.77 + 0.23 * scale : 1));
    }
    const stars = new T.DataTexture(st, 2048, 1024, T.RedFormat);
    stars.wrapS = stars.wrapT = T.RepeatWrapping;
    stars.generateMipmaps = true;
    stars.minFilter = T.LinearMipmapLinearFilter;
    stars.magFilter = T.LinearFilter;
    stars.needsUpdate = true;
    const u = {
      gentle: { value: 0 },
      fine: { value: 1 },
      ignition: { value: kilonova.ignition },
      tm: { value: 0 },
      age: { value: -1 },
      field: { value: field },
      marker: { value: marker },
      pole: { value: pole },
      stars: { value: stars },
      storm: { value: 0 },
      veilMix: { value: 1 },
      moonStrength: { value: moonMap ? 1 : 0 },
      moonMap: { value: moonMap || field },
    };
    const defaults = {
      windMap: field,
      powder: field,
      slate: field,
      tracks: null,
      trackBase: new T.Vector2(),
      beams: [V(), V()],
      directions: [V(), V()],
      light04: 0,
    };
    for (const [key, value] of Object.entries(defaults))
      u[key] = road[key] || { value };
    const vertex = `
      varying vec3 wp,nn,coord;
      varying float k,shade;
      attribute vec2 layer;
      void main(){
        vec4 p=vec4(position,1.);
        coord=position;k=layer.x;shade=layer.y;
        vec3 localN=normal;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
          localN=mat3(instanceMatrix)*localN;
        #endif
        nn=mat3(modelMatrix)*localN;
        wp=(modelMatrix*p).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`;
    const mat = new T.ShaderMaterial({
      uniforms: u,
      side: T.DoubleSide,
      vertexShader: vertex,
      fragmentShader: common + surface,
    });
    const sky = new T.Mesh(
      new T.BoxGeometry(2, 2, 2),
      new T.ShaderMaterial({
        uniforms: u,
        side: T.BackSide,
        depthWrite: false,
        depthTest: false,
        blending: T.CustomBlending,
        blendSrc: T.SrcAlphaFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: `varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);gl_Position=p.xyww;}`,
        fragmentShader: common + skycode,
      }),
    );
    sky.renderOrder = -300;
    sky.frustumCulled = false;
    root.add(sky);
    function buffer() {
      const pos = [],
        n = [],
        layer = [],
        index = [];
      function point(x, y, z, a, b, c, k, light = 1) {
        const id = pos.length / 3;
        pos.push(x, y, z);
        n.push(a, b, c);
        layer.push(k, light);
        return id;
      }
      function face(a, b, c, k, l = 1, bl = l, cl = l) {
        const unit = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
        const start = pos.length / 3;
        point(a.x, a.y, a.z, unit.x, unit.y, unit.z, k, l);
        point(b.x, b.y, b.z, unit.x, unit.y, unit.z, k, bl);
        point(c.x, c.y, c.z, unit.x, unit.y, unit.z, k, cl);
        index.push(start, start + 1, start + 2);
      }
      function geom() {
        let g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
        g.setAttribute("layer", new T.Float32BufferAttribute(layer, 2));
        g.setIndex(index);
        g.computeBoundingSphere();
        return g;
      }
      return { point, face, index, geom };
    }
    // A single indexed survey of the basin. The nonuniform grid keeps detail at
    // the hands, on the lake shore and along both apices. Neighbours read exactly
    // the same rows, including vertex normals computed before the pieces separate.
    const noiseAt = (x, y) => {
      let ix = floor(x),
        iy = floor(y);
      const x0 = ix & 255,
        y0 = iy & 255,
        x1 = (ix + 1) & 255,
        y1 = (iy + 1) & 255;
      let t = smooth(0, 1, x - ix),
        s = smooth(0, 1, y - iy);
      return (
        mix(
          mix(noise[x0 + 256 * y0], noise[x1 + 256 * y0], t),
          mix(noise[x0 + 256 * y1], noise[x1 + 256 * y1], t),
          s,
        ) / 255
      );
    };
    const rockNoise = (x, y) =>
      0.61 * noiseAt(x, y) +
      0.25 * noiseAt(2.7 * y + 12.4, -x * 2.9) +
      0.14 * noiseAt(5.5 * x - 1.1 * y, 6.8 * y);
    function elevation(x, y) {
      const r = hypot(x, y);
      const edge = abs(
        x - (6.3 * sin((y - 40) * 0.092) + 3.25 * sin(y * 0.151)),
      );
      const channel = smooth(10, 16, edge) * smooth(17, 36, y);
      const rolling = rockNoise(x * 0.095, y * 0.098);
      const sp = rockNoise(x * 0.48, y * 0.39);
      const shatter = rockNoise(x * 0.26, y * 0.084);
      const south = smooth(7, 84, -y);
      let z =
        -12.8 +
        channel * (1 + 9.5 * rolling + 0.97 * sp) +
        south * (26 * rolling + 7);
      z += smooth(18, 93, abs(x)) * (14 + 19 * rolling + 3 * sp);
      const spike = (x0, y0, width, height) =>
        height *
        pow(
          max(0, 1 - hypot(x - x0 + 0.34 * shatter, (y - y0) * 0.71) / width),
          1.48,
        );
      const crest = max(
        spike(-29, 112, 38, 29),
        spike(19, 117, 35, 32),
        spike(-52, 123, 33, 20),
        spike(41, 124, 35, 19),
        spike(-1, 163, 45, 14),
        spike(63, 91, 34, 17),
      );
      z +=
        smooth(78, 107, y) * (5 + 6 * rolling + 0.92 * sp) +
        crest * (0.49 + 0.29 * shatter + 0.11 * sp);
      z -= smooth(32, 78, abs(x)) * (3.69 + 6.46 * rolling);
      const flank = max(abs(x) * 0.16, -y * 0.29) * smooth(1, 18, r);
      let fore =
        -0.31 * max(0, y - 0.4) -
        0.28 * abs(x) -
        0.28 * flank +
        smooth(1, 9, r) * (1.4 * (sp - 0.55) + 1.1 * (rolling - 0.47));
      const shape = mix(fore, z, smooth(3, 39, r));
      if (y > 1.85) return shape;
      const bank = abs(x + worldX - QN.trail(405 + y));
      const path = QN.ground(x + worldX, 405 + y) - worldZ;
      // Carve a continuous snow bridge for the approach mesh. Farther
      // south, its underside is well below the original walking surface.
      const inset = smooth(10.2, 15.5, -y) * (1.7 + smooth(14, 26, -y) * 8);
      const cut = (1 - smooth(4.2, 14, bank)) * (1 - smooth(0.22, 1.85, y));
      // Fade the southern edge into the substrate *in space*. Previously
      // two white flanks climbed through the pass as the camera approached.
      const rim = mix(path - 17.4, shape, smooth(-96, -24, y));
      return mix(rim, path - inset, cut);
    }
    function coords(bounds, sub) {
      const a = [bounds[0]],
        cuts = [0];
      for (let i = 0; i < sub.length; i++) {
        for (let j = 1; j <= sub[i]; j++)
          a.push(mix(bounds[i], bounds[i + 1], j / sub[i]));
        cuts.push(a.length - 1);
      }
      return [a, cuts];
    }
    const [xx, cx] = coords(
      [-128, -36, -11, -4.2, 4.2, 11, 35, 128],
      [42, 33, 12, 24, 12, 35, 43],
    );
    const [yy, cy] = coords(
      [-103, -12, 3, 24, 43, 63, 85, 125, 184],
      [29, 23, 28, 22, 21, 24, 55, 41],
    );
    const nx = xx.length,
      ny = yy.length;
    const grid = [];
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const x = xx[i],
          y = yy[j],
          f = smooth(4, 26, hypot(x, y));
        const angle = noiseAt(0.17 * x, 0.21 * y);
        const dx =
          (0.04 + 1.61 * f) * (angle - 0.5) +
          0.095 * (rnd() - 0.5) +
          2.7 * f * sin(0.152 * y + 0.321 * sin(x * 0.13));
        const dy =
          (0.05 + 1.84 * f) * (noiseAt(0.23 * x, 0.15 * y) - 0.5) +
          0.12 * (rnd() - 0.5) +
          2.6 * f * cos(0.172 * x - 0.128 * y);
        const flow = smooth(27, 43, y) * (1 - smooth(85, 100, y));
        const ex =
          x + dx + flow * (6.3 * sin((y - 40) * 0.092) + 3.25 * sin(y * 0.151));
        const ey = y + dy;
        const iceEdge = min(i - cx[2], cx[5] - i, j - cy[4], cy[6] - j);
        const bank = 10 + 5 * noiseAt(ex * 0.092, ey * 0.18);
        const z = mix(-12.8, elevation(ex, ey), smooth(0, bank, -iceEdge));
        grid.push(V(ex, ey, z));
      }
    }
    const norm = [];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        let tangent = grid[i === nx - 1 ? k : k + 1]
          .clone()
          .sub(grid[i ? k - 1 : k]);
        let bitangent = grid[j === ny - 1 ? k : k + nx]
          .clone()
          .sub(grid[j ? k - nx : k]);
        norm.push(tangent.cross(bitangent).normalize());
      }
    function pineMesh(near) {
      const geo = buffer(),
        tier = near ? 11 : 6;
      const a = V(0, 0, 0),
        b = V(0.021, 0, 0),
        c = V(0, 0, 0.82);
      for (let j = 0; j < 4; j++) {
        let h = (j * PI) / 2;
        a.set(0.021 * cos(h), 0.021 * sin(h), 0);
        b.set(0.021 * cos(h + PI / 2), 0.021 * sin(h + PI / 2), 0);
        geo.face(a, b, c, 4, 0.51);
      }
      for (let i = 0; i < tier; i++) {
        const z = 0.128 + (i * 0.805) / tier;
        const radius = 0.159 * (1 - z * 0.82) * (0.77 + 0.34 * rnd());
        const count = near ? 8 : 5;
        let ring = [];
        for (let j = 0; j < count; j++) {
          let angle = (j * 2 * PI) / count + i * 1.58;
          let r = radius * (0.65 + 0.52 * rnd());
          ring.push(
            V(r * cos(angle), r * sin(angle), z + r * (rnd() - 0.74) * 0.65),
          );
        }
        for (let j = 0; j < count; j++) {
          let p = ring[j],
            q = ring[(j + 1) % count];
          const tip = V(0, 0, min(1, z + 0.186));
          if (near) {
            const valley = p.clone().lerp(q, 0.52).multiplyScalar(0.63);
            valley.z = mix(p.z, q.z, 0.5) + 0.4 * radius;
            geo.face(p, valley, tip, 4, 0.66);
            geo.face(valley, q, tip, 4, 0.77);
            const cap = p.clone().lerp(tip, 0.12),
              right = valley.clone().lerp(tip, 0.12);
            cap.z += 0.011;
            right.z += 0.007;
            const summit = V(0, 0, tip.z + 0.012);
            geo.face(cap, right, summit, 5, 0.44 + 0.39 * rnd());
            if (rnd() > 0.3)
              geo.face(
                right,
                q
                  .clone()
                  .lerp(tip, 0.18)
                  .add(V(0, 0, 0.01)),
                summit,
                5,
                0.25 + 0.57 * rnd(),
              );
          } else
            geo.face(p, q, tip, (j + i * 2) % 3 ? 4 : 5, 0.36 + 0.43 * rnd());
        }
      }
      return geo.geom();
    }
    const firs = [pineMesh(false), pineMesh(true)];
    const groves = [];
    function trees(block, items, level) {
      if (!items.length) return;
      const tree = new T.InstancedMesh(firs[level], mat, items.length);
      const dummy = new T.Object3D();
      let i = 0;
      for (const item of items) {
        const [p, size, angle, width] = item;
        dummy.position.copy(p);
        dummy.position.z -= 0.07 * size;
        dummy.scale.set(width * size, width * size, size);
        dummy.rotation.set(
          0.012 * cos(angle * 25),
          0.025 * sin(angle * 6),
          angle,
        );
        dummy.updateMatrix();
        tree.setMatrixAt(i++, dummy.matrix);
      }
      tree.name = block.name + " · spruce";
      tree.userData.near = level === 1;
      tree.computeBoundingSphere();
      block.add(tree);
      groves.push(tree);
    }
    function plate(col, row, i1, i2, j1, j2, ice) {
      const g = buffer();
      const w = i2 - i1 + 1;
      const near = [],
        far = [];
      for (let j = j1; j <= j2; j++)
        for (let i = i1; i <= i2; i++) {
          const k = j * nx + i,
            p = grid[k],
            n = norm[k];
          const ao = clamp(
            0.44 + 0.81 * noiseAt(p.x * 0.43, p.y * 0.36) + 0.24 * n.z,
            0.44,
            1,
          );
          const idx = g.point(p.x, p.y, p.z, n.x, n.y, n.z, ice ? 2 : 0, ao);
          if (j < j2 && i < i2)
            g.index.push(idx, idx + 1, idx + w, idx + 1, idx + w + 1, idx + w);
          if (
            ice ||
            j === j2 ||
            i === i2 ||
            abs(p.x) < 3.25 ||
            p.z > 2 ||
            p.z < -11.98 ||
            n.z < 0.69 ||
            p.y > 108 ||
            (p.y < 0 && abs(p.x + worldX - QN.trail(405 + p.y)) < 9)
          )
            continue;
          let r = hypot(p.x, p.y);
          let chance =
            0.435 * smooth(-2, 2, p.z + 11.6) * (1 - smooth(-2, 2, p.z));
          if (r < 9 && abs(p.x) < 4.5) continue;
          if (rnd() < chance) {
            const size = (1.06 + 2.13 * rnd()) * (r < 14 ? 1.39 : 1.0);
            (r < 24 ? near : far).push([
              p,
              size,
              PI * 2 * rnd(),
              0.69 + 0.53 * rnd(),
            ]);
          }
        }
      const mesh = new T.Mesh(g.geom(), mat);
      mesh.name = (ice ? "Ice" : "Granite") + " " + col + "/" + row;
      root.add(mesh);
      trees(mesh, far, 0);
      trees(mesh, near, 1);
      for (const stand of mesh.children) {
        const flank = row === 0 || col === 0 || col === 6;
        stand.userData.crest = (flank ? 311 : 323) + 0.94 * row + 0.68 * col;
      }
      return mesh;
    }
    let footing;
    for (let row = 0; row < 8; row++) {
      let ix =
        row === 4 || row === 5
          ? [0, 1, 2, 3, 4, 5, 6, 7]
          : row === 6
            ? [0, 1, 3, 5, 6, 7]
            : [0, 1, 2, 5, 6, 7];
      if (row === 1) ix = [0, 1, 2, 3, 4, 5, 6, 7];
      for (let k = 0; k < ix.length - 1; k++) {
        const col = ix[k],
          next = ix[k + 1];
        const ice = (row === 4 || row === 5) && col >= 2 && col <= 4;
        const foot = row === 1 && col === 3;
        const block = plate(
          col,
          row,
          cx[col],
          cx[next],
          cy[row],
          cy[row + 1],
          ice,
        );
        if (foot) footing = block;
      }
    }
    // Scatter of loose stones on the near lip.
    const rubble = new T.IcosahedronGeometry(1, 2);
    const rp = rubble.getAttribute("position");
    const ash = [];
    for (let i = 0; i < rp.count; i++) {
      let x = rp.getX(i),
        y = rp.getY(i),
        z = rp.getZ(i);
      const q =
        0.77 +
        0.53 * noiseAt(x * 2.37, y * 2 + z * 3) +
        0.18 * noiseAt(y * 7.2, z * 6);
      rp.setXYZ(i, x * q, y * q, z * q);
      ash.push(7, 0.64);
    }
    rubble.setAttribute("layer", new T.Float32BufferAttribute(ash, 2));
    rubble.computeVertexNormals();
    // Pack talus into one submission. Hand holds remain independent from it.
    const matrices = [];
    const pebble = new T.Object3D();
    const addRock = (x, y, z, dx, dy, dz, yaw, tilt = 0) => {
      if (abs(x) < 0.94 + dx && y < 1.59 + dy) return;
      pebble.position.set(x, y, z);
      pebble.scale.set(dx, dy, dz);
      pebble.rotation.set(0.081 * sin(19 * yaw), tilt, yaw);
      pebble.updateMatrix();
      matrices.push(pebble.matrix.clone());
    };
    for (let i = 0; i < 49; i++) {
      const side = i % 2 ? 1 : -1,
        r = i < 8 ? 0.67 + 1.08 * rnd() : 1.25 + 6 * rnd();
      const x = side * r,
        y = 0.34 + (1 + 0.64 * r) * rnd();
      const d = (0.18 + rnd() * 0.55) * (0.74 + r * 0.41);
      const sy = d * (0.56 + 0.65 * rnd()),
        sz = d * (0.14 + 0.49 * rnd());
      const yaw = rnd() * 4;
      const y0 = Math.max(y, 0.61 + d * 1.08);
      addRock(
        x,
        y0,
        elevation(x, y0) + 0.075,
        d,
        sy,
        sz,
        yaw,
        0.15 * sin(yaw * 2.36),
      );
    }
    for (let i = 0; i < 79; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (0.42 + 3.61 * rnd()),
        d = (0.08 + 0.48 * rnd()) / (0.99 + 0.37 * Math.abs(x));
      const y = 0.34 + d * 1.26 + rnd() * 0.43;
      addRock(
        x,
        y,
        elevation(x, y) + d * 0.27,
        d,
        d * 0.78,
        d * (0.74 + 0.54 * rnd()),
        rnd() * 6.28,
        0.28 * side,
      );
    }
    addRock(-0.74, 0.83, 0.14, 0.51, 0.43, 0.76, 2.25, -0.16);
    addRock(0.84, 0.85, 0.16, 0.48, 0.46, 0.49, -0.61, 0.72);
    addRock(-1.04, 0.96, 0.18, 0.51, 0.48, 0.37, 1.1, -0.57);
    addRock(0.05, 0.76, 0.13, 0.58, 0.41, 0.51, 0.08, 0.203);
    const scatter = new T.InstancedMesh(rubble, mat, matrices.length);
    scatter.name = "Talus · snow crust";
    matrices.forEach((m, i) => scatter.setMatrixAt(i, m));
    scatter.computeBoundingSphere();
    footing.add(scatter);

    const flakeCount = 2350,
      flakes = new T.BufferGeometry();
    const positions = new Float32Array(flakeCount * 3);
    for (let i = 0; i < positions.length; i++) positions[i] = rnd();
    flakes.setAttribute("position", new T.BufferAttribute(positions, 3));
    const flurry = new T.Points(
      flakes,
      new T.ShaderMaterial({
        uniforms: u,
        depthWrite: false,
        transparent: true,
        vertexShader: `
        uniform float tm,age;varying float l;
        void main(){
          float s=position.x;
          vec3 p=vec3(fract(s+.087*tm+.028*sin(2.1*tm+position.y*10.)),
            fract(position.y+.015*tm),fract(position.z-(.067+s*.056)*tm));
          p=(p-.5)*vec3(14.,12.,8.);
          p.y+=2.;
          float d=length(p);
          gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
          gl_PointSize=clamp((3.1+.9*s)/d,1.,6.);
          l=(.28+.39*s)*smoothstep(.15,.63,d)*(1.-smoothstep(5.,8.,d))*(1.-smoothstep(3.,6.,age))*smoothstep(345.,374.,cameraPosition.y);
        }`,
        fragmentShader: `varying float l;void main(){gl_FragColor=vec4(.34,.57,.74,l*(1.-smoothstep(.10,.50,distance(gl_PointCoord,vec2(.5)))));}`,
      }),
    );
    flurry.frustumCulled = false;
    flurry.name = "Snow between eye and hand";
    root.add(flurry);

    function update(w, lowDetail = false) {
      const y = w ? w.player.y : 0;
      const t = w?.collapse ?? -1;
      root.visible = !!w && (y >= 283 || t >= 0);
      if (!root.visible) return;
      u.veilMix.value = smooth(299, 374, y);
      u.storm.value = (w.storm || 0) * (1 - smooth(331, 378, y));
      u.tm.value = (w.time || 0) + (w.pictureOffset || 0);
      u.age.value = t;
      u.gentle.value = w.flashes ? 1 : 0;
      u.fine.value = lowDetail ? 0 : 1;
      sky.visible = u.veilMix.value > 0;
      flurry.visible = t < 6 && y > 345;
      scatter.visible = y >= 349 || t >= 0;
      for (const g of groves) {
        g.visible = y >= g.userData.crest || t >= 0;
        if (g.visible && g.userData.near) {
          const want = lowDetail || (y < 372 && t < 0) ? firs[0] : firs[1];
          if (g.geometry !== want) g.geometry = want;
        }
      }
    }
    function dispose() {
      disposeTree(root, {
        scene,
        extraGeometries: firs,
        extraTextures: [stars, field],
      });
    }
    return { root, update, dispose };
  }
  return { create, snowpack };
})();
export { Summit04 };
