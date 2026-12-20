import { NightShift } from "./hotel.js";
import { borealGallery } from "./mezzanine.js";
import { QN } from "./world.js";

// Hôtel Boréal. Coal-stained oak, old milk glass, and a brass line that
// runs from each room to a bolt at the north grille. No downloaded textures.
function borealRooms(ctx) {
  const {
    T,
    root,
    mat,
    clothMat,
    uniforms,
    box,
    bar,
    quad,
    clothQuad,
    flushCloth,
    batch,
    makeBucket,
    swap,
    arc,
    glow,
    rand,
    wood,
    dark,
    iron,
    brass,
    glass,
    ash,
    stone,
    inlay,
    gold,
    frost,
    red,
    flat,
    black,
  } = ctx;
  const { sin, cos, abs, min, max, PI } = Math;
  const cream = [0.53, 0.403, 0.234, 8],
    umber = [0.168, 0.072, 0.031, 1],
    green = [0.044, 0.108, 0.102, 8],
    aqua = [0.047, 0.32, 0.265, 4],
    plaster = [0.263, 0.235, 0.206, 8],
    crimson = [0.201, 0.024, 0.023, 8],
    vellum = [0.49, 0.416, 0.301, 8],
    enamel = [0.252, 0.331, 0.328, 2],
    porcelain = [0.59, 0.545, 0.453, 5],
    emerald = [0.024, 0.107, 0.089, 1],
    rail = [0.183, 0.127, 0.077, 2],
    linen = [0.337, 0.379, 0.348, 8],
    cherry = [0.218, 0.045, 0.031, 1],
    wine = [0.101, 0.018, 0.021, 8],
    charcoal = [0.029, 0.037, 0.041, 8],
    amber = [0.982, 0.207, 0.033, 4];
  const { doors, wing, props, walls } = NightShift;
  const rooms = [],
    roomsCloth = [];
  // One aged print plate for signs, pictures, registers and door numbers.
  const atlas = document.createElement("canvas");
  atlas.width = 1536;
  atlas.height = 1152;
  const pen = atlas.getContext("2d", { alpha: false }),
    labels = [],
    printed = [],
    norms = [],
    indices = [];
  pen.scale(0.75, 0.75);
  pen.fillStyle = "#112221";
  pen.fillRect(0, 0, 2048, 1536);
  function print(id, head, foot = "", accent = "#d3b073", paper = "#182323") {
    const l = (id % 4) * 512,
      b = Math.floor(id / 4) * 256;
    pen.save();
    pen.translate(l, b);
    pen.fillStyle = paper;
    pen.fillRect(0, 0, 512, 256);
    const border = (a, r) => {
      pen.strokeStyle = accent;
      pen.lineWidth = r;
      pen.strokeRect(a, a, 512 - 2 * a, 256 - 2 * a);
    };
    border(11, 3);
    border(17, 1);
    pen.fillStyle = accent;
    pen.textAlign = "center";
    for (const x of [28, 484])
      for (const y of [28, 228]) {
        pen.save();
        pen.translate(x, y);
        pen.rotate(0.785);
        pen.fillRect(-4, -4, 8, 8);
        pen.restore();
      }
    const line = (x, y, x1, y1, r = 1) => {
      pen.lineWidth = r;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x1, y1);
      pen.stroke();
    };
    if (id === 11 || id === 12 || id === 13) {
      // Three dry-point plates: the pass, a broken sun, the lake and its pines.
      const grad = pen.createLinearGradient(0, 16, 0, 227);
      grad.addColorStop(0, "#23252a");
      grad.addColorStop(1, id === 11 ? "#bf8b53" : "#64818a");
      pen.fillStyle = grad;
      pen.fillRect(21, 21, 470, 214);
      pen.fillStyle = "#d7bd81";
      pen.beginPath();
      pen.arc(id === 12 ? 174 : 333, 84, 31, 0, PI * 2);
      pen.fill();
      pen.save();
      pen.beginPath();
      pen.rect(21, 21, 470, 214);
      pen.clip();
      for (let j = 0; j < 4; j++) {
        const w = rand() * 3;
        pen.fillStyle = ["#53514a", "#313c3b", "#1e2729", "#111b1e"][j];
        pen.beginPath();
        pen.moveTo(13, 240);
        for (let i = 15; i < 501; i += 2) {
          const y =
            116 +
            j * 33 +
            (17 + 21 * rand()) * sin(i * 0.024 + w + id * 4 + j) +
            sin(i * 0.056 + j * 1.4) * 9;
          pen.lineTo(i, y);
        }
        pen.lineTo(503, 242);
        pen.fill();
      }
      pen.strokeStyle = "#192325";
      for (let j = 0; j < 41; j++) {
        const x = rand() * 480 + 16,
          y = rand() * 55 + 154,
          h = rand() * 138;
        line(x, y, x, y - h, 2);
        for (let a = 0; a < h; a += 2)
          line(
            x,
            y - h + a,
            x + (rand() - 0.5) * a * 0.69,
            y - h + a * 1.18,
            2,
          );
      }
      pen.restore();
    } else if (id === 14) {
      pen.font = "italic bold 30px Georgia";
      pen.fillText("17    /    XII    /    1936", 256, 62);
      for (let i = 0; i < 4; i++) line(42, 86 + i * 43, 467, 86 + i * 43);
      line(103, 86, 103, 215);
      line(338, 86, 338, 215);
      for (let i = 0; i < 3; i++) {
        pen.font = "21px Georgia";
        pen.fillText(["I", "II", "III"][i], 74, 116 + i * 43);
        pen.font = "italic 23px Georgia";
        pen.fillText("C. Arando", 186, 117 + i * 43);
        pen.fillText("00.13", 407, 117 + i * 43);
      }
    } else {
      pen.strokeStyle = accent;
      for (let k = -1; k <= 1; k++)
        for (let a of [-1, 1])
          line(
            256 + 24 * k + a * (27 - abs(k) * 5),
            71,
            256 + 24 * k,
            39 + abs(k) * 12,
            3,
          );
      line(175, 71, 337, 71, 1.5);
      pen.font =
        (head.length < 5 ? "87" : head.length <= 9 ? "71" : "56") +
        "px Georgia";
      pen.fillText(head, 256, 159, 443);
      pen.font = "28px Georgia";
      pen.fillText(foot, 256, 210, 414);
    }
    pen.globalAlpha = 0.28;
    for (let i = 0; i < 5300; i++) {
      pen.fillStyle = rand() < 0.64 ? "#090707" : "#dfcfad";
      pen.fillRect(rand() * 512, rand() * 256, rand() * 3, rand() + 0.4);
    }
    pen.restore();
  }
  print(0, "BORÉAL", "H  Ô  T  E  L     •     1  9  0  8");
  print(1, "I", "R E C E P T I O N");
  print(2, "II", "S A L O N    D E    M U S I Q U E");
  print(3, "III", "C H A M B R E    1 3");
  print(4, "N O R D", "S O R T I E");
  print(5, "XIII", "A I L E    E S T", "#e9c791", "#471c15");
  print(6, "DINER", "1 9   •   3 0");
  print(7, "BAGAGES", "C O N S I G N E");
  print(8, "I", "");
  print(9, "II", "");
  print(10, "III", "");
  for (let i = 11; i <= 13; i++) print(i, "");
  print(14, "", "", "#2a1b12", "#bfa57b");
  print(15, "7", "C A R T O U C H E S", "#dec4a7", "#6e2219");
  print(16, "13", "C H A M B R E", "#e5c892", "#45211c");
  print(17, "GALERIE", "A I L E   E S T   •   I I I");
  print(
    18,
    "SECTEUR  E",
    "C O U R A N T    •    1 1 0 V",
    "#c8ddb8",
    "#192e25",
  );
  print(19, "TÉLÉPHONES", "B O R É A L   •   1 3");
  print(20, "SERVICE", "A C C È S    R É S E R V É", "#abbabc", "#122127");
  print(21, "11", "C H A M B R E");
  print(22, "12", "C H A M B R E");
  print(23, "FUNICULAIRE", "H A U T   •   B A S", "#e0c2a1", "#441e1c");
  function sign(id, x, y, z, w, h, a = 0, tilt = 0) {
    const n = printed.length / 3,
      l = id % 4,
      b = Math.floor(id / 4);
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const u = (i - 0.5) * w,
        v = (j - 0.5) * h;
      printed.push(
        x + cos(a) * u - sin(a) * sin(tilt) * v,
        y + sin(a) * u + cos(a) * sin(tilt) * v,
        z + cos(tilt) * v,
      );
      norms.push(sin(a) * cos(tilt), -cos(a) * cos(tilt), sin(tilt));
      labels.push(
        (l + i * 0.984 + 0.008) / 4,
        1 - (b + (1 - j) * 0.984 + 0.008) / 6,
      );
    }
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  function plate(id, x, y, z, w, h, a = 0) {
    box(dark, x, y, z, w + 0.084, 0.059, h + 0.084, a);
    box(
      brass,
      x + 0.034 * sin(a),
      y - 0.034 * cos(a),
      z,
      w + 0.032,
      0.016,
      h + 0.032,
      a,
    );
    sign(id, x + 0.044 * sin(a), y - 0.044 * cos(a), z, w, h, a);
  }
  function texture() {
    const geo = new T.BufferGeometry();
    for (const [name, size, src] of [
      ["position", 3, printed],
      ["normal", 3, norms],
      ["uv", 2, labels],
    ])
      geo.setAttribute(name, new T.Float32BufferAttribute(src, size));
    geo.setIndex(indices);
    const tex = new T.CanvasTexture(atlas);
    tex.anisotropy = 4;
    const ink = new T.ShaderMaterial({
      uniforms: { ...uniforms, printPlate: { value: tex } },
      side: T.DoubleSide,
      vertexShader: `varying vec3 here, norm; varying vec2 coord;
       void main(){here=(modelMatrix*vec4(position,1.)).xyz;norm=mat3(modelMatrix)*normal;coord=uv;gl_Position=projectionMatrix*viewMatrix*vec4(here,1.);}`,
      fragmentShader: `uniform sampler2D printPlate,slate;uniform vec3 bo,bd;uniform float lit,move,current,fog;varying vec3 here, norm;varying vec2 coord;
      void main(){
       vec3 delta=here-bo,n=normalize(norm+vec3(1e-7)),v=normalize(cameraPosition-here);
       if(dot(n,v)<0.)n=-n;
       float d=length(delta),nd=max(.001,d),dir=dot(bd,delta/nd);
       float f=lit*smoothstep(.945,.999,dir)/(1.+d*d*.023)*(.35+.65*max(0.,dot(n,-delta/nd)));
       vec3 rgb=texture2D(printPlate,coord).rgb;
       float grime=texture2D(slate,coord*6.).g;
       float amb=.14+.22*clamp(current,0.,1.);
       vec3 col=pow(rgb,vec3(1.96))*(.77+.37*grime)*(amb+f*5.1)*(1.-.45*move)+vec3(.001,.004,.006);
       col=mix(col,vec3(.013,.025,.054),smoothstep(16.,81.,length(cameraPosition-here))*(.43+fog*.5));
       gl_FragColor=vec4(col,1.);
      }`,
    });
    const surface = new T.Mesh(geo, ink);
    root.add(surface);
    return tex;
  }
  // The two older wings sit under the new asymmetric cross gables.
  for (const s of [-1, 1]) {
    box(ash, s * wing, 11, 4.29, 0.42, 22.24, 9.06);
    for (const side of [-1, 1]) {
      const y = side === 1 ? 22 : 0;
      box(ash, s * 15.288, y + 0.23 * side, 4.43, 5.65, 0.84, 9.31);
      for (let j = 0; j < 2; j++) {
        const x = (13.86 + 2.64 * j) * s;
        for (let k = 0; k < 2; k++) {
          let z = k * 3.8 + 2.33;
          box(dark, x, y + 0.685 * side, z, 1.59, 0.18, 2.66);
          box(glass, x, y + 0.783 * side, z, 1.44, 0.048, 2.48);
          for (let a of [-0.76, 0, 0.76])
            box(
              a === 0 ? iron : stone,
              x + a,
              y + 0.88 * side,
              z,
              0.1,
              0.175,
              2.69,
            );
          for (let a of [-1.33, -0.45, 0.45, 1.33])
            box(
              abs(a) < 1 ? iron : stone,
              x,
              y + 0.89 * side,
              z + a,
              1.7,
              0.26,
              0.11,
            );
          arc(ash, x, y + 0.87 * side, z + 1.06, 0.73, 0.091);
          box(frost, x, y + 0.906 * side, z - 1.22, 1.81, 0.253, 0.123);
        }
      }
      for (let z of [1, 4.29, 8.56, 9.02]) {
        box(stone, 15.35 * s, y + 0.7 * side, z, 5.71, 0.79, 0.24);
        box(frost, 15.35 * s, y + 0.73 * side, z + 0.138, 5.72, 0.78, 0.117);
      }
      for (let x of [12.64, 15.16, 17.84])
        box(stone, x * s, y + 0.68 * side, 4.6, 0.36, 0.54, 9.28);
      if (side === 1) continue;
      box(iron, s * 14.94, 11, 9.62, 7.22, 23.89, 0.21, 0, 0.187 * s);
      box(frost, s * 14.94, 11, 9.83, 7.31, 23.88, 0.24, 0, 0.187 * s);
      for (let j = 0; j < 31; j++) {
        const x = s * (12.07 + rand() * 5.79);
        bar(
          frost,
          [x, y + 1.09 * side, 9.12],
          [x, y + 1.09 * side, 8.9 - rand() * 0.65],
          0.036,
          0.001,
          5,
        );
      }
    }
  }
  // Canopy lettering, copper chain stays and copper stars.
  for (let s of [-1, 1]) {
    for (let q of [0.35, 1])
      bar(
        iron,
        [s * 1.78, -0.86, 4.53 + q * 0.78],
        [s * 2.45, -2.26, 3.76],
        0.029,
      );
    bar(
      brass,
      [s * 2.42, -2.14, 3.69],
      [s * 2.42, -2.14, 0.075],
      0.057,
      0.08,
      12,
    );
    for (let z of [0.32, 3.41])
      bar(
        iron,
        [s * 2.42, -2.14, z - 0.21],
        [s * 2.42, -2.14, z + 0.21],
        0.18,
        0.081,
      );
  }
  box(iron, 0, -1.43, 3.74, 5.32, 1.79, 0.2);
  box(frost, 0, -1.43, 3.92, 5.42, 1.93, 0.17);
  box(brass, 0, -2.32, 3.65, 5.39, 0.057, 0.074);
  plate(0, 0, -2.36, 4.11, 2.59, 0.994);
  for (let s of [-1, 1]) {
    box(gold, s * 1.08, -1.71, 3.621, 0.38, 0.48, 0.031);
    glow(s * 1.08, -1.69, 3.48, 0xffad64, 1.67, 0.32);
  }
  const facade = batch("Boréal • annexes and canopy", clothMat);
  facade.userData.noShadow = true;
  // Joinery, thresholds and room lighting.
  function pendant(x, y, z = 2.8, w = 0.41, shade = cream) {
    bar(iron, [x, y, 4.115], [x, y, z + 0.23], 0.012);
    bar(brass, [x, y, z + 0.29], [x, y, z + 0.15], 0.093, 0.068);
    bar(shade, [x, y, z + 0.18], [x, y, z - 0.075], w * 0.42, w, 17);
    bar(brass, [x, y, z - 0.073], [x, y, z - 0.095], w + 0.009, w + 0.014, 17);
    bar(gold, [x, y, z - 0.115], [x, y, z - 0.173], 0.1, 0, 13);
    glow(x, y, z - 0.155, 0xffbf72, 1.59, 0.29);
  }
  function curtain(x, y, z, w, h, color, turn = 0, emit = clothQuad) {
    const wave = (a, b) => {
      const r = a - 0.5,
        k = r * w * (0.93 + 0.11 * b),
        d =
          (0.077 + b * 0.056) * cos(a * 31.416 + 0.53 * b) +
          0.026 * sin(a * 13) +
          0.039 * b * b;
      return [
        x + k * cos(turn) - d * sin(turn),
        y + k * sin(turn) + d * cos(turn),
        z - h * b + 0.049 * cos(a * 26) * b,
      ];
    };
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 5; j++)
        emit(
          color,
          wave(i / 24, j / 5),
          wave((i + 1) / 24, j / 5),
          wave((i + 1) / 24, (j + 1) / 5),
          wave(i / 24, (j + 1) / 5),
        );
  }
  for (let s of [-1, 1]) {
    const a = s < 0 ? PI / 2 : -PI / 2;
    const left = s < 0;
    // Lintel detail. The opening width is shared with navigation.
    for (const [lo, hi] of doors) {
      const centre = (lo + hi) * 0.5;
      if (lo > 10) continue;
      for (let j of [lo, hi]) {
        box(dark, s * 4.065, j, 1.5, 0.76, 0.145, 3.01);
        box(wood, s * 3.66, j, 1.52, 0.14, 0.24, 3.03);
        box(brass, s * 3.58, j, 1.5, 0.048, 0.039, 2.81);
        for (let z of [0.12, 0.45, 2.77, 2.91])
          box(brass, s * 4.068, j, z, 0.94, 0.274, 0.054);
      }
      box(wood, s * 4.065, centre, 3.09, 0.805, 2.84, 0.34);
      box(brass, s * 4.065, centre, 2.88, 0.86, 2.87, 0.067);
      box(amber, s * 3.534, centre, 3.54, 0.052, 1.42, 0.05);
      plate(left ? 2 : 20, s * 3.58, centre, 3.211, 1.38, 0.55, a);
      plate(1, s * 4.61, centre, 3.211, 1.38, 0.55, -a);
      glow(s * 3.46, centre, 3.56, 0xffc069, 0.84, 0.21);
      for (let j of [-1, 1])
        curtain(
          4.43 * s,
          centre + j * 1.24,
          2.93,
          0.42,
          2.89,
          left ? wine : green,
          PI / 2,
        );
    }
    const wallTint = left ? [0.22, 0.138, 0.096, 8] : [0.14, 0.198, 0.188, 8];
    for (const o of walls) {
      if (Math.sign(o.x) !== s || !["gallery", "partition"].includes(o.kind))
        continue;
      if (o.kind === "gallery") {
        box(wallTint, s * 4.499, o.y, 2.59, 0.08, o.d, 3.14);
        box(wood, s * 4.53, o.y, 0.49, 0.085, o.d, 1.01);
        for (let z of [0.19, 0.87, 0.98, 3.67])
          box(dark, s * 4.61, o.y, z, 0.134, o.d, 0.077);
      } else {
        box(wallTint, o.x, o.y, 2.08, o.w, o.d, 4.18);
        box(wood, o.x, o.y, 0.53, o.w, o.d + 0.05, 1.06);
        for (let z of [0.13, 0.92, 1.04, 3.13, 3.75])
          box(z === 0.92 ? brass : dark, o.x, o.y, z, o.w, o.d + 0.115, 0.081);
        if (o.w > 3)
          for (const q of [-1, 1])
            plate(
              left ? 11 : 12,
              o.x,
              o.y + q * 0.265,
              2.11,
              2.6,
              1.37,
              q < 0 ? 0 : PI,
            );
      }
    }
    for (const dx of [7.31, 14.33]) {
      const x = s * dx;
      box(wallTint, x, 11, 3.49, 2.39, 0.365, 1.23);
      box(wood, x, 11, 2.866, 2.525, 0.59, 0.16);
      for (let t of [-1, 1]) {
        box(dark, x + t * 1.18, 11, 1.57, 0.162, 0.53, 3.12);
        plate(
          t === 1 ? (left ? 6 : 7) : left ? 2 : 5,
          x,
          11 + 0.31 * t,
          3.47,
          1.51,
          0.67,
          t === 1 ? PI : 0,
        );
      }
    }
    // Plank flooring and ceiling beams. Four rooms have four distinct materials.
    box(black, s * 11.08, 11, -0.06, 13.58, 22.27, 0.12);
    for (const [u, v] of [
      [-0.06, 14.06],
      [16.74, 22.06],
    ])
      box(wallTint, s * 11.08, (u + v) * 0.5, 4.17, 13.58, v - u, 0.26);
    box(wallTint, s * 15.04, 15.4, 4.17, 5.712, 2.68, 0.26);
    box(dark, s * 8.329, 15.4, 7.61, 7.844, 2.68, 0.23);
    for (let j = 0; j < 9; j++) {
      const y = 0.39 + j * 2.65;
      if (y > 14 && y < 16.8) continue;
      box(wood, s * 11.08, y, 3.887, 13.53, 0.192, 0.32);
      for (let x of [5.27, 10.7, 16.91])
        box(dark, s * x, y, 3.792, 0.24, 0.27, 0.31);
    }
    for (let y = 0; y < 88; y++) {
      for (let u = 0; u < 4; u++) {
        const x0 = max(4.36, 4.36 + 4.49 * u - (y % 3) * 1.13),
          x1 = min(17.81, 4.36 + 4.49 * (u + 1) - (y % 3) * 1.13);
        if (x1 <= x0) continue;
        const c = left ? [0.186, 0.086, 0.037, 1] : [0.128, 0.115, 0.104, 1];
        const pts =
          s > 0
            ? [
                [s * x0, y * 0.25, 0.005],
                [s * (x1 - 0.003), y * 0.25, 0.005],
                [s * (x1 - 0.003), y * 0.25 + 0.247, 0.005],
                [s * x0, y * 0.25 + 0.247, 0.005],
              ]
            : [
                [s * x0, y * 0.25, 0.005],
                [s * x0, y * 0.25 + 0.247, 0.005],
                [s * (x1 - 0.003), y * 0.25 + 0.247, 0.005],
                [s * (x1 - 0.003), y * 0.25, 0.005],
              ];
        quad(c, ...pts, 0.69 + 0.46 * rand());
      }
    }
    // The upper floor of the towers is not a plug in the lower rooms.
    for (let t of [-1, 1]) {
      const y = t === 1 ? 21.74 : 0.26;
      box(wallTint, s * 11.08, y, 2.1, 13.58, 0.115, 4.2);
      box(
        left ? wood : emerald,
        s * 11.08,
        y - t * 0.058,
        0.52,
        13.58,
        0.15,
        1.04,
      );
      for (let z of [0.09, 1, 1.09, 3.74])
        box(
          z === 1 ? rail : dark,
          s * 11.08,
          y - t * 0.115,
          z,
          13.58,
          0.19,
          0.084,
        );
      for (let x of [5.61, 8.19, 10.83, 13.86, 16.49]) {
        if (t > 0 && left && x > 8 && x < 14) continue;
        box(dark, s * x, y - t * 0.068, 2.268, 1.5, 0.24, 2.39);
        box(glass, s * x, y - t * 0.196, 2.25, 1.385, 0.046, 2.21);
        for (let j = -1; j <= 1; j++)
          box(iron, s * x + j * 0.686, y - t * 0.257, 2.25, 0.066, 0.116, 2.24);
        for (let j = 0; j < 4; j++)
          box(iron, s * x, y - t * 0.257, 1.15 + j * 0.734, 1.44, 0.125, 0.051);
        box(wood, s * x, y - t * 0.276, 1.12, 1.74, 0.29, 0.095);
      }
    }
    // Frosted side windows with split drapes and leaking, uneven snow sills.
    box(left ? wood : emerald, s * 17.647, 11, 0.49, 0.18, 22, 0.98);
    for (let z of [0.12, 0.967, 3.81])
      box(dark, s * 17.56, 11, z, 0.247, 22, 0.118);
    for (let k = 0; k < 8; k++) {
      let y = 1.79 + k * 2.62;
      box(wallTint, s * 17.684, y, 2.34, 0.069, 2.64, 2.98);
      box(iron, s * 17.602, y, 2.304, 0.128, 2.084, 2.61);
      box(glass, s * 17.526, y, 2.29, 0.04, 1.95, 2.43);
      for (let d of [-0.963, -0.32, 0.32, 0.963])
        box(dark, s * 17.489, y + d, 2.28, 0.083, 0.071, 2.54);
      for (let z of [1.047, 1.87, 2.689, 3.57])
        box(iron, s * 17.46, y, z, 0.124, 1.981, 0.074);
      box(cream, s * 17.426, y, 1.066, 0.41, 2.19, 0.064);
      for (let t of [-1, 1])
        curtain(
          s * 17.35,
          y + t * (0.882 + rand() * 0.12),
          3.71,
          0.43 + 0.183 * rand(),
          3.58 - rand() * 0.21,
          left ? wine : linen,
          a,
        );
    }
    for (let k = 0; k < 162; k++) {
      const x = s * (4.65 + rand() * 12.9),
        y = 0.56 + rand() * 20.9,
        r = 0.013 + rand() ** 3 * 0.082;
      box(
        k % 12 ? ash : vellum,
        x,
        y,
        0.015,
        r * 1.73,
        r * 1.27,
        0.013,
        rand() * 6,
      );
    }
    for (const x of [7.48, 14.49])
      for (const y of [4.37, 15.21])
        if (x > 11 || y < 11)
          pendant(x * s, y, left ? 2.85 : 3.12, 0.373, left ? cream : enamel);
    // Rugs with worn bands, brass pins and ornament at the four corners.
    const cx = left ? -10.86 : 11.06,
      cy = left ? 15.68 : 6.26;
    box(left ? wine : green, cx, cy, 0.012, 10.9, 6.04, 0.011);
    for (let q of [-1, 1])
      for (let d of [0, 0.07, 0.214]) {
        box(rail, cx + q * (5.32 - d), cy, 0.02, 0.027, 5.88 - d * 2, 0.004);
        box(rail, cx, cy + q * (2.94 - d), 0.02, 10.64 - d * 2, 0.028, 0.004);
      }
    for (let x = -6; x <= 6; x++)
      for (let t of [-1, 1])
        box(
          rail,
          cx + 0.768 * x,
          cy + 2.36 * t,
          0.021,
          0.115,
          0.115,
          0.006,
          PI / 4,
        );
    rooms.push(
      batch(
        left
          ? "II • supper room and music salon"
          : "III • luggage office and ward",
      ),
    );
    roomsCloth.push(
      flushCloth(left ? "II • wing curtains" : "III • wing curtains"),
    );
  }
  // North portcullis, lamps and bolts for the three brass tokens.
  plate(4, 0, 20.283, 6.99, 2.49, 0.87);
  const bolts = [],
    rings = [],
    spec = [];
  for (let i = 0; i < 3; i++) {
    const x = [0, -1, 1][i] * 0.946;
    sign(8 + i, x, 20.276, 3.124, 0.42, 0.235);
    box(dark, x, 20.403, 3.123, 0.64, 0.211, 0.343);
    bar(brass, [x, 20.324, 2.835], [x, 20.228, 2.835], 0.091, 0.072, 12);
  }
  batch("Transom • enameled numerals");
  for (let i = 0; i < 3; i++) {
    const x = [0, -1, 1][i] * 0.946;
    box(brass, x, 20.34, 2.52, 0.114, 0.147, 0.74);
    box(rail, x, 20.343, 2.17, 0.226, 0.21, 0.12);
    bolts.push(batch("Bolt " + i));
    rings.push(glow(x, 20.126, 2.835, 0xffab59, 0.91, 0.25));
    box(gold, x, 20.216, 2.835, 0.094, 0.052, 0.091, 0, PI / 4);
    spec.push(batch("Light " + i));
  }
  function chest(x, y, z, w, d, h, c, theta = 0) {
    box(c, x, y, z + h * 0.49, w, d, h * 0.98, theta);
    function piece(t, u, v, g, b, l, m) {
      box(
        t,
        x + u * cos(theta) - v * sin(theta),
        y + u * sin(theta) + v * cos(theta),
        z + g,
        b,
        l,
        m,
        theta,
      );
    }
    for (let a of [-1, 1]) {
      piece(rail, a * w * 0.33, 0, h * 0.5, 0.036, d + 0.016, h + 0.01);
      piece(brass, a * w * 0.24, -d * 0.514, h * 0.63, 0.051, 0.03, 0.062);
    }
    piece(dark, 0, 0, h * 0.74, w + 0.028, d + 0.026, 0.024);
    piece(leather, 0, -d * 0.5 - 0.031, h * 0.5, w * 0.26, 0.033, 0.032);
  }
  const leather = [0.056, 0.03, 0.023, 1];
  function leg(x, y, z, h = 0.77, r = 0.063) {
    bar(wood, [x, y, z], [x, y, z + h], r * 0.54, r);
    bar(brass, [x, y, z + 0.013], [x, y, z + 0.089], r * 0.56, r * 0.66);
    bar(wood, [x, y, z + 0.69 * h], [x, y, z + 0.79 * h], r * 1.27, r * 1.27);
  }
  function bottle(x, y, z, c = emerald) {
    bar(c, [x, y, z], [x, y, z + 0.226], 0.044, 0.043, 9);
    bar(c, [x, y, z + 0.226], [x, y, z + 0.264], 0.043, 0.014, 9);
    bar(c, [x, y, z + 0.264], [x, y, z + 0.36], 0.014, 0.016, 8);
    bar(cream, [x, y, z + 0.066], [x, y, z + 0.153], 0.045, 0.045, 9);
    bar(brass, [x, y, z + 0.327], [x, y, z + 0.36], 0.017, 0.018, 8);
  }
  function cabinet(o) {
    const { x, y, w, d, z } = o;
    box(wood, x, y, z * 0.47, w, d, z * 0.94);
    for (let k of [0.069, z - 0.043])
      box(dark, x, y, k, w + 0.083, d + 0.073, 0.086);
    for (const s of [-1, 1]) {
      const n = Math.round(w / 0.68);
      for (let i = 0; i < n; i++) {
        const bx = x + w * ((i + 0.5) / n - 0.5),
          half = w / n;
        box(
          umber,
          bx,
          y + s * d * 0.51,
          z * 0.485,
          half - 0.05,
          0.052,
          z - 0.247,
        );
        box(
          wood,
          bx,
          y + s * (d * 0.5 + 0.057),
          z * 0.485,
          half - 0.137,
          0.025,
          z - 0.34,
        );
        box(brass, bx, y + s * (d * 0.5 + 0.08), z * 0.71, 0.114, 0.063, 0.032);
      }
      box(rail, x, y + s * d * 0.51, z - 0.137, w + 0.054, 0.034, 0.047);
    }
  }
  function key(x, y, z, shape) {
    // The head has an open bow. Teeth hang below the brass strip.
    arc(brass, x, y, z - 0.041, 0.037, 0.007, true, true, 12);
    bar(brass, [x, y, z - 0.07], [x, y, z - 0.189], 0.009, 0.007);
    box(brass, x, y + 0.014, z - 0.173, 0.016, 0.044, 0.026);
    box(brass, x, y, z - 0.073, 0.021, 0.016, 0.025);
    if (shape) box(rail, x, y, z - 0.133, 0.021, 0.079, 0.063, 0, 0.13);
  }
  function grand(x, y) {
    for (let i = 0; i < 3; i++)
      leg(
        x + (i === 0 ? -1.46 : i === 1 ? 1.46 : 0),
        y + (i === 2 ? 0.77 : -0.66),
        0,
        0.78,
        0.112,
      );
    box(dark, x, y, 0.928, 3.24, 1.67, 0.36);
    box(leather, x, y - 0.233, 1.12, 3.36, 1.42, 0.072);
    for (let s of [-1, 1])
      box(wood, x + s * 1.54, y - 0.83, 0.861, 0.146, 0.36, 0.216);
    box(black, x, y - 0.916, 0.828, 3, 0.37, 0.074);
    for (let i = 0; i < 48; i++) {
      const dx = x - 1.425 + i * 0.06;
      const z = 0.892 + rand() * 0.006;
      if (i !== 18 && i !== 25)
        box(vellum, dx, y - 0.959, z, 0.056, 0.298, 0.053);
      if (![2, 6].includes(i % 7))
        box(black, dx + 0.031, y - 0.89, 0.924, 0.032, 0.193, 0.041);
    }
    box(rail, x, y - 0.839, 1.02, 3.14, 0.062, 0.034);
    box(musicInk, x, y - 0.861, 1.254, 0.872, 0.058, 0.403);
    for (let i = 0; i < 2; i++) {
      box(vellum, x - 0.198 + i * 0.396, y - 0.912, 1.25, 0.389, 0.02, 0.379);
      for (let j = 0; j < 12; j++)
        box(
          dark,
          x - 0.204 + i * 0.396,
          y - 0.928,
          1.127 + j * 0.021,
          0.27,
          0.014,
          0.0028,
        );
    }
    for (let i = 0; i < 42; i++)
      bar(
        brass,
        [x - 1.38 + i * 0.067, y - 0.43, 1.175],
        [x - 1.44 + i * 0.067, y + 0.724, 1.18],
        0.004,
        0.002,
        3,
      );
    box(leather, x, y + 0.145, 1.376, 3.32, 1.429, 0.095, 0, 0.167);
    bar(brass, [x - 1.21, y - 0.445, 1.18], [x - 1.35, y - 0.43, 1.56], 0.019);
  }
  const musicInk = black;
  function bed(x, y, w, d) {
    const s = y > 16 ? 1 : -1;
    for (let i of [-1, 1])
      for (let j of [-1, 1])
        bar(
          iron,
          [x + i * (w * 0.5 - 0.062), y + j * (d * 0.5 - 0.051), 0.02],
          [
            x + i * (w * 0.5 - 0.062),
            y + j * (d * 0.5 - 0.051),
            j === s ? 1.23 : 0.779,
          ],
          0.033,
        );
    box(iron, x, y, 0.37, w, d, 0.19);
    box(vellum, x, y, 0.526, w - 0.092, d - 0.16, 0.213);
    for (let j = 0; j < 2; j++) {
      const z = j ? 0.92 : 1.179;
      bar(
        enamel,
        [x - w * 0.5 + 0.064, y + s * (d * 0.5 - 0.051), z],
        [x + w * 0.5 - 0.064, y + s * (d * 0.5 - 0.051), z],
        0.034,
      );
    }
    for (let j = -3; j <= 3; j++)
      bar(
        enamel,
        [x + j * 0.176, y + s * (d * 0.5 - 0.051), 0.56],
        [x + j * 0.176, y + s * (d * 0.5 - 0.051), 1.17],
        0.017,
      );
    box(linen, x, y + 0.811 * s, 0.703, 1.12, 0.53, 0.163, 0.12);
    const P = (i, k) => {
      const f = i / 20,
        t = k / 17,
        L = abs(f - 0.5) * 2,
        S = max(0, (L - 0.73) / 0.27),
        offset = S * S;
      return [
        x + (f - 0.5) * (w + 0.372 - 0.242 * offset),
        y + (t * 1.78 - 1.13) * s + 0.044 * sin(f * 7 + 1.2 * t),
        0.68 +
          0.057 * sin(i * 1.7 + t * 3) * sin(f * PI) -
          0.41 * offset +
          0.026 * sin(k * 0.87 + f * 20),
      ];
    };
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < 17; j++)
        clothQuad(
          j === 14 ? enamel : linen,
          P(i, j),
          P(i + 1, j),
          P(i + 1, j + 1),
          P(i, j + 1),
        );
    if (y < 16 || x > 12) {
      const end = x - 0.907;
      bar(iron, [end, y - 1.24, 2.98], [end, y + 1.36, 2.98], 0.02);
      for (let i of [-1, 1])
        bar(iron, [end, y + i * 1.21, 2.98], [end, y + i * 1.21, 4.04], 0.013);
      curtain(end, y + 0.16, 2.923, 1.12, 2.47, linen, PI / 2, clothQuad);
    }
  }
  const lobbyFix = makeBucket(),
    westFix = makeBucket(),
    eastFix = makeBucket();
  const baseProps = swap(lobbyFix);
  for (let o of props) {
    const { x, y, w, d, z, kind } = o;
    swap(x < -4.29 ? westFix : x > 4.29 ? eastFix : lobbyFix);
    if (["supplies", "reception", "buffet"].includes(kind)) cabinet(o);
    if (kind === "reception") {
      plate(1, x, y - d * 0.5 - 0.096, 0.512, 0.67, 0.337);
      // Open velvet pistol case and the rail under the self-ringing bell.
      box(dark, 1.34, 4.52, 1.055, 0.65, 0.332, 0.029);
      box(wine, 1.34, 4.52, 1.073, 0.61, 0.314, 0.014);
      for (const b of [-1, 1]) {
        box(rail, 1.34 + b * 0.318, 4.52, 1.077, 0.017, 0.342, 0.051);
        box(rail, 1.34, 4.52 + b * 0.159, 1.077, 0.65, 0.021, 0.051);
      }
      box(wood, 1.34, 4.698, 1.22, 0.641, 0.041, 0.327);
      box(wine, 1.34, 4.664, 1.22, 0.587, 0.027, 0.26);
      for (let b of [-1, 1]) {
        bar(
          brass,
          [1.29 + b * 0.225, 4.657, 1.098],
          [1.39 + b * 0.225, 4.657, 1.098],
          0.012,
          0.012,
          10,
        );
        box(brass, 1.34 + b * 0.23, 4.357, 1.067, 0.047, 0.011, 0.055);
        box(brass, 1.34 + b * 0.236, 4.636, 1.223, 0.013, 0.011, 0.229);
        box(brass, 1.34, 4.636, 1.223 + b * 0.114, 0.481, 0.011, 0.009);
      }
      box(brass, 1.34, 4.64, 1.241, 0.053, 0.009, 0.052, 0, PI / 4);
      box(wine, 1.34, 4.635, 1.241, 0.04, 0.009, 0.039, 0, PI / 4);
      box(brass, 1.34, 4.635, 1.174, 0.128, 0.011, 0.005);
      box(dark, 1.937, 4.77, 1.07, 0.417, 0.337, 0.061);
      sign(14, 1.937, 4.77, 1.108, 0.419, 0.334, 0, PI * 0.5);
      // Green banker's lamp with a brass stem and a glowing lower lip.
      bar(brass, [1.823, 5.01, 1.046], [1.823, 5.01, 1.113], 0.146, 0.03, 14);
      bar(brass, [1.823, 5.01, 1.11], [1.823, 5.01, 1.532], 0.025);
      bar(
        emerald,
        [1.627, 4.945, 1.534],
        [2.019, 4.945, 1.534],
        0.107,
        0.107,
        16,
      );
      box(aqua, 1.823, 4.945, 1.464, 0.361, 0.21, 0.051);
      glow(1.823, 4.846, 1.39, 0x87ffc4, 1.01, 0.33);
    }
    if (kind === "pigeonholes") {
      box(wood, x + 0.188, y, 1.36, 0.194, d, z);
      for (let j = 0; j < 7; j++)
        box(dark, x, y + (j * d) / 6 - d / 2, z / 2, w, 0.043, z);
      for (let j = 0; j < 8; j++)
        box(dark, x, y, (z * j) / 7, w + 0.068, d, 0.047);
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 7; j++) {
          const b = y + ((i + 0.5) / 6 - 0.5) * d,
            h = ((j + 0.891) * z) / 7;
          box(brass, x - 0.152, b, h, 0.124, 0.024, 0.023);
          if (j === 4 && i >= 1 && i <= 3) continue;
          if (j > 1) key(x - 0.198, b, h, false);
          else chest(x - 0.024, b, h - 0.283, 0.24, 0.37, 0.201, cherry);
        }
      for (let i = 0; i < 3; i++)
        sign(
          8 + i,
          x - 0.144,
          y + ((i + 1.5) / 6 - 0.5) * d,
          1.607,
          0.31,
          0.149,
          -PI / 2,
        );
    }
    if (kind === "buffet")
      for (let i = 0; i < 12; i++)
        bottle(
          x + rand() * 4.72 - 2.36,
          y + 0.3 * rand(),
          z,
          i % 3 ? emerald : umber,
        );
    if (kind === "table") {
      box(dark, x, y, z - 0.104, w, d * 0.54, 0.158);
      for (let a of [-1, 1])
        for (let q of [-1, 1])
          leg(x + a * (w / 2 - 0.19), y + q * 0.435, 0, z - 0.146, 0.093);
      box(vellum, x, y, z, w, 0.61, 0.024);
      for (let a of [-1, 1])
        for (let i = -1; i <= 1; i++) {
          const q = x + 1.28 * i + rand() * 0.164,
            r = y + a * 0.371;
          bar(
            porcelain,
            [q, r, z + 0.001],
            [q, r, z + 0.061],
            0.091,
            0.166,
            10,
          );
          bar(vellum, [q, r, z + 0.058], [q, r, z + 0.059], 0.157, 0, 10);
          bar(
            rail,
            [q - 0.18, r - 0.15, z + 0.013],
            [q - 0.18, r + 0.131, z + 0.013],
            0.009,
            0.014,
            5,
          );
          const u = q + rand() * 0.122 - 0.04,
            v = y + 0.814 * a;
          box(wood, u, v, 0.448, 0.487, 0.484, 0.094);
          for (let b of [-1, 1])
            for (let f of [-1, 1])
              bar(
                wood,
                [u + b * 0.193, v + f * 0.173, 0],
                [u + b * 0.193, v + f * 0.173, f === a ? 1.13 : 0.458],
                0.032,
              );
          box(umber, u, v + a * 0.191, 0.931, 0.479, 0.086, 0.292);
        }
      bottle(x + 0.45, y, z + 0.02);
      for (let a of [-1, 1]) {
        bar(
          brass,
          [x + 0.25 * a, y, z + 0.016],
          [x + 0.25 * a, y, z + 0.291],
          0.041,
          0.022,
        );
        bar(
          cream,
          [x + 0.25 * a, y, z + 0.281],
          [x + 0.25 * a, y, z + 0.487],
          0.022,
        );
        bar(
          gold,
          [x + 0.25 * a, y, z + 0.48],
          [x + 0.25 * a, y, z + 0.529],
          0.013,
          0.001,
        );
      }
    }
    if (kind === "bench") {
      box(leather, x, y, 0.41, w, d, 0.473);
      box(cherry, x + Math.sign(x) * w * 0.398, y, 0.675, 0.155, d, 1.03);
      for (let f of [-1, 1])
        box(wood, x, y + f * (d * 0.5 - 0.043), 0.592, w, 0.14, 0.479);
      for (let i = -3; i < 4; i++)
        box(
          rail,
          x + Math.sign(x) * w * 0.286,
          y + 0.313 * i,
          0.931,
          0.022,
          0.029,
          0.029,
        );
    }
    if (kind === "cases") {
      chest(x, y, 0.03, w * 0.91, d * 0.91, z * 0.481, wood);
      chest(x, y, z * 0.542, w * 0.79, d * 0.82, z * 0.337, cherry, 0.104);
      chest(
        x + 0.095,
        y,
        z * 0.873,
        w * 0.66,
        d * 0.68,
        z * 0.198,
        dark,
        -0.054,
      );
    }
    if (kind === "shelf" || kind === "wardrobe") {
      const long = w > d,
        sw = long ? w : d;
      const local = (u, v, h, c, a, b, p) =>
        box(
          c,
          x + (long ? u : v),
          y + (long ? v : u),
          h,
          long ? a : b,
          long ? b : a,
          p,
        );
      for (const q of [-1, 1])
        local(q * (sw * 0.5 - 0.059), 0, z * 0.51, wood, 0.109, 1.01, z);
      for (let j = 0; j < 5; j++)
        local(0, 0, 0.09 + (j * (z - 0.136)) / 4, dark, sw, 1, 0.063);
      if (kind === "wardrobe") {
        for (let j = -2; j <= 2; j++) {
          local(j * 0.732, -0.45, z * 0.506, wood, 0.68, 0.189, z - 0.1);
          local(j * 0.732 - 0.18, -0.581, 1.17, brass, 0.039, 0.11, 0.34);
        }
      } else
        for (let j = 0; j < 4; j++)
          for (let k = -1; k <= 1; k++) {
            if (rand() < 0.19) continue;
            chest(
              x + (long ? k * sw * 0.277 : 0),
              y + (long ? 0 : k * sw * 0.277),
              0.124 + (j * (z - 0.136)) / 4,
              1.11,
              0.794,
              0.21 + rand() * 0.21,
              j % 2 ? umber : leather,
              (long ? 0 : PI / 2) + 0.14 * rand(),
            );
          }
    }
    if (kind === "bed") bed(x, y, w, d);
    if (kind === "piano") grand(x, y);
    if (kind === "organ") {
      cabinet({ ...o, z: 1.13 });
      for (let i = -13; i <= 13; i++) {
        let a = x + i * 0.199,
          h = 2.77 + 0.879 * cos(i * 0.51);
        bar(rail, [a, y - 0.301, 1.13], [a, y - 0.301, h], 0.09, 0.083, 8);
        bar(
          brass,
          [a, y - 0.301, h],
          [a, y - 0.301, h + 0.051],
          0.093,
          0.094,
          8,
        );
        box(black, a, y - 0.391, 1.471, 0.077, 0.024, 0.121);
      }
      for (let a of [-2.78, 0, 2.78])
        box(wood, x + a, y - 0.341, 2.38, 0.096, 0.201, 2.58);
    }
    if (kind === "urn") {
      bar(ash, [x, y, 0], [x, y, 0.21], 0.46, 0.416, 8);
      bar(rail, [x, y, 0.2], [x, y, 0.66], 0.308, 0.237, 12);
      bar(brass, [x, y, 0.64], [x, y, 1.22], 0.18, 0.461, 12);
      bar(rail, [x, y, 1.22], [x, y, 1.54], 0.463, 0.226, 12);
    }
  }
  // Brass pins for the coat check swing free as the last guest signs in.
  swap(lobbyFix);
  const fixturesLobby = batch("Night ledger • reception and lobby");
  swap(westFix);
  const fixturesWest = batch("Night ledger • supper and music room");
  swap(eastFix);
  const fixturesEast = batch("Night ledger • luggage and ward");
  swap(baseProps);
  const fixturesEastCloth = flushCloth("Night ledger • ward bedding");
  const keystrokes = [18, 25].map((i, k) => {
    box(
      vellum,
      -10.52 - 1.425 + i * 0.06,
      18.81 - 0.959,
      0.895,
      0.056,
      0.298,
      0.053,
    );
    box(
      wood,
      -10.52 - 1.425 + i * 0.06,
      18.81 - 0.955,
      0.858,
      0.05,
      0.283,
      0.025,
    );
    const a = batch("Ivory • " + i);
    a.geometry.translate(0, -17.986, -0.895);
    a.position.set(0, 17.986, 0.895);
    return a;
  });
  const bx = 2.792,
    by = 4.554,
    bz = 1.09;
  // Turned brass, 1908. The foot is ebonised wood, the rim rolls back
  // under the dome, and only the sprung button moves down into the ferrule.
  const metal = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
     varying vec3 point,N,local;
     void main(){
       local=position;
       point=(modelMatrix*vec4(position,1.)).xyz;
       N=mat3(modelMatrix)*normal;
       gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
     }`,
    fragmentShader: `
     varying vec3 point,N,local;
     uniform sampler2D slate;
     uniform vec3 bo,bd;
     uniform float lit;
     void main(){
        vec3 V=normalize(cameraPosition-point);
        float z=local.z,theta=atan(local.y,local.x);
        float r=length(local.xy);
        vec2 uv=vec2(theta*.16,z*2.7);
        vec3 tarnish=texture2D(slate,uv*1.68).rgb;
        vec3 micro=texture2D(slate,uv*8.1).rgb;
        float pit=smoothstep(.27,.71,tarnish.b*.6+micro.b*.4);
        float line=sin(z*2240.+micro.r*3.);
        vec3 n=normalize(N+.019*(tarnish-.5)+.034*(micro-.5)+vec3(0.,0.,.002*line));
        if(dot(n,V)<0.)n=-n;
        vec3 a=reflect(-V,n);
        float az=atan(a.y,a.x);
        // Opposite rows of cold windows, two candles and the emerald shade.
        float s=sin(az*13.);
        float bays=smoothstep(.13,.39,abs(s))*(1.-smoothstep(.51,.67,abs(sin(az*4.))));
        float room=exp(-5.4*abs(a.z-.12));
        vec3 env=vec3(.033,.024,.018)+vec3(.38,.52,.76)*room*bays;
        env+=vec3(.12,.16,.23)*smoothstep(.46,.98,a.z);
        env+=vec3(.051,.033,.016)*smoothstep(.0,.882,-a.z);
        env+=vec3(.54,1.4,1.11)*pow(max(0.,dot(a,normalize(vec3(-.96,.37,.42)))),21.);
        env+=vec3(1.7,.74,.21)*pow(max(0.,dot(a,normalize(vec3(-.72,-.66,.44)))),31.);
        env+=vec3(1.,.73,.4)*pow(max(0.,dot(a,normalize(vec3(.12,.59,.83)))),9.);
        env+=vec3(1.,.86,.7)*smoothstep(.88,.999,sin(19.*az+.83))*exp(-9.*abs(a.z-.53));
        env+=vec3(.27,.147,.038)*exp(-15.*abs(a.z+.37));
        vec3 lamp=normalize(bo-point);
        float flash=lit*smoothstep(.896,.971,dot(-lamp,bd));
        env+=vec3(.81,.9,1.)*flash*(.39+6.1*pow(max(0.,dot(a,lamp)),68.));
        vec3 alloy=mix(vec3(.54,.185,.042),vec3(.84,.535,.192),.37+pit*.59);
        float bronze=smoothstep(.35,.83,tarnish.r*micro.r*2.6);
        alloy=mix(alloy,vec3(.113,.18,.133),.43*bronze);
        float edge=pow(1.-abs(dot(n,V)),3.);
        vec3 c=alloy*(.056+max(0.,n.z)*.13+env)+vec3(.08,.09,.105)*edge;
        float pedal=step(z,-.002);
        // The dark base has two narrow, pressed-in rings.
        if(pedal>.5&&abs(z+.0248)>.00142&&abs(z+.0152)>.00078)
          c=vec3(.0062,.0041,.003)+vec3(.051,.049,.043)*env;
        if(z>.068&&r<.012)c=(vec3(.11,.105,.1)+env)*vec3(.32,.36,.39);
        float rr=abs(z-.0208);
        float diamond=abs(fract(theta*5.73+.5)-.5)+rr*77.;
        if(z>.014&&z<.028)c*=1.-.64*exp(-abs(diamond-.383)*29.);
        float bevel=1.-smoothstep(.0001,.00051,abs(rr-.0059));
        c=c*(1.-.48*bevel)+vec3(.072,.034,.006)*exp(-abs(rr-.00536)*3550.);
        c*=.93+.067*line+.18*(micro.r-.5);
        float contact=smoothstep(-.048,-.032,z)*(1.-.37*exp(-abs(z+.0012)*560.));
        gl_FragColor=vec4(max(vec3(.0004),c*contact),1.);
     }`,
  });
  function turned(profile, name, n = 96) {
    const g = new T.LatheGeometry(
      profile.map(([z, r]) => new T.Vector2(r, z)),
      n,
    );
    g.rotateX(PI / 2);
    const m = new T.Mesh(g, metal);
    m.position.set(bx, by, bz);
    m.name = "Reception • " + name;
    root.add(m);
    return m;
  }
  const plinth = turned(
    [
      [-0.049, 0.004],
      [-0.049, 0.111],
      [-0.048, 0.116],
      [-0.045, 0.12],
      [-0.041, 0.12],
      [-0.039, 0.117],
      [-0.038, 0.115],
      [-0.036, 0.115],
      [-0.034, 0.118],
      [-0.031, 0.117],
      [-0.029, 0.115],
      [-0.026, 0.114],
      [-0.023, 0.114],
      [-0.021, 0.112],
      [-0.019, 0.112],
      [-0.017, 0.114],
      [-0.014, 0.114],
      [-0.013, 0.113],
      [-0.009, 0.103],
      [-0.008, 0.103],
      [-0.007, 0.102],
      [-0.006, 0.099],
      [-0.006, 0.008],
    ],
    "lacquered plinth",
  );
  const shell = [
    [0, 0.012],
    [0, 0.095],
    [0.001, 0.0975],
    [0.003, 0.098],
    [0.005, 0.0975],
    [0.007, 0.096],
    [0.008, 0.093],
    [0.009, 0.092],
    [0.011, 0.093],
    [0.013, 0.092],
  ];
  for (let i = 0; i < 24; i++) {
    const f = ((i + 1) / 24) * 1.461;
    shell.push([0.013 + 0.0612 * sin(f), 0.092 * cos(f)]);
  }
  shell.push(
    [0.074, 0.014],
    [0.075, 0.014],
    [0.076, 0.013],
    [0.077, 0.011],
    [0.077, 0.009],
    [0.073, 0.009],
  );
  const dome = turned(shell, "turned bronze");
  const stem = turned(
    [
      [0.038, 0.006],
      [0.108, 0.006],
      [0.108, 0.016],
      [0.109, 0.018],
      [0.11, 0.019],
      [0.114, 0.019],
      [0.115, 0.0178],
      [0.116, 0.0188],
      [0.119, 0.019],
      [0.12, 0.019],
      [0.121, 0.018],
      [0.122, 0.016],
      [0.122, 0.013],
      [0.121, 0.012],
      [0.121, 0.008],
      [0.122, 0.0001],
    ],
    "spring",
    64,
  );
  const armatures = [];
  for (let i = 0; i < 3; i++) {
    bar(brass, [-0.072, 0, 0], [0.013, 0, 0], 0.013, 0.013);
    bar(brass, [-0.065, 0, -0.01], [-0.065, 0, 0.052], 0.011, 0.011);
    const peg = batch("Key hook " + i);
    peg.position.set(3.371, 2.27 + ((i + 1.5) / 6 - 0.5) * 3.19, 1.903);
    armatures.push(peg);
  }
  const ammo = [],
    highlights = [];
  for (const { x, y, z } of NightShift.supply) {
    box(cherry, x, y, z + 0.039, 0.186, 0.138, 0.078);
    box(dark, x, y, z + 0.078, 0.169, 0.125, 0.004);
    for (let d of [-1, 1]) {
      box(rail, x + d * 0.088, y, z + 0.065, 0.01, 0.144, 0.054);
      box(rail, x, y + d * 0.067, z + 0.059, 0.182, 0.008, 0.042);
    }
    for (let j = 0; j < 7; j++)
      for (let k = 0; k < 2; k++) {
        const xx = x - 0.067 + j * 0.022,
          yy = y - 0.029 + k * 0.056;
        bar(
          brass,
          [xx, yy - 0.021, z + 0.09],
          [xx, yy + 0.012, z + 0.09],
          0.009,
          0.009,
          10,
        );
        bar(
          brass,
          [xx, yy - 0.023, z + 0.09],
          [xx, yy - 0.02, z + 0.09],
          0.01,
          0.01,
          10,
        );
        bar(
          rail,
          [xx, yy + 0.012, z + 0.09],
          [xx, yy + 0.024, z + 0.09],
          0.008,
          0.003,
          10,
        );
      }
    ammo.push(batch("Cartridges"));
    highlights.push(
      glow(x + 0.016, y - 0.031, z + 0.099, 0xffce76, 0.348, 0.23),
    );
  }
  const extras = borealGallery(ctx, {
    plate,
    sign,
    curtain,
    bed,
    cabinet,
    green,
    rail,
    linen,
    cream,
    enamel,
    velour: wine,
  });
  const printMap = texture();
  return {
    releaseAtlas(renderer) {
      if (renderer) renderer.initTexture(printMap);
      atlas.width = atlas.height = 0;
    },
    update(w, near, enclosed = false, showWest = near, showEast = near) {
      const h = w.hall;
      extras.update(w, near, showWest, showEast);
      for (let i = 0; i < rooms.length; i++) {
        const vis = i === 0 ? showWest : showEast;
        rooms[i].visible = vis;
        if (roomsCloth[i]) roomsCloth[i].visible = vis;
      }
      fixturesLobby.visible = near;
      fixturesWest.visible = showWest;
      fixturesEast.visible = showEast;
      if (fixturesEastCloth) fixturesEastCloth.visible = showEast;
      facade.visible = !enclosed;
      dome.visible = stem.visible = plinth.visible = near && w.player.y < 206;
      const strike = w.time - (h.chime ?? -100);
      const ring = near ? Math.exp(-strike * 3.48) : 0;
      if (showWest) {
        for (let i = 0; i < 2; i++) {
          const key = keystrokes[i],
            t = (w.reel?.id === "salon" ? w.reel.t : 0) - 0.194 - i * 0.82;
          key.visible = true;
          key.rotation.x =
            t < 0
              ? 0
              : 0.092 * min(t * 22, 1) * max(0, min(1, (0.397 - t) * 8));
        }
      } else {
        keystrokes[0].visible = keystrokes[1].visible = false;
      }
      if (near && dome.visible) {
        dome.rotation.y = 0.081 * sin(strike * 46) * ring;
        const lift =
          w.reel?.id === "hotel" && w.reel.t > 5.739 && w.reel.t < 5.946
            ? Math.sin((1.5708 * (w.reel.t - 5.739)) / 0.207) ** 2
            : 0;
        stem.position.z =
          bz -
          0.027 *
            Math.max(
              lift,
              Math.exp(-8.1 * strike) * (0.88 + 0.23 * sin(strike * 48)),
            );
      }
      for (let i = 0; i < 3; i++) {
        const t = h.guards[i].death,
          open = min(1, t * 0.88);
        const active = !!t;
        bolts[i].visible = w.player.y > 149 && w.player.y < 260;
        armatures[i].visible = near;
        if (bolts[i].visible) bolts[i].position.z = 0.89 * open;
        rings[i].visible = active && near;
        spec[i].visible = active;
        if (near) {
          armatures[i].rotation.x =
            i === 0
              ? 0.35 * sin(strike * 16.2) * ring
              : 0.043 * sin(w.time * 4.1 + i) * open;
          armatures[i].rotation.y =
            i === 0
              ? 0.571 * sin(h.age * 8.5) * Math.exp(-0.11 * h.age)
              : 0.027 * sin(w.time * 5.9 + i) * open;
        }
        const ammoVis = i === 0 ? near : i === 1 ? showWest : showEast;
        ammo[i].visible = ammoVis && NightShift.stocked(h, i);
        const glint = highlights[i];
        glint.visible =
          ammo[i].visible &&
          !w.reel &&
          !w.player.loft &&
          i ===
            NightShift.nearbySupply(
              h,
              w.player.x - QN.hallX,
              w.player.y - QN.hallY,
            );
        if (glint.visible)
          glint.material.opacity *= w.flashes
            ? 0.77
            : 0.729 + 0.6 * Math.pow(0.5 + 0.5 * sin(3.3 * w.time), 4);
      }
    },
    dispose() {
      atlas.width = atlas.height = 0;
      extras.dispose();
      printMap.dispose();
    },
  };
}
export { borealRooms };
