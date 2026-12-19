import { QN } from "./world.js";

// Ligne 13 • Z-up, metres. No asset fetches. Grey cast iron, stove enamel
// and warped rime share a small material atlas. Only rigid parts that actually
// move are separate draws. The car and its passengers share a suspension.
function BorealLine(T, scene, U) {
  const { PI, abs, sin, cos, sqrt, min, max, hypot, atan2 } = Math,
    TAU = 2 * PI;
  const sat = (x) => min(1, max(0, x)),
    smooth = (x) => {
      x = sat(x);
      return x * x * (3 - 2 * x);
    };
  const range = (t, a, b) => smooth((t - a) / (b - a)),
    lerp = (x, y, t) => x + (y - x) * t;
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
  // Store hairline fractures in a single mipmapped mask. All three panes
  // keep their own dewing, reflections and impact timing in local UV space.
  const spider = document.createElement("canvas");
  spider.width = spider.height = 768;
  const scribe = spider.getContext("2d");
  scribe.fillStyle = "black";
  scribe.fillRect(0, 0, 768, 768);
  scribe.translate(384, 384);
  scribe.scale(768, 768);
  scribe.lineJoin = "round";
  let splinter = 11357;
  const dice = () =>
    (splinter = (Math.imul(1664525, splinter) + 1013904223) >>> 0) / 4294967296;
  const polar = (a, r) => [cos(a) * r, sin(a) * r];
  function splitGlass(p, a, len, weight, depth) {
    let at = p,
      life = len,
      tangent = a;
    while (life > 0.001) {
      const step = min(life, 0.008 + dice() * 0.024);
      const next = tangent + (dice() - 0.5) * 0.657;
      const q = [at[0] + cos(next) * step, at[1] + sin(next) * step];
      scribe.lineWidth = (weight * (0.44 + (0.73 * life) / len)) / 768;
      scribe.strokeStyle = "rgba(255,255,255," + (0.43 + 0.52 * dice()) + ")";
      scribe.beginPath();
      scribe.moveTo(...at);
      scribe.lineTo(...q);
      scribe.stroke();
      if (depth && life < 0.89 * len && dice() < 0.18)
        splitGlass(
          q,
          next + (dice() < 0.5 ? 1 : -1) * (0.41 + 0.75 * dice()),
          life * (0.22 + 0.39 * dice()),
          weight * 0.77,
          depth - 1,
        );
      life -= step;
      at = q;
      tangent += (dice() - 0.5) * 0.183;
    }
  }
  for (let j = 0; j < 13; j++) {
    const a = (6.283 * (j + dice() * 0.66)) / 13;
    splitGlass(
      polar(a, 0.014 + 0.042 * dice()),
      a,
      j % 4 ? 0.051 + 0.164 * dice() : 0.27 + 0.18 * dice(),
      j % 4 ? 1.08 : 1.64,
      2,
    );
  }
  for (let j = 0; j < 15; j++) {
    const r = 0.047 + 0.093 * dice(),
      a = 6.283 * dice();
    splitGlass(polar(a, r), a + 1.88, 0.012 + 0.058 * dice(), 0.79, 1);
  }
  const broken = new T.CanvasTexture(spider);
  const uni = {
    broken: { value: broken },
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
    press: { value: 0 },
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
  uniform float filmTime,led,signal,lamp,spark,whiteout,shiver,press;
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
    uniform float filmTime,press,lamp;
    uniform sampler2D broken,snowMap;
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
      vec2 centre=vec2(side>.5?.235:side<-.5?.765:.728, side>.5?.273:side<-.5?.332:.505);
      if(abs(side)<.5)centre.y-=.229*smoothstep(4.363,5.067,press);
      vec2 palm=(tc-centre)*vec2(1.12,1.);
      palm.x*=side>.5?-1.:1.;
      float age=press-(side<-.5?4.941:4.121);
      float stamp=smoothstep(-.036,.004,age)*(1.-step(.5,side));
      float contact=1.-smoothstep(.052,.091,length(palm)+.009*g);
      for(int i=0;i<4;i++){
        float k=float(i);
        vec2 fp=palm-vec2(.049*k-.073,.108+sin(k*1.21)*.024);
        contact=max(contact,1.-smoothstep(.009,.023,length(fp*vec2(1.,.362))+.006*g));
      }
      float shock=stamp*(1.-smoothstep(.0,.71,age));
      float breathAt=press-2.872-.15*side;
      float breath=smoothstep(.18,.88,breathAt)*(1.-smoothstep(.88,1.428,breathAt));
      vec2 mask=(tc-vec2(.49,.542-.06*side)) * vec2(1.,1.12);
      mask.x+=.041*sin(6.*mask.y-3.*breathAt);
      float vapour=breath*(1.-smoothstep(.112,.322,length(mask)+.173*(grit-.55)));
      cloud=clamp(cloud+.457*vapour-.316*contact*stamp+.036*shock+.219*abs(side),.015,.98);
      float crack=(1.-abs(side))*smoothstep(.001,.068,age)*texture2D(broken,(tc-vec2(.728,.505))*vec2(1.12,1.)+.5).r;
      shade+=vec3(.829,.926,1.)*crack*(.26+.56*lamp)+vec3(.065,.084,.104)*vapour;
      shade+=vec3(.048,.089,.114)*frost*(grain+.4*g);
      gl_FragColor=vec4(shade*vec3(.491,.562,.594),clamp(.018+.26*rim+.516*cloud+.843*crack,.018,.89));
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
  function cord(receiver, t) {
    const start = V(0.385, -0.246, 1.045),
      end = V(0.018, -0.182, -0.055)
        .applyQuaternion(receiver.quaternion)
        .add(receiver.position);
    const sag = max(0.203, 0.477 - 0.226 * end.distanceTo(start));
    const so = V(0, 0, 1),
      mid = V(),
      tangent = V(),
      right = V(),
      up = V();
    for (let i = 0; i <= coilCount; i++) {
      const a = i / coilCount,
        k = sin(PI * a);
      mid.copy(start).lerp(end, a);
      const offset = 0.119 + 0.016 * sin(t * 4.19 + 1.2 * a);
      mid.x += k * offset;
      mid.y -= k * 0.173;
      mid.z -= k * sag;
      tangent.copy(end).sub(start);
      const slope = PI * cos(PI * a);
      tangent.x += slope * offset + 0.0192 * k * cos(t * 4.19 + 1.2 * a);
      tangent.y -= slope * 0.173;
      tangent.z -= slope * sag;
      tangent.normalize();
      if (!i) right.crossVectors(so, tangent);
      right.addScaledVector(tangent, -right.dot(tangent)).normalize();
      up.crossVectors(tangent, right);
      for (let j = 0; j <= 8; j++) {
        const th = (j * TAU) / 8;
        b.copy(right).multiplyScalar(cos(th)).addScaledVector(up, sin(th));
        b.toArray(coilNormals, 27 * i + j * 3);
        b.multiplyScalar(0.0057 + 0.003 * (1 - smooth(k * 17)))
          .add(mid)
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

  // Two porters flank a figure wrapped in wet linen. It unfolds and
  // strikes the glass before either attendant can turn.
  const passengers = [];
  for (const i of [-1, 0, 1]) {
    const x = i * 1.315,
      h = -2.497 + (i === 0 ? 0.034 : i === 1 ? -0.103 : -0.042),
      y = -0.575;
    const coat =
      i === 1 ? [0.047, 0.044, 0.034, 19] : [0.032, 0.031, 0.028, 19];
    oval(coat, x, y, h - 0.632, 0.36, 0.218, 0.494);
    oval(coat, x, y, h - 0.368, 0.39, 0.186, 0.151);
    bar(velvet, [x, y, h - 0.414], [x, y, h - 0.107], 0.223, 0.133, 18);
    for (const q of [1, -1]) {
      oval(
        coat,
        x + 0.077 * q,
        y - 0.132,
        h - 0.322,
        0.129,
        0.063,
        0.069,
        R(0.194, 0.238 * q, q * 0.215),
      );
      // Flat canvas harness, edged with double stitching. The seam follows
      // the profile of the jacket instead of floating above it.
      const buckle = [0.176, 0.126, 0.059, 5];
      const tilt = R(-0.145, -0.124 * q, 0);
      box(
        velvet,
        x + 0.164 * q,
        y - 0.19,
        h - 0.542,
        0.063,
        0.027,
        0.506,
        tilt,
      );
      for (const v of [-1, 1]) {
        box(
          [0.093, 0.082, 0.071, 5],
          x + 0.164 * q + 0.024 * v,
          y - 0.204,
          h - 0.542,
          0.0026,
          0.004,
          0.492,
          tilt,
        );
        box(
          buckle,
          x + 0.173 * q + 0.037 * v,
          y - 0.202,
          h - 0.456,
          0.006,
          0.019,
          0.054,
          tilt,
        );
        box(
          buckle,
          x + 0.173 * q,
          y - 0.202,
          h - 0.456 + 0.026 * v,
          0.071,
          0.019,
          0.006,
          tilt,
        );
      }
      oval(
        coat,
        x + 0.31 * q,
        y,
        h - 0.623,
        0.103,
        0.127,
        0.319,
        R(0, -0.181 * q, -0.17),
      );
      for (let j = 0; j < 3; j++) {
        oval(
          coat,
          x + q * (0.274 + j * 0.028),
          y - 0.063,
          h - 0.34 - 0.078 * j,
          0.097,
          0.079,
          0.061,
          R(0.146, 0.344 * q, 0),
          true,
        );
      }
    }
    for (let k = 0; k < 6; k++) {
      const z = h - 0.355 - k * 0.112;
      bar(
        black,
        [x - 0.03, y - 0.181, z],
        [x - 0.03, y - 0.204, z],
        0.014,
        0.014,
        8,
      );
      bar(
        velvet,
        [x + 0.193, y - 0.163, z - 0.077],
        [x + 0.041, y - 0.186, z],
        0.018,
        0.007,
        8,
      );
      bar(
        coat,
        [x - 0.251, y - 0.114, z + 0.033],
        [x - 0.048, y - 0.207, z - 0.04],
        0.021,
        0.006,
        7,
      );
    }
    for (const q of [-1, 1]) {
      oval(
        coat,
        x + 0.185 * q,
        y - 0.114,
        h - 0.298,
        0.062,
        0.085,
        0.161,
        R(0.089, -0.808 * q, -0.157 * q),
      );
      bar(
        velvet,
        [x + 0.119 * q, y - 0.17, h - 0.307],
        [x + 0.051 * q, y - 0.221, h - 0.542],
        0.021,
        0.007,
      );
      oval(
        coat,
        x + 0.103 * q,
        y - 0.126,
        h - 0.242,
        0.069,
        0.071,
        0.123,
        R(-0.227, -0.914 * q, 0),
      );
      bar(
        velvet,
        [x + 0.274 * q, y - 0.107, h - 0.346],
        [x + 0.142 * q, y - 0.18, h - 0.235],
        0.009,
        0.012,
      );
    }
    pack(car, "Oilskin");
    const mask = group(car, "Masque isolant");
    mask.position.set(x, y, h);
    const head = group(mask, "Cagoule");
    if (i === 0) {
      // A single wet winding-sheet. The bridge of the nose, orbital
      // depressions, cheekbones and hollow mouth pull on the same surface.
      const around = 104,
        rows = 92,
        cloth = new T.PlaneGeometry(1, 1, around, rows);
      const skin = cloth.attributes.position,
        grain = cloth.attributes.uv;
      for (let row = 0; row <= rows; row++)
        for (let col = 0; col <= around; col++) {
          const a = (col / around - 0.5) * TAU,
            t = row / rows,
            slot = row * (around + 1) + col;
          const z = 0.196 * Math.cos(PI * t) - 0.116 * range(t, 0.624, 1);
          const crown = sin(PI * t),
            jaw = range(t, 0.526, 0.802);
          const front = range(cos(a), 0.07, 0.901),
            sweep = sin(a);
          const breadth =
            0.152 * crown * (1 - 0.177 * jaw) + 0.126 * range(t, 0.801, 1);
          const u = sweep * breadth + 0.006 * cos(a * 2.1 + 0.93 * t) * front;
          const sq = (v) => v * v,
            dx = abs(u) - 0.064;
          const radialX =
            (u + 0.011 + 0.14 * (z + 0.087) + 0.005 * sin(61 * z)) / 0.039;
          const radialZ =
            (z + 0.103 + 0.23 * u + 0.008 * cos(88 * u + 1.1)) / 0.074;
          const rad = hypot(radialX, radialZ);
          const well = Math.exp(
            -sq(dx / 0.045) - sq((z - 0.019 - 0.058 * u) / 0.028),
          );
          const brow = Math.exp(
            -sq(dx / 0.052) - sq((z - 0.051 - 0.072 * u) / 0.019),
          );
          const bridge = Math.exp(-sq(u / 0.021) - sq((z + 0.017) / 0.058));
          const cheek = Math.exp(
            -sq((abs(u) - 0.083) / 0.038) - sq((z + 0.026) / 0.039),
          );
          const lip = Math.exp(-sq((rad - 1.04) / 0.167));
          const chin = Math.exp(-sq(u / 0.064) - sq((z + 0.188) / 0.031));
          const recess = Math.exp(-sq(rad * 1.26));
          const pull =
            0.035 * well -
            0.016 * brow -
            0.046 * bridge -
            0.019 * cheek +
            0.08 * recess -
            0.014 * lip -
            0.017 * chin;
          const pleat =
            (sin(23 * a + 8 * t + 1.434 * cos(a * 6 - 7 * t)) +
              0.547 * cos(47 * a + t * 16)) *
            (0.0021 + 0.008 * jaw);
          const edge =
            0.026 * jaw -
            0.161 * cos(a) * (crown + 0.993 * range(t, 0.795, 1) + 0.13 * jaw);
          const stretch =
            sin(13 * atan2(radialZ, radialX) + 0.12 * sin(rad * 7)) *
            0.0052 *
            Math.exp(-sq((rad - 1.34) * 1.93));
          const y =
            0.011 +
            edge +
            front * (pull + stretch) +
            pleat * cos(a) -
            0.081 * jaw;
          skin.setXYZ(
            slot,
            u + pleat * sweep,
            y,
            z + 0.0013 * sin(a * 17 + t * 14),
          );
          grain.setXY(
            slot,
            front * max(0.721 * well, recess * 1.45),
            front * max(brow, 0.71 * lip),
          );
        }
      cloth.computeVertexNormals();
      add(cloth, [0.467, 0.4, 0.323, 14], [0, 0, 0], [1, 1, 1]);
      cloth.dispose();
      // The attendant's binding crosses the eye line in two skew runs.
      // Sew the ends to the cowl so nothing hovers over the sockets.
      for (const side of [-1, 1]) {
        const fabric = new T.PlaneGeometry(1, 1, 80, 10);
        const v = fabric.attributes.position;
        for (let r = 0; r <= 10; r++)
          for (let col = 0; col <= 80; col++) {
            const a = (col / 80 - 0.5) * TAU,
              p = r / 10 - 0.5;
            const x = 0.159 * sin(a),
              z =
                0.019 +
                0.019 * side +
                0.039 * side * sin(a - 0.4) +
                0.054 * p +
                0.003 * sin(8 * a + 4 * p);
            const scrimp =
              0.008 * abs(sin(3.11 * p * 1.94 + a * 0.651)) +
              0.002 * abs(cos(21 * a - 0.66 * p));
            const y =
              0.003 -
              (0.168 + 0.003 * side + scrimp) * cos(a) -
              0.026 * Math.exp(-(a * a * 22)) +
              0.004 * sin(a * 8 + p + side);
            v.setXYZ(r * 81 + col, x, y, z);
          }
        fabric.computeVertexNormals();
        add(fabric, [0.109, 0.083, 0.062, 19], [0, 0, 0], [1, 1, 1]);
        fabric.dispose();
      }
      // Running stitch, tucked cord and a frayed tail, visible in profile.
      const gut = [0.048, 0.033, 0.025, 17];
      let prev = [0.128, -0.077, 0.055];
      for (let j = 1; j < 19; j++) {
        const k = j / 18,
          p = [
            0.132 - 0.043 * k + 0.004 * sin(8 * k),
            -0.072 - 0.072 * k,
            0.056 - 0.347 * k,
          ];
        bar(gut, prev, p, 0.0019, 0.0022, 6);
        bar(
          [0.174, 0.116, 0.071, 5],
          [p[0] - 0.008, p[1] - 0.009, p[2] + 0.005],
          [p[0] + 0.006, p[1] + 0.011, p[2] - 0.004],
          0.0018,
          0.0012,
          5,
        );
        prev = p;
      }
      for (let k = 0; k < 6; k++)
        oval(
          gut,
          0,
          0.008,
          -0.257 - 0.006 * k,
          0.145,
          0.178,
          0.009,
          R(0.209, -0.125 + k * 0.032),
        );
    } else {
      oval(velvet, 0, 0.027, 0.056, 0.172, 0.152, 0.207);
      oval(velvet, 0, -0.024, 0.176, 0.187, 0.143, 0.109);
      oval(coat, 0, -0.091, 0.146, 0.181, 0.097, 0.024, R(0.177));
      for (let j = 0; j < 3; j++)
        oval(
          velvet,
          0,
          0.007,
          0.145 + j * 0.019,
          0.172 - 0.004 * j,
          0.148 - 0.004 * j,
          0.031,
          R(-0.041, 0.004, 0),
          true,
        );
      oval(
        coat,
        0.012,
        0.074,
        -0.12,
        0.199,
        0.167,
        0.231,
        R(-0.133, 0.047, 0.012),
      );
      oval(black, 0, -0.038, -0.037, 0.149, 0.149, 0.21);
      oval([0.098, 0.092, 0.081, 16], 0, -0.134, 0.004, 0.148, 0.073, 0.131);
      for (const q of [-1, 1]) {
        const u = q * 0.059;
        bar(
          rubber,
          [u, -0.159, 0.028],
          [u + 0.014 * q, -0.223, 0.037],
          0.073,
          0.065,
          21,
        );
        bar(
          [0.141, 0.128, 0.094, 16],
          [u + 0.014 * q, -0.223, 0.037],
          [u + 0.016 * q, -0.229, 0.037],
          0.064,
          0.059,
          24,
        );
        bar(
          rubber,
          [u + 0.016 * q, -0.23, 0.037],
          [u + 0.017 * q, -0.241, 0.037],
          0.059,
          0.055,
          24,
        );
        oval(
          [0.019, 0.027, 0.03, 12],
          u + 0.017 * q,
          -0.242,
          0.037,
          0.05,
          0.016,
          0.049,
          R(0, 0, 0.217 * q),
        );
        bar(
          black,
          [q * 0.119, -0.118, -0.076],
          [q * 0.151, -0.15, -0.087],
          0.028,
          0.025,
        );
        bar(
          velvet,
          [q * 0.118, -0.114, -0.051],
          [q * 0.143, 0.109, -0.061],
          0.021,
        );
        oval(
          [0.048, 0.08, 0.094, 8],
          u + 0.023 * q,
          -0.257,
          0.059,
          0.013,
          0.002,
          0.004,
          R(0, -0.42 * q, 0.092),
          true,
        );
        oval(
          [0.091, 0.065, 0.034, 8],
          u + 0.009 * q,
          -0.258,
          0.053,
          0.004,
          0.002,
          0.006,
          null,
          true,
        );
      }
      bar(black, [0, -0.105, -0.128], [0, -0.226, -0.147], 0.101, 0.08, 16);
      bar(
        [0.103, 0.116, 0.122, 16],
        [0, -0.224, -0.147],
        [0, -0.253, -0.157],
        0.078,
        0.076,
        24,
      );
      bar(rubber, [0, -0.254, -0.157], [0, -0.262, -0.16], 0.063, 0.063, 24);
      for (let j = -3; j <= 3; j++) {
        const z = -0.16 + 0.014 * j;
        box(
          [0.02, 0.019, 0.016, 16],
          0,
          -0.264,
          z,
          0.127 - 0.011 * abs(j),
          0.013,
          0.004,
        );
      }
      // A fabric-covered corrugated breathing hose trails off below the sill.
      let first = [0, -0.187, -0.212];
      for (let j = 0; j < 33; j++) {
        const k = (j + 1) / 33,
          pt = [
            0.096 * k - 0.038 * sin(k * 5),
            -0.185 + 0.135 * k - 0.019 * sin(k * 4),
            -0.203 - 0.483 * k,
          ];
        bar([0.017, 0.02, 0.019, 17], first, pt, 0.035, 0.033, 8);
        bar(black, pt, [pt[0], pt[1], pt[2] - 0.004], 0.037, 0.037, 8);
        first = pt;
      }
    }
    pack(head, i ? "Valved mask" : "Shroud under tension");
    const palm = group(car, "Leather glove");
    const s = i === 1 ? -1 : 1;
    palm.position.set(x + 0.315 * s, -0.87, h - 0.2);
    const hide = i ? [0.019, 0.018, 0.015, 29] : [0.483, 0.309, 0.23, 28],
      leather = [0.025, 0.024, 0.021, 17];
    oval(
      coat,
      0.014 * s,
      0.119,
      -0.267,
      0.084,
      0.097,
      0.227,
      R(0.415, 0, 0.048 * s),
    );
    bar(velvet, [0, 0.079, -0.164], [0, 0.031, -0.076], 0.094, 0.081, 16);
    bar(leather, [0, 0.04, -0.097], [0, 0.025, -0.081], 0.084, 0.079, 16);
    oval(hide, 0, 0, 0.008, 0.082, 0.042, 0.115);
    oval(
      hide,
      0.049 * s,
      -0.017,
      -0.034,
      0.048,
      0.027,
      0.067,
      R(0, -0.467 * s, 0),
    );
    oval(
      hide,
      -0.038 * s,
      -0.023,
      -0.033,
      0.039,
      0.023,
      0.064,
      R(0, 0.394 * s, 0),
    );
    oval(
      hide,
      -0.002 * s,
      -0.019,
      0.049,
      0.082,
      0.026,
      0.054,
      R(0, 0.069 * s, 0),
    );
    if (i)
      for (let j = 0; j < 3; j++)
        bar(
          leather,
          [-0.061 * s, -0.04, 0.034 + j * 0.008],
          [0.06 * s, -0.041, 0.015 + j * 0.009],
          0.001,
          0.002,
          6,
        );
    for (let k = 0; k < 5; k++) {
      const l = [0.084, 0.113, 0.13, 0.116, 0.098][k] * (i ? 1 : 1.198),
        thumb = k === 4;
      const x0 = thumb ? 0.054 : (k - 1.5) * 0.038,
        span = thumb ? 0.098 : (k - 1.47) * 0.023,
        z0 = thumb ? -0.033 : 0.067 + 0.008 * sin(k);
      const point = (t) => [
        (x0 + span * (t + 0.054 * sin(3.14 * t))) * s,
        -0.015 - 0.007 * t - 0.004 * sin(t * 4),
        z0 + t * l * (thumb ? 0.502 : 1),
      ];
      const r = (thumb ? 0.025 : 0.021) * (k === 0 ? 0.82 : 1) * (i ? 1 : 0.83);
      let last = point(0),
        width = r * 1.21;
      for (const t of [0.43, 0.742, 0.98]) {
        const pt = point(t),
          radius = r * (1 - 0.29 * t);
        bar(hide, last, pt, width, radius, 11);
        oval(
          hide,
          ...pt,
          radius * 1.027,
          radius * 1.093,
          radius * 1.08,
          null,
          true,
        );
        if (i && t < 0.9)
          bar(
            leather,
            point(t - 0.014),
            point(t + 0.013),
            radius * 1.034,
            radius * 1.06,
            10,
          );
        last = pt;
        width = radius;
      }
    }
    pack(palm, "Fingertips on glass");
    passengers.push({ i, h, x, mask, palm, s });
  }
  const stop = group(skyway, "Signal scatter");
  const haloBrake = halo(0, 0, 0, stop, 0xffb448, 1.74);

  // The stone cornice and the retaining gallery remain after the avalanche.
  // The red return lamps are on the safe side of the snow fence.
  const shed = group(root, "Paravalanche • ligne basse");
  let seed = 893273;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const shattered = (k, detail) => {
    // Erode several independent planes, keeping coincident vertices welded.
    const g = new T.IcosahedronGeometry(1, detail),
      pos = g.attributes.position;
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
    // Blend normals at coincident vertices but leave shear ridges legible.
    const keys = [],
      totals = new Map(),
      normals = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const id = [pos.getX(i), pos.getY(i), pos.getZ(i)]
        .map((v) => Math.round(v * 10000))
        .join(",");
      keys.push(id);
      if (!totals.has(id)) totals.set(id, V());
      totals.get(id).add(a.fromBufferAttribute(normals, i));
    }
    for (const value of totals.values()) value.normalize();
    for (let i = 0; i < pos.count; i++) {
      a.fromBufferAttribute(normals, i)
        .lerp(totals.get(keys[i]), 0.813)
        .normalize();
      normals.setXYZ(i, a.x, a.y, a.z);
    }
    return g;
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
  function avalanche(t, camera) {
    const b = QN.slopeWaves;
    const wave = t > b[1] - 2.613 ? b[1] : b[0],
      now = t - wave;
    const hot = t > 0 && now > -2.51 && now < 3.693,
      finished = t > b[0] + 1.784;
    stones.visible = hot || finished;
    plume.visible = hot;
    if (!stones.visible) return;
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
        V(QN.trail(resting ? q.y : y) + x, resting ? q.y : y, z),
        R(3 * k + d, 6 * k - 4.4 * d, 2 * d + q.d),
        V(sz * 0.926, sz * (0.737 + q.d * 0.787), sz * (0.511 + 0.372 * k)),
      );
      stones.setMatrixAt(n++, xform);
    }
    stones.count = n;
    stones.instanceMatrix.needsUpdate = true;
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
  for (const g of [boxG, orb, glob, planes, ...forms.values()]) g.dispose();
  forms.clear();
  return {
    update(w, camera) {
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
        if (r) {
          handset.position.set(r.x - post.x, r.y - post.y, r.z - post.z);
          handset.rotation.set(r.tilt, r.spin, 0, "ZYX");
        } else {
          handset.position.set(0.416, 0, 1.377);
          handset.rotation.set(0, 0, 0);
        }
        cord(handset, phoneCall ? w.reel.t : 6);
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
        uni.press.value = t;
        for (const m of lampHalo) m.material.opacity = uni.lamp.value;
        stop.position.set(a.x, a.y, a.z + 0.16);
        haloBrake.material.opacity = (dim ? 0 : 0.574) * strike(2.128);
        truck.position.set(a.x, a.y, a.z);
        truck.rotation.set(0, a.tilt, a.yaw, "ZYX");
        car.position.copy(truck.position);
        car.rotation.set(a.roll, a.angle, a.yaw, "ZYX");
        for (const o of passengers) {
          const hero = o.i === 0;
          const impact = o.i === -1 ? 4.941 : 4.121;
          const hit =
            range(t, impact - (hero ? 0.18 : 0.23), impact) *
            (1 - range(t, impact + 0.657, impact + 1.42));
          const turn = range(
            t,
            hero ? 3.285 : 4.07 + 0.166 * o.i,
            hero ? 3.885 : 4.863 + 0.157 * o.i,
          );
          const close = range(t, 3.921, 4.124) * (1 - range(t, 4.608, 5.264));
          const twitch = dim ? 0 : 0.053 * sin(54 * t) * strike(4.135);
          o.mask.rotation.z = hero
            ? 1.341 * (1 - turn) - 0.064 * close + twitch
            : (o.i === 1 ? -1.29 : 1.42) * (1 - 0.46 * turn) +
              0.043 * sin(2.248 * age);
          o.mask.rotation.x = hero
            ? 0.641 * (1 - turn) - 0.197 * close + 0.06 * turn
            : 0.343 - 0.358 * turn;
          o.mask.rotation.y = hero
            ? 0.263 * turn - 0.472 * close + 0.051 * jolt
            : o.i * -0.193 * turn + 0.062 * jolt;
          o.mask.position.y = hero
            ? -0.433 - 0.181 * turn - 0.148 * close
            : -0.422 - 0.039 * turn - 0.101 * hit;
          o.mask.position.z = hero
            ? o.h - 0.245 * (1 - turn) - 0.039 * close + 0.037 * turn
            : o.h - 0.139 * (1 - turn) - 0.054 * hit;
          const slide = range(t, 4.363, 5.067);
          o.palm.position.set(
            o.x + o.s * (0.247 + (hero ? 0.017 : 0.062) * hit),
            -0.642 - 0.287 * hit,
            o.h - 0.915 + (hero ? 0.826 - 0.236 * slide : 0.723) * hit,
          );
          o.palm.rotation.set(
            -0.75 * (1 - hit),
            0.086 * o.s + 0.263 * slide,
            0.069 * o.s,
          );
          if (o.i === 1) o.palm.visible = false;
        }
      }
      if (shed.visible) avalanche(s, camera);
    },
    releaseAtlases(renderer) {
      if (renderer) {
        renderer.initTexture(atlas);
        renderer.initTexture(broken);
        renderer.initTexture(orbMap);
      }
      sheet.width = sheet.height = 0;
      spider.width = spider.height = 0;
      fogMap.width = fogMap.height = 0;
    },
    dispose() {
      sheet.width = sheet.height = 0;
      spider.width = spider.height = 0;
      fogMap.width = fogMap.height = 0;
      atlas.dispose();
      orbMap.dispose();
      broken.dispose();
    },
  };
}

export { BorealLine };
