import { QN } from "./world.js";
import { hingedPine } from "./timber.js";
import { furnish } from "./bedroom.js";
import { watcher } from "./double.js";
import { clamp as flat, lcg32, smooth as ease } from "./math.js";
import {
  disposeTree,
  releaseCanvases,
  uploadAndReleaseCanvas,
} from "./dispose.js";

const Prologue04 = (() => {
  function create(T, scene, U, photograph) {
    const { sin, cos, PI, min, max } = Math,
      { ground, trail } = QN;
    const V = (...a) => new T.Vector3(...a);
    const up = V(0, 0, 1);
    const rnd = lcg32(1201);
    const edge = [0.11, 0.14, 0.175],
      iron = [0.042, 0.052, 0.065],
      rubber = [0.015, 0.021, 0.031];
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { pulse: U.pulse, opening: U.opening, torch: U.torch },
      vertexShader: `
        attribute vec4 dye;
        varying vec4 tone;
        varying vec3 W,N;
        void main(){
          W=(modelMatrix*vec4(position,1.)).xyz;
          N=normalize(mat3(modelMatrix)*normal);
          tone=dye;
          gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
        }`,
      fragmentShader: `
        uniform float pulse,opening,torch;
        varying vec4 tone;
        varying vec3 W,N;
        void main(){
          vec3 v=normalize(cameraPosition-W),n=normalize(N);
          if(dot(v,n)<0.)n=-n;
          vec3 key=normalize(vec3(-.4,.62,.79));
          float light=max(0.,dot(n,key));
          float rim=pow(1.-max(.0,dot(v,n)),3.);
          float spec=pow(max(0.,dot(n,normalize(v+key))),37.);
          float grain=fract(53.512*fract(dot(floor(138.*(W.xy+.51*W.z)),vec2(.03528,.12517))));
          float room=1.-smoothstep(5.12,5.22,W.y);
          vec3 col=tone.rgb*vec3(.38,.63,1.)*(.095+.31*light);
          col+=room*tone.rgb*(vec3(.017,.078,.071)*(.7+opening)+vec3(.54,.65,.79)*pulse);
          col+=vec3(.34,.72,.99)*((.009+.014*light)*rim+spec*.012);
          col*=.86+.24*grain;
          if(tone.a>1.5)col+=vec3(.31,1.,.93)*torch*2.32;
          if(W.y>66.&&W.y<74.&&W.x<-9.8){
            float ridges=.54+.46*sin(21.*W.z+2.*sin(W.y*7.+W.x));
            col*=.52+.63*grain+.39*ridges;
            col+=vec3(.016,.031,.048)*smoothstep(.26,.9,n.z+.26*grain+.12*ridges);
            col+=vec3(.004,.009,.016)*(.4+grain);
          }
          float h=smoothstep(11.,54.,distance(cameraPosition,W));
          gl_FragColor=vec4(mix(col*mix(.62,1.,room),vec3(.013,.026,.047),h),1.);
        }`,
    });
    function node(parent, x = 0, y = 0, z = 0) {
      const g = new T.Group();
      parent.add(g);
      g.position.set(x, y, z);
      return g;
    }
    // Bake all stationary pieces of a moving part together, without retaining
    // temporary meshes or issuing one draw call per twig, lace or antler.
    const sphere = new T.SphereGeometry(1, 16, 11);
    const lowPoly = new T.SphereGeometry(1, 8, 5);
    const box = new T.BoxGeometry(1, 1, 1);
    const pipe = new T.CylinderGeometry(1, 1, 1, 9);
    pipe.rotateX(PI / 2);
    function shapes(parent) {
      const pos = [],
        paint = [],
        idx = [];
      function emit(g, point, scale, q, tone, taper = 1) {
        const off = pos.length / 3,
          v = V();
        const a = g.getAttribute("position");
        for (let i = 0; i < a.count; i++) {
          v.fromBufferAttribute(a, i);
          if (taper !== 1) {
            const r = 1 + (v.z + 0.5) * (taper - 1);
            v.x *= r;
            v.y *= r;
          }
          v.multiply(scale);
          if (q) v.applyQuaternion(q);
          v.add(point);
          pos.push(v.x, v.y, v.z);
          paint.push(tone[0], tone[1], tone[2], tone[3] || 1);
        }
        for (const j of g.index.array) idx.push(off + j);
      }
      const block = (p, d, c) => emit(box, V(...p), V(...d), null, c);
      const ovoid = (p, d, c, tilt, cheap = false) =>
        emit(
          cheap ? lowPoly : sphere,
          V(...p),
          V(...d),
          tilt ? new T.Quaternion().setFromEuler(new T.Euler(...tilt)) : null,
          c,
        );
      function line(from, to, r, R, c) {
        const a = V(...from),
          b = V(...to),
          d = b.clone().sub(a);
        emit(
          pipe,
          a.lerp(b, 0.5),
          V(r, r, d.length()),
          new T.Quaternion().setFromUnitVectors(up, d.normalize()),
          c,
          R / r,
        );
      }
      function tri(a, b, c, tone) {
        const n = pos.length / 3;
        pos.push(...a, ...b, ...c);
        idx.push(n, n + 1, n + 2);
        for (let i = 0; i < 3; i++) paint.push(...tone, 1);
      }
      // Shared vertices keep fabric folds smooth under a grazing torch.
      function cloth(width, height, drape, tone) {
        const start = pos.length / 3;
        for (let y = 0; y <= height; y++)
          for (let x = 0; x <= width; x++) {
            pos.push(...drape(x / width, y / height, y));
            paint.push(tone[0], tone[1], tone[2], tone[3] || 1);
            if (!x || !y) continue;
            const i = start + y * (width + 1) + x,
              a = i - width - 2;
            idx.push(a, a + 1, i, i, i - 1, a);
          }
      }
      function bake() {
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        g.setAttribute("dye", new T.Float32BufferAttribute(paint, 4));
        g.setIndex(idx);
        g.computeVertexNormals();
        const mesh = new T.Mesh(g, mat);
        mesh.layers.enable(1);
        parent.add(mesh);
        return mesh;
      }
      return { block, ovoid, line, tri, cloth, bake };
    }
    const room = node(scene);
    // Marker strokes, authored rather than installed fonts. A little uneven
    // pressure and the rightward lean are repeated on the later facsimile.
    const lines = ["DON’T FOLLOW", "MY TRACKS."];
    // Independent strokes, laid onto the board in millimetres. A smooth pen
    // path and the dry edge of the nib survive grazing views in the mirror.
    const script = {
      D: [
        0.74,
        "M.09 .04Q.04 .28 .09 1.02 M-.06 .08C.39 -.19 .8 .1 .7 .53Q.61 .97 .03 1.02",
      ],
      O: [
        0.69,
        "M.5 .07C.14 -.06 .01 .41 .03 .71C.06 1.28 .65 .99 .66 .33Q.67 -.08 .27 .09",
      ],
      N: [
        0.68,
        "M.04 1.02Q.03 .7 .09 .06C.2 .22 .53 .88 .6 .98Q.61 .87 .67 -.04",
      ],
      "’": [0.15, "M.15 -.03Q.14 .09 .06 .22"],
      T: [0.61, "M-.1 .06Q.21 -.02 .74 .01M.34 .03Q.24 .57 .31 1.01"],
      F: [
        0.54,
        "M.08 1.02Q.07 .53 .09 .1Q.28 .03 .66 .01M.02 .53Q.18 .5 .51 .49",
      ],
      L: [0.53, "M.08 .02Q.07 .36 .03 .99Q.23 .91 .58 .95"],
      W: [
        0.97,
        "M-.01 .03Q.07 .62 .16 1Q.38 .59 .5 .3Q.57 .95 .65 1.02Q.82 .62 .99 -.02",
      ],
      M: [
        0.92,
        "M.01 1Q.06 .3 .14 .01Q.31 .51 .39 .68Q.68 .15 .76 .04Q.85 .52 .88 1.03",
      ],
      Y: [
        0.65,
        "M-.01 .02Q.1 .33 .28 .56Q.27 .92 .22 1.07M.27 .59Q.39 .34 .69 -.03",
      ],
      R: [
        0.65,
        "M.06 .04L.08 1.02M-.05 .08C.83 -.23 .81 .4 .08 .5Q.31 .66 .72 .99",
      ],
      A: [0.7, "M-.04 1Q.2 .32 .42 .02Q.52 .31 .67 1.05M.08 .68L.68 .62"],
      C: [0.66, "M.62 .18C.47 -.22 .01 .23 .02 .67Q.02 1.22 .65 .84"],
      K: [
        0.67,
        "M.09 .04Q.04 .5 .08 .99M.69 -.02Q.42 .25 .07 .59Q.24 .64 .72 1.02",
      ],
      S: [
        0.63,
        "M.61 .11C.36 -.12 -.05 .19 .07 .36C.16 .51 .77 .47 .57 .83Q.39 1.16 .01 .91",
      ],
      ".": [0.16, "M.07 .91L.06 .96"],
    };
    let inscriptionMap, inscriptionCanvas;
    function inscription() {
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 620;
      const p = canvas.getContext("2d"),
        random = () => rnd() - 0.5;
      p.scale(1024 / 1495, 620 / 908);
      p.lineJoin = p.lineCap = "round";
      lines.forEach((word, row) => {
        let x = row ? 270 : 196;
        for (const char of word) {
          if (char === " ") {
            x += 32;
            continue;
          }
          const [advance, d] = script[char];
          const w = 59 + random() * 7,
            h = 57 + random() * 7;
          const y =
            205 + row * 85 - 0.037 * x + 3 * sin(0.019 * x) + 5 * random();
          const path = new Path2D(d);
          p.save();
          p.translate(x, y);
          p.rotate(0.085 * random());
          p.transform(w, 0, -h * (0.21 + random() * 0.12), h, 0, 0);
          p.strokeStyle = "#202934bb";
          p.lineWidth = (4.68 + 0.97 * random()) / w;
          p.stroke(path);
          p.translate(-0.009, 0.001);
          p.lineWidth = 3.96 / w;
          p.strokeStyle = "#1a2733ff";
          p.stroke(path);
          p.restore();
          x += advance * w + 12 + random() * 6;
        }
      });
      const canvasMap = new T.CanvasTexture(canvas);
      canvasMap.anisotropy = 4;
      inscriptionMap = canvasMap;
      inscriptionCanvas = canvas;
      const front = new T.Mesh(
        new T.PlaneGeometry(1.495, 0.908),
        new T.MeshBasicMaterial({
          map: canvasMap,
          color: 0x030710,
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
      front.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(V(0, -1, 0), V(0, 0, 1), V(-1, 0, 0)),
      );
      front.position.set(3.944, 0.968, 1.51);
      front.layers.enable(1);
      room.add(front);
    }
    inscription();
    const hardware = shapes(room);
    hardware.block([0.044, 3.94, 1.086], [0.037, 0.076, 0.063], iron);
    hardware.block([0.083, 3.94, 1.071], [0.071, 0.064, 0.014], edge);
    hardware.block([0.115, 3.94, 1.088], [0.01, 0.065, 0.044], iron);
    furnish(T, U, hardware, photograph);
    const prop = node(room, 0.09, 3.94, 1.12),
      flash = shapes(prop);
    flash.line([0, 0, -0.107], [0, 0, 0.072], 0.02, 0.02, rubber);
    flash.line([0, 0, 0.059], [0, 0, 0.079], 0.022, 0.031, iron);
    flash.line([0, 0, 0.079], [0, 0, 0.119], 0.031, 0.031, iron);
    for (let i = 0; i < 12; i++)
      flash.line(
        [0, 0, -0.104 + 0.012 * i],
        [0, 0, -0.099 + 0.012 * i],
        0.021,
        0.021,
        edge,
      );
    flash.line([0, 0, 0.11], [0, 0, 0.117], 0.033, 0.033, edge);
    flash.line(
      [0, 0, 0.119],
      [0, 0, 0.122],
      0.028,
      0.028,
      [0.31, 0.74, 0.65, 2],
    );
    flash.ovoid([0.021, 0, 0.044], [0.004, 0.008, 0.011], edge);
    flash.bake();
    // Keep the procedural damage on the tree in its established position.
    for (let i = 0; i < 2854; i++) rnd();
    const timber = node(scene);
    const wood = [0.091, 0.067, 0.054],
      bark = [0.062, 0.056, 0.059],
      scar = [0.29, 0.168, 0.097];
    const needles = [0.023, 0.072, 0.079],
      snow = [0.405, 0.609, 0.765];
    const cx = trail(70),
      cz = ground(cx, 70),
      stump = node(timber, cx - 4.15, 70, cz + 1.414);
    const trunk = node(stump),
      base = shapes(stump);
    base.line([0, 0, -1.79], [0, 0, -0.03], 0.336, 0.248, wood);
    for (let j = 0; j < 23; j++) {
      const a = j * 2.399,
        h = 0.106 * rnd(),
        x = 0.236 * cos(a),
        y = 0.236 * sin(a);
      base.line([x * 1.2, y * 1.2, -1.28], [x, y, -0.083], 0.038, 0.061, bark);
      base.line([x, y, -0.135], [x * 0.945, y * 0.935, h], 0.051, 0.008, scar);
    }
    base.bake();
    hingedPine(T, trunk, U);
    const rush = new T.BufferGeometry();
    const flecks = Array.from({ length: 386 }, () => [
      rnd(),
      rnd(),
      rnd(),
      rnd(),
    ]);
    rush.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(flecks.length * 3), 3),
    );
    const powder = new T.Points(
      rush,
      new T.PointsMaterial({
        size: 0.051,
        color: 0x7793b3,
        transparent: true,
        depthWrite: false,
      }),
    );
    powder.frustumCulled = false;
    timber.add(powder);
    // A breakaway cornice high on the west bank. The stone tumbles into the
    // split, ricochets beside the stump and comes to rest in its own pocket.
    const shelf = shapes(timber),
      falling = node(timber),
      mass = shapes(falling);
    function crag(dst, x, y, z, w, d, h, n) {
      let last = null;
      const jag = Array.from({ length: n }, () => 0.82 + 0.21 * rnd());
      for (const [width, height, shift] of [
        [0.85, -1, -0.13],
        [1, -0.21, 0],
        [0.91, 0.51, -0.06],
        [0.66, 0.85, -0.17],
        [0.12, 0.98, -0.2],
        [0, 1, -0.2],
      ]) {
        const ring = jag.map((r, i) => {
          const a = (i * 2 * PI) / n + 0.196 * height,
            k = r * width;
          return [
            x + w * (shift + k * cos(a)),
            y + d * k * sin(a),
            z + h * (height + 0.216 * width * (rnd() - 0.5)),
          ];
        });
        if (last)
          for (let i = 0; i < n; i++) {
            const j = (i + 1) % n,
              m = rnd() * 0.048 + 0.054;
            const l =
              height > 0.9
                ? 0.45 + m
                : height > 0.8 && rnd() > 0.39
                  ? 0.35
                  : m * 1.51;
            const dye = [l * 0.83, l, l * 1.17];
            dst.tri(last[i], last[j], ring[i], dye);
            if (width > 0) dst.tri(last[j], ring[j], ring[i], dye);
          }
        last = ring;
      }
    }
    for (let j = 0; j < 11; j++) {
      const f = j / 10;
      crag(
        shelf,
        cx - 9.86 - 0.93 * rnd(),
        66 + 9.1 * f,
        cz + 1.33,
        2.07 + rnd() * 1.28,
        1.37 + 0.41 * rnd(),
        2.38 + 1.85 * sin(PI * f) + 0.38 * rnd(),
        10,
      );
    }
    crag(shelf, cx - 8.56, 70, cz + 1.55, 1.46, 1.27, 3.94, 12);
    for (let j = 0; j < 14; j++)
      crag(
        shelf,
        cx - 5.93 - rnd() * 2.64,
        68.35 + 3.58 * rnd(),
        cz + 0.67,
        0.46 + rnd(),
        0.48 + 0.77 * rnd(),
        0.77 + rnd() * 0.68,
        7,
      );
    const talus = shelf.bake();
    crag(mass, 0, 0, 0, 0.682, 0.696, 0.714, 10);
    const rock = mass.bake();
    // The tumbling stone keeps its own veins, even as the cap of snow
    // rotates into shadow. The rest of the cliff uses the same stone.
    const basalt = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { slate: U.slate, powder: U.powder },
      vertexShader: `
        varying vec3 P,N,W,local;
        void main(){
          P=position;local=normal;N=mat3(modelMatrix)*normal;
          W=(modelMatrix*vec4(P,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
        }`,
      fragmentShader: `
        uniform sampler2D slate,powder;
        varying vec3 P,N,W,local;
        vec3 rock(vec3 p,vec3 w){
          return texture2D(slate,p.yz).rgb*w.x+texture2D(slate,p.zx).rgb*w.y+texture2D(slate,p.xy).rgb*w.z;
        }
        void main(){
          vec3 d=normalize(N),v=normalize(cameraPosition-W);
          vec3 q=pow(abs(normalize(local)),vec3(3.6));q/=max(.001,q.x+q.y+q.z);
          vec3 layer=rock(P*.56,q),cut=rock(P*1.79,q);
          float c=.59*layer.b+.41*cut.b;
          vec3 n=normalize(d+(layer.rgg-.5)*vec3(.74,.57,.29)+(cut.rgr-.5)*.3);
          vec3 sun=normalize(vec3(-.43,.47,.815));
          float up=dot(n,sun)*.46+.54;
          float cap=smoothstep(.41,.58,local.z+.92*(layer.r-.5)+.69*(cut.b-.5));
          float streak=.73+.27*sin(11.*P.z+12.*layer.g+5.*cut.g);
          vec3 ink=mix(vec3(.005,.009,.014),vec3(.084,.104,.124),c*c)*(.64+.81*up)*streak;
          ink=mix(ink,vec3(.12,.21,.296)*(.42+.84*up)*(.44+.91*texture2D(powder,.63*P.xy).b),cap);
          float rim=pow(1.-max(0.,dot(d,v)),3.);
          ink+=vec3(.026,.073,.093)*rim*up;
          gl_FragColor=vec4(mix(ink,vec3(.013,.026,.047),smoothstep(7.,35.,length(cameraPosition-W))),1.);
        }`,
    });
    talus.material = rock.material = basalt;
    const stone = new T.IcosahedronGeometry(0.685, 9);
    const attr = stone.getAttribute("position");
    for (let j = 0; j < attr.count; j++) {
      const x = attr.getX(j),
        y = attr.getY(j),
        z = attr.getZ(j);
      const r =
        1 +
        0.13 * sin(x * 5 + y) * cos(z * 5) +
        0.086 * sin(3 * x + 4 * y + 6 * z) +
        0.038 * cos(15 * x - 17 * y) * sin(z * 13);
      attr.setXYZ(j, x * r * 0.986, 1.026 * y * r, z * r);
    }
    stone.computeVertexNormals();
    rock.geometry.dispose();
    rock.geometry = stone;
    const scatter = new T.BufferGeometry(),
      chips = [];
    for (let i = 0; i < 444; i++) chips.push([rnd(), rnd(), rnd(), rnd()]);
    scatter.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(chips.length * 3), 3),
    );
    const plume = new T.Points(
      scatter,
      new T.PointsMaterial({
        size: 0.063,
        color: 0x557398,
        transparent: true,
        depthWrite: false,
      }),
    );
    plume.frustumCulled = false;
    timber.add(plume);
    function descend(t, reduced) {
      const roll = flat(t / 1.08),
        rebound = flat((t - 1.08) / 0.64);
      const bx = cx - 7.72 + 2.957 * roll - 0.44 * rebound;
      const by = 69.98 - 0.11 * roll - 0.73 * rebound;
      const bz =
        cz +
        5.878 -
        3.66 * roll * roll -
        1.112 * rebound +
        0.55 * Math.sin(PI * rebound);
      falling.position.set(bx, by, bz);
      falling.rotation.set(
        0.79 * roll + rebound,
        4.22 * roll + 1.4 * rebound,
        0.51 * roll - 0.67 * rebound,
      );
      plume.visible = t > 0.004 && t < 2.404;
      if (plume.visible) {
        plume.material.opacity = 0.76 * (1 - ease((t - 1.47) / 0.89));
        chips.forEach(([x, y, d, s], i) => {
          const crack = i < 295 ? 0 : 1,
            launch = crack ? 1.08 + d * 0.19 : 0.36 * d;
          const u = max(0, t - launch),
            q = crack ? cx - 4.6 : cx - 7.93;
          const z =
            cz +
            (crack ? 1.98 : 5.51) +
            s * 0.45 +
            u * ((crack ? 5.9 : 3.1) * s - 4.9 * u);
          scatter.attributes.position.setXYZ(
            i,
            q + u * (crack ? x * 5 - 2 : 1.4 + x * 2.97),
            69.76 + (y - 0.5) * (0.69 + 2.18 * u),
            u > 0 ? max(cz + 0.19, z) : -100,
          );
        });
        scatter.attributes.position.needsUpdate = true;
      }
      const impulse = max(0, t - 1.08),
        drop = flat(impulse / 2.26),
        land = max(0, t - 3.34);
      const shake = reduced
        ? 0
        : 0.029 * sin(impulse * 11.9) * Math.exp(-impulse * 3.6);
      const spring = reduced
        ? 0
        : 0.036 * sin(land * 17.1) * Math.exp(-land * 4.96);
      // The fibres yield, rotation accelerates with the shifting centre of
      // gravity and the crown rebounds once against the opposite snowbank.
      trunk.rotation.y =
        0.102 * ease(impulse / 0.47) +
        (PI * 0.5 - 0.11) * (0.15 * drop + 0.85 * drop ** 2.61) +
        spring +
        shake;
      trunk.rotation.x =
        0.053 * drop + (reduced ? 0 : 0.013 * sin(t * 4) * drop * (1 - drop));
      powder.visible = t > 2.41 && t < 4.94;
      if (powder.visible) {
        powder.material.opacity =
          0.738 * ease((t - 2.41) / 0.78) * (1 - ease(land / 1.47));
        flecks.forEach(([x, y, h, d], i) => {
          const release = i % 3 ? 3.34 + h * 0.15 : 2.39 + d * 0.69,
            u = max(0, t - release);
          const span = 0.43 + 9.68 * x,
            theta = 0.1 + 1.46 * flat((release - 1.08) / 2.26) ** 2.48;
          const z =
            1.407 + h * 0.32 + span * cos(theta) + u * (2.8 * d - 4.9 * u);
          rush.attributes.position.setXYZ(
            i,
            cx - 4.15 + span * sin(theta) + 0.93 * u,
            70 + (y - 0.5) * (0.52 + 3.31 * u),
            u > 0 ? cz + max(-0.31, z) : -100,
          );
        });
        rush.attributes.position.needsUpdate = true;
      }
    }
    const bx = trail(77) - 3.09,
      by = 77.24,
      bz = ground(bx, by) + 1.55;
    const twig = shapes(timber);
    twig.line(
      [bx, by, bz - 2.7],
      [bx - 0.16, by + 0.25, bz + 5.62],
      0.185,
      0.09,
      bark,
    );
    twig.line(
      [bx + 0.07, by, bz - 1.44],
      [bx + 0.074, by - 0.053, bz + 0.32],
      0.08,
      0.063,
      wood,
    );
    for (let i = 0; i < 23; i++) {
      const a = i * 2.3999,
        z = bz + 0.16 + i * 0.226,
        x = bx - 0.025 * (z - bz),
        y = by + 0.03 * (z - bz);
      const n = 0.49 + 0.683 * rnd();
      const end = [x + cos(a) * n, y + sin(a) * n, z - 0.39 * rnd()];
      twig.line([x, y, z], end, 0.046, 0.01, bark);
      for (let j = 1; j < 6; j++) {
        const u = j / 6,
          w = 0.127 * (1 - u);
        for (const side of [-1, 1]) {
          const at = (f, l, h) => [
            x + (end[0] - x) * f + sin(a) * l,
            y + (end[1] - y) * f - cos(a) * l,
            z + (end[2] - z) * f + h,
          ];
          twig.tri(
            at(u, 0, 0.03),
            at(u + 0.2, side * w, -0.14),
            at(u + 0.16, 0, -0.11),
            needles,
          );
          if (rnd() > 0.4)
            twig.tri(
              at(u, 0, 0.047),
              at(u + 0.145, side * w, -0.097),
              at(u + 0.14, 0, -0.078),
              snow,
            );
        }
      }
    }
    twig.bake();
    // The existing room is untouched. Close up the exposed shell outside its old wall planes.
    const lodge = node(scene),
      shell = shapes(lodge);
    {
      const dark = [0.036, 0.034, 0.034],
        post = [0.108, 0.077, 0.061],
        edge = [0.17, 0.134, 0.108];
      const glaze = [0.46, 0.64, 0.763],
        ice = [0.24, 0.42, 0.56],
        drift = [0.3, 0.438, 0.536];
      let seed = 87976;
      const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
      const board = () => {
        const c = 0.076 + 0.04 * random();
        return [c, c * 0.812, c * 0.67];
      };
      // Overlapping bevel siding and separate window reveals. Keep door swing clear.
      for (let i = 0; i < 24; i++) {
        const z = 0.125 * i + 0.058,
          d = 0.049 + 0.009 * random();
        for (const [a, b] of i >= 4 && i < 20
          ? [
              [-0.11, 0.97],
              [3.03, 4.09],
            ]
          : [[-0.11, 4.09]]) {
          shell.block([(a + b) / 2, 5.101, z], [b - a, d, 0.118], board());
          shell.block(
            [(a + b) / 2, 5.112, z - 0.061],
            [b - a, 0.032, 0.013],
            dark,
          );
        }
        for (const [a, b] of i < 16
          ? [
              [-0.1, 4.03],
              [4.94, 5.11],
            ]
          : [[-0.1, 5.11]]) {
          shell.block([-0.128, (a + b) / 2, z], [d, b - a, 0.118], board());
          shell.block(
            [-0.123, (a + b) / 2, z - 0.061],
            [0.039, b - a, 0.013],
            dark,
          );
        }
      }
      for (const x of [-0.08, 0.963, 3.037, 4.047]) {
        shell.block([x, 5.134, 1.5], [0.107, 0.106, 3.04], post);
        for (const z of [0.351, 1.365, 2.565])
          shell.line([x, 5.188, z], [x, 5.194, z], 0.009, 0.008, dark);
      }
      for (const y of [4.008, 4.954])
        shell.block([-0.142, y, 1.016], [0.101, 0.08, 2.05], dark);
      shell.block([-0.16, 4.48, 2.063], [0.16, 1.16, 0.117], post);
      shell.block([-0.128, 4.48, 0.016], [0.27, 0.884, 0.033], dark);
      for (const z of [0.474, 2.54]) {
        shell.block([2, 5.145, z], [2.286, 0.203, 0.109], post);
        shell.block([2, 5.225, z + 0.047], [2.306, 0.058, 0.026], edge);
        for (let i = 0; i < 12; i++)
          shell.ovoid(
            [0.971 + i * 0.187, 5.18, z + 0.066],
            [0.161, 0.092, 0.015 + random() * 0.014],
            glaze,
            undefined,
            true,
          );
      }
      for (const x of [0.996, 3.004])
        shell.block([x, 5.08, 1.5], [0.04, 0.156, 1.946], dark);
      shell.block([2, 5.103, 0.219], [4.31, 0.26, 0.385], dark);
      shell.block([2, 5.118, 0.42], [4.26, 0.246, 0.031], edge);
      for (let n = 0; n < 9; n++)
        shell.ovoid(
          [-0.096 + 0.519 * n, 5.19, -0.061],
          [0.68, 0.21 + random() * 0.31, 0.18 + 0.19 * random()],
          drift,
          undefined,
          true,
        );
      for (let n = 0; n < 7; n++)
        shell.ovoid(
          [-0.163, 0.02 + 0.56 * n, -0.061],
          [0.22 + random() * 0.29, 0.51, 0.28 + 0.26 * random()],
          drift,
          undefined,
          true,
        );
      for (let i = 0; i < 5; i++) {
        shell.block(
          [2, 5.063, 3.055 + 0.123 * i],
          [4.29 - i * 0.819, 0.096, 0.128],
          board(),
        );
      }
      for (const sign of [-1, 1]) {
        for (const y of [-0.24, 5.37])
          shell.line(
            [2, y, 3.756],
            [2 + sign * 2.444, y, 2.975],
            0.09,
            0.088,
            post,
          );
        for (let i = 0; i <= 16; i++) {
          const a = i / 16;
          shell.block(
            [2 + sign * a * 2.371, 2.517, 3.694 - 0.754 * a],
            [0.159, 5.75, 0.138],
            dark,
          );
        }
        // Slightly scalloped windward lip. A single continuous triangulated blanket.
        let last;
        for (let j = 0; j <= 36; j++) {
          const f = j / 36,
            y = -0.41 + f * 5.878,
            z = 3.836 + 0.039 * sin(f * 6.21);
          const pt = [
            [2, y, z],
            [2 + sign * 2.21, y, z - 0.681 + 0.017 * sin(f * 13)],
            [2 + sign * (2.43 + random() * 0.042), y, z - 0.768],
            [2 + sign * 2.431, y, z - 0.896 - 0.04 * random()],
          ];
          if (last)
            for (let i = 0; i < 3; i++) {
              shell.tri(last[i], pt[i], pt[i + 1], glaze);
              shell.tri(last[i], pt[i + 1], last[i + 1], glaze);
            }
          last = pt;
        }
        for (let j = 0; j < 15; j++) {
          const a = random(),
            x = 2 + sign * 2.42 * a,
            z = 3.825 - 0.772 * a;
          shell.ovoid(
            [x, 5.439, z],
            [0.266, 0.123, 0.083 + 0.041 * random()],
            glaze,
            [0, 0.302 * sign, 0],
            true,
          );
          if (random() < 0.66)
            shell.line(
              [x, 5.466, z - 0.043],
              [x + 0.011, 5.46, z - 0.211 - random() * 0.28],
              0.019,
              0.001,
              ice,
            );
        }
      }
      const finish = shell.bake();
      finish.material = mat.clone();
      finish.material.uniforms = {
        pulse: U.pulse,
        opening: U.opening,
        torch: U.torch,
      };
      finish.material.fragmentShader = mat.fragmentShader.replace(
        "col*=.86+.24*grain;",
        `
        float axis=abs(n.x)>.65?W.y:W.x;
        float fib=sin(144.*W.z+5.*sin(axis*1.5+W.z)+.48*sin(axis*8.1));
        float reveal=1.-smoothstep(.86,1.52,abs(W.x-2.));
        float lightSpill=reveal*(1.-smoothstep(.96,1.54,abs(W.z-1.48)));
        vec3 shade=vec3(.22,.37,.62)*(.154+.554*light);
        shade+=vec3(.023,.22,.20)*lightSpill*(.32+.48*opening+.84*pulse);
        vec3 woodColor=tone.rgb*shade*(.83+.24*grain+.093*fib)*(.48+.52*smoothstep(.04,.63,W.z));
        woodColor*=1.-.42*smoothstep(2.51,3.07,W.z);
        col=mix(woodColor,tone.rgb*vec3(.12,.229,.32)*(.47+.62*light)*(.79+.22*grain),step(.22,tone.x));
      `,
      );
    }
    let visitor = watcher(T, shapes, scene, U);
    let roomReleased = false,
      timberReleased = false;
    const sharedMat = new Set([mat]);
    function releaseGroup(group) {
      disposeTree(group, { scene, skipMaterials: sharedMat });
    }
    function releaseCanvas(renderer) {
      if (roomReleased || !inscriptionMap || !inscriptionCanvas) return;
      uploadAndReleaseCanvas(renderer, [[inscriptionMap, inscriptionCanvas]]);
    }
    function releaseRoom() {
      if (roomReleased) return;
      roomReleased = true;
      releaseCanvases(inscriptionCanvas);
      inscriptionMap?.dispose();
      photograph.dispose();
      photograph = null;
      inscriptionMap = null;
      releaseGroup(room);
      releaseGroup(lodge);
    }
    function releaseTimber() {
      if (timberReleased) return;
      timberReleased = true;
      releaseGroup(timber);
    }
    function releaseVisitor() {
      if (!visitor) return;
      releaseGroup(visitor.coat);
      visitor = null;
    }
    function update(w) {
      const y = w?.player?.y || 0;
      visitor?.update(w, ground);
      if (!roomReleased) {
        room.visible = y < 41;
        lodge.visible =
          y < 41 && (y > 4.8 || w?.player?.x < 0.23 || w?.door > 0.01);
        if (room.visible) {
          prop.visible = !w?.torchOwned;
        }
      }
      if (!timberReleased) {
        timber.visible = y > 8 && y < 117;
        if (timber.visible) {
          descend(w?.pine || 0, w?.reduced);
        }
      }
    }
    [sphere, lowPoly, box, pipe].forEach((g) => g.dispose());
    function dispose() {
      releaseVisitor();
      releaseRoom();
      releaseTimber();
      mat.dispose();
    }
    return {
      update,
      lines,
      releaseCanvas,
      releaseRoom,
      releaseTimber,
      releaseVisitor,
      dispose,
    };
  }
  return { create };
})();
export { Prologue04 };
