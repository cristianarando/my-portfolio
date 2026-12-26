import { torchFalloff } from "./stage-shaders.js";
import { clamp, mix, smoothRange } from "./math.js";

// The neck pivots above the chest. Coordinates below are millimetres. The
// wardrobe is 2.01 m wide, 0.64 m deep and the top is 2.35 m above the floor.
const { sin, cos, PI, abs, exp, max, min, floor } = Math;
const bell = (x) => exp(-x * x);

// Interpolate between cross sections of the neck, ribs and skull.
function section(rows, t) {
  const u = t * (rows.length - 1),
    j = min(rows.length - 2, floor(u)),
    k = u - j;
  const a = rows[max(0, j - 1)],
    b = rows[j],
    c = rows[j + 1],
    d = rows[min(j + 2, rows.length - 1)];
  return b.map(
    (v, i) =>
      mix(v, c[i], k * k * (3 - 2 * k)) +
      0.5 * k * (1 - k) * ((1 - k) * (c[i] - a[i]) - k * (d[i] - v)),
  );
}

// A single coat atlas is shared by two indexed meshes. Coordinates u and v
// below refer to landmarks in the 1672 x 941 reference, depth is measured
// across the cabinet. The toes, ears, muzzle and whiskers have real profiles.
const Y = (u) => 2191 + u * 1.083;
const Z = (v) => 2350 + (650 - v) * 0.936;
function surface(T, mat) {
  const points = [],
    fur = [],
    index = [];
  function rings(rows, sides, shape) {
    const first = points.length / 3;
    for (let j = 0; j <= rows; j++) {
      const ring = shape(j / rows, j);
      for (let i = 0; i < sides; i++) {
        const [x, y, z, u, v, weight = 1, shade = 1] = ring(
          (2 * PI * i) / sides,
        );
        points.push(x, y, z);
        fur.push(u, v, weight, shade);
        if (j === 0) continue;
        const b = first + j * sides + i,
          c = b - i + ((i + 1) % sides);
        index.push(b - sides, c - sides, b, c - sides, c, b);
      }
    }
  }
  // A parallel-transport frame keeps the cross section round at tight bends.
  function strand(path, sides, shade) {
    const spine = new T.CatmullRomCurve3(
      path.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    const steps = path.length * (sides === 3 ? 2 : 13);
    const frame = spine.computeFrenetFrames(steps, false);
    rings(steps, sides, (t, i) => {
      const p = spine.getPointAt(t);
      const station = spine.getUtoTmapping(t);
      const [, , , r] = section(path, station);
      return (a) => {
        const v = p
          .clone()
          .addScaledVector(frame.normals[i], r * cos(a))
          .addScaledVector(frame.binormals[i], r * sin(a));
        return [v.x, v.y, v.z, ...shade(v, station)];
      };
    });
  }
  function finish(name) {
    const g = new T.BufferGeometry();
    g.setIndex(index);
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setAttribute("coat", new T.Float32BufferAttribute(fur, 4));
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, mat);
    mesh.name = name;
    mesh.layers.enable(1);
    mesh.scale.setScalar(0.001);
    return mesh;
  }
  return { rings, strand, finish };
}

