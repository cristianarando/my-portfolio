import { QN } from "./world.js";

// The jamb, broken pines and shivering branches, in metres with Z up.
function winterEncounters(THREE, scene, U) {
  const { sin, cos, PI, hypot, sqrt, abs, min, max, atan2 } = Math,
    TAU = 2 * PI;
  const { trail, ground } = QN;
  const clamp = (a, b = 0, c = 1) => min(c, max(b, a));
  const ramp = (a, b, x) => {
    const s = clamp((x - a) / (b - a));
    return s * s * (3 - 2 * s);
  };
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const group = (parent) => {
    const obj = new THREE.Group();
    parent.add(obj);
    return obj;
  };
  let seed = 0x0cead0;
  const rnd = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Grazing light on bark and fabric.
  function surface(mode) {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        beams: U.beams,
        directions: U.directions,
        light04: U.light04,
        heat04: U.heat04,
        red04: U.red04,
        windMap: U.windMap,
        squall: U.squall,
        tm: U.tm,
        typeId: { value: mode },
      },
      vertexShader: `
        attribute vec3 dye; uniform float tm,typeId;
        varying vec3 tint,n,place,local;
        void main(){
          place=(modelMatrix*vec4(position,1.)).xyz;
          n=normalize(mat3(modelMatrix)*normal);
          tint=dye;
          local=position;
          gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
        }`,
      fragmentShader: `
        uniform vec3 heat04,beams[2],directions[2];uniform float light04; uniform float red04;uniform sampler2D windMap;uniform float typeId,squall,tm;
        varying vec3 tint,n,place,local;
        float grain(vec2 q){return textureLod(windMap,q/256.,0.).r;}
        void main(){
          vec3 normal=normalize(n),v=normalize(cameraPosition-place);
          float dist=distance(cameraPosition,place);
          float rim=pow(1.-abs(dot(v,normal)),3.);
          float sun=max(0.,dot(normal,normalize(vec3(.32,1.,.66))));
          vec2 q=vec2(local.x+.68*local.y,local.z-.28*local.y);
          float grit=grain(q*132.);
          vec3 c=tint*(.36+.56*max(0.,normal.z)+.84*sun);
          if(typeId<.5){
            float ridges=grain(q*vec2(66.,7.)+grain(q*13.)*1.6);
            float dust=grain(q*vec2(18.,6.));
            c*=.22+.52*grit+.68*ridges+.41*dust;
            c+=vec3(.011,.031,.043)*rim*(.43+.64*dust);
            c+=vec3(.038,.074,.116)*smoothstep(.6,.9,normal.z+.27*dust-.2*grit);
          }else if(typeId>1.5){
            vec3 b=place-beams[0];
            float pin=smoothstep(.841,.991,dot(normalize(b),directions[0]));
            vec2 st=vec2(place.x+.441*place.y,place.z+.612*place.y);
            float pore=grain(st*763.),fold=grain(st*256.),wash=grain(st*153.+fold*1.42);
            float bruised=smoothstep(.48,.84,.47*wash+.38*grain(st*28.)+.15*fold);
            float key=light04*pin*(.1+.76*max(.0,dot(normal,-normalize(b))));
            vec3 mottled=tint*mix(vec3(.72,.844,.891),vec3(.55,.31,.284),bruised);
            c=mottled*(.73+.44*pore+.16*fold)*(.083+.078*sun+.168*rim+key);
            c+=vec3(.34,.48,.67)*(.06*rim+.074*key*pow(max(.0,dot(normal,normalize(v-normalize(b)))),37.));
            c+=vec3(.036,.059,.079)*smoothstep(.51,.87,pore*.49+wash*.28+grit*.26)*sun;
          }
          vec3 d=heat04-place;c+=red04*vec3(1.75,.097,.022)*(.07+max(0.,dot(normal,normalize(d))))/(.24+dot(d,d));float fog=1.-exp(-(.008+.125*squall*squall)*max(0.,dist-3.));
          c=mix(c,vec3(.023,.046,.073),fog*.66);
          gl_FragColor=vec4(c,1.);
        }`,
    });
  }
  // Sections in each profile run along X, Z or the local tangent of a branch.
  // Adjacent rings share vertices to keep faces smooth and draw counts bounded.
  function model(parent, mat, build) {
    const pos = [],
      rgb = [],
      tri = [];
    function put(p, c) {
      pos.push(...p);
      rgb.push(...c);
      return pos.length / 3 - 1;
    }
    function loft(rows, col, axis = "x", n = 16, rough = 0) {
      const start = pos.length / 3;
      let side;
      for (let i = 0; i < rows.length; i++) {
        const [x, y, z, ry, rz = ry] = rows[i];
        let A, B;
        if (axis === "x") {
          A = vec(0, 1, 0);
          B = vec(0, 0, 1);
        }
        if (axis === "z") {
          A = vec(1, 0, 0);
          B = vec(0, 1, 0);
        }
        if (axis === "along") {
          const a = rows[max(i - 1, 0)],
            b = rows[min(i + 1, rows.length - 1)];
          const dir = vec(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
          side =
            side || vec(0, abs(dir.z) > 0.8 ? 1 : 0, abs(dir.z) > 0.8 ? 0 : 1);
          A = side.addScaledVector(dir, -side.dot(dir)).normalize();
          B = vec().crossVectors(dir, A);
        }
        for (let j = 0; j < n; j++) {
          const a = (j * TAU) / n,
            r = 1 + rough * (rnd() - 0.5);
          const d = vec()
            .addScaledVector(A, ry * r * cos(a))
            .addScaledVector(B, rz * r * sin(a));
          const p = [x + d.x, y + d.y, z + d.z],
            color = typeof col === "function" ? col(d, i, p) : col;
          let k = put(p, color);
          if (i) {
            const b = j === 0 ? k + n - 1 : k - 1;
            tri.push(b - n, k - n, b, b, k - n, k);
          }
        }
      }
      for (let i = 1; i < n - 1; i++) {
        const end = pos.length / 3 - n;
        tri.push(start, start + i + 1, start + i, end, end + i, end + i + 1);
      }
    }
    function tuft(a, b, c, color) {
      tri.push(put(a, color), put(b, color), put(c, color));
    }
    function ball(x, y, z, a, b, d, col, n = 12) {
      const rows = [];
      for (let i = 0; i <= 8; i++) {
        const angle = (i * PI) / 8;
        rows.push([
          x - a * cos(angle),
          y,
          z,
          0.0001 + b * sin(angle),
          0.0001 + d * sin(angle),
        ]);
      }
      loft(rows, col, "x", n);
    }
    build(loft, ball, tuft);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("dye", new THREE.Float32BufferAttribute(rgb, 3));
    geo.setIndex(tri);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    parent.add(mesh);
    return mesh;
  }

  const snag = group(scene);
  const bark = [0.008, 0.011, 0.017],
    snow = [0.095, 0.157, 0.241];
  model(snag, surface(0), (loft, ball, tuft) => {
    // Exposed roots and a splintered trunk bent by prevailing winds.
    loft(
      [
        [0, 0, -0.84, 0.53],
        [0, 0, 0.03, 0.405],
        [-0.04, 0.02, 0.42, 0.343],
        [0.035, 0, 1.46, 0.29],
        [0.044, 0, 2.68, 0.27],
        [-0.085, 0.1, 3.57, 0.24],
        [-0.13, 0.16, 4.71, 0.2],
        [-0.23, 0.2, 5.37, 0.14],
      ],
      bark,
      "z",
      21,
      0.2,
    );
    for (let i = 0; i < 15; i++) {
      const a = (i * TAU) / 15,
        x = cos(a),
        y = sin(a);
      loft(
        [
          [-0.23 + x * 0.093, 0.2 + y * 0.093, 5.21, 0.067],
          [-0.26 + x * 0.125, 0.2 + y * 0.125, 5.39, 0.044],
          [-0.28 + x * 0.14, 0.27 + y * 0.15, 5.47 + rnd() * 0.72, 0.002],
        ],
        bark,
        "z",
        5,
        0.33,
      );
      if (i % 2 === 0)
        loft(
          [
            [x * 0.85, y * 0.85, -0.53, 0.078],
            [x * 0.47, y * 0.47, -0.04, 0.14],
            [x * 0.27, y * 0.27, 0.12, 0.137],
            [x * 0.245, y * 0.245, 0.81, 0.035],
          ],
          bark,
          "z",
          8,
          0.19,
        );
    }
    for (let i = 0; i < 30; i++) {
      const a = i * 2.41,
        L = 0.19 + rnd() * 1.73,
        x = L * cos(a),
        y = L * sin(a),
        h = 2.77 + i * 0.082;
      const dx = -(h - 2.77) * 0.083,
        dy = -dx * 0.87;
      const tx = x + dx,
        ty = y + dy,
        tip = h + 0.31 + rnd() * 0.48;
      const split = [dx + x * 0.73, dy + y * 0.73, h + 0.19];
      loft(
        [
          [dx, dy, h, 0.089],
          [dx + x * 0.43, dy + y * 0.43, h + 0.17, 0.056],
          [...split, 0.037],
          [tx, ty, tip, 0.006],
        ],
        bark,
        "along",
        8,
        0.27,
      );
      if (L > 0.74) {
        loft(
          [
            [...split, 0.025],
            [tx + y * 0.22, ty - x * 0.19, h + 0.26, 0.013],
            [tx * 1.08 + y * 0.31, ty * 1.08 - x * 0.24, h + 0.49, 0.003],
          ],
          bark,
          "along",
          6,
        );
        loft(
          [
            [dx + x * 0.12, dy + y * 0.12, h + 0.15, 0.013],
            [dx + x * 0.47, dy + y * 0.47, h + 0.247, 0.083],
            [dx + x * 0.85, dy + y * 0.85, h + 0.33, 0.012],
          ],
          snow,
          "along",
          10,
          0.27,
        );
      }
    }
  });
  // A hand from the far side briefly takes the north jamb. The arm stays
  // in the opening, the pads clear the edge before sliding out of sight.
  const jamb = group(scene),
    limb = group(jamb),
    skin = surface(2),
    gouges = group(scene);
  const fingers = [],
    rakes = [];
  const pale = [0.362, 0.309, 0.259],
    cold = [0.172, 0.108, 0.088],
    wet = [0.239, 0.166, 0.131];
  const tips = [0.947, 0.956, 0.948, 0.938];
  jamb.position.set(0, 4, 1.465);
  gouges.position.copy(jamb.position);
  jamb.name = "The other side of the threshold";
  model(limb, skin, (loft, ball) => {
    loft(
      [
        [-0.312, 0.953, 0.101, 0.081, 0.092],
        [-0.199, 0.895, 0.048, 0.065, 0.084],
        [-0.135, 0.851, 0.033, 0.038, 0.052],
        [-0.096, 0.835, 0.023, 0.031, 0.044],
        [-0.049, 0.826, 0.019, 0.032, 0.067],
        [0.011, 0.824, 0.006, 0.038, 0.076],
        [0.047, 0.828, -0.002, 0.033, 0.071],
        [0.069, 0.836, -0.008, 0.017, 0.068],
        [0.08, 0.841, -0.008, 0.005, 0.059],
      ],
      pale,
      "x",
      28,
      0.037,
    );
    for (const z of [-0.038, -0.021, 0.016, 0.052]) {
      loft(
        [
          [-0.152, 0.809, 0.031 + z * 0.4, 0.001],
          [-0.074, 0.795, 0.017 + z * 0.72, 0.004],
          [-0.031, 0.792, 0.01 + z * 0.94, 0.003],
          [0.021, 0.791, z, 0.004],
          [0.063, 0.816, z - 0.005, 0.001],
        ],
        wet,
        "x",
        8,
      );
    }
    loft(
      [
        [-0.063, 0.818, 0.054, 0.023],
        [-0.035, 0.794, 0.071, 0.022],
        [-0.001, 0.792, 0.089, 0.019],
        [0.024, 0.797, 0.107, 0.019],
        [0.038, 0.807, 0.117, 0.017],
        [0.051, 0.827, 0.115, 0.014],
        [0.071, 0.846, 0.11, 0.009],
        [0.079, 0.851, 0.102, 0.001],
      ],
      wet,
      "along",
      14,
    );
    // A damp cuff remains outside the hinge line.
    loft(
      [
        [-0.474, 1.569, 0.066, 0.153, 0.163],
        [-0.412, 1.275, 0.11, 0.115, 0.135],
        [-0.379, 1.068, 0.139, 0.099, 0.122],
        [-0.325, 0.976, 0.108, 0.108, 0.117],
        [-0.303, 0.943, 0.088, 0.11, 0.115],
        [-0.259, 0.932, 0.086, 0.089, 0.113],
        [-0.211, 0.917, 0.074, 0.098, 0.107],
        [-0.184, 0.896, 0.068, 0.089, 0.091],
        [-0.188, 0.891, 0.064, 0.078, 0.089],
        [-0.169, 0.876, 0.054, 0.071, 0.093],
      ],
      [0.014, 0.016, 0.017],
      "x",
      19,
      0.191,
    );
  });
  for (let j = 0; j < 4; j++) {
    const f = group(limb),
      k = group(gouges),
      z = 0.046 - j * 0.037,
      r = [1, 1.07, 0.955, 0.811][j];
    fingers.push(f);
    rakes.push(k);
    f.position.set(0.041, 0.826, z);
    k.position.set(0.0939, tips[j], z);
    const len = tips[j] - 0.826;
    model(f, skin, (loft, ball) => {
      const curve = [
        [0, 0, 0, 0.019],
        [0.018, 0.003, 0.001, 0.0195],
        [0.031, 0.009, 0.001, 0.016],
        [0.048, 0.021, 0.001, 0.014],
        [0.063, 0.032, 0, 0.0156],
        [0.069, 0.039, -0.002, 0.016],
        [0.074, 0.047, -0.003, 0.0134],
        [0.078, 0.066, -0.006, 0.0119],
        [0.08, len - 0.043, -0.007, 0.0124],
        [0.08, len - 0.038, -0.007, 0.0135],
        [0.078, len - 0.03, -0.009, 0.012],
        [0.074, len - 0.021, -0.01, 0.011],
        [0.065, len - 0.008, -0.011, 0.0118],
        [0.062, len - 0.003, -0.012, 0.009],
        [0.061, len, -0.013, 0.006],
        [0.061, len + 0.001, -0.014, 0.001],
      ];
      loft(
        curve.map(([x, y, h, t]) => [x, y, h, t * r]),
        (v, i) => (i >= 10 ? wet : i === 4 || i === 9 ? cold : pale),
        "along",
        19,
        0.044,
      );
      for (const i of [5, 9]) {
        const [x, y, h] = curve[i];
        ball(x + 0.005, y, h, 0.012 * r, 0.009 * r, 0.012 * r, wet);
      }
      loft(
        [
          [0.083, len - 0.021, -0.009, 0.004, 0.007 * r],
          [0.079, len - 0.01, -0.009, 0.003, 0.008 * r],
          [0.069, len + 0.001, -0.012, 0.0027, 0.007 * r],
          [0.055, len + 0.006, -0.014, 0.001, 0.003 * r],
          [0.053, len + 0.008, -0.016, 0.0005],
        ],
        [0.092, 0.053, 0.033],
        "along",
        12,
      );
    });
    model(k, skin, (loft) => {
      const skew = 0.002 - j * 0.001;
      loft(
        [
          [0.0006, 0, -0.011, 0.0011, 0.0018],
          [0.0006, skew, -0.022, 0.0011, 0.002],
          [0.0006, skew * 0.33, -0.073, 0.001, 0.0012],
          [0.0006, 0, -0.113, 0.0007, 0.0003],
        ],
        [0.259, 0.148, 0.076],
        "z",
        6,
      );
    });
  }
  function threshold(w) {
    const t = w.reel?.id === "threshold" ? w.reel.t : -1;
    jamb.visible = t > 0.896 && t < 2.14;
    gouges.visible = t > 1.521 && t < 2.99;
    if (!jamb.visible && !gouges.visible) return;
    const reach = ramp(0.897, 1.178, t),
      retreat = ramp(1.792, 2.131, t);
    const drag = ramp(1.492, 1.818, t),
      bend = ramp(1.39, 1.584, t);
    limb.position.set(
      -0.409 * (1 - reach) - 0.566 * retreat,
      -0.058 * (1 - reach) - 0.057 * retreat,
      0.054 * (1 - reach) - 0.11 * drag - 0.206 * retreat,
    );
    for (let i = 0; i < 4; i++) {
      const wrap = ramp(1.011 + 0.043 * i, 1.23 + 0.036 * i, t);
      const release = ramp(1.636 + 0.028 * i, 1.79 + 0.028 * i, t);
      const loose = 1 - wrap + release;
      fingers[i].rotation.z = -1.312 * loose + 0.021 * bend;
      fingers[i].rotation.x = (1.52 - i) * 0.091 * loose - 0.04 * bend;
      rakes[i].scale.z = max(0.0001, drag * (1 - 0.096 * i));
    }
  }
  const stands = QN.sentries.map(({ x, y, dir }, i) => {
    const tree = i === 1 ? snag : snag.clone();
    if (i !== 1) scene.add(tree);
    tree.position.set(x, y, ground(x, y) - 0.034);
    tree.scale.z = [1.56, 1, 1.22][i];
    tree.rotation.z = 2.4 * i;
    const bent = group(scene),
      powder = group(scene);
    bent.position.set(x, y, tree.position.z + 1.345 + i * 0.181);
    bent.scale.x = powder.scale.x = dir;
    powder.position.copy(bent.position);
    // A load of powder falls off a low bough as if something just let go.
    // It is fixed in the forest, never rotated to face the camera.
    model(bent, surface(0), (loft, ball, tuft) => {
      loft(
        [
          [0.163, 0.084, 0.231, 0.088],
          [0.424, 0.063, 0.183, 0.058],
          [0.861, 0.074, 0.142, 0.031],
          [1.38, 0.108, 0.23, 0.022],
          [1.719, 0.207, 0.297, 0.001],
        ],
        bark,
        "x",
        9,
        0.133,
      );
      for (let j = 0; j < 14; j++) {
        const u = j / 14,
          at = 0.46 + 1.157 * u,
          down = 0.213 + rnd() * 0.366,
          across = (j % 2 ? 1 : -1) * (0.21 + 0.41 * rnd()),
          h = 0.132 + 0.11 * u;
        loft(
          [
            [at, 0.122, h, 0.027],
            [at + 0.15, across * 0.73, h - 0.058, 0.016],
            [at + 0.236, across, h - down, 0.0025],
          ],
          bark,
          "along",
          7,
        );
        for (let m = 0; m < 23; m++) {
          const v = m / 23,
            w = 0.117 + 0.055 * rnd(),
            a = at + 0.218 * v,
            l = 0.12 * (1 - v) + across * v,
            z = h - down * v * v,
            pos = [a, l, z];
          const col = [0.006, 0.019 + rnd() * 0.021, 0.025 + rnd() * 0.016];
          tuft(
            pos,
            [a + 0.12, l + 0.07 * sin(m), z - w],
            [a + 0.025, l + 0.026 * cos(m), z - 0.021],
            col,
          );
          tuft(
            [a, l + 0.016, z],
            [a + 0.046, l - 0.09 * sin(m), z - w],
            [a + 0.033, l, z - 0.034],
            col,
          );
        }
      }
    });
    model(powder, surface(0), (loft, ball) => {
      for (let j = 0; j < 9; j++)
        ball(
          0.444 + j * 0.14,
          0.109 + 0.04 * sin(j),
          0.214 + 0.059 * (j / 9),
          0.149,
          0.122,
          0.041 + 0.041 * rnd(),
          snow,
          8,
        );
    });
    const motes = new Float32Array(206 * 3);
    for (let p = 0; p < motes.length; p++) motes[p] = rnd();
    const dust = new THREE.BufferGeometry();
    dust.setAttribute("position", new THREE.BufferAttribute(motes, 3));
    const clock = { value: 0 };
    const cloud = new THREE.Points(
      dust,
      new THREE.ShaderMaterial({
        depthWrite: false,
        transparent: true,
        uniforms: { age: clock, beam: U.light04 },
        vertexShader: `
       uniform float age,beam;varying float density;
       void main(){
         float t=max(0.,age-.218*position.z);
         vec3 p=vec3(.327+position.x*1.388+.476*position.y*t,.17+(position.z-.5)*(.261+t),.191+t*(.563*position.y-4.167*t));
         vec4 v=modelViewMatrix*vec4(p,1.);
         gl_Position=projectionMatrix*v;
         gl_PointSize=clamp((25.+111.*position.z)*(.69+t)/max(-v.z,.53),1.,60.);
         density=(1.-smoothstep(.49,.869,t))*smoothstep(.0,.057,t)*(.09+.26*position.y)*(1.+beam);
       }`,
        fragmentShader: `varying float density;void main(){gl_FragColor=vec4(.116,.184,.266,density*(1.-smoothstep(.03,.5,length(gl_PointCoord-.5))));}`,
      }),
    );
    scene.add(cloud);
    cloud.position.copy(bent.position);
    cloud.scale.x = dir;
    cloud.frustumCulled = false;
    return { tree, bent, powder, cloud, clock, x, y };
  });
  return function update(world, camera) {
    threshold(world);
    for (let i = 0; i < stands.length; i++) {
      const { tree, bent, powder, cloud, clock, x, y } = stands[i],
        t = world.sentries[i].hide;
      const d = hypot(x - camera.position.x, y - camera.position.y);
      tree.visible = d < 56;
      bent.visible = d < 37;
      powder.visible = bent.visible && t < 0.161;
      bent.rotation.y =
        (world.reduced ? 0.23 : 1) *
        (0.118 * (1 - ramp(0, 0.215, t)) -
          0.168 * sin(19 * t) * Math.exp(-t * 3.5));
      powder.rotation.y = bent.rotation.y;
      powder.scale.z = 1 - ramp(0, 0.16, t);
      cloud.visible = bent.visible && t > 0 && t < 1.16;
      clock.value = t;
    }
  };
}

export { winterEncounters };
