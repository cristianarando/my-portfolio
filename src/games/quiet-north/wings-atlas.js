import { releaseCanvases, uploadAndReleaseCanvas } from "./dispose.js";

export function createWingsAtlas(
  T,
  root,
  { rand, box, dark, brass, uniforms },
) {
  const { sin, cos, abs, PI } = Math;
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
        pen.font = '25px "Segoe Script", "Apple Chancery", Georgia, serif';
        pen.fillText("Cristian Arando", 220, 116 + i * 43, 213);
        pen.font = "italic 23px Georgia";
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
    // Clear the brass backing even at the reduced depth precision from the lake.
    const offset = id === 0 ? 0.056 : 0.044;
    sign(id, x + offset * sin(a), y - offset * cos(a), z, w, h, a);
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
       if(here.y<189.)amb+=.39;
       vec3 col=pow(rgb,vec3(1.96))*(.77+.37*grime)*(amb+f*5.1)*(1.-.45*move)+vec3(.001,.004,.006);
       col=mix(col,vec3(.013,.025,.054),smoothstep(16.,81.,length(cameraPosition-here))*(.43+fog*.5));
       gl_FragColor=vec4(col,1.);
      }`,
    });
    const surface = new T.Mesh(geo, ink);
    root.add(surface);
    return tex;
  }
  return {
    sign,
    plate,
    texture,
    releaseAtlas(renderer, printMap) {
      uploadAndReleaseCanvas(renderer, [[printMap, atlas]]);
    },
    dispose(printMap) {
      releaseCanvases(atlas);
      printMap?.dispose?.();
    },
  };
}
