import { QN } from "./world.js";

// Local Z-up relief in 16 independently culled arcs. The height and material
// fields are exported from the same polar grid by massif.py.
const NorthRelief = (() => {
  function create(T, scene, U, heights) {
    if (heights.length !== 1024 * 65)
      throw Error("Mountain heightfield mismatch");
    const ridge = new T.Group();
    ridge.name = "Frost line · weathered amphitheatre";
    ridge.scale.z = 0.853;
    scene.add(ridge);
    const mat = new T.ShaderMaterial({
      uniforms: U,
      side: T.DoubleSide,
      vertexShader: `varying vec3 vP;varying vec2 vUv;
      void main(){
        vP=position;vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        // This camera-relative horizon is never a piece of the shore.
        // Its nearest modelled ring is 42 m, closer than the hotel.
        // Reserve a far interval in the depth buffer while preserving
        // ordering within the polar mesh. The sky is drawn before it.
        gl_Position.z=(.999849+.00000054*length(position.xy))*gl_Position.w;
      }`,
      fragmentShader: `varying vec3 vP;varying vec2 vUv;
      uniform float tm,halo,squall;
      uniform sampler2D windMap,slate,massif;
      float wind(vec2 q){
        return .53*texture2D(windMap,q).x+.31*texture2D(windMap,q*2.46).x+.16*texture2D(windMap,q*6.1).x;
      }
      void main(){
        // Screen-door overlap trades the distant, simplified polar shell for
        // the real summit geography without lifting or scaling any ridges.
        if(cameraPosition.y>279.){
          float coverage=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if(coverage<smoothstep(279.,347.,cameraPosition.y))discard;
        }
        vec3 detail=texture2D(massif,vUv).rgb;
        vec2 p=vec2(vUv.x*112.,vP.z*.187+vUv.y*.43);
        vec3 rock=texture2D(slate,p*.52).rgb;
        float cut=detail.r*.86+.38*(rock.b-.36)+.13*(rock.g-.53);
        float snow=smoothstep(.26,.78,cut);
        float light=clamp(detail.g*.88+.31*(rock.r-.48)+.14*detail.b,.08,1.);
        vec3 c=mix(vec3(.005,.010,.020)*(.3+rock.b),vec3(.156,.242,.337),snow);
        c*=(.21+light*light*.71)*(.58+.26*halo);
        c+=vec3(.011,.025,.021)*snow*light;
        float d=length(vP.xy);
        vec2 uv=vec2(vUv.x*6.0+tm*.00135,vP.z*.018+vUv.y*.12);
        float layer=wind(uv*.19);
        float foot=1.-smoothstep(1.,21.,vP.z+8.*(layer-.5));
        float storm=squall*squall;
        float air=clamp(.31+.19*smoothstep(59.,127.,d)+.19*storm+(.26+.09*storm)*foot+.27*(layer-.5),.25,.935);
        vec3 vapour=mix(vec3(.026,.055,.092),vec3(.043,.072,.107),storm);
        c=mix(c,vapour*(.62+.48*layer),air);
        c+=vec3(.014,.029,.037)*foot*layer*(.3+.78*storm);
        gl_FragColor=vec4(c*vec3(.66,.74,.83),1.);
      }`,
    });
    const xyz = new Float32Array(65 * 65 * 3),
      uv = new Float32Array(65 * 65 * 2);
    const indices = [];
    for (let i = 0; i < 64; i++)
      for (let j = 0; j < 64; j++) {
        const k = i * 65 + j;
        indices.push(k, k + 1, k + 65, k + 65, k + 1, k + 66);
      }
    for (let sector = 0; sector < 16; sector++) {
      for (let i = 0; i <= 64; i++)
        for (let j = 0; j <= 64; j++) {
          const x = sector * 64 + j,
            k = i * 65 + j,
            a = (2 * Math.PI * x) / 1024,
            r = 42 + (104 * i) / 64;
          xyz[3 * k] = r * Math.sin(a);
          xyz[3 * k + 1] = r * Math.cos(a);
          xyz[3 * k + 2] = heights[1024 * i + (x % 1024)] / 400;
          uv[2 * k] = x / 1024;
          uv[2 * k + 1] = (i * 6 + 0.5) / 385;
        }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(indices);
      geo.computeBoundingSphere();
      const part = new T.Mesh(geo, mat);
      part.layers.enable(2);
      part.renderOrder = 1;
      ridge.add(part);
    }
    let released = false;
    const update = (eye, show) => {
      if (released) return;
      ridge.visible = show && eye.y < 347;
      if (!ridge.visible) return;
      ridge.position.set(eye.x * 0.64, eye.y, QN.altitude(eye.y) - 3.3);
    };
    update.release = () => {
      if (released) return;
      released = true;
      ridge.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
      scene.remove(ridge);
      mat.dispose();
    };
    return update;
  }
  return { create };
})();
// Sub-branch silhouettes and snow pillows. Each fan has perspective, slope,
// needle texture and its own movement. Far trees share a lighter branch layout.
function winterSpruce(T, U, seeded) {
  const tau = Math.PI * 2;
  let seq = 515747; // same seeded distribution after retiring the painted branch atlas
  const next = () => seeded(seq++);
  const needles = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: U,
    vertexShader: `attribute vec3 blade;
    uniform float tm,squall;
    varying vec2 vUv;varying vec3 P;varying vec3 info;
    void main(){
      vUv=uv; info=blade;
      P=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      float gust=sin(P.x*.47+P.y*.39+tm*1.6)+.21*cos(P.y*3.3+tm*4.1);
      P.x+=gust*(.015+squall*.062)*min(position.z*.15,1.)*blade.x;
      P.z+=gust*.028*blade.x*(.17+.86*squall);
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader: `uniform sampler2D bough,bark,windMap;
    uniform float tm,squall,heightBase,light04,halo,red04;
    uniform vec3 beams[2],directions[2],heat04;
    varying vec2 vUv;varying vec3 P;varying vec3 info;
    void main(){
      float d=distance(P,cameraPosition);
      float h=clamp(info.y,0.,1.);
      vec3 c;vec3 normal=normalize(cross(dFdx(P),dFdy(P))+vec3(1e-7));
      if(info.x<-.1){
        vec3 wood=texture2D(bark,vUv).rgb;
        float lit=max(0.,dot(normal,normalize(vec3(.48,.68,.62))));
        c=mix(vec3(.003,.004,.005),vec3(.044,.036,.035),wood.b*wood.b)*(.48+lit*1.24+.39*wood.r)*(.68+.32*h);
        float rime=smoothstep(.54,.87,wood.b+.24*wood.r+.13*normal.x-.22);
        c+=rime*vec3(.051,.083,.11);
      }else{
        // The two orientations use the same stem. Variation comes from
        // the roll of the twig, altitude and snow loading on its upper face.
        vec2 sprig=vec2(vUv.x,abs(vUv.y*2.-1.));
        vec4 branch=texture2D(bough,sprig);
        if(branch.a<.395-.14*smoothstep(10.,38.,d))discard;
        float sunlit=abs(dot(normal,vec3(-.41,.48,.771)));
        float outer=.46+.54*info.x;
        float light=(.26+1.03*info.z)*outer*(.57+.43*sunlit)*(.58+.42*h);
        float cover=smoothstep(.39,.765,branch.b+.084*h+.08*(info.z-.6));
        vec3 snow=vec3(.097,.157,.23)*(.12+branch.b*branch.b*1.45)*light;
        vec3 green=vec3(.002,.005,.006)+branch.rgb*vec3(.023,.055,.069)*light;
        c=mix(green,snow,cover)*(.74+.26*halo);
        c+=pow(1.-abs(dot(normal,normalize(cameraPosition-P))),4.)*vec3(.007,.014,.021)*light;
      }
      if(light04>.001&&d<14.){
        vec3 off=P-beams[0];
        float l=smoothstep(.856,.992,dot(normalize(off),directions[0]))*light04/(1.+.24*dot(off,off));
        c+=l*(c*2.+vec3(.16,.26,.25));
      }
      if(red04>.01)c+=vec3(.29,.021,.005)*red04/(.11+dot(P-heat04,P-heat04));
      float layer=smoothstep(3.,41.,d);
      float mist=exp(-.37*abs(P.z-heightBase-1.13))*smoothstep(3.,28.,d);
      float rolling=texture2D(windMap,vec2(.00066*P.y+.00051*P.x+tm*.00038,.0017*P.z+.00013*P.y)).r;
      float cloud=1.-exp(-max(0.,d-1.6)*squall*squall*(.029+.031*rolling));
      c=mix(c,vec3(.019,.039,.069),layer*.69);
      c=mix(c,vec3(.049,.085,.118),mist*(.23+.42*rolling));
      c=mix(c,vec3(.026,.045,.075)*(.68+.47*rolling),max(cloud,smoothstep(38.,59.,d)));
      gl_FragColor=vec4(c,1.);
    }`,
  });
  const meshes = [];
  function tree(id) {
    const far = id === 5,
      near = id < 3;
    const pos = [],
      uv = [],
      style = [],
      ix = [];
    function pt(x, y, z, u, v, a, b, c) {
      pos.push(x, y, z);
      uv.push(u, v);
      style.push(a, b, c);
      return pos.length / 3 - 1;
    }
    const height = 7.4 + next() * 1.25;
    const lean = (next() - 0.5) * 0.39;
    const width = 0.935 + 0.24 * next();
    const sides = near ? 12 : 7,
      levels = near ? 12 : 6;
    for (let j = 0; j <= levels; j++) {
      const t = j / levels;
      for (let i = 0; i <= sides; i++) {
        const a = (tau * i) / sides,
          r =
            0.175 *
            width *
            (1.04 - t) *
            (1 + 0.28 * Math.exp(-t * 14)) *
            (1 + 0.036 * Math.sin(a * 8 + j * 0.69));
        const k = pt(
          r * Math.cos(a) + lean * t,
          r * Math.sin(a),
          -0.39 + t * (height + 0.39),
          i / sides,
          t * 5.86,
          -1,
          t,
          0,
        );
        if (j && i)
          ix.push(k, k - 1, k - sides - 1, k - sides - 1, k - 1, k - sides - 2);
      }
    }
    const layers = far ? 13 : near ? 25 : 18;
    const boughs = far ? 5 : near ? 8 : 7;
    for (let j = 0; j < layers; j++) {
      const y = (j + 0.63) / (layers + 0.26);
      const tier = height * (0.068 + 0.936 * y);
      const start = next() * tau;
      for (let i = 0; i < boughs; i++) {
        const a = start + ((i + next() * 0.43) * tau) / boughs;
        const spread =
          (1.27 + 0.74 * next()) * width * Math.pow(1 - y, 0.685) + 0.14;
        const pitch = (0.46 * next() - 0.63) * (1 - y) + 0.11 * y;
        const u = Math.cos(a),
          v = Math.sin(a);
        const lit = (0.69 + 0.24 * v + 0.18 * u) * (0.68 + next() * 0.42);
        const flip = next() > 0.53 ? 0 : 0.5;
        const sag = (0.16 + next() * 0.22) * (1 - y * 0.85);
        const ht = tier + 0.11 * next(),
          pivot = (lean * tier) / height;
        const turns = near ? 5 : far ? 1 : 2;
        const twist = (next() - 0.5) * 1.52;
        // A drooping rib and rolled edges give each spray a distinct profile.
        for (let k = 0; k <= turns; k++) {
          const t = k / turns;
          const z = ht + pitch * spread * t - sag * Math.sin(2.4 * t);
          const r = spread * t;
          for (let w = -1; w <= 1; w += near ? 1 : 2) {
            const l = w * spread * (far ? 0.46 : 0.31);
            const lift =
              (twist * 0.51 + t * 0.16) * l - Math.abs(l) * (0.13 + 0.55 * t);
            const m = pt(
              pivot + u * r - v * l,
              v * r + u * l,
              z + lift,
              0.008 + 0.982 * t,
              flip + 0.25 + w * 0.243,
              t,
              tier / height,
              lit,
            );
            if (k && w !== -1) {
              const c = m - (near ? 3 : 2);
              ix.push(m, m - 1, c, c, c - 1, m - 1);
            }
          }
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute("blade", new T.Float32BufferAttribute(style, 3));
    geo.setIndex(ix);
    const mesh = new T.InstancedMesh(geo, needles, near ? 16 : far ? 540 : 162);
    mesh.frustumCulled = false;
    mesh.name = "Conifer · " + id;
    return mesh;
  }
  for (let i = 0; i < 6; i++) meshes.push(tree(i));
  return meshes;
}
export { winterSpruce, NorthRelief };
