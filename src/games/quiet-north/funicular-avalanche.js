import { QN } from "./world.js";
import { Chase } from "./chase.js";
import { lcg32, ramp as range } from "./math.js";

export function createAvalancheGallery(T, root, shared) {
  const { PI, abs, sin, cos, min, max, hypot, atan2 } = Math,
    TAU = 2 * PI;
  const {
    V,
    R,
    group,
    planes,
    uni,
    solid,
    xform,
    pos,
    add,
    pack,
    box,
    oval,
    label,
    bar,
    rust,
    alert,
    wood,
    iron,
    wine,
    snow,
    ice,
  } = shared;
  const a = V();
  // The stone cornice and the retaining gallery remain after the avalanche.
  // The red return lamps are on the safe side of the snow fence.
  const shed = group(root, "Paravalanche • ligne basse");
  const rand = lcg32(893273);
  const shattered = (k, detail) => {
    // Erode several independent planes, then weld coincident vertices into an indexed mesh.
    const g = new T.IcosahedronGeometry(1, detail),
      pos = g.attributes.position,
      uvAttr = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const plane = min(
        1,
        0.84 / (0.008 + abs(z - 0.16 * x)),
        0.823 / (0.008 + abs(x + y * 0.131)),
        0.892 / (0.01 + abs(y)),
      );
      const bed =
        0.111 * sin(4 * x + 2.794 * y + k) +
        0.067 * cos(6 * y + 5 * z - k) +
        0.074 * cos(8 * x - 2.1 * y + z * 13.54) +
        0.038 * sin(21.3 * z + y * 4.15 + x * 8 + k);
      const n = plane + bed;
      pos.setXYZ(
        i,
        x * n + z * 0.16,
        y * (n - 0.1 * z),
        z * n + 0.073 * sin(y * 8 + x),
      );
    }
    g.computeVertexNormals();
    const normals = g.attributes.normal;
    const idToIdx = new Map();
    const uniquePos = [],
      uniqueNorm = [],
      uniqueUv = [],
      remappedIndex = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const id =
        Math.round(x * 10000) +
        "," +
        Math.round(y * 10000) +
        "," +
        Math.round(z * 10000);
      let idx = idToIdx.get(id);
      if (idx === undefined) {
        idx = uniquePos.length / 3;
        idToIdx.set(id, idx);
        uniquePos.push(x, y, z);
        uniqueNorm.push(0, 0, 0);
        uniqueUv.push(uvAttr ? uvAttr.getX(i) : 0, uvAttr ? uvAttr.getY(i) : 0);
      }
      uniqueNorm[idx * 3] += normals.getX(i);
      uniqueNorm[idx * 3 + 1] += normals.getY(i);
      uniqueNorm[idx * 3 + 2] += normals.getZ(i);
      remappedIndex.push(idx);
    }
    for (let i = 0; i < uniqueNorm.length; i += 3) {
      a.set(uniqueNorm[i], uniqueNorm[i + 1], uniqueNorm[i + 2]).normalize();
      uniqueNorm[i] = a.x;
      uniqueNorm[i + 1] = a.y;
      uniqueNorm[i + 2] = a.z;
    }
    g.dispose();
    const indexed = new T.BufferGeometry();
    indexed.setAttribute(
      "position",
      new T.Float32BufferAttribute(uniquePos, 3),
    );
    indexed.setAttribute("normal", new T.Float32BufferAttribute(uniqueNorm, 3));
    indexed.setAttribute("uv", new T.Float32BufferAttribute(uniqueUv, 2));
    indexed.setIndex(remappedIndex);
    return indexed;
  };
  const clags = [shattered(11, 6), shattered(37, 5), shattered(3, 4)];
  const cliff = [0.147, 0.157, 0.169, 11],
    signRed = [0.531, 0.052, 0.033, 7],
    edge = [0.861, 0.636, 0.184, 13];
  for (let i = 0; i < 37; i++) {
    const y = 338 + rand() * 13,
      x = QN.trail(y) + 9.97 + rand() * 6.47;
    const z = QN.altitude(y),
      h = 4.16 + rand() * 4.309;
    const s = 2.127 + rand() * 2.579;
    add(
      clags[i % 3],
      cliff,
      [x, y, z + 0.9],
      [s, 1.9 + rand() * 2.7, h],
      R(0.28 * rand(), 0.468 * rand(), rand()),
    );
    if (i % 2 === 0)
      add(
        clags[(i + 1) % 3],
        cliff,
        [x - 3.26, y, z + 1.55],
        [s * 0.7, 1.46 + rand(), h * 0.36],
        R(0.27, -0.36, rand() * PI),
      );
  }
  // Shelter roof follows the actual pitch of the climb. Vertical steel runs
  // along its outer edge. Its mouth has no invisible obstacles.
  const left = (x, y, z) => [QN.trail(y) + x, y, QN.altitude(y) + z];
  for (let i = 0; i <= 8; i++) {
    const y = 337.51 + i * 1.584,
      x = QN.trail(y),
      z = QN.altitude(y);
    bar(rust, left(-2.328, y, -0.391), left(-2.328, y, 2.626), 0.108, 0.099, 7);
    bar(wood, left(-2.42, y, 1.421), left(-1.243, y, 2.31), 0.071, 0.078, 7);
    bar(iron, left(-2.58, y, 2.232), left(-0.51, y, 2.361), 0.083, 0.083, 7);
    if (i % 2 === 0) {
      box(wine, x - 2.201, y, 1.576 + z, 0.296, 0.22, 0.327);
      oval(alert, x - 2.062, y, 1.592 + z, 0.084, 0.107, 0.106, null, true);
    }
    if (i === 8) break;
    const dx = QN.trail(y + 1.584) - x,
      dz = QN.altitude(y + 1.584) - z,
      walk = hypot(dx, dz, 1.584);
    const slope = R(atan2(dz, 1.584), -0.052, -atan2(dx, 1.584));
    box(
      wood,
      x + dx * 0.5 - 1.58,
      y + 0.792,
      z + dz * 0.5 + 2.384,
      2.161,
      walk + 0.143,
      0.193,
      slope,
    );
    box(
      snow,
      x + dx * 0.5 - 1.58,
      y + 0.792,
      z + dz * 0.5 + 2.574,
      2.25,
      walk + 0.19,
      0.21,
      slope,
    );
    bar(
      iron,
      left(-0.562, y, 2.391),
      left(-0.562, y + 1.584, 2.391),
      0.092,
      0.092,
      8,
    );
    for (let j = 0; j < 7; j++) {
      const a = y + 0.213 * j,
        k = 0.092 + rand() * 0.271;
      bar(
        j % 2 === 0 ? ice : snow,
        left(-0.599, a, 2.551),
        left(-0.542, a, 2.513 - k),
        0.031,
        0.003,
        5,
      );
    }
    for (let j = 0; j < 10; j++) {
      const h = 0.133 + 0.235 * j;
      bar(
        j % 3 === 0 ? iron : wood,
        left(-2.414, y, h),
        left(-2.414, y + 1.584, h),
        0.144,
        0.149,
        6,
      );
    }
  }
  for (const [i, y] of [
    [3, 337.541],
    [7, 345.489],
  ]) {
    const p = left(-1.489, y, 2.265);
    box(rust, ...p, 2.06, 0.094, 0.507);
    label(i, p[0], y - 0.052, p[2], 1.998, 0.435);
    box(snow, p[0], y, p[2] + 0.279, 2.11, 0.196, 0.097);
  }
  for (const y of [331.55, 335.05, 339.37, 348.953]) {
    const x = QN.trail(y) + 2.142,
      z = QN.ground(x, y);
    for (let k = 0; k < 8; k++)
      bar(
        k % 2 === 1 ? signRed : edge,
        [x, y, z - 0.224 + 0.21 * k],
        [x, y, z - 0.009 + 0.21 * k],
        0.038,
        0.036,
        6,
      );
    oval(alert, x, y, z + 1.511, 0.056, 0.056, 0.092, null, true);
  }
  pack(shed, "Avalanche gallery and exposed quartz");
  // Spherical-pressure puffs, short snow streams and a few rigid boulders.
  // Only the leading curtains threaten the exposed part of the trail.
  for (const g of clags) g.dispose();
  const iceGeo = shattered(47, 2);
  const cols = iceGeo.attributes.position.count,
    tags = new Float32Array(cols * 4);
  for (let k = 0; k < cols; k++) tags.set(cliff, k * 4);
  iceGeo.setAttribute("dye", new T.BufferAttribute(tags, 4));
  const stones = new T.InstancedMesh(iceGeo, solid, 56);
  stones.name = "Leading rock face";
  stones.frustumCulled = false;
  shed.add(stones);
  const scars = [];
  for (let i = 0; i < 56; i++) {
    const size = (i % 6 === 0 ? 0.462 : 0.075) + rand() ** 2 * 0.416;
    scars.push({
      size,
      y: 340.99 + rand() * 5.867,
      delay: rand() * 1.067,
      d: rand(),
      k: rand(),
    });
  }
  const powder = new T.BufferGeometry(),
    puffs = [],
    clouds = 385,
    coords = new Float32Array(clouds * 3),
    crests = new Float32Array(clouds * 3);
  powder.setAttribute(
    "position",
    new T.BufferAttribute(coords, 3).setUsage(T.DynamicDrawUsage),
  );
  powder.setAttribute(
    "weight",
    new T.BufferAttribute(crests, 3).setUsage(T.DynamicDrawUsage),
  );
  for (let k = 0; k < clouds; k++)
    puffs.push([rand(), rand(), rand(), rand(), rand()]);
  const powderMat = new T.ShaderMaterial({
    uniforms: { pixelH: { value: 1080 }, shiver: uni.shiver },
    depthWrite: false,
    transparent: true,
    vertexShader: `
     attribute vec3 weight;uniform float pixelH;varying vec3 v;
     void main(){vec4 eye=modelViewMatrix*vec4(position,1.);v=weight;
       gl_PointSize=clamp(weight.x*pixelH/max(.31,-eye.z),1.,420.);
       v.y*=smoothstep(.04,.41,-eye.z);
       gl_Position=projectionMatrix*eye;}
   `,
    fragmentShader: `
     varying vec3 v;uniform float shiver;
     float h(vec2 p){vec3 x=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));x+=dot(x,x.yzx+19.19);return fract((x.x+x.y)*x.z);}
     float f(vec2 p){vec2 i=floor(p);vec2 q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1)),q.x),q.y);}
     void main(){vec2 s=gl_PointCoord-.5;float n=dot(s,s)*4.;if(n>.997)discard;
       float k=f((s+v.z)*7.+shiver)+.441*f(s*23.+v.z*31.);
       float a=(1.-smoothstep(.07,.971,n))*(.24+k*.77)*v.y;
       gl_FragColor=vec4(vec3(.124,.228,.343)*(.52+.48*k-.41*s.y),a);}
   `,
  });
  const plume = new T.Points(powder, powderMat);
  plume.name = "Crosswind • loose snow";
  plume.frustumCulled = false;
  plume.renderOrder = 16;
  shed.add(plume);
  // Two short-lived jets of powder. The landing clears a ring at ankle
  // height. The high plume is carried west by the final pressure wave.
  const blastCount = 556,
    blastGeometry = new T.BufferGeometry();
  const dust = new Float32Array(3 * blastCount),
    hot = new Float32Array(3 * blastCount);
  blastGeometry.setAttribute(
    "position",
    new T.BufferAttribute(dust, 3).setUsage(T.DynamicDrawUsage),
  );
  blastGeometry.setAttribute(
    "weight",
    new T.BufferAttribute(hot, 3).setUsage(T.DynamicDrawUsage),
  );
  const scatter = Array.from({ length: blastCount }, () => [
    rand(),
    rand(),
    rand(),
    rand(),
    rand(),
  ]);
  const plumeFront = new T.Points(blastGeometry, powderMat);
  plumeFront.frustumCulled = false;
  plumeFront.renderOrder = 6;
  plumeFront.visible = false;
  root.add(plumeFront);
  function burst(reel, camera) {
    plumeFront.visible = false;
    if (!reel || !(reel.id === "runout" || reel.id === "tram")) return;
    const slab = reel.id === "runout";
    const t = reel.t - (slab ? Chase.impact : Chase.land);
    if (t < (slab ? -0.632 : 0) || t > (slab ? 2.394 : 1.126)) return;
    const at = slab
      ? Chase.sweep(QN, Chase.impact)
      : Chase.carriage(QN, Chase.land);
    plumeFront.visible = true;
    powderMat.uniforms.pixelH.value = min(
      1540,
      camera.userData.lineHeight || window.innerHeight * 1.14,
    );
    uni.shiver.value = t * 0.267;
    for (let i = 0; i < blastCount; i++) {
      const [a, b, c, d, k] = scatter[i],
        wide = i % 7 === 0;
      const age = t - (slab ? 0.493 : 0.197) * a;
      const u = max(0, age);
      const angle = TAU * d;
      let x, y, z, size, opacity;
      if (slab) {
        // A broad moving wall, followed by spray above the gallery roof.
        x = at.x + 0.115 - (6.71 + 3.912 * d) * age + 0.52 * sin(TAU * b);
        y = at.y + (b - 0.471) * 5.871 + (c - 0.27) * u * 3;
        z =
          at.z -
          1.44 +
          2.767 * c +
          (5.483 + 3.872 * k) * u -
          3.921 * u * u +
          0.046 * cos(age * 11);
        // The powder fans around the torso on contact. A few heavier chips
        // cross in front of it on short ballistic arcs, then fall away.
        if (!wide && i % 3 === 0) {
          x -= 0.34 + (a - 0.53) * 1.47;
          y = at.y + 0.684 + b * 1.927 + 0.216 * u;
          z += 0.26 + 0.421 * sin(1.72 * d + age * 6) - 3.28 * u * u;
        }
        size = wide ? 1.724 + 1.814 * c + u : 0.034 + 0.184 * k;
        opacity =
          range(age, -0.591, -0.21) *
          (1 - range(age, 0.624, 1.65)) *
          (wide ? 0.59 : 0.81);
      } else {
        const v = 0.61 + d * 0.68 + u * (0.91 + b * 2.801);
        x = at.x + v * cos(angle);
        y = at.y + v * sin(angle);
        z =
          QN.altitude(y) +
          0.08 +
          (0.134 + 2.336 * k) * u -
          (wide ? 0.88 : 4.62) * u * u;
        size = wide ? 0.313 + 0.26 * a + 0.959 * u : 0.021 + 0.044 * b;
        opacity =
          range(age, 0, 0.054) *
          (1 - range(age, 0.103, 0.423 + 0.392 * k)) *
          (wide ? 0.36 : 0.721);
      }
      dust[i * 3] = x;
      dust[i * 3 + 1] = y;
      dust[i * 3 + 2] = z;
      hot[i * 3] = size;
      hot[i * 3 + 1] = opacity;
      hot[i * 3 + 2] = k * 39.1;
    }
    for (const name of ["position", "weight"])
      blastGeometry.attributes[name].needsUpdate = true;
  }
  const rockPos = V(),
    rockScale = V(),
    rockEuler = new T.Euler(0, 0, 0, "ZYX"),
    rockQuat = new T.Quaternion();
  let restingUploaded = false;
  function avalanche(t, camera) {
    const b = QN.slopeWaves;
    const wave = t > b[1] - 2.613 ? b[1] : b[0],
      now = t - wave;
    const hot = t > 0 && now > -2.51 && now < 3.693,
      finished = t > b[0] + 1.784;
    stones.visible = hot || finished;
    plume.visible = hot;
    if (!stones.visible) {
      restingUploaded = false;
      return;
    }
    if (!hot && finished && restingUploaded) return;
    let n = 0;
    const snowline = (x, y) => QN.altitude(y) + max(0, x - 1.31) ** 1.36 * 0.19;
    // Several frozen fragments land where the edge of the slide ran out.
    for (let i = 0; i < scars.length; i++) {
      const q = scars[i],
        f = now - q.delay,
        k = q.k,
        base = q.size;
      const resting = i % 6 === 5 && finished;
      if (!resting && (!hot || f > 1.038 || f < -1.537)) continue;
      const x = resting
        ? 2.262 + 0.736 * k
        : max(-0.58 + 0.381 * base, 1.739 - 6.894 * f);
      const y = q.y + (f > 0 ? min(f, 1) : f) * (0.41 - k);
      const h =
        snowline(x, y) +
        base * 0.56 +
        abs(sin(f * 6.71 + q.d)) * max(0, 0.233 - f * 0.24) +
        1.09 * max(0, -f) * q.d;
      const z = resting ? QN.ground(QN.trail(q.y) + x, q.y) - base * 0.086 : h;
      const sz = base * (resting ? 0.764 : 1 - range(f, 0.323, 0.882));
      const d = resting ? 0 : f;
      xform.compose(
        rockPos.set(QN.trail(resting ? q.y : y) + x, resting ? q.y : y, z),
        rockQuat.setFromEuler(
          rockEuler.set(3 * k + d, 6 * k - 4.4 * d, 2 * d + q.d, "ZYX"),
        ),
        rockScale.set(
          sz * 0.926,
          sz * (0.737 + q.d * 0.787),
          sz * (0.511 + 0.372 * k),
        ),
      );
      stones.setMatrixAt(n++, xform);
    }
    stones.count = n;
    stones.instanceMatrix.needsUpdate = true;
    restingUploaded = !hot && finished;
    if (!hot) return;
    uni.shiver.value = now * 0.292;
    powderMat.uniforms.pixelH.value = min(
      1540,
      camera.userData.lineHeight || window.innerHeight * 1.14,
    );
    for (let i = 0; i < clouds; i++) {
      const [a, b, c, d, k] = puffs[i],
        t = now - 1.644 * a;
      const sz = i % 5 === 0 ? 0.034 : 0.856 + 1.669 * d;
      const x = max(
        -0.677 - 1.76 * c - 3.57 * max(0, t - 0.23),
        1.55 - (6.446 + d * 1.491) * t,
      );
      const y = 339.525 + 8.31 * b + 1.021 * t * (-0.45 + k),
        h = snowline(x, y);
      coords[i * 3] = QN.trail(y) + x;
      coords[i * 3 + 1] = y;
      coords[i * 3 + 2] = h + 0.03 + c * 1.846 + 1.477 * max(0, t);
      crests[i * 3] = sz * (1 + 0.311 * max(0, t));
      crests[i * 3 + 1] =
        range(t, -1.919, -1.156) *
        (1 - range(t, 0.411, 2.096)) *
        (0.234 + 0.282 * k);
      crests[i * 3 + 2] = k * 34.71;
    }
    powder.attributes.position.needsUpdate = true;
    powder.attributes.weight.needsUpdate = true;
  }
  return { shed, powderMat, burst, avalanche };
}