function face(T, mat) {
  const { rings, strand, finish } = surface(T, mat);
  // Crown to chin. Each slice gives the height in the image, half width,
  // occiput, lateral plane, cheek and the extra depth of the nasal bridge.
  const skull = [
    [59, 1, -16, -15, -14, 0],
    [66, 49, -68, -22, 32, 0],
    [86, 88, -103, -26, 64, 0],
    [116, 111, -129, -29, 84, 0],
    [147, 124, -139, -28, 98, 1],
    [176, 131, -142, -20, 111, 4],
    [202, 134, -141, -13, 100, 12],
    [222, 133, -138, -10, 98, 21],
    [247, 126, -129, -7, 99, 39],
    [271, 112, -111, 1, 93, 62],
    [292, 91, -81, 16, 101, 72],
    [311, 73, -45, 36, 116, 48],
    [331, 68, 0, 61, 121, 31],
    [345, 56, 39, 86, 121, 19],
    [361, 40, 61, 92, 126, 7],
    [374, 18, 82, 106, 124, 2],
    [377, 1, 107, 108, 109, 0],
  ];
  rings(77, 88, (t) => {
    const [row, r, back, side, cheek, bridge] = section(skull, t);
    return (a) => {
      const front = cos(a),
        y = r * sin(a),
        l = abs(y);
      let x = side + (front > 0 ? cheek - side : side - back) * front;
      const plane = smoothRange(0, 0.55, front);
      const orbit = bell((l - 57) / 21) * bell((row - 201) / 15);
      const brow =
        bell((l - 59) / 34) * bell((row - 179 + 0.28 * (l - 50)) / 18);
      const eye = bell((l - 57) / 14) * bell((row - 201) / 10);
      const snout = bell((l - 33) / 24) * bell((row - 313) / 31);
      const jaw = bell((row - 342 - 0.16 * l) / 5) * bell(l / 51);
      const nose = 0.84 * bridge * bell(l / (33 + 12 * bell((row - 286) / 39)));
      x +=
        plane * (nose + 28 * snout - 12 * orbit + 8 * eye + 8 * brow - 6 * jaw);
      return [
        x,
        y * (1.04 + 0.05 * bell((row - 263) / 43)),
        (218 - row) * 0.891,
        343 + 0.975 * y,
        61 + 0.981 * (row - 59),
        smoothRange(-0.08, 0.42, front),
        1,
      ];
    };
  });
  for (const s of [-1, 1]) {
    // Rolled helix, convex back and a recessed concha.
    const ear = [
      [-34, 0.02, 0],
      [-28, 0.72, 0],
      [-11, 0.986, 0.28],
      [4, 1, 0.77],
      [14, 0.91, 0.96],
      [12, 0.76, 1],
      [0, 0.62, 0.92],
      [-8, 0.31, 0.87],
      [-9, 0.01, 0.81],
    ];
    rings(ear.length - 1, 36, (_, j) => (a) => {
      const [back, r, mask] = ear[j],
        h = r * sin(a),
        w = r * cos(a);
      const y = s * (101 + 47 * w + 21 * h);
      return [
        back - 39 - 19 * h,
        y,
        112 + 50 * h + s * 3,
        342 + s * (94 + 37 * w + 19 * h),
        98 - 43 * h - s * 3,
        mask,
        0.93,
      ];
    });
    // Individual whiskers curve down from the two pads, with a finer tip.
    for (let j = 0; j < 9; j++) {
      const z = -104 + j * 4.1 + sin(j * 9 + s) * 3,
        d = sin(j * 19 + s) * 10;
      strand(
        [
          [121, 33 * s, z, 0.56],
          [152 + d, 64 * s, z + 3, 0.59],
          [145 + d, 97 * s, z - 6 + j * 2, 0.45],
          [103 + 2 * d, (127 + j * 2.6 + d) * s, z - 39 + j * 6, 0.1],
        ],
        3,
        (_, t) => [t, 0, -1, 1],
      );
    }
  }
  return finish("Wardrobe • puma skull");
}

