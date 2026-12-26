import { lipHeight, rockOffset } from "./ice-rescue.js";
import { lcg32, smoothRange as s } from "./math.js";
import { disposeTree } from "./dispose.js";

// The Quiet North · 13–16. A metre-scale ice shelf with two apertures.
// Water, the rim, the calving plates and bubbles occupy the same world as
// the shore. The view remains a perspective camera throughout the crossing.
const Immersion04 = (() => {
  const common = `
    uniform vec2 impact,exitAt;
    uniform vec3 palms[2];
    float contactShadow(vec3 p){
      float shadow=1.;
      for(int i=0;i<2;i++){
        vec3 d=p-palms[i];
        float reach=1.-smoothstep(.043,.164,abs(d.z));
        vec2 q=(d.xy-vec2(0.,.018))/vec2(.071,.124);
        shadow*=1.-reach*.75*exp(-dot(q,q));
      }
      return shadow;
    }
    uniform float clockT,wetT,underneath;
    uniform highp sampler2D frost;
    varying vec3 wp;
    varying vec3 rest;
    varying vec3 wn;
    float n(vec2 p){return textureLod(frost,(p+.5)/128.,0.).r;}
    float f(vec2 p){
      vec2 q=mat2(1.79,1.27,-1.27,1.79)*p;
      return n(p)*.54+n(q)*.26+n(4.97*p)*.134+n(4.97*q)*.066;
    }
    float seam(vec2 p){
      vec2 id=floor(p),r=fract(p);
      float a=7.,b=7.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 off=vec2(i,j),seed=id+off;
        vec2 delta=r-off-vec2(n(seed),n(seed+23.));
        float d=dot(delta,delta);
        b=min(b,max(d,a));
        a=min(a,d);
      }
      return sqrt(b)-sqrt(a);
    }
    vec3 glacial(vec2 p){
      float a=f(p*2.3);
      vec2 q=p+.076*(f(p*7.)-.5)+.14*(a-.5);
      float r=seam(q*.84);
      float vein=(.27+.73*a)*(1.-smoothstep(.0,max(.013,fwidth(r)*1.32),r));
      float ice=pow(f(p*36.),4.);
      return vec3(.005,.032,.052)*(.21+1.67*a*a)+vec3(.14,.28,.34)*(vein*.54+ice*.35);
    }
    float plume(vec3 d){
      float tot=0.;
      vec3 v=vec3(exitAt-cameraPosition.xy,1.32-cameraPosition.z);
      for(int i=0;i<5;i++){
        float k=(float(i)+.25)*.2;
        vec3 p=d*max(.0,dot(v,d))*k-v;
        p.x+=.18*p.z;
        p.y-=.35*p.z;
        float l=length(p.xy);
        float w=.87+max(.0,-.24*p.z);
        float b=f(p.xy*3.5+vec2(.16*clockT,0.)+.13*p.z);
        float shaft=abs(sin(.54*(p.y+.66*p.x)-.053*p.z));
        tot+=.055*exp(-shaft*8.)*(.19+b*b)*min(1.,length(v-d*k));
        tot+=exp(-l*l/(w*w))*(.18+b*b)*.2;
      }
      return tot;
    }
    vec3 attenuate(vec3 c){
      vec3 r=wp-cameraPosition;
      float d=length(r);
      float sky=.5+.5*r.z/max(d,.01);
      float g=dot(normalize(r),normalize(vec3(exitAt-cameraPosition.xy,1.71-cameraPosition.z)));
      vec3 ambient=vec3(.002,.007,.016)*sky+vec3(.023,.094,.151)*pow(max(.0,g),56.);
      return mix(c,ambient,1.-exp(-d*.135))+vec3(.053,.158,.296)*plume(normalize(r));
    }
  `;
  const vertex = `
    varying vec3 wp;
    varying vec3 rest;
    varying vec3 wn;
    void main(){
      rest=position;
      vec4 p=vec4(position,1.);
      vec3 v=normal;
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
        v=mat3(instanceMatrix)*v;
      #endif
      wn=mat3(modelMatrix)*v;
      wp=(modelMatrix*p).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }
  `;
  const ceiling = `
    void main(){
      float h=min(distance(exitAt,wp.xy),distance(impact,wp.xy));
      if(h<1.025)discard;
      vec3 d=normalize(wp-cameraPosition);
      float r=distance(exitAt,wp.xy);
      float edge=exp(-max(0.,h-.92)*1.67);
      float glow=pow(max(.0,dot(d,normalize(vec3(.04,.27,.96)))),18.);
      vec3 col=glacial(wp.xy)*(.29+glow+edge*2.);
      col+=vec3(.21,.38,.57)*edge*(.17+f(wp.xy*7.)*.96);
      col+=vec3(.027,.069,.131)*glow*(.13+.85*f(wp.xy*1.64));
      vec2 uv=wp.xy*28.;
      float dots=1.-smoothstep(.044,.086,length(fract(uv)-.5));
      float lines=abs(sin(.54*(wp.y-exitAt.y+.66*(wp.x-exitAt.x))+.12*(f(wp.xy)-.5)));
      col+=vec3(.067,.176,.268)*exp(-lines*15.)*f(wp.xy*3.2);
      col+=vec3(.075,.14,.16)*dots*step(.79,n(floor(uv)))*edge;
      gl_FragColor=vec4(attenuate(col),1.);
    }
  `;
  const bed = `
    void main(){
      if(wp.z>1.18)discard;
      float a=f(wp.xy*.73+wp.z);
      float b=f(wp.xy*22.+wp.z*2.);
      float glow=exp(-length(wp.xy-exitAt)*.47);
      float line=f(wp.xy*.81+clockT*.13);
      vec3 c=vec3(.005,.024,.029)*(.08+a*b)*(1.+glow*8.);
      c+=vec3(.017,.061,.081)*glow*pow(1.-abs(line-.56),23.);
      gl_FragColor=vec4(attenuate(c),1.);
    }
  `;
  const sheet = `
    void main(){
      float t=clockT;
      vec2 p=wp.xy+vec2(t*.22,t*.16);
      vec3 dir=normalize(wp-cameraPosition);
      float a=f(p*3.7)-.5;
      float b=f(vec2(-p.y,p.x)+.11*t)-.5;
      float ring=exp(-pow(abs(distance(wp.xy,impact)-wetT*1.9)*11.,2.));
      vec3 normal=normalize(vec3(a*.61,b*.47+ring*.24,1.));
      vec3 c;
      if(cameraPosition.z<wp.z){
        vec3 v=refract(dir,-normal,1.333);
        float h=clamp(length(v)*9.,0.,1.);
        vec3 moon=normalize(vec3(.084,.21,1.));
        float sphere=distance(v,moon);
        float bands=sin(19.*v.y+v.x*14.+.16*t)*.21+.64;
        float clouds=f(11.*v.xy+vec2(.09*t,0.));
        vec3 sky=vec3(.026,.071,.141)*(.22+clouds)+vec3(.016,.127,.13)*bands*clouds;
        sky+=vec3(.38,.68,.81)*exp(-sphere*7.);
        sky+=vec3(1.22,1.61,1.83)*(1.-smoothstep(.073,.094,sphere));
        vec3 reflected=vec3(.002,.023,.037)+vec3(.023,.049,.057)*f(p*11.);
        c=mix(reflected,sky,h);
        c=attenuate(c);
      }else{
        vec3 v=reflect(dir,normal);
        c=vec3(.001,.016,.025)+vec3(.019,.079,.117)*pow(1.-abs(dir.z),3.);
        c+=vec3(.154,.275,.329)*pow(max(.0,dot(v,normalize(vec3(.1,.82,.48)))),116.);
        c+=ring*vec3(.041,.093,.125);
      }
      // A hard, opaque disk clips the eye when it crosses the meniscus.
      float depth=cameraPosition.z-wp.z;
      float rim=smoothstep(.013,.124,abs(depth));
      gl_FragColor=vec4(c,rim);
    }
  `;
  const solid = `
    void main(){
      vec3 N=normalize(wn),v=normalize(cameraPosition-wp);
      vec3 c=glacial(rest.xy+vec2(.64,2.57)*rest.z);
      float g=f(rest.xy*44.+rest.z*61.);
      float key=.33+.68*max(.0,dot(N,normalize(vec3(.61,.44,.66))));
      c*=1.8*key;
      float edge=1.-abs(dot(N,v));
      float spec=pow(max(0.,dot(N,normalize(v+vec3(.14,.51,.75)))),53.);
      c+=vec3(.45,.66,.97)*spec;
      c+=vec3(.073,.163,.214)*(pow(max(.0,edge),3.)+pow(g,5.));
      c+=vec3(.045,.093,.131)*key*smoothstep(.33,.85,N.z)*f(rest.xy*8.);
      c*=contactShadow(wp);
      if(cameraPosition.z<1.27)c=attenuate(c);
      gl_FragColor=vec4(c,1.);
    }
  `;
  const stone = `
    void main(){
      vec3 N=normalize(wn);
      vec2 uv=rest.xy+vec2(.42,.25)*rest.z;
      vec2 vein=mat2(.85,-.53,.53,.85)*uv;
      float grain=f(uv*203.);
      float ridges=f(uv*4.7);
      float warp=ridges*.073;
      float bed=f(vein*vec2(5.,51.)+warp*16.);
      float grit=f(uv*68.+11.*warp);
      float fault=abs(f(vec2(vein.x*3.,vein.y*17.)+warp*12.)-.42);
      float fissure=1.-smoothstep(.0,.024,fault);
      vec3 V=normalize(cameraPosition-wp);
      float tide=f(vein*vec2(2.7,6.1)+.13*bed);
      float water=smoothstep(.489,.632,bed*.17+grit*.093+.487*tide+.25*ridges);
      N=normalize(N+vec3(grit-.5,grain-.5,0.)*mix(.35,.077,water));
      vec3 L=normalize(vec3(-.34,.61,.75));
      float key=.34+.87*max(.0,dot(N,L));
      float edge=1.-smoothstep(1.412,1.53,wp.z);
      float frost=smoothstep(.46,.77,.21*bed+.135*grit+.129*grain+.206*N.z
                        +.228*ridges+.158*edge-.26*water);
      vec3 rock=vec3(.035,.059,.079)*(.12+bed*1.43+grain+.57*grit);
      vec3 c=mix(rock,vec3(.168,.281,.39)*(.45+.82*grain),frost);
      c*=key*(1.-.62*fissure)*(1.-.35*water);
      float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
      float reflected=pow(max(.0,dot(N,normalize(V+L))),71.);
      c+=vec3(.191,.336,.482)*(.16+.84*water)*(.8*fres+.85*reflected);
      float rim=pow(max(.0,dot(N,normalize(V+vec3(.19,.42,.84)))),116.);
      c+=vec3(.224,.447,.671)*rim*water*(.42+grain);
      c+=vec3(.108,.189,.23)*pow(grain,11.)*frost;
      c*=contactShadow(wp);
      if(cameraPosition.z<1.29)c=attenuate(c);
      gl_FragColor=vec4(c,1.);
    }
  `;
  function create(T, scene, U, hands) {
    const root = new T.Group();
    root.visible = false;
    root.name = "Lake · beneath the floes";
    scene.add(root);
    const random = lcg32(64129);
    const data = Uint8Array.from({ length: 128 * 128 }, () =>
      Math.floor(random() * 256),
    );
    const frost = new T.DataTexture(data, 128, 128, T.RedFormat);
    frost.magFilter = frost.minFilter = T.LinearFilter;
    frost.wrapS = frost.wrapT = T.RepeatWrapping;
    frost.needsUpdate = true;
    const u = {
      clockT: { value: 0 },
      wetT: { value: 0 },
      exitAt: { value: new T.Vector2() },
      impact: { value: new T.Vector2() },
      underneath: { value: 0 },
      frost: { value: frost },
      palms: { value: hands ?? [new T.Vector3(), new T.Vector3()] },
    };
    function material(frag) {
      return new T.ShaderMaterial({
        uniforms: u,
        side: T.DoubleSide,
        vertexShader: vertex,
        fragmentShader: common + frag,
      });
    }
    function mesh(parent, geo, mat, x, y, z, name) {
      const obj = new T.Mesh(geo, mat);
      obj.position.set(x, y, z);
      obj.name = name;
      parent.add(obj);
      return obj;
    }
    const ice = material(solid),
      water = material(sheet),
      granite = material(stone);
    water.transparent = true;
    water.depthWrite = false;
    const space = new T.Group();
    root.add(space);
    mesh(
      space,
      new T.PlaneGeometry(108, 126),
      material(ceiling),
      0,
      150,
      1.194,
      "Underside · trapped air",
    );
    const abyss = new T.BoxGeometry(100, 120, 15, 8, 12, 1);
    mesh(space, abyss, material(bed), 0, 150, -5.5, "Lake bed");
    const ringGeo = new T.BufferGeometry(),
      pts = [],
      tri = [],
      ringCount = 67;
    for (let i = 0; i < ringCount; i++) {
      const a = (i * 2 * Math.PI) / ringCount;
      for (const [radius, z] of [
        [1.12, 1.392],
        [1.02, 1.452],
        [0.97, 1.411],
        [0.946, 1.235],
        [1.037, 1.16],
      ]) {
        let r = radius + 0.053 * random();
        pts.push(
          Math.cos(a) * r,
          Math.sin(a) * r,
          z + 0.041 * (random() - 0.5),
        );
      }
      for (let j = 0; j < 4; j++) {
        const x = 5 * i + j,
          y = 5 * ((i + 1) % ringCount) + j;
        tri.push(x, y, x + 1, y, y + 1, x + 1);
      }
    }
    ringGeo.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    ringGeo.setIndex(tri);
    ringGeo.computeVertexNormals();
    const pools = [];
    for (let i = 0; i < 2; i++) {
      const group = new T.Group();
      root.add(group);
      pools.push(group);
      mesh(group, ringGeo, ice, 0, 0, 0, "Fresh rim");
      mesh(
        group,
        new T.CircleGeometry(1.045, 64),
        water,
        0,
        0,
        1.312,
        "Refracted opening",
      );
    }
    const chunks = [];
    for (let i = 0; i < 3; i++) {
      const poly = new T.Shape();
      // The basal edge is the hinge. The initial faces tessellate the aperture.
      poly.moveTo(0, 0);
      for (let k = 0; k <= 16; k++) {
        const a = ((k / 16 - 0.5) * 2 * Math.PI) / 3;
        poly.lineTo(1.026 * Math.cos(a), 1.026 * Math.sin(a));
      }
      poly.closePath();
      const geo = new T.ExtrudeGeometry(poly, {
        depth: 0.19,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.008,
        bevelThickness: 0.008,
      });
      geo.translate(-1, 0, -0.19);
      const group = new T.Group();
      group.rotation.z = (i * 2 * Math.PI) / 3 + 0.16;
      pools[0].add(group);
      chunks.push(mesh(group, geo, ice, 1, 0, 1.424, "Pressure plate " + i));
    }
    const rockGeo = new T.DodecahedronGeometry(1, 1);
    const rp = rockGeo.getAttribute("position");
    for (let i = 0; i < rp.count; i++) {
      let x = rp.getX(i),
        y = rp.getY(i),
        z = rp.getZ(i);
      const n = 1 + 0.065 * Math.cos(10 * x + 15 * y) * Math.sin(12 * z);
      rp.setXYZ(i, x * n, y * n, z * n);
    }
    rockGeo.computeVertexNormals();
    // Submerged scree anchors depth perception along the 40 m crossing. Keep
    // the swim lane clear. Bask the high edges in the narrow light shafts.
    const shoals = new T.InstancedMesh(
      rockGeo,
      material(`
      void main(){
        vec3 N=normalize(wn);
        vec2 p=rest.xy+rest.z*vec2(.77,1.1);
        float grit=f(p*48.);
        float a=f(p*vec2(3.7,13.61));
        float key=clamp(.29+.42*N.z+.19*N.x+.26*N.y,.0,1.);
        float beam=f(wp.xy*.45+clockT*.037);
        float caustic=pow(max(0.,1.-abs(beam-.61)),23.);
        vec3 c=vec3(.007,.024,.042)*(.36+a+grit*.43)*key;
        c+=vec3(.031,.119,.183)*caustic*key*key;
        gl_FragColor=vec4(attenuate(c),1.);
      }
    `),
      157,
    );
    const place = new T.Object3D();
    for (let i = 0; i < shoals.count; i++) {
      const side = i % 2 === 0 ? 1 : -1,
        bank = i < 74;
      const x = bank ? (12.9 + random() * 2.8) * side : random() * 16 - 8;
      const y = 120 + random() * 59;
      const h = bank ? 3.3 + random() * 1.38 : 1 + random() * 1.5;
      place.position.set(x, y, -4.13 - 0.33 * random());
      place.scale.set(
        bank ? 2.8 + random() : 1 + random(),
        1.15 + random() * 1.81,
        h,
      );
      place.rotation.set(
        0.21 * random(),
        -0.27 * side * random(),
        random() * 1.78,
      );
      place.updateMatrix();
      shoals.setMatrixAt(i, place.matrix);
    }
    shoals.computeBoundingSphere();
    shoals.name = "Scree bed";
    space.add(shoals);
    // Small broken sections of the north rim catch and split the moonlight.
    const calved = new T.InstancedMesh(rockGeo, ice, 33);
    for (let i = 0; i < calved.count; i++) {
      const a = (i * 6.283) / 33;
      place.position.set(
        0.983 * Math.cos(a),
        0.983 * Math.sin(a),
        1.376 + 0.053 * random() - 0.055 * s(0.44, 0.84, Math.sin(a)),
      );
      place.scale.set(
        0.087 + 0.079 * random(),
        0.065 + 0.115 * random(),
        0.033 + 0.041 * random(),
      );
      place.rotation.set(0.83 * random(), 0.38 * random(), a);
      place.updateMatrix();
      calved.setMatrixAt(i, place.matrix);
    }
    calved.computeBoundingSphere();
    calved.name = "Calved lip";
    pools[1].add(calved);
    // Shared vertices keep the soft frosted face continuous in close-up.
    // The perimeter falls below the water and the surrounding ice.
    function shelf(fragile) {
      const width = fragile ? 1.1 : 1.68,
        depth = fragile ? 1.08 : 2.34;
      const geo = new T.PlaneGeometry(
        width,
        depth,
        fragile ? 34 : 60,
        fragile ? 34 : 88,
      );
      const v = geo.attributes.position;
      for (let i = 0; i < v.count; i++) {
        const x = v.getX(i),
          y = v.getY(i) + depth * 0.5 - 0.209;
        const edge =
          s(0.318, 0.64, Math.abs(x)) + 1 - s(-0.1, 0.04, y) + s(1.47, 1.81, y);
        const z =
          lipHeight(x, y, fragile) +
          edge *
            (0.011 * Math.sin(38 * y + 71 * x) +
              0.009 * Math.sin(41 * y - 12 * x));
        v.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      return geo;
    }
    mesh(pools[1], shelf(false), granite, rockOffset, 0, 0, "Recovery ledge");
    const lip = mesh(pools[1], shelf(true), ice, 0, 0, 0, "Fragile first grip");
    // Rotate the breaking sheet about the buried edge rather than the
    // origin of the pool, so the first handhold drops into the water.
    lip.geometry.translate(0, -0.48, -1.45);
    // Each bubble rises in world space. At impact with the underside it
    // flattens and slides along it towards the illuminated northern breach.
    const gasGeo = new T.BufferGeometry(),
      seeds = new Float32Array(655 * 3);
    for (let i = 0; i < seeds.length; i++) seeds[i] = random();
    gasGeo.setAttribute("position", new T.BufferAttribute(seeds, 3));
    const gas = new T.Points(
      gasGeo,
      new T.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader: `
        uniform vec2 impact,exitAt;
        uniform float wetT;
        varying float strength,squash;
        void main(){
          float a=position.x*6.2831853;
          float r=position.z;
          float life=fract(wetT*(.17+.076*r)+position.y);
          float air=position.y<.33?1.:0.;
          vec2 centre=mix(cameraPosition.xy,impact,air);
          vec2 d=vec2(cos(a),sin(a));
          vec2 base=centre+d*(.16+r*r*mix(4.7,1.24,air));
          float phase=life*1.93;
          vec2 slide=exitAt-base;
          vec2 p=base+slide*min(1.,max(0.,phase-1.)*3.7/max(.001,length(slide)));
          p+=.048*vec2(sin(phase*19.+r*5.),cos(phase*12.+a));
          float h=min(distance(p,impact),distance(p,exitAt));
          float gap=1.-smoothstep(.87,1.,h);
          float z=min(1.14+gap*.143,-1.69+phase*2.86);
          squash=1.-.48*step(1.,phase);
          vec3 world=vec3(p,z);
          float dd=length(world-cameraPosition);
          float splash=1.-smoothstep(1.8,3.3,wetT);
          strength=(.57+.42*r)*smoothstep(.05,.41,dd)*(1.-smoothstep(2.,7.,dd))
             *smoothstep(.03,.13,life)*(1.-smoothstep(.87,1.,life))*mix(.66+splash*.34,splash,air);
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
          gl_PointSize=clamp((5.1+8.2*position.x*position.x)/max(.1,dd),1.,33.);
        }`,
        fragmentShader: `
        varying float strength,squash;
        void main(){
          vec2 p=gl_PointCoord*2.-1.;
          p.y/=squash;
          float r=length(p);
          if(r>1.)discard;
          float rim=pow(max(.0,1.-abs(r-.81)),8.);
          float glint=exp(-length(p+vec2(.24,.61))*11.);
          float k=.085+rim*.65+glint;
          gl_FragColor=vec4(vec3(.23,.54,.71)*(.31+k)+glint,k*strength);
        }`,
      }),
    );
    gas.frustumCulled = false;
    gas.name = "Rising air";
    root.add(gas);
    // A radial curtain of spray above the impact and around the knee.
    const splash = new T.Points(
      gasGeo,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: u,
        vertexShader: `
        uniform float wetT,underneath;
        uniform vec2 impact,exitAt;
        varying float opacity;
        void main(){
          float e=step(.001,underneath);
          float t=mix(wetT-.20,mod(underneath,1.4),e)-position.z*.17;
          float a=position.x*6.2831853;
          float rr=mix(.57,.97,position.y);
          vec2 dir=vec2(cos(a),sin(a));
          vec2 p=mix(impact,exitAt-vec2(.0,.36),e)+dir*(rr-.68*t*(.9+sin(a*23.)))*mix(1.,.54,e);
          float z=1.32+t*(1.3+position.y*1.62-4.91*t)*mix(1.,.48,e);
          vec3 at=vec3(p,z);
          float d=length(at-cameraPosition);
          opacity=step(0.,t)*step(1.328,z)*smoothstep(.1,.41,d)*(.26+.6*position.z);
          gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
          gl_PointSize=clamp(3.23*position.y/max(.1,d),1.,9.);
        }`,
        fragmentShader: `
        varying float opacity;
        void main(){
          float r=length(gl_PointCoord-.5);
          gl_FragColor=vec4(.37,.58,.79,(1.-smoothstep(.09,.51,r))*opacity);
        }`,
      }),
    );
    splash.frustumCulled = false;
    splash.name = "Wake · ice spray";
    root.add(splash);
    const droplets = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `
        varying vec2 q;
        uniform sampler2D frost;
        uniform float underneath;
        void main(){
          float y=underneath;
          vec2 p=q*vec2(19.,11.);
          p.y+=y*(.46+.48*sin(floor(p.x)*184.))*1.21;
          vec2 cell=floor(p);
          vec2 r=fract(p)-.5;
          float a=textureLod(frost,(cell+.5)/128.,0.).x;
          float d=length(r*vec2(1.,.76));
          float ring=exp(-abs(d-(.04+.24*a*a))*48.);
          float fade=smoothstep(.22,.54,distance(q,vec2(.5)))*(1.-smoothstep(.32,2.42,y));
          gl_FragColor=vec4(vec3(.21,.41,.54)*(.36-r.y),ring*step(.73,a)*fade*.46);
        }`,
      }),
    );
    droplets.frustumCulled = false;
    droplets.renderOrder = 18;
    droplets.name = "Water shedding";
    root.add(droplets);
    let disposed = false;
    function update(w, camera) {
      if (disposed) return;
      const t = w?.swim || 0,
        recovery = w?.knee || 0;
      root.visible = !!(
        w?.impact &&
        w?.hole &&
        w.player.y > 80 &&
        w.player.y < 288
      );
      if (!root.visible) return;
      // Animation time belongs to the hold, even after a pause or a retry.
      const broken = w.lipBreak
        ? s(0, 0.52, w.time - w.lipBreak.at)
        : +!!w.grabNum;
      u.clockT.value = w.time;
      u.wetT.value = t || 8;
      u.underneath.value = recovery;

      u.impact.value.fromArray(w.impact);
      u.exitAt.value.set(w.impact[0], w.hole[1]);
      pools[0].position.set(w.impact[0], w.impact[1], 0);
      pools[1].position.set(w.impact[0], w.hole[1], 0);
      lip.position.set(0, 0.48 - 0.31 * broken, 1.45 - 1.36 * broken);
      lip.rotation.x = broken * 1.63;
      lip.visible = broken < 1;
      for (let i = 0; i < 3; i++) {
        const d = Math.max(0, t - i * 0.07);
        const b = s(0.08, 0.97, d);
        const obj = chunks[i];
        obj.visible = t > 0 && d < 2.85;
        obj.rotation.y = -1.57 * b - d * 0.14;
        obj.rotation.x = i * 0.37 * b;
        obj.position.set(
          1 - 0.12 * b + 0.25 * d,
          0.07 * Math.sin(i * 41 + d) * b,
          1.424 +
            0.074 * Math.sin(Math.PI * b) -
            Math.max(0, d - 0.49) ** 2 * 2.54,
        );
      }
      splash.visible =
        (t > 0.16 && t < 1.11) || (recovery > 0 && recovery < 1.97);
      space.visible = t > 0 || (recovery > 0 && recovery < 2);
      gas.visible = t > 0.51;
      droplets.visible = recovery > 0 && recovery < 2.45;
      // Stay clear of the slab while surfacing and emerge through the waterline.
      if (t > 0.33 && t <= 1.25) {
        camera.position.z -= 0.21 * Math.sin(Math.PI * s(0.33, 1.14, t));
        camera.updateMatrixWorld();
      }
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      disposeTree(root, { scene, extraTextures: [frost] });
    }
    return { root, update, dispose };
  }
  return { create };
})();

export { Immersion04 };
