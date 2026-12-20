import { QN } from "./world.js";
import { Chase } from "./chase.js";
import { passenger } from "./passenger.js";
import { createAvalancheGallery } from "./funicular-avalanche.js";
import {
  clamp as sat,
  lcg32,
  mix as lerp,
  ramp as range,
  smooth,
} from "./math.js";
import {
  disposeTree,
  releaseCanvases,
  uploadAndReleaseCanvas,
} from "./dispose.js";

// Ligne 13 • Z-up, metres. No asset fetches. Grey cast iron, stove enamel
// and warped rime share a small material atlas. Only rigid parts that actually
// move are separate draws. The hanging rig follows the same rail coordinates.
function BorealLine(T, scene, U) {
  const { PI, abs, sin, cos, sqrt, min, max, hypot, atan2 } = Math,
    TAU = 2 * PI;
  const V = (...v) => new T.Vector3(...v),
    R = (x = 0, y = 0, z = 0) =>
      new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "ZYX"));
  const root = new T.Group();
  root.name = "Ligne de secours • Vallon du Boréal";
  scene.add(root);
  function group(parent, name) {
    const object = new T.Group();
    object.name = name;
    parent.add(object);
    return object;
  }
  const boxG = new T.BoxGeometry(),
    orb = new T.SphereGeometry(1, 16, 11),
    glob = new T.SphereGeometry(1, 9, 7);
  const planes = new T.PlaneGeometry(1, 1),
    forms = new Map();
  function cast(ratio, segments) {
    const key = ratio * 1000 + segments;
    if (!forms.has(key))
      forms.set(key, new T.CylinderGeometry(ratio, 1, 1, segments));
    return forms.get(key);
  }
  // In-game enamel. Draw the lettering once, keep it sharp at grazing angles.
  const sheet = document.createElement("canvas");
  sheet.width = 1024;
  sheet.height = 1024;
  const ctx = sheet.getContext("2d");
  const sign = (slot, txt, line, c = "#bead7a", bg = "#131f23") => {
    ctx.save();
    ctx.translate(0, slot * 128);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 128);
    ctx.strokeStyle = c;
    ctx.lineWidth = 3;
    ctx.strokeRect(9, 9, 1006, 110);
    for (const x of [24, 1000])
      for (const y of [24, 104]) {
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, TAU);
        ctx.fillStyle = "#917855";
        ctx.fill();
        ctx.fillStyle = "#211f1c";
        ctx.fillRect(x - 4, y, 8, 2);
      }
    ctx.font = (line ? "bold 57px" : "bold 76px") + " Georgia";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = c;
    ctx.fillText(txt, 512, line ? 49 : 69, 915);
    if (line) {
      ctx.font = "bold 27px Georgia";
      ctx.fillText(line, 512, 96, 899);
    }
    ctx.restore();
  };
  sign(
    0,
    "T É L É P H O N E    •    13",
    "S E C O U R S     D E     N U I T",
    "#eed5a6",
    "#7b2b20",
  );
  sign(1, "H Ô T E L     B O R É A L", "", "#f6ddb1", "#1d383a");
  sign(2, "13     •     G A R E   H A U T E", "", "#ffddaf", "#641b12");
  sign(
    3,
    "A B R I    ←   G A U C H E",
    "R I S Q U E   D ’ A V A L A N C H E",
    "#f5d491",
    "#821c13",
  );
  sign(4, "D A N G E R    •    3 0 0   V", "", "#e5be85", "#652c16");
  sign(5, "P T T    •    1 9 3 6", "", "#e7dfc8", "#243338");
  sign(6, "1 3", "", "#f2e4bf", "#6c291e");
  sign(7, "A B R I     •     S H E L T E R", "", "#f5deb4", "#294842");
  const atlas = new T.CanvasTexture(sheet);
  atlas.anisotropy = 4;
  const uni = {
    filmTime: U.tm,
    snowMap: U.slate,
    fibre: U.bark,
    serial: { value: atlas },
    gleam: { value: new T.Vector3() },
    signal: { value: 0 },
    lamp: { value: 0.5 },
    spark: { value: 0 },
    whiteout: { value: 0 },
    shiver: { value: 0 },
    led: U.light04,
    beams: U.beams,
    directions: U.directions,
  };
  const vs = `
   attribute vec4 dye;
   varying vec4 paint;
   varying vec2 tc;
   varying vec3 coord,P,N;
   void main(){
     paint=dye;tc=uv;coord=position;
     vec4 w=vec4(position,1.);vec3 n=normal;
     #ifdef USE_INSTANCING
        w=instanceMatrix*w;n=normalize(mat3(instanceMatrix)*n);
     #endif
     w=modelMatrix*w;
     N=normalize(mat3(modelMatrix)*n);P=w.xyz;
     gl_Position=projectionMatrix*viewMatrix*w;
   }`;
  const surf = `
  uniform float filmTime,led,signal,lamp,spark,whiteout,shiver;
  uniform vec3 beams[2],directions[2],gleam;
  uniform sampler2D serial,snowMap,fibre;
  varying vec3 coord,P,N;
  varying vec2 tc;
  varying vec4 paint;
  float h(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}
  float f(vec2 p){vec2 s=floor(p),d=fract(p);d=d*d*(3.-2.*d);return mix(mix(h(s),h(s+vec2(1,0)),d.x),mix(h(s+vec2(0,1)),h(s+vec2(1)),d.x),d.y);}
  void main(){
    float tag=floor(paint.w+.5);
    vec3 n=normalize(N);
    vec3 V=normalize(cameraPosition-P);if(dot(V,n)<0.)n=-n;
    float rim=pow(1.-abs(dot(n,V)),3.);
    vec2 uv=coord.xy+vec2(.66,.33)*coord.z+coord.yz*vec2(.113,.817);
    float grain=f(uv*343.);
    float patina=.58*f(uv*5.)+.28*f(uv*31.)+.14*grain;
    float chip=smoothstep(.571,.744,patina+.061*(grain-.5));
    float up=smoothstep(.04,.98,n.z);
    vec3 albedo=paint.xyz;
    vec3 metal=vec3(.16);
    if(tag>=20.&&tag<=27.){
       float s=tag-20.;
       vec2 letter=vec2(tc.x,(tc.y*.988+.006+7.-s)*.125);
       vec3 ink=texture2D(serial,letter).rgb;
       albedo=mix(ink*ink*1.24,vec3(.049,.02,.012),chip*.87);
       metal=.08*ink;
    }else if(tag==1.||tag==2.||tag==7.){
       float rust=chip*.78+.118*(1.-up);
       albedo=mix(albedo,vec3(.174,.067,.019),rust);
       albedo*=.71+.43*patina+.12*grain;
       metal=(tag==2.?vec3(.89,.627,.332):vec3(.4,.53,.603))*(1.-rust);
       if(tag==7.)albedo=mix(albedo,vec3(.726,.788,.816),smoothstep(.604,.95,up+.286*(patina-.51)));
    }else if(tag==3.){
       albedo*=.35+texture2D(fibre,uv*vec2(3.,.5)).r*1.5;
       metal=vec3(.087);
    }else if(tag==4.){
       albedo*=.772+.261*patina+.215*grain;
       metal=vec3(.096);
    }else if(tag==5.){
       albedo*=.61+.32*grain+.13*f(coord.zy*423.);
       metal=vec3(.033);
    }else if(tag==11.){
       vec3 stone=texture2D(snowMap,uv*.42).rgb;
       float seam=.26*stone.r+.33*(patina-.5)+.17*f(uv*13.);
       albedo*=.144+.638*stone+.161*grain;
       float snowcap=smoothstep(.281,.64,n.z+.772*(seam-.263));
       albedo=mix(albedo,vec3(.586,.689,.796)*(.74+.223*grain+.201*stone.r),snowcap);
       albedo*=.664+.318*smoothstep(-.1,.53,n.z);
       metal=vec3(.03);
    }
    vec3 L=normalize(vec3(-.641,-.31,.832)),A=vec3(.084,.146,.246);
    float direct=max(0.,dot(n,L)),height=clamp(.537+.408*n.z,.19,1.);
    vec3 moon=A*(height*.429+.593*direct);
    vec3 q=P-beams[0];float d=max(.01,length(q));
    float beam=led*smoothstep(.921,.994,dot(q/d,directions[0]))*4.9/(.78+.21*d+.068*d*d);
    float spec=pow(max(0.,dot(n,normalize(L+V))),22.);
    float light=length(P-gleam);
    vec3 g=normalize(gleam-P);
    float glow=lamp*(.74+max(0.,dot(g,n)))/(1.+.57*light*light);
    vec3 warm=vec3(1.,.501,.201);
    vec3 blink=vec3(.88,.14,.027)*signal/(.87+2.3*dot(coord,coord));
    vec3 c=albedo*(moon+vec3(.74,.861,1.)*beam*(.232+.768*max(0.,dot(-q/d,n)))+glow*warm);
    c+=metal*(.259*spec+.036*rim)*(.45+up);
    c+=glow*warm*metal*(.11+pow(max(0.,dot(n,normalize(V+g))),18.));
    if(tag==5.)c+=(.007*rim+.016*glow)*vec3(.61,.813,.89);
    if(P.y>243.8&&P.y<246.2){
       vec3 warm=vec3(.51,.172,.048);
       c+=warm*albedo*(.46+.24*signal);
       c+=vec3(.026,.012,.006)*pow(abs(n.z),3.);
    }
    if(tag==19.){
       float folds=sin(32.*coord.z+4.1*sin(17.*coord.x)+.21*f(uv*97.));
       float weave=.56+.54*grain+.163*patina+.113*folds;
       c=weave*(albedo*(.32+moon+warm*glow)*.81+.037*spec+.008*rim);
       c+=vec3(.037,.054,.081)*rim*lamp;
    }
    if(tag==17.)c=vec3(.0016,.0021,.0028)+.0031*grain+.004*rim;
    if(tag==16.)c*=.119;
    if(tag==18.){
      float weave=.5+.25*sin(37.7*tc.x+tc.y*832.)+.25*cos(37.7*tc.x-tc.y*819.);
      c=(c+.002)*(.69+.377*weave)+.006*weave*rim;
    }
    if(P.y>=288.&&P.y<300.&&tag==15.&&P.z>22.){
       float rime=.12*grain+.47*f(coord.xz*6.)+.26*f(coord.xz*25.)+.15*f(coord.xz*vec2(62.,7.));
       float a=smoothstep(-3.145,-2.36,coord.z);
       float falloff=1.-smoothstep(.16,.71,abs(coord.x-1.317*floor(coord.x/1.317+.5)));
       c=(.045+lamp)*vec3(.048,.095,.146)*(.059+.963*a)*(.164+1.34*rime*rime)*(.64+.44*falloff);
       c+=vec3(.127,.085,.041)*lamp*pow(a,7.)*falloff*rime;
    }
    if(tag==29.){
       float work=.64+.24*grain+.48*patina;
       c=(vec3(.006,.005,.004)+.009*rim)*work;
       c+=vec3(.058,.036,.023)*lamp*max(0.,n.z)*work;
       c+=vec3(.025,.039,.046)*spec;
    }
    if(tag==6.)c+=paint.xyz*(.065+signal*1.68);
    if(tag==8.)c+=paint.xyz*(.046+lamp*1.51);
    if(tag==10.)c+=paint.xyz*(.048+spark*2.4);
    if(tag==12.)c=vec3(.005,.006,.008)+vec3(.054,.068,.071)*pow(rim,.51)+warm*glow*(.019+.04*spec);
    if(tag==13.||tag==20.||tag==26.)c+=albedo*vec3(.47,.32,.136)*(.41+signal*.34);
    if(tag==21.||tag==22.)c+=albedo*vec3(.68,.527,.276)*lamp;
    if(tag==23.||tag==27.)c+=albedo*vec3(.54,.38,.151)*max(.21,signal);
    if(tag==15.&&(P.y<275.||P.y>310.))c+=albedo*(vec3(.25,.43,.52)+warm*.643*lamp);
    if(tag==14.||tag==28.){
       float pore=f(coord.xz*519.);
       vec2 fibreUV=coord.xz*vec2(167.,182.)+vec2(coord.y*58.,12.*coord.x);
       float weave=.6+.21*sin(6.283*fibreUV.x)+.147*sin(6.283*fibreUV.y);
       float frost=patina*.53+pore*.31+grain*.16;
       float blush=smoothstep(.416,.671,frost+.22*f(coord.xz*vec2(63.,14.))-.115);
       vec3 skin=mix(albedo,albedo*vec3(.5,.23,.22),blush*.73);
       float bounce=.069+.026*rim+.116*max(0.,dot(n,normalize(vec3(-.9,-.45,.4))));
       float leak=lamp*(.18+.432*max(0.,dot(n,normalize(vec3(.452,-.482,.96)))));
       vec3 key=vec3(.44,.719,1.)*bounce+vec3(1.,.648,.402)*leak;
       float ao=tag==14.?1.-.985*smoothstep(.037,.854,tc.x):.82;
       float thread=tag==14.?(.57+.42*weave+.156*tc.y):.79+.192*pore;
       c=skin*ao*key*thread*(.463+.78*frost);
       c+=ao*(.038*spec+.019*rim)*vec3(.938,.973,1.)*(.35+.8*lamp);
    }
    float fog=smoothstep(9.,54.,distance(P,cameraPosition))*.95;
    if(P.y>272.&&P.y<302.)c*=.339+.661*float(tag==14.||tag==28.)+.499*float(tag==19.);
    c=mix(c,vec3(.019,.038,.061),fog);
    gl_FragColor=vec4(max(c,vec3(.0008,.0011,.0016)),1.);
  }`;
  const solid = new T.ShaderMaterial({
    uniforms: uni,
    vertexShader: vs,
    fragmentShader: surf,
    side: T.DoubleSide,
  });
  const misted = new T.ShaderMaterial({
    uniforms: uni,
    vertexShader: vs,
    depthWrite: false,
    transparent: true,
    side: T.DoubleSide,
    fragmentShader: `
    uniform float filmTime,lamp;
    uniform sampler2D snowMap;
    varying vec3 coord,P,N;
    varying vec2 tc;
    varying vec4 paint;
    void main(){
      vec3 V=normalize(cameraPosition-P);
      vec3 n=normalize(N);float rim=pow(1.-abs(dot(n,V)),2.);
      vec2 edge=min(tc,1.-tc);
      float g=fract(sin(dot(floor(tc*659.),vec2(122.,35.7)))*343.31);
      float side=floor(coord.x/1.317+.5);
      vec2 glass=vec2(coord.x,coord.z)+vec2(side*.383,0.);
      float grain=texture2D(snowMap,glass*2.36).r;
      float grit=texture2D(snowMap,glass*vec2(8.22,2.48)).r;
      float drip=texture2D(snowMap,glass*vec2(3.91,.477)).r;
      float frost=1.-smoothstep(.01,.146,min(edge.x,edge.y)+.135*(grain-.53)+.038*(g-.34));
      float wipe=1.-smoothstep(.222,.47,length((tc-.5)*vec2(.91,1.))+.19*(grit-.57));
      float cloud=clamp(.021+.46*frost+.145*grain+.079*g-.134*wipe+.184*drip+.122*grit,0.,1.);
      vec3 shimmer=vec3(.145,.214,.284)*(.29+.47*grain+.22*g);
      vec3 reflected=reflect(-V,n);
      float glint=.5+.5*sin(12.*reflected.x+4.*sin(6.*reflected.z));
      vec3 shade=shimmer*vec3(.207,.319,.448)+vec3(.003,.041,.036)*glint+.019*lamp;
      cloud=clamp(cloud+.14*abs(side),.015,.93);
      shade+=vec3(.048,.089,.114)*frost*(grain+.4*g);
      gl_FragColor=vec4(shade*vec3(.491,.562,.594),clamp(.018+.26*rim+.516*cloud,.018,.89));
    }`,
  });
  misted.forceSinglePass = true;
  // Primitive batching avoids one draw call per slat, cable, rivet or key.
  const xform = new T.Matrix4(),
    unit = new T.Vector3(0, 1, 0),
    normal = new T.Matrix3(),
    a = V(),
    b = V();
  let pos = [],
    norm = [],
    tex = [],
    tint = [],
    index = [];
  function add(g, d, xyz, scale, rot) {
    const offset = pos.length / 3,
      p = g.attributes.position,
      n = g.attributes.normal,
      uv = g.attributes.uv;
    xform.compose(V(...xyz), rot || R(), V(...scale));
    normal.getNormalMatrix(xform);
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i).applyMatrix4(xform);
      b.fromBufferAttribute(n, i).applyNormalMatrix(normal);
      pos.push(a.x, a.y, a.z);
      norm.push(b.x, b.y, b.z);
      tex.push(uv.getX(i), uv.getY(i));
      tint.push(...d);
    }
    if (g.index) {
      for (const i of g.index.array) index.push(i + offset);
    } else for (let i = 0; i < p.count; i++) index.push(i + offset);
  }
  function geom() {
    const g = new T.BufferGeometry();
    for (const [name, data, count] of [
      ["position", pos, 3],
      ["normal", norm, 3],
      ["uv", tex, 2],
      ["dye", tint, 4],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(data, count));
    g.setIndex(index);
    pos = [];
    norm = [];
    tex = [];
    tint = [];
    index = [];
    return g;
  }
  function pack(parent, name, mat = solid) {
    const m = new T.Mesh(geom(), mat);
    m.name = name;
    parent.add(m);
    return m;
  }
  const box = (d, x, y, z, w, l, h, rot) =>
    add(boxG, d, [x, y, z], [w, l, h], rot);
  const oval = (d, x, y, z, w, l, h, rot, sub = false) =>
    add(sub ? glob : orb, d, [x, y, z], [w, l, h], rot);
  const label = (i, x, y, z, w, l, yaw = 0) =>
    add(planes, [1, 1, 1, i + 20], [x, y, z], [w, l, 1], R(PI / 2, 0, yaw));
  function bar(d, p, q, r, s = r, steps = 10) {
    const dir = V(...q).sub(V(...p)),
      length = dir.length();
    if (length < 0.0001) return;
    const mid = V(...p).lerp(V(...q), 0.5);
    add(
      cast(s / r, steps),
      d,
      mid.toArray(),
      [r, length, r],
      new T.Quaternion().setFromUnitVectors(unit, dir.normalize()),
    );
  }
  function chain(d, start, end, n, r, sag = 0) {
    let prev = start;
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        next = start.map((v, k) => lerp(v, end[k], t));
      next[2] -= 4 * t * (1 - t) * sag;
      bar(d, prev, next, r, r, 6);
      prev = next;
    }
  }
  const rust = [0.174, 0.064, 0.036, 1],
    black = [0.018, 0.024, 0.026, 1],
    iron = [0.121, 0.147, 0.162, 1],
    base = [0.035, 0.069, 0.076, 1];
  const brass = [0.47, 0.264, 0.081, 2],
    wood = [0.177, 0.103, 0.073, 3],
    snow = [0.758, 0.827, 0.899, 4];
  const enamel = [0.396, 0.038, 0.019, 7],
    trim = [0.768, 0.65, 0.443, 7],
    wine = [0.196, 0.018, 0.028, 1];
  const rubber = [0.014, 0.017, 0.02, 0],
    velvet = [0.019, 0.023, 0.022, 5],
    bone = [0.721, 0.619, 0.45, 1];
  const alert = [1.11, 0.088, 0.012, 6],
    globe = [1.61, 0.693, 0.186, 8],
    ice = [0.429, 0.636, 0.763, 15];
  const rope = [0.173, 0.142, 0.107, 3];
  function halo(x, y, z, parent, c, size) {
    const m = new T.Sprite(
      new T.SpriteMaterial({
        map: orbMap,
        color: c,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    m.position.set(x, y, z);
    m.scale.setScalar(size);
    m.renderOrder = 6;
    parent.add(m);
    return m;
  }
  const fogMap = document.createElement("canvas");
  fogMap.width = fogMap.height = 128;
  const pen = fogMap.getContext("2d"),
    grad = pen.createRadialGradient(64, 64, 1, 64, 64, 64);
  grad.addColorStop(0, "#ffffffff");
  grad.addColorStop(0.1, "#ffffffa3");
  grad.addColorStop(0.25, "#ffffff49");
  grad.addColorStop(0.5, "#ffffff1b");
  grad.addColorStop(1, "#ffffff00");
  pen.fillStyle = grad;
  pen.fillRect(0, 0, 128, 128);
  const orbMap = new T.CanvasTexture(fogMap);

  const post = QN.telephone(),
    phone = group(root, "Téléphone des pistes • ligne treize");
  phone.position.set(post.x, post.y, post.z);
  // Varnished timber, frost hood, moulded ceramic bells and a severed lead.
  box(wood, 0, 0, 1.04, 0.231, 0.234, 2.76);
  box(rust, 0, 0, 2.386, 0.265, 0.257, 0.167);
  oval(snow, -0.019, 0.023, 2.467, 0.243, 0.196, 0.087);
  box(black, 0.122, 0, 1.293, 0.164, 0.746, 1.417);
  box(enamel, 0.202, 0, 1.327, 0.226, 0.692, 1.221);
  box(wine, 0.317, 0, 1.269, 0.034, 0.564, 0.871);
  box(base, 0.329, 0, 1.238, 0.028, 0.536, 0.828);
  for (const s of [-1, 1]) {
    box(enamel, 0.293, 0.345 * s, 1.352, 0.382, 0.036, 1.272);
    box(iron, 0.477, 0.345 * s, 1.359, 0.014, 0.043, 1.283);
    box(iron, 0.124, 0, 1.33 + s * 0.812, 0.069, 0.27, 0.081);
    bar(
      brass,
      [0.173, 0, 1.33 + s * 0.812],
      [0.179, 0, 1.33 + s * 0.812],
      0.019,
    );
    for (const r of [-1, 1])
      for (const z of [1.33 + s * 0.387, 1.33 + s * 0.556]) {
        bar(iron, [0.31, 0.25 * r, z], [0.367, 0.25 * r, z], 0.013, 0.013, 9);
        box(rubber, 0.3675, 0.25 * r, z, 0.002, 0.003, 0.019);
      }
    bar(
      iron,
      [0.327, 0.086 * s, 1.284],
      [0.404, 0.086 * s, 1.343],
      0.022,
      0.018,
    );
    bar(
      brass,
      [0.41, 0.086 * s, 1.326],
      [0.45, 0.086 * s, 1.346],
      0.019,
      0.019,
    );
    oval(brass, 0.367, 0.079 * s, 1.551, 0.048, 0.066, 0.066);
    oval(black, 0.411, 0.079 * s, 1.551, 0.014, 0.016, 0.016);
  }
  label(0, 0.325, 0, 1.797, 0.622, 0.157, PI / 2);
  label(5, 0.371, 0, 0.882, 0.313, 0.053, PI / 2);
  box(iron, 0.211, 0, 2.027, 0.721, 0.87, 0.06, R(0, 0.089));
  oval(snow, 0.211, 0, 2.084, 0.469, 0.56, 0.105, R(0, 0.079));
  bar(black, [0.408, -0.757, 1.957], [0.408, 0.713, 1.957], 0.021, 0.021);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      bar(
        bone,
        [0.408, 0.625 * s, 1.967 + j * 0.049],
        [0.408, 0.625 * s, 1.992 + j * 0.049],
        0.062,
        0.041,
        14,
      );
    chain(
      black,
      [0.408, 0.625 * s, 2.113],
      [-0.643, 0.597 * s, 2.615],
      8,
      0.009,
      0.212,
    );
  }
  for (let j = 0; j < 4; j++) {
    const x = 0.345 + j * 0.016;
    bar(
      [black, brass, iron, black][j],
      [x, 0, 1.089],
      [x + 0.022, 0, 1.089],
      0.135 - j * 0.015,
      0.135 - j * 0.015,
      34,
    );
  }
  for (let i = 0; i < 10; i++) {
    const a = 0.51 + (i * TAU) / 12,
      s = 0.079 * sin(a),
      q = 0.079 * cos(a);
    bar(iron, [0.411, s, 1.09 + q], [0.427, s, 1.09 + q], 0.021, 0.021, 17);
    bar(rubber, [0.427, s, 1.09 + q], [0.428, s, 1.09 + q], 0.014, 0.014, 14);
  }
  bar(bone, [0.418, 0, 1.09], [0.426, 0, 1.09], 0.046, 0.046, 23);
  label(6, 0.429, 0, 1.09, 0.074, 0.05, PI / 2);
  bar(black, [0.35, 0, 1.644], [0.388, 0, 1.644], 0.038, 0.032);
  oval(alert, 0.393, 0, 1.644, 0.031, 0.026, 0.026);
  const pilot = halo(0.428, 0, 1.644, phone, 0xff6125, 0.661);
  const cable = (i) => {
    const u = i / 19;
    return [
      0.235 + 0.133 * sin(u * PI * 0.45),
      0.129 + 0.051 * sin(u * PI * 0.816),
      0.826 - 0.194 * u,
    ];
  };
  for (let i = 0; i < 19; i++)
    bar(rubber, cable(i), cable(i + 1), 0.0173, 0.0173, 12);
  const [cx, cy, cz] = cable(19);
  for (let n = 0; n < 10; n++) {
    const f0 = (n + 6) / 16,
      f1 = (n + 6.61) / 16;
    bar(
      n % 3 === 1 ? velvet : black,
      cable(f0 * 19),
      cable(f1 * 19),
      0.0196,
      0.0195,
      14,
    );
  }
  for (const q of [-1, 1]) {
    // Cloth cores show bright copper where the line was torn out.
    const at = (u) => [
      cx + 0.023 * u + 0.003 * sin(u * 3),
      cy + (0.006 + 0.02 * u) * q,
      cz - 0.043 * u,
    ];
    for (let n = 0; n < 8; n++)
      bar(
        q === -1 ? [0.433, 0.014, 0.012, 1] : bone,
        at(n / 8),
        at((n + 1) / 8),
        0.0072,
        0.0065,
        12,
      );
    for (let j = -3; j < 4; j++) {
      const u = [cx + 0.023, cy + 0.026 * q + j * 0.00083, cz - 0.043];
      const strand = (f) => [
        u[0] +
          (0.011 + 0.004 * q - 0.0027 * j) * f +
          0.0041 * sin(4.58 * f + j * 0.4) * f,
        u[1] + (0.013 * q + 0.0044 * j) * f - 0.004 * sin(4.7 * f) * f,
        u[2] - (0.023 - 0.0023 * j) * f,
      ];
      for (let n = 0; n < 5; n++)
        bar(
          [0.741, 0.216, 0.042, 2],
          strand(n / 5),
          strand((n + 1) / 5),
          0.00092,
          0.00083,
          6,
        );
    }
  }
  bar(brass, [0.321, -0.244, 1.059], [0.402, -0.244, 1.059], 0.029, 0.021);
  pack(phone, "Weather box • no exchange");
  const handset = group(phone, "Combiné");
  bar(rubber, [0, -0.149, 0], [0, 0.149, 0], 0.0275, 0.0275, 17);
  for (const s of [-1, 1]) {
    const p = (y) => [0.047 * y, s * (0.129 + 0.046 * y), -0.056 * y];
    bar(rubber, p(0), p(1), 0.032, 0.044, 17);
    for (let j = 0; j < 4; j++)
      bar(
        j === 1 ? iron : rubber,
        [0.039 + j * 0.015, s * 0.169, -0.052],
        [0.054 + j * 0.015, s * 0.169, -0.052],
        0.044 + 0.005 * j,
        0.049 + 0.005 * j,
        19,
      );
    for (let j = 0; j < 15; j++)
      bar(
        iron,
        [
          0.097,
          0.169 * s + 0.042 * cos((j * TAU) / 15),
          -0.052 + 0.042 * sin((j * TAU) / 15),
        ],
        [
          0.102,
          0.169 * s + 0.042 * cos((j * TAU) / 15),
          -0.052 + 0.042 * sin((j * TAU) / 15),
        ],
        0.005,
      );
    bar(brass, [0, s * 0.122, 0], [0, s * 0.129, 0], 0.03);
  }
  pack(handset, "Ebonite and ferrules");
  // Braided receiver lead. Keep the centreline continuous across the
  // lifted and hanging poses. The cut trunk wire below it is independent.
  const coilCount = 82,
    coilPoints = new Float32Array((coilCount + 1) * 9 * 3);
  const coilNormals = coilPoints.slice(),
    coilUV = new Float32Array((coilCount + 1) * 9 * 2);
  const coil = new T.BufferGeometry(),
    coilIndices = [];
  for (let i = 0; i < coilCount; i++)
    for (let j = 0; j < 8; j++) {
      const a = i * 9 + j,
        b = a + 1;
      coilIndices.push(a, b, a + 9, b, b + 9, a + 9);
    }
  for (let i = 0; i <= coilCount; i++)
    for (let j = 0; j < 9; j++) {
      coilUV[(i * 9 + j) * 2] = j / 8;
      coilUV[(i * 9 + j) * 2 + 1] = i / coilCount;
    }
  coil.setAttribute(
    "position",
    new T.BufferAttribute(coilPoints, 3).setUsage(T.DynamicDrawUsage),
  );
  coil.setIndex(coilIndices);
  coil.setAttribute(
    "normal",
    new T.BufferAttribute(coilNormals, 3).setUsage(T.DynamicDrawUsage),
  );
  coil.setAttribute("uv", new T.BufferAttribute(coilUV, 2));
  const lead = new T.BufferAttribute(
    new Float32Array((coilPoints.length / 3) * 4),
    4,
  );
  for (let i = 0; i < lead.count; i++) lead.setXYZW(i, 0.028, 0.022, 0.018, 18);
  coil.setAttribute("dye", lead);
  const line = new T.Mesh(coil, solid);
  line.frustumCulled = false;
  phone.add(line);
  const cordStart = V(0.385, -0.246, 1.045),
    cordEnd = V(),
    cordSo = V(0, 0, 1),
    cordMid = V(),
    cordTan = V(),
    cordRight = V(),
    cordUp = V();
  function cord(receiver, t) {
    cordEnd
      .set(0.018, -0.182, -0.055)
      .applyQuaternion(receiver.quaternion)
      .add(receiver.position);
    const sag = max(0.203, 0.477 - 0.226 * cordEnd.distanceTo(cordStart));
    for (let i = 0; i <= coilCount; i++) {
      const a = i / coilCount,
        k = sin(PI * a);
      cordMid.copy(cordStart).lerp(cordEnd, a);
      const offset = 0.119 + 0.016 * sin(t * 4.19 + 1.2 * a);
      cordMid.x += k * offset;
      cordMid.y -= k * 0.173;
      cordMid.z -= k * sag;
      cordTan.copy(cordEnd).sub(cordStart);
      const slope = PI * cos(PI * a);
      cordTan.x += slope * offset + 0.0192 * k * cos(t * 4.19 + 1.2 * a);
      cordTan.y -= slope * 0.173;
      cordTan.z -= slope * sag;
      cordTan.normalize();
      if (!i) cordRight.crossVectors(cordSo, cordTan);
      cordRight.addScaledVector(cordTan, -cordRight.dot(cordTan)).normalize();
      cordUp.crossVectors(cordTan, cordRight);
      for (let j = 0; j <= 8; j++) {
        const th = (j * TAU) / 8;
        b.copy(cordRight)
          .multiplyScalar(cos(th))
          .addScaledVector(cordUp, sin(th));
        b.toArray(coilNormals, 27 * i + j * 3);
        b.multiplyScalar(0.0057 + 0.003 * (1 - smooth(k * 17)))
          .add(cordMid)
          .toArray(coilPoints, 27 * i + j * 3);
      }
    }
    coil.attributes.position.needsUpdate =
      coil.attributes.normal.needsUpdate = true;
  }
  // Cross the grain of the slope. Three drooping lines, a carriage and two
  // numbered trestles. The span has its own clearing in the live tree pass.
  const skyway = group(root, "Pylônes • câble porteur et câble tracteur");
  const track = (u, v, z) => {
    const p = QN.rail(u);
    p[0] -= 0.208 * v;
    p[1] += 0.978 * v;
    p[2] += z;
    return p;
  };
  for (let j = 0; j < 3; j++) {
    const v = (j - 1) * 0.277,
      z = j === 1 ? 0.34 : 0.115;
    for (let k = -69; k < 29; k++)
      bar(
        black,
        track(k, v, z),
        track(k + 1, v, z),
        j === 1 ? 0.018 : 0.029,
        j === 1 ? 0.018 : 0.029,
        7,
      );
  }
  for (const i of [-1, 1]) {
    const u = i * 16,
      [x, y, z] = QN.rail(u),
      baseZ = QN.ground(x, y) - 0.66;
    const t = (v, k) => [x - 0.208 * v, y + 0.978 * v, lerp(baseZ, z, k)];
    for (const j of [-1, 1]) {
      // The loaded car passes beneath a cantilever. No braces cross the window.
      const post = (s, k) => t(2.53 + s * (0.67 - 0.38 * k), k);
      bar(rust, post(j, 0), post(j, 1), 0.177, 0.092, 6);
      for (let k = 0; k < 6; k++)
        bar(iron, post(j, k / 6), post(-j, (k + 1) / 6), 0.071, 0.048, 6);
      bar(iron, t(2.49, 0.802), t(1.183, 0.983), 0.084, 0.071, 8);
      for (let m = -1; m < 2; m++)
        bar(
          black,
          track(u + m * 0.354, 0.711 * j, -0.019),
          track(u + m * 0.354, 0.1 * j, -0.019),
          0.161,
          0.161,
          16,
        );
    }
    box(
      rust,
      x - 0.225,
      y + 1.058,
      z - 0.144,
      0.64,
      4.16,
      0.196,
      R(0, 0, QN.railYaw),
    );
    box(
      snow,
      x - 0.225,
      y + 1.058,
      z - 0.046,
      0.69,
      4.17,
      0.09,
      R(0, 0, QN.railYaw),
    );
    bar(iron, t(2.52, 0.96), track(u, 2.52, 0.89), 0.051);
    oval(rust, ...track(u, 2.52, 0.891), 0.099, 0.099, 0.132);
    for (const s of [1, -1])
      chain(
        black,
        track(u, 2.491 + 0.199 * s, 0.12),
        track(i * 30, 2.791 + 0.84 * s, -0.56),
        13,
        0.022,
        0.82,
      );
  }
  pack(skyway, "Haul ropes and greasy sheaves");
  const truck = group(skyway, "Truck"),
    car = group(skyway, "Cabine 13 • 1936");
  for (const q of [-1, 1]) {
    for (let i = -1; i < 2; i++) {
      const x = i * 0.401;
      bar(iron, [x, 0.197 * q, 0.312], [x, 0.346 * q, 0.312], 0.168, 0.168, 18);
      bar(
        black,
        [x, 0.349 * q, 0.312],
        [x, 0.373 * q, 0.312],
        0.092,
        0.092,
        14,
      );
    }
    box(iron, 0, 0.394 * q, 0.237, 1.347, 0.069, 0.133);
  }
  box(black, 0, 0, 0.071, 0.266, 0.72, 0.194);
  pack(truck, "Bogie");
  for (const s of [-1, 1]) {
    bar(iron, [0.051 * s, 0, 0.089], [1.021 * s, 0, -1.456], 0.071, 0.082, 8);
    bar(rust, [0.014, s * 0.14, 0], [0, s * 0.741, -1.49], 0.071, 0.065, 8);
  }
  box(black, 0, 0, -1.405, 2.473, 0.572, 0.194);
  bar(iron, [0, -0.39, -0.021], [0, 0.39, -0.021], 0.107, 0.107, 14);
  for (const [mat, z, w, d, h] of [
    [black, -4.168, 4.07, 2.09, 0.251],
    [base, -4.286, 3.86, 1.896, 0.147],
    [trim, -1.64, 4.16, 2.126, 0.205],
    [black, -1.532, 4.26, 2.207, 0.064],
    [snow, -1.489, 4.252, 2.209, 0.086],
  ]) {
    box(mat, 0, 0, z, w, d, h);
  }
  for (let i = -6; i <= 6; i++) {
    box(i % 2 ? iron : black, i * 0.303, 0, -4.391, 0.085, 1.921, 0.091);
    if (i % 2 === 0)
      oval(snow, i * 0.29, -1.048, -1.464, 0.398, 0.103, 0.064, null, true);
  }
  const litWindows = [];
  for (const s of [-1, 1]) {
    const y = s * 0.982;
    box(enamel, 0, y, -3.658, 4.094, 0.096, 0.94);
    box(base, 0, y, -1.858, 4.084, 0.08, 0.319);
    for (const [h, material] of [
      [-2.004, iron],
      [-3.134, trim],
      [-4.06, iron],
      [-3.952, brass],
      [-3.918, brass],
    ]) {
      box(material, 0, s * 1.04, h, 4.12, 0.071, 0.042);
    }
    for (let i = -9; i <= 9; i++) {
      for (const z of [-3.244, -4.014])
        bar(
          brass,
          [i * 0.214, s * 1.025, z],
          [i * 0.214, s * 1.051, z],
          0.014,
          0.016,
          7,
        );
    }
    for (let i = -1; i < 2; i++) {
      const x = i * 1.317;
      if (s > 0) {
        box(black, x, y, -2.571, 1.32, 0.174, 1.25);
        box(ice, x, y - 0.108, -2.57, 1.26, 0.031, 1.119);
      }
      for (const q of [-1, 1]) {
        box(trim, x + 0.642 * q, y, -2.576, 0.058, 0.127, 1.162);
        box(base, x + 0.594 * q, y, -2.56, 0.042, 0.138, 1.157);
        box(base, x, y, -2.562 + 0.542 * q, 1.232, 0.148, 0.046);
      }
      if (s < 0) litWindows.push([x, y, -2.56]);
      for (let j = 0; j < 8; j++) {
        const len = 0.049 + 0.078 * sin(j * 5.161 + x) ** 2;
        bar(
          snow,
          [x - 0.546 + 0.148 * j, s * 1.073, -1.717],
          [x - 0.55 + 0.148 * j, s * 1.074, -1.768 - len],
          0.021,
          0.003,
          6,
        );
      }
    }
    for (const i of [-1, 1]) {
      box(trim, 1.987 * i, y, -2.832, 0.143, 0.251, 2.47);
      box(iron, 1.99 * i, 0.01, -2.801, 0.078, 1.917, 2.593);
      box(enamel, 2.04 * i, 0.019, -3.562, 0.039, 1.691, 0.74);
      box(ice, 2.04 * i, 0.014, -2.537, 0.031, 1.677, 1.077);
      for (const off of [-0.54, 0, 0.54])
        box(black, 2.071 * i, off, -2.507, 0.059, 0.046, 1.171);
      box(black, i * 1.556, y, -3.601, 0.391, 0.186, 0.626);
      box(wine, i * 1.556, 1.086 * s, -3.601, 0.329, 0.034, 0.587);
      label(6, i * 1.556, s * 1.115, -3.599, 0.243, 0.227, s > 0 ? PI : 0);
      bar(
        black,
        [1.844 * i, 1.022 * s, -1.814],
        [1.844 * i, 1.124 * s, -1.814],
        0.136,
        0.136,
        17,
      );
      oval(globe, 1.844 * i, 1.134 * s, -1.814, 0.089, 0.051, 0.089);
    }
    label(1, 0, s * 1.046, -3.577, 2.416, 0.394, s > 0 ? PI : 0);
    label(2, 0, s * 1.046, -1.854, 1.936, 0.207, s > 0 ? PI : 0);
    bar(
      black,
      [1.454 * s, -0.026, -4.443],
      [1.454 * s, -0.026, -4.343],
      0.116,
      0.14,
      16,
    );
    oval(globe, 1.454 * s, -0.023, -4.44, 0.112, 0.112, 0.063);
  }
  for (const n of [-1, 0, 1]) {
    const x = n * 1.317;
    for (const s of [-1, 1]) {
      const u = x + 0.479 * s;
      bar(rubber, [u, 0.701, -3.309], [u, 0.701, -1.888], 0.012, 0.012, 8);
      box(rubber, u, 0.788, -2.411, 0.029, 0.11, 0.066);
    }
    bar(
      velvet,
      [x - 0.641, 0.641, -2.091],
      [x + 0.641, 0.641, -2.091],
      0.023,
      0.023,
      8,
    );
    box(velvet, x, 0.484, -1.916, 1.149, 0.161, 0.104);
    box([0.747, 0.494, 0.236, 8], x, 0.411, -1.938, 0.875, 0.043, 0.031);
    for (const s of [-1, 1])
      box(rubber, x + 0.429 * s, 0.4, -1.933, 0.029, 0.1, 0.058);
  }
  box(rubber, 0, 0.47, -1.86, 3.519, 0.19, 0.063);
  const lampHalo = [-1, 1].map((s) =>
    halo(1.846 * s, -1.162, -1.818, car, 0xffa25d, 1.46),
  );
  pack(car, "Enamel and riveted carriage");
  for (const win of litWindows)
    add(planes, [1, 1, 1, 9], win, [1.159, 1.031, 1], R(PI / 2));
  pack(car, "Rime between double panes", misted);

  let beast;
  const stop = group(skyway, "Signal scatter");
  const haloBrake = halo(0, 0, 0, stop, 0xffb448, 1.74);

  let cordStatic = false,
    disposed = false;
  const { shed, powderMat, burst, avalanche } = createAvalancheGallery(
    T,
    root,
    {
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
    },
  );
  for (const g of [boxG, orb, glob, planes, ...forms.values()]) g.dispose();
  forms.clear();
  return {
    update(w, camera, frustum = null) {
      if (disposed) return;
      const y = w.player.y,
        state = w.line;
      root.visible = !!state && y > 208 && y < 386 && !w.ending;
      if (!root.visible) return;
      const t = state.car,
        age = w.time,
        phoneCall = w.reel?.id === "phone",
        s = state.slide;
      phone.visible = y > 214.5 && y < 268.5;
      skyway.visible = y > 248 && y < 340;
      shed.visible = y > 302 && y < 383.5;
      uni.signal.value =
        phone.visible && !state.answered
          ? 0.364 + 0.574 * Math.pow(0.5 + 0.5 * cos(state.ringing * 6.44), 3)
          : s >= 0 && s < 11.46
            ? 0.59 + 0.36 * sin(age * 5.69)
            : 0.14;
      const dim = w.flashes;
      if (dim) uni.signal.value = 0.29;
      if (phone.visible) {
        const r = state.receiver;
        if (r || phoneCall) {
          cordStatic = false;
          if (r) {
            handset.position.set(r.x - post.x, r.y - post.y, r.z - post.z);
            handset.rotation.set(r.tilt, r.spin, 0, "ZYX");
          } else {
            handset.position.set(0.416, 0, 1.377);
            handset.rotation.set(0, 0, 0);
          }
          cord(handset, phoneCall ? w.reel.t : 6);
        } else if (!cordStatic) {
          handset.position.set(0.416, 0, 1.377);
          handset.rotation.set(0, 0, 0);
          cord(handset, 6);
          cordStatic = true;
        }
        pilot.material.opacity = uni.signal.value * 0.81;
      }
      const a = QN.tramPose(t);
      const inView = t >= 0 && a.u > -61;
      car.visible = truck.visible = stop.visible = inView;
      uni.gleam.value.fromArray(a.at(0, -1.026, -1.904));
      if (skyway.visible && inView) {
        const strike = (base) =>
          Math.exp(-11 * max(0, t - base)) * (t >= base ? 1 : 0);
        const emergency = range(t, 3.594, 3.946) * (1 - range(t, 4.279, 4.684));
        const jolt = strike(4.121) + strike(4.941);
        const out = range(t, 4.822, 4.991);
        const start =
          (0.173 + 0.1 * range(t, 0.991, 1.719)) *
          (1 - 0.894 * range(t, 2.483, 2.943));
        const drop = range(t, 4.401, 4.64) * (1 - range(t, 4.731, 4.865));
        uni.lamp.value =
          (start + (dim ? 0.237 : 0.478) * emergency + 0.283 * drop) *
          (1 - (dim ? 0.53 : 0.986) * out) *
          (dim ? 1 : 1 - 0.621 * jolt);
        uni.spark.value = 0.001 + emergency * 0.031 + (dim ? 0 : jolt * 0.093);
        for (const m of lampHalo) m.material.opacity = uni.lamp.value;
        stop.position.set(a.x, a.y, a.z + 0.16);
        haloBrake.material.opacity = (dim ? 0 : 0.574) * strike(2.128);
        truck.position.set(a.x, a.y, a.z);
        truck.rotation.set(0, a.tilt, a.yaw, "ZYX");
        car.position.copy(truck.position);
        car.rotation.set(a.roll, a.angle, a.yaw, "ZYX");
      }
      // The outgoing slab crosses the trail from east to west, just like the
      // two playable waves, but its time belongs to the last camera cut.
      const runout = w.reel?.id === "runout";
      if (!beast && !state.swept && y > 269) beast = passenger(T, root, U, QN);
      if (beast && state.swept) {
        beast.dispose();
        beast = null;
      }
      beast?.update(w, frustum);
      burst(w.reel, camera);
      if (shed.visible)
        avalanche(
          runout ? QN.slopeWaves[1] + w.reel.t - Chase.impact + 0.186 : s,
          camera,
        );
    },
    releaseAtlases(renderer) {
      uploadAndReleaseCanvas(renderer, [
        [atlas, sheet],
        [orbMap, fogMap],
      ]);
    },
    release,
    dispose: release,
  };
  function release() {
    if (disposed) return;
    disposed = true;
    releaseCanvases(sheet, fogMap);
    beast?.dispose();
    beast = null;
    disposeTree(root, {
      scene,
      extraMaterials: [solid, misted, powderMat],
      extraTextures: [atlas, orbMap],
    });
  }
}

export { BorealLine };