function body(T, mat) {
  const { rings, strand, finish } = surface(T, mat);
  // Each section follows a muscle group. Columns are the longitudinal
  // station, centre depth, half breadth, upper edge and lower edge.
  function sweep(rows, exposure = 1, sides = 30, warp = null) {
    rings((rows.length - 1) * 4, sides, (t) => {
      const [u, x, width, top, bottom] = section(rows, t);
      return (a) => {
        const front = cos(a),
          h = sin(a);
        const v = mix(top, bottom, 0.5 - 0.5 * h);
        const p = x + front * width * (1 + 0.038 * h);
        const color = warp ? warp(u, v, h, front) : [u, v];
        const grade =
          exposure *
          (0.85 + 0.15 * h) *
          (0.71 + 0.29 * smoothRange(2348, 2392, Z(v)));
        return [
          p,
          Y(u),
          max(2349, Z(v)),
          color[0],
          color[1],
          smoothRange(-0.41, 0.47, front),
          grade,
        ];
      };
    });
  }

  // Neck, rib cage and pelvis. The long waist stays low between the
  // shoulder blades and hips. The bottom of the rib cage rests on the top.
  sweep(
    [
      [211, 383, 1, 417, 419],
      [238, 382, 85, 297, 566],
      [284, 377, 146, 205, 599],
      [356, 368, 177, 151, 636],
      [449, 353, 187, 149, 665],
      [550, 329, 190, 172, 676],
      [637, 316, 188, 220, 670],
      [730, 305, 181, 272, 665],
      [834, 300, 165, 296, 661],
      [945, 287, 154, 286, 658],
      [1114, 282, 162, 273, 665],
      [1232, 284, 170, 257, 674],
      [1349, 286, 156, 271, 654],
      [1444, 292, 122, 337, 624],
      [1503, 313, 85, 406, 620],
      [1535, 317, 27, 480, 554],
      [1538, 317, 1, 520, 522],
    ],
    1,
    40,
    (u, v, h) => {
      // The portrait and the foreleg each get their own UVs. Sample only the
      // exposed coat on the neck where either would overlap the thorax.
      const neck = 1 - smoothRange(360, 655, u);
      const collar = 398 + 0.32 * (v - 245);
      return [
        mix(u, 349 + 0.74 * (u - 273), neck),
        clamp(mix(v + 6 * h, max(376, collar), neck), 142, 629),
      ];
    },
  );
  // The two front legs have separate elbows, flexors, wrists and paws.
  // Bend from the chest towards the viewer. The far paw is further forward.
  function foreleg(near) {
    const offset = near ? 0 : -171,
      depth = near ? 0 : -98;
    const pose = [
      [159, 575, 4, 616, 620],
      [183, 572, 50, 581, 654],
      [231, 568, 79, 563, 663],
      [273, 561, 70, 559, 657],
      [309, 556, 62, 542, 648],
      [371, 552, 63, 523, 636],
      [452, 549, 68, 510, 652],
      [529, 540, 77, 499, 662],
      [592, 528, 83, 489, 661],
      [638, 512, 62, 483, 655],
      [672, 502, 35, 506, 646],
      [680, 495, 2, 550, 556],
    ];
    sweep(
      pose.map(([u, x, r, a, b], i) => [
        u + offset * (1 - (0.3 * i) / 11),
        x + depth + (near ? 17 - i : -8 * i),
        r,
        a - (near ? 0 : 16 * smoothRange(2, 10, i)),
        b,
      ]),
      near ? 1.08 : 0.83,
      28,
      (u, v, h) => [u - (near ? 0 : offset * 0.9), min(646, v + 8 * h)],
    );
    // Scapula and upper limb taper into the elbow. Follow the broad curve
    // of the deltoid rather than a straight cylinder under the chin.
    const shoulder = [
      [371, 448, 2, 380, 385],
      [423, 444, 62, 276, 503],
      [499, 445, 108, 218, 558],
      [566, 448, 132, 211, 614],
      [611, 456, 124, 224, 653],
      [661, 448, 100, 252, 633],
      [686, 437, 76, 294, 590],
      [704, 416, 49, 343, 523],
      [716, 405, 1, 425, 427],
    ];
    sweep(
      shoulder.map(([u, x, r, a, b]) => [
        u + (near ? 0 : -109),
        x + (near ? 0 : -183),
        r,
        a + (near ? 0 : 62),
        b,
      ]),
      near ? 0.91 : 0.65,
      36,
      (u, v) => [max(484, u + (near ? 0 : 109)), v],
    );
    paw(
      near ? 181 : 7,
      near ? 604 : 495,
      near ? 1.06 : 0.89,
      near ? 1 : 1.035,
      near ? 0 : 168,
    );
  }
  // Separate rounded digits at different depths and a broad weight-bearing
  // pad. The two middle toes sit further forward than the outer pair.
  function paw(u, x, k, size, du = 0) {
    for (let i = 0; i < 4; i++) {
      const outer = abs(i - 1.5);
      const start = u + (i - 1.5) * 17 * size + (outer - 1) * 27 * size;
      const depth = x + (i - 1.5) * 34 * size;
      const h = 91 * size + (i === 1 || i === 2 ? 10 : -4);
      const tip = 650 - h;
      const digits = [
        [0, 0, 0.3, 0.67, 0.68],
        [4, 0, 11, 0.42, 0.93],
        [16, 1, 19, 0.21, 1.03],
        [34, 2, 22, 0.04, 1.06],
        [53, 0, 22, 0, 1.07],
        [76, -5, 20, 0.1, 1.06],
        [103, -10, 9, 0.25, 0.93],
        [114, -12, 1, 0.49, 0.51],
      ];
      sweep(
        digits.map(([d, l, r, a, b]) => [
          start + d * size,
          depth + l,
          r * size,
          tip + a * h,
          tip + b * h,
        ]),
        k,
        18,
        (uu, v, up) => [uu + du + (i - 1) * 3, min(644, v + 4 * up)],
      );
    }
  }
  foreleg(false);
  foreleg(true);

  // A haunch, knee and folded hock on either side. The nearer shin and
  // heel lie horizontally in front of the thigh.
  for (const near of [false, true]) {
    const shift = near ? 0 : -278;
    const thigh = [
      [1075, 417, 1, 389, 392],
      [1094, 421, 60, 337, 453],
      [1141, 434, 100, 284, 508],
      [1226, 452, 118, 249, 530],
      [1301, 454, 126, 256, 554],
      [1388, 447, 118, 288, 605],
      [1451, 437, 97, 337, 633],
      [1498, 422, 59, 413, 614],
      [1519, 407, 1, 538, 541],
    ];
    sweep(
      thigh.map(([u, x, r, a, b]) => [u, x + shift, r, a, b]),
      near ? 1 : 0.68,
      38,
      (u, v) => [u, clamp(v + 5, 265, 607)],
    );
    sweep(
      [
        [1065, 550, 2, 598, 601],
        [1096, 549, 53, 550, 647],
        [1158, 545, 62, 543, 663],
        [1244, 537, 52, 547, 656],
        [1340, 524, 61, 546, 664],
        [1384, 512, 65, 536, 650],
        [1413, 498, 53, 531, 633],
        [1432, 484, 25, 547, 612],
        [1440, 475, 1, 578, 579],
      ].map(([u, x, r, a, b]) => [u, x + shift, r, a, b]),
      near ? 0.95 : 0.65,
      24,
      (u, v) => [u, min(631, v - 6)],
    );
  }
  paw(1059, 556, 0.91, 0.92, 0);

  // Drape the tail over the moulding, away from the cabinet doors. The
  // curve rolls out of the rump, bears on the lip and curls up at its tip.
  const arc = [
    [327, 1437, 429, 69, 3712],
    [399, 1505, 468, 66, 3782],
    [476, 1554, 519, 60, 3841],
    [542, 1581, 567, 55, 3863],
    [612, 1580, 593, 49, 3848],
    [660, 1556, 603, 44, 3825],
    [690, 1495, 629, 41, 3804],
    [695, 1436, 663, 37, 3766],
    [693, 1390, 737, 35, 3733],
    [694, 1355, 804, 33, 3711],
    [695, 1312, 846, 33, 3662],
    [696, 1265, 859, 34, 3606],
    [695, 1230, 848, 34, 3565],
    [692, 1214, 829, 32, 3541],
    [691, 1212, 823, 29, 3539],
    [690, 1212, 818, 22, 3538],
    [690, 1212, 815, 13, 3538],
    [690, 1212, 814, 0.25, 3538],
  ];
  const drop = (v) => 0.936 * max(0, 650 - v) - 2.06 * max(0, v - 650);
  strand(
    arc.map(([x, , v, r, y]) => [x, y, 2350 + drop(v), r]),
    24,
    (p, t) => {
      const [, u, v, r, y] = section(arc, t),
        h = (p.z - 2350 - drop(v)) / r;
      const px = p.y - y;
      // Follow the bend instead of dragging the background over its edges.
      return [
        u + 0.65 * px,
        v - 0.42 * h * r,
        1,
        0.77 + 0.1 * h + 0.07 * sin(PI * t) - 0.17 * smoothRange(0.54, 0.84, t),
      ];
    },
  );
  return finish("Wardrobe • puma");
}

// The fur pattern stays attached to the model as the head turns. The lamp
// and window affect the whole animal. Only the glass eyes and nose carry
// tight highlights. Use short hairs on the muzzle and longer tufts on the flank.
function coatMaterial(T, U, atlas) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      furAtlas: { value: atlas },
      windMap: U.windMap,
      opening: U.opening,
      light04: U.light04,
      pulse: U.pulse,
      beams: U.beams,
      directions: U.directions,
    },
    vertexShader: `
      attribute vec4 coat;
      varying vec3 P,N,Q;
      varying vec4 skin;
      void main(){
        Q=position;
        P=(modelMatrix*vec4(position,1.)).xyz;
        N=normalize(mat3(modelMatrix)*normal);
        skin=coat;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader: `
      varying vec3 P,N,Q;
      varying vec4 skin;
      uniform sampler2D windMap,furAtlas;
      uniform float opening,pulse,light04;
      uniform vec3 beams[2],directions[2];
      ${torchFalloff}
      float grain(vec2 p){return texture2D(windMap,p/256.).r;}
      void main(){
        vec3 n=normalize(N),eye=normalize(cameraPosition-P);
        if(dot(n,eye)<0.)n=-n;
        float rim=pow(1.-abs(dot(n,eye)),3.);
        vec3 window=normalize(vec3(1.9,4.94,1.77)-P);
        vec3 key=normalize(vec3(.83,-.36,.62));
        float beam=light04*lamp(P,n,beams[0],directions[0]);
        if(skin.z<0.){
          gl_FragColor=vec4(vec3(.34,.37,.38)*(.16+.39*beam+.1*opening)*(1.-.54*skin.x),1.);
          return;
        }
        vec2 st=vec2(Q.y+.46*Q.x,Q.z-.69*Q.x);
        float waves=grain(st*.0134);
        vec2 dir=mix(vec2(.87,.18),vec2(.27,1.),smoothstep(2.26,2.52,P.z));
        st+=vec2(3.,4.6)*waves;
        float strand=grain(st*dir);
        float speck=grain(st*1.724+strand);
        float hair=.66+.45*strand+.23*speck;
        vec2 uv=skin.xy;
        vec3 fur=texture2D(furAtlas, vec2(uv.x/1672.,1.-uv.y/941.)).rgb;
        // Never project the neutral backdrop over a silhouette or glint.
        float skull=1.-step(500.,Q.y);
        float photo=skin.z*(1.-(1.-skull)*smoothstep(.309,.39,fur.r));
        vec3 sheen=vec3(.168,.16,.161)*(.52+.62*waves+.31*strand);
        vec3 albedo=mix(sheen,fur,photo);
        // The chin shades the chest and sits just above the forepaws.
        if(skull<.5){
          vec3 d=(P-vec3(.528,2.553,2.593))*vec3(5.,6.,7.);
          albedo*=1.-.35*exp(-dot(d,d));
        }
        vec3 light=vec3(.186,.219,.246)+vec3(.49,.522,.653)*(.36+.64*max(0.,dot(n,key)))+
          vec3(.08,.25,.32)*(.58+opening)*max(dot(window,n),.0)+vec3(.86,.87,1.)*pulse;
        vec3 c=albedo*albedo*skin.w*(light+vec3(1.,.934,.855)*beam*1.65)*hair;
        vec3 r=reflect(-eye,n);
        float velvet=pow(max(0.,dot(r,key)),9.);
        c+=vec3(.009,.012,.015)*velvet*(.16+.9*strand)*(.54+.53*beam);
        c+=vec3(.026,.047,.067)*(.23+opening+beam*.47)*rim*hair*smoothstep(2.349,2.384,P.z);
        if(skull>.5){
          vec2 local=vec2(abs(uv.x-341.),uv.y);
          vec2 q=(local-vec2(56.,202.))/vec2(16.,11.);
          q.y+=q.x*.18;
          float lens=1.-smoothstep(.68,1.,length(q));
          float iris=lens*smoothstep(.26,.54,fur.r);
          float flash=pow(max(0.,dot(r,normalize(beams[0]-P))),23.);
          c+=iris*vec3(.41,.29,.098)*(.22+beam*1.51+1.31*pulse);
          c+=vec3(.69,.87,1.)*(.1+.68*beam)*flash*lens;
          float nose=1.-smoothstep(.69,1.,length((local-vec2(0.,297.))/vec2(30.,18.)));
          c+=vec3(.13,.154,.18)*nose*(.05+.69*beam)*pow(velvet,3.)*speck;
        }
        gl_FragColor=vec4(c,1.);
      }`,
  });
}

export function wardrobePuma(T, room, U, atlas) {
  const mat = coatMaterial(T, U, atlas);
  const head = face(T, mat),
    torso = body(T, mat);
  head.position.set(0.522, 2.565, 2.698);
  head.scale.multiplyScalar(1.06);
  room.add(torso, head);
  return {
    update(w) {
      head.rotation.set(
        -0.02,
        w.pumaTurned ? 0.48 : 0.42,
        w.pumaTurned ? -1.125 : -0.216,
        "ZYX",
      );
    },
    dispose() {
      room.remove(head, torso);
      head.geometry.dispose();
      torso.geometry.dispose();
      atlas.dispose();
      mat.dispose();
    },
  };
}
