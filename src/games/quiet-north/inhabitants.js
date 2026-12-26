import { photographerCuff } from "./photographer-hand.js";
import { QN } from "./world.js";
import { NightShift } from "./hotel.js";
import { unpack } from "./assets.js";
import { guestRig } from "./hotel-rigs.js";
import { lcg32, mix as lerp, ramp } from "./math.js";

// Hotel Boreal. Surface deformation in metres, with local -Y
// facing the player. Update the welded cage BEFORE UV splits. Shadow pass,
// shading and bullet rays all read these same deformed triangles.
const Inhabitants = (() => {
  const { sin, cos, sqrt, PI, min, max } = Math;
  async function read(T, assets) {
    const [data, ...skins] = await Promise.all([
      unpack(assets.mesh),
      ...assets.maps.map((s) => new T.TextureLoader().loadAsync(s)),
    ]);
    for (const t of skins) {
      t.wrapT = t.wrapS = T.RepeatWrapping;
      t.anisotropy = 4;
      t.name = "Hotel • source colour " + skins.indexOf(t);
    }
    const len = new DataView(data).getUint32(0, true);
    const records = JSON.parse(
      new TextDecoder().decode(new Uint8Array(data, 4, len)),
    );
    const stream = ([o, n], type = Uint16Array) =>
      new type(data, len + 4 + o, n);
    function decodeActor(r) {
      return {
        name: r.name,
        rest: Float32Array.from(stream(r.verts, Int16Array), (x) => x / 11500),
        ptr: stream(r.ptr),
        ids: stream(r.ids, Uint8Array),
        weights: Float32Array.from(stream(r.weights), (x) => x / 65535),
        map: stream(r.map),
        tri: stream(r.index),
        st: Float32Array.from(stream(r.uv, Int16Array), (x) => x / 32767),
        part: stream(r.surface, Uint8Array),
        zone: stream(r.zone, Uint8Array),
        ao: stream(r.ao, Uint8Array),
        bones: r.bones,
      };
    }
    return { data: records.map(decodeActor), skins };
  }

  // Expand the static seam map after computing area-weighted welded normals.
  function surface(T, r) {
    const { map, tri, rest, part } = r,
      n = map.length;
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(n * 3),
      norm = new Float32Array(n * 3),
      skin = new Float32Array(n * 3);
    const v = new Float32Array(rest.length),
      normal = new Float32Array(rest.length);
    const points = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage);
    const normals = new T.BufferAttribute(norm, 3).setUsage(T.DynamicDrawUsage);
    const flat = Uint16Array.from(tri, (i) => map[i] * 3);
    const seam = Uint16Array.from(map, (i) => 3 * i);
    for (let i = 0; i < n; i++) {
      const j = seam[i];
      skin[3 * i] = rest[j];
      skin[3 * i + 1] = rest[j + 1];
      skin[3 * i + 2] = rest[j + 2];
    }
    geo.setAttribute("position", points);
    geo.setAttribute("normal", normals);
    geo.setAttribute("uv", new T.BufferAttribute(r.st, 2));
    geo.setAttribute("sourceP", new T.BufferAttribute(skin, 3));
    geo.setAttribute("materialId", new T.BufferAttribute(part, 1));
    geo.setAttribute("occlusion", new T.BufferAttribute(r.ao, 1, true));
    geo.setIndex(new T.BufferAttribute(tri, 1));
    // Covers the largest attacking pose. A broad phase for frustum and shot tests.
    geo.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 1.13), 2.61);
    function publish() {
      normal.fill(0);
      for (let i = 0; i < flat.length; i += 3) {
        const a = flat[i],
          b = flat[i + 1],
          c = flat[i + 2];
        const x = v[b] - v[a],
          y = v[b + 1] - v[a + 1],
          z = v[b + 2] - v[a + 2];
        const l = v[c] - v[a],
          m = v[c + 1] - v[a + 1],
          p = v[c + 2] - v[a + 2];
        const nx = y * p - z * m,
          ny = z * l - x * p,
          nz = x * m - y * l;
        normal[a] += nx;
        normal[a + 1] += ny;
        normal[a + 2] += nz;
        normal[b] += nx;
        normal[b + 1] += ny;
        normal[b + 2] += nz;
        normal[c] += nx;
        normal[c + 1] += ny;
        normal[c + 2] += nz;
      }
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const j = seam[i];
        pos[k] = v[j];
        pos[k + 1] = v[j + 1];
        pos[k + 2] = v[j + 2];
        const x = normal[j],
          y = normal[j + 1],
          z = normal[j + 2],
          q = 1 / sqrt(max(1e-18, x * x + y * y + z * z));
        norm[k] = x * q;
        norm[k + 1] = y * q;
        norm[k + 2] = z * q;
      }
      points.needsUpdate = true;
      normals.needsUpdate = true;
    }
    return { geo, pos, v, skin, publish };
  }

  const vertex = `
 attribute vec3 sourceP;
 attribute float materialId,occlusion;
 varying vec3 W,N,P;
 varying vec2 st;
 varying float part,contact;
 void main(){
    st=uv;P=sourceP;part=materialId;contact=occlusion;
    W=(modelMatrix*vec4(position,1.)).xyz;
    N=transpose(mat3(viewMatrix))*normalMatrix*normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
 }`;
  const fragment = `
 uniform sampler2D colorMap,bark,slate,lampDepth;
 uniform float lastPlate;
 uniform float t,lit,heat,signal,wound,dissolve,bleach,awake,siren,shadowOn,shadowMode,shadowTexel;
 uniform vec3 bo,bd,spark,scar,pulse,reflector;
 uniform vec4 injuries[8];
 uniform int injuryCount;
 uniform mat4 lampView;
 varying vec3 W,N,P;
 varying vec2 st;
 varying float part,contact;
 float visibility(vec3 n,float d){
   if(shadowOn<.5)return 1.;
   vec4 a=lampView*vec4(W+n*(.0047+.0019*d),1.);
   vec3 q=.5+.5*a.xyz/max(.01,a.w);
   if(q.z>=1.||min(q.x,q.y)<.001||max(q.x,q.y)>.999)return 1.;
   float ref=q.z-.000038-.00012/(1.+d*d);
   float v=0.;
   if(shadowMode<1.5){
     v+=step(ref,textureLod(lampDepth,q.xy,0.).r);
     v+=step(ref,textureLod(lampDepth,q.xy+vec2(shadowTexel,0.),0.).r);
     v+=step(ref,textureLod(lampDepth,q.xy-vec2(shadowTexel,0.),0.).r);
     v+=step(ref,textureLod(lampDepth,q.xy+vec2(0.,shadowTexel),0.).r);
     v+=step(ref,textureLod(lampDepth,q.xy-vec2(0.,shadowTexel),0.).r);
     return .067+v*(.933/5.);
   }
   for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
     float z=textureLod(lampDepth,q.xy+vec2(float(x),float(y))*shadowTexel,0.).r;
     v+=step(ref,z);
   }
   return .067+v*(.933/9.);
 }
 float spec(vec3 n,vec3 l,vec3 v,float r){
   float h=max(0.,dot(n,normalize(l+v)));
   return pow(h,r);
 }
 void main(){
   vec3 n=normalize(N),v=normalize(cameraPosition-W);
   if(dot(n,v)<0.)n=-n;
   vec3 lamp=bo-W;
   float d=max(.025,length(lamp));
   vec3 L=lamp/d;
   float litCone=-dot(L,bd);
   float beam=lit*(smoothstep(.935,.995,litCone)+1.52*smoothstep(.981,.999,litCone))/(.67+.024*d*d);
   if(beam>.002)beam*=visibility(n,d);
   float metal=0.,gold=0.,edgeLight=0.;
   vec3 raw=texture2D(colorMap,st).rgb;
   vec2 q=P.xz+P.yy*vec2(.456,.224);
   q+=vec2(.026,.031)*sin(16.4*P.zy+P.xx*1.1);
   vec3 pores=texture2D(slate,q*vec2(3.5,1.81)).rgb;
   float scuff=texture2D(bark,q*vec2(2.14,.88)).g;
   float dust=texture2D(slate,q*vec2(8.31,5.2)).b;
   float grain=.52*scuff+.23*pores.r+.25*dust;
   float edge=.80+.39*grain+.046*P.z-dissolve*1.46;
   if(edge<.001)discard;
   float grey=dot(raw,vec3(.25,.54,.21));
   float pits=smoothstep(.24,.81,grain);
   // The atlas is sampled in display space so we can control wax, aged
   // paper and dyed textiles separately in the same shadowed draw.
   float k=floor(part+.5);
   vec3 base=raw*raw;
   float wet=.029,gloss=27.,relief=.0011*grey;
   vec3 radiance=vec3(0.);
   float brushed=.78+.39*grain;
   if(k==0.){
      base=base*vec3(.86,.96,1.16)*brushed;
      wet=.014;
   }else if(k==1. || k==12.){
      base=base*vec3(.73,.84,1.01)*brushed*(k==12.?1.23:.86);
      relief=.0025*grey;
      wet=.017;
   }else if(k==2. || k==5. || k==9. || k==16.){
      gold=k==5.?1.:k==2.?.23:0.;
      if(k==9.)base=vec3(.94,1.,1.03)*grey*.87;
      if(k==5.)base*=vec3(2.14,1.78,1.31);
      if(k==16.)base=base*2.4+vec3(.017,.012,.008);
      wet=k==16.?.071:.32;
      gloss=k==9.?132.:83.;
      metal=.9;
      edgeLight=k==9.?.63:.19;
   }else if(k==3. || k==11.){
      base=base*vec3(.81,.84,.89)*brushed;
      #if GUEST == 0
        if(lastPlate>.0){
          if (P.x>.264 && P.z<.976 && k==3.) discard;
          float veins=abs(sin(83.*P.z+5.2*sin(39.*P.y)+1.3*grain));
          base=mix(base,vec3(.191,.146,.123)*(.34+.67*grey+.42*dust),.84);
          base*=.87+.17*grain+.09*veins;
        }
      #endif
      #if GUEST == 2
        // Follow the palm in bind space. The heel, three principal folds
        // and the tendons stay put as the individual knuckles articulate.
        vec2 palm=vec2(P.x,P.z-1.285)*10.;
        float u=palm.x,vv=palm.y+(pores.b-.5)*.039+.008*sin(23.*palm.x+palm.y*7.);
        float pad=length(vec2((u-.51)*.83,(vv-.24)*.63));
        float line=min(abs(pad-.43)*1.8,min(abs(vv-.755+.13*u-.21*u*u),abs(vv-.54-.27*u+.17*u*u)));
        float crease=(1.-smoothstep(.003,.021,line))*(1.-smoothstep(.39,.54,abs(u)))*smoothstep(.019,.18,vv)*(1.-smoothstep(.88,1.08,vv));
        float tips=smoothstep(1.45,2.25,vv)+.65*smoothstep(.55,.89,u);
        float tendon=pow(abs(cos(23.*u/max(.22,.64+vv*.42)+scuff)),17.)*smoothstep(-.56,.21,vv)*(1.-smoothstep(.14,.83,vv));
        float fold=abs(fract((vv+.49*u*u)*2.54+.02)-.5);
        float jointLine=(1.-smoothstep(.015,.069,fold))*smoothstep(.94,1.16,vv);
        base=(base*vec3(.92,1.63,2.21)+vec3(.114,.109,.123))*(1.+.097*tendon-.245*crease-.176*jointLine);
        base*=.976+.149*(grain-.45);
        base*=mix(vec3(1.),vec3(.66,.43,.69),min(tips,1.));
        base*=.29+.71*smoothstep(-1.63,-.14,vv);
        relief+=.00042*tendon-.00077*crease-.00061*jointLine;
      #endif
      if(k==11.)base=base*vec3(.94,1.21,1.33);
      wet=.076;gloss=49.;
   }else if(k==6.){
      base=base*vec3(1.57,1.59,1.68)*brushed;
      relief=.0072*grey;
      wet=.033;gloss=22.;
      radiance+=base*vec3(.49,.37,.28)*(.27+signal);
   }else if(k==7. || k==18.){
      base=base*vec3(.89,.94,1.03);
      wet=k==18.?.54:.092;gloss=k==18.?168.:66.;
      relief=k==18.?0.:.003*grey;
   }else if(k==8. || k==15. || k==14.){
      float cosA=clamp(dot(v,n),0.,1.);
      vec3 film=.68+.41*cos(6.283*(cosA*1.43+grey*.69)+vec3(1.74,0.,-.93));
      base*=k==8.?1.81*film+.41:k==14.?vec3(.94,.33,.32):vec3(.52,.56,.66);
      relief=.0024*grey;
      metal=k==14.?.15:.56;
      wet=k==14.?.129:.297;
      edgeLight=k==8.?.369:k==14.?.048:.23;
      gloss=k==8.?86.:136.;
      radiance+=film*base*.22*pow(1.-cosA,1.44);
   }else if(k==10.){
      base=vec3(.293,.179,.063);
      radiance=vec3(1.,.619,.21)*(.11+signal*(1.69+5.6*pow(max(.0,dot(n,v)),1.93)));
      wet=.28;gloss=122.;
   }else if(k==19.){
      base*=vec3(.73,1.03,1.38);
      wet=.14;gloss=112.;
   }else{
      base*=k==13.?.46:.76;
      wet=k==13.?.28:.039;gloss=k==13.?104.:32.;
   }
   // Bind-space damage follows the skinned surface through a twist or fall.
   // The lower edge of a tear darkens first. A fine run forms below it.
   float blood=0.;
   if(k!=5.&&k!=10.&&injuryCount>0){
     for(int j=0;j<8;j++){
       if(j>=injuryCount)break;
       vec3 delta=(P-injuries[j].xyz)/injuries[j].w;
       float rimNoise=.66*(pores.g-.45)+.39*(scuff-.4)+.26*(dust-.5);
       float hole=1.-smoothstep(.17,.93,length(delta)+rimNoise);
       delta.x+=.059*sin(16.*delta.z+3.*scuff);
       float drip=(1.-smoothstep(.04,.136,length(delta.xy)+rimNoise*.19))*
         smoothstep(-2.16,-1.22,delta.z)*(1.-smoothstep(-.43,.05,delta.z));
       blood=max(blood,max(hole,.91*drip));
     }
     blood*=1.-.72*metal;
     base=mix(base,vec3(.183,.0038,.0054)*(.49+.61*grey),blood);
     wet=mix(wet,.37,blood);
     relief-=.0081*blood;
     gloss=mix(gloss,83.,blood);
   }
   // Keep the cue local to the bulb and its scalloped reflector.
   #if GUEST == 0
     vec3 lampRay=reflector-W;
     float sq=max(.0001,dot(lampRay,lampRay));
     vec3 lightDir=lampRay*inversesqrt(sq);
     vec3 bulb=vec3(1.,.535,.231)*signal/(.032+sq);
     if(k==9. || k==2.)radiance+=bulb*(.017+.061*grey+.066*max(.0,dot(n,lightDir)));
     else if(k!=10.)radiance+=bulb*(base*.169*max(.08,dot(n,lightDir))+.032*wet*spec(n,lightDir,v,gloss));
   #endif
   vec3 dx=dFdx(W),dy=dFdy(W);
   vec3 mx=cross(dy,n),my=cross(n,dx);
   float det=dot(dx,mx);
   float h=relief+(.4*pores.r+.3*scuff+.25*dust+.24*grey)*mix(.0027,.00072,metal);
   vec3 g=(dFdx(h)*mx+dFdy(h)*my)*sign(det)/max(abs(det),.0000001);
   n=normalize(n-g/(1.+length(g))*.69);
   vec3 side=normalize(vec3(.74,-.3,.66)),sky=normalize(vec3(-.4,.59,.83));
   float rim=pow(1.-clamp(dot(n,v),.0,1.),2.42);
   float up=.5+.5*n.z;
   float occlude=.56+.44*smoothstep(3.14,3.94,W.z);
   float above=.21+.79*max(.0,dot(n,sky));
   float raking=max(.0,dot(side,n));
   vec3 key=vec3(.395,.177,.076);
   vec3 blue=vec3(.145,.287,.462);
   float wrap=max(0.,(.14+dot(n,L))*.88);
   vec3 c=base*(vec3(.065,.074,.091)*(.41+.59*up)+.45*blue*above+key*raking*.53)*occlude;
   c+=blue*(.016+.127*above)*rim*(.5+.88*grain);
   c+=wet*spec(n,sky,v,27.)*blue*1.71;
   c+=wet*spec(n,side,v,gloss)*key*(1.65+metal);
   c*=.614*(.73+.27*awake);
   vec3 torch=vec3(.821,.838,.812)*beam;
   c+=torch*(base*(.75-.44*metal)*(.1+.9*wrap)+wet*spec(n,L,v,gloss)*(.41+1.3*pits));
   // Reflection of the high windows in sharpened steel and old brass.
   vec3 ray=reflect(-v,n);
   float win=pow(max(0.,.41+.59*dot(ray,sky)),9.)+pow(max(0.,.28+.72*dot(ray,side)),16.);
   c+=vec3(.64,.77,.94)*edgeLight*(.019+(.061+.44*win+.22*rim)*(.54+.32*beam));
   c+=vec3(1.,.616,.205)*gold*(.039+.21*win+.037*beam);
   c*=mix(vec3(.16,.13,.11),vec3(1.),contact);
   c+=radiance;
   #if GUEST == 0
     if(lastPlate>0.) {
       float glint=spec(n,lightDir,v,33.);
       c+=vec3(1.,.57,.31)*signal*(base*.45+.052*rim+.063*glint)*(.18+.82*max(0.,dot(n,lightDir)))/(.11+sq);
       c+=vec3(.092,.143,.195)*(rim*.27+base*.57)*(.4+.6*up);
       if(lastPlate>10.44 && k!=10. && k!=9.) {
         float red=smoothstep(10.44,10.692,lastPlate)*(1.-smoothstep(.429,.71,abs(W.x+1.322)+.19*grain+.77*abs(W.y-210.88)));
         c=mix(c,c*vec3(.498,.068,.024)+vec3(.103,.003,.005)*(.104+.71*grey+.27*glint),red);
       }
     }
   #endif
   c+=pulse*(.013+.074*rim)*siren*(.48+grain);
   c+=(base+.18)*vec3(1.,.42,.123)*heat*(.14+max(.0,dot(n,normalize(spark-W))))/(1.+.28*distance(W,spark));
   float tear=length(scar-W);
   float cut=1.-smoothstep(.014,.095,tear-.044*(grain-.46));
   c*=vec3(1.)-vec3(.53,.87,.93)*cut;
   c+=vec3(.57,.021,.011)*wound*(.007+cut*.63);
   c+=vec3(.18,.013,.009)*blood*(.167+beam*.172);
   c+=vec3(.34,.062,.033)*(1.-smoothstep(.0,.046,edge));
   c+=vec3(.063,.111,.175)*bleach*rim;
   gl_FragColor=vec4(c+.005*vec3(.31,.54,.81)*min(1.,d*d/147.),1.);
 }`;

  function make(ctx, cast, i) {
    const { T, root, V, uniforms } = ctx,
      r = cast.data[i];
    const s = surface(T, r),
      bones = guestRig(T, r);
    const pulse = [
      V(0.74, 0.285, 0.096),
      V(0.72, 0.126, 0.039),
      V(0.272, 0.55, 0.79),
    ][i];
    const u = {
      ...uniforms,
      scar: { value: V(0, 0, -20) },
      injuries: { value: Array.from({ length: 8 }, () => new T.Vector4()) },
      injuryCount: { value: 0 },
      wound: { value: 0 },
      dissolve: { value: 0 },
      bleach: { value: 0 },
      awake: { value: 0 },
      siren: { value: 0 },
      pulse: { value: pulse },
      signal: { value: 0 },
      reflector: { value: V() },
      colorMap: { value: cast.skins[0] },
    };
    const mat = new T.ShaderMaterial({
      defines: { GUEST: i },
      uniforms: u,
      side: T.DoubleSide,
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    const actor = new T.Group(),
      mesh = new T.Mesh(s.geo, mat);
    // Keep the long palms and folded knees inside the narrowest passages.
    // The silhouette, skin attachments and exact shot rays share the scale.
    actor.scale.set(
      ...[
        [1.056, 1.056, 1.056],
        [1.229, 1.248, 1.499],
        [1.082, 1.082, 1.082],
      ][i],
    );
    actor.name = "Boreal • " + r.name;
    mesh.name = r.name;
    actor.add(mesh);
    const cuff = i === 0 ? photographerCuff(T, actor, u, r.bones) : null;
    root.add(actor);
    actor.visible = false;
    mesh.layers.enable(6);
    const shot = new T.Raycaster(),
      hits = [],
      ink = V();
    // Hit regions travel with the weighted triangles, including the glove
    // in flight and the hand that appears only between the two valves.
    const mark = r.zone,
      head = [],
      heel = [[], []],
      bulb = [],
      bulbAt = [0, 0, 0];
    const used = new Uint8Array(r.rest.length / 3);
    for (let j = 0; j < mark.length; j++) {
      const idx = r.map[j];
      if (used[idx]) continue;
      used[idx] = 1;
      if (i === 0 && r.part[j] === 10) bulb.push(idx * 3);
      if (mark[j] === 1 && (i !== 0 || r.part[j] === 6)) head.push(idx * 3);
      if (mark[j] === 2 && s.skin[j * 3 + 2] < 0.079)
        heel[s.skin[j * 3] > 0 ? 1 : 0].push(idx * 3);
    }
    const kinds = [
      "coat",
      "head",
      "legs",
      "arm",
      "wrist",
      "glove",
      "lining",
      "shell",
    ];
    function castRay(x, y, z, dx, dy, dz, limit) {
      if (!actor.visible || !mesh.visible) return;
      mesh.updateWorldMatrix(true, false);
      shot.ray.origin.set(QN.hallX + x, 190 + y, QN.hallZ + z);
      shot.ray.direction.set(dx, dy, dz);
      shot.far = limit;
      hits.length = 0;
      mesh.raycast(shot, hits);
      let best = null;
      for (let h of hits)
        if (h.distance > 0 && (!best || h.distance < best.distance)) best = h;
      if (!best) return;
      const { a, b, c } = best.face;
      const id = mark[b] === mark[c] ? b : a;
      const bary = best.barycoord;
      const site = [0, 1, 2].map((k) =>
        bary
          ? s.skin[3 * a + k] * bary.x +
            s.skin[3 * b + k] * bary.y +
            s.skin[3 * c + k] * bary.z
          : s.skin[3 * id + k],
      );
      return { range: best.distance, kind: kinds[mark[id]], vertex: id, site };
    }
    const local = V(),
      gap = [1, 1];
    const headAt = [0, 0, 0],
      feet = [0, 0, 0, 0, 0, 0];
    // Hold a pose only when the attack is interrupted. Normal strides and
    // movement stay in phase with their sound and damage windows.
    let prev = null,
      dodging = false,
      attacking = false,
      alive = false,
      flinched = false;
    let transition = -1,
      span = 0,
      prevClock = -1,
      published = false,
      prevX = NaN,
      prevY = NaN,
      prevYaw = NaN,
      prevHit = -1,
      prevAlert = -1,
      prevAttack = -1,
      prevDodge = -1,
      prevStagger = -1,
      from;
    function landmark(indices, out, base = 0) {
      let x = 0,
        y = 0,
        z = 0;
      for (let k of indices) {
        x += s.v[k];
        y += s.v[k + 1];
        z += s.v[k + 2];
      }
      local
        .set(x, y, z)
        .multiplyScalar(1 / indices.length)
        .applyMatrix4(actor.matrix);
      out[base] = local.x;
      out[base + 1] = local.y;
      out[base + 2] = local.z;
    }
    // Fold the elbows or stilts in as they pass a door jamb.
    function protect(g, h) {
      const u = cos(g.yaw),
        v = sin(g.yaw);
      for (let k = 0; k < 2; k++) {
        const q = k === 0 ? 1 : -1;
        const a = NightShift.trace(
          g.x,
          g.y,
          0.61,
          q * u,
          -q * v,
          0,
          0,
          1.32,
          h,
        ).dist;
        const b = NightShift.trace(
          g.x + 0.25 * v,
          g.y + 0.25 * u,
          1.1,
          q * u,
          -q * v,
          0,
          0,
          1.32,
          h,
        ).dist;
        gap[k] = ramp(min(a, b) / actor.scale.x, 0.29, 1.05);
      }
    }
    // The solver runs at 60 Hz. Never advance an animation from the draw
    // clock, which may be paused or replaying the same frame.
    function update(g, w, near) {
      actor.visible = near && g.death < 2.25;
      if (!actor.visible) {
        g.cast = null;
        g.focus = null;
        prev = null;
        published = false;
        return false;
      }
      const clock = g.clock + g.death;
      if (g.death >= 1.67) {
        mesh.visible = false;
        mesh.layers.disable(6);
        g.cast = null;
        g.focus = null;
        u.dissolve.value = ramp(g.death, 0.83, 1.72);
        storm.visible = true;
        storm.material.uniforms.clock.value = clock;
        prev = g;
        prevClock = clock;
        return false;
      }
      if (prev !== g || clock < prevClock || clock - prevClock > 0.24)
        transition = -1;
      else if (
        (alive && g.death) ||
        (attacking && !g.attack) ||
        (dodging && !g.dodge) ||
        (!flinched && g.hit > 0.68)
      ) {
        transition = clock;
        span = g.death ? 0.19 : dodging ? 0.129 : 0.088;
        from ??= new Float32Array(s.v.length);
        from.set(s.v);
      }
      const sleeping = !g.active && !g.death && !w.reel && published;
      const dirty =
        !published ||
        prev !== g ||
        (!sleeping && clock !== prevClock) ||
        g.x !== prevX ||
        g.y !== prevY ||
        g.yaw !== prevYaw ||
        g.hit !== prevHit ||
        g.alert !== prevAlert ||
        g.attack !== prevAttack ||
        g.dodge !== prevDodge ||
        g.stagger !== prevStagger;
      prevClock = clock;
      prev = g;
      prevX = g.x;
      prevY = g.y;
      prevYaw = g.yaw;
      prevHit = g.hit;
      prevAlert = g.alert;
      prevAttack = g.attack;
      prevDodge = g.dodge;
      prevStagger = g.stagger;
      dodging = !!g.dodge;
      attacking = !!g.attack;
      alive = !g.death;
      flinched = g.hit > 0.68;
      const rouse = ramp(g.alert, 0.04, 1.14),
        rage = g.attack
          ? ramp(g.attack, 0, 0.3) * (1 - ramp(g.attack - g.wind, 0, 0.28))
          : ramp(g.dodge, 0, 0.92);
      const f = g.clock;
      if (dirty) {
        actor.rotation.z = PI - g.yaw;
        actor.position.set(g.x, g.y, 0.012);
        protect(g, w.hall);
        const shotTime =
          w.reel?.id === (i === 0 ? "guest" : i === 1 ? "salon" : "ward")
            ? w.reel.t
            : 0;
        bones.pose(g, gap, shotTime);
        if (cuff) {
          cuff.visible = !!g.grab;
          if (cuff.visible) {
            cuff.matrix.fromArray(bones.links[14]);
            cuff.matrixWorldNeedsUpdate = true;
          }
        }
        bones.deform(s.v);
        if (transition >= 0) {
          const weight = ramp(clock - transition, 0, span);
          if (weight < 1)
            for (let k = 0; k < s.v.length; k++)
              s.v[k] = lerp(from[k], s.v[k], weight);
          else transition = -1;
        }
        // The leap must clear the floor. No vertical re-centring in flight.
        if (g.death) {
          // The planted limbs give way, then the trunk rolls onto a shoulder.
          // Rotate rigidly and find the actual support point on the boards.
          const contact = [0.705, 0.455, 0.807][i];
          const phase = ramp(g.death, contact * 0.23, contact);
          const bounce = max(0, g.death - contact);
          const roll =
            (phase - 0.122 * sin(bounce * 32) * Math.exp(-bounce * 14)) *
            (g.side || 1);
          const tilt = [0.556, 0.087, 0.144][i] * roll,
            c = cos(tilt),
            r = sin(tilt);
          const pivot = [0.49, 0.33, 0.6][i];
          let floor = Infinity;
          for (let j = 0; j < s.v.length; j += 3) {
            const a = s.v[j],
              b = s.v[j + 2] - pivot;
            s.v[j] = a * c + b * r + roll * 0.13;
            s.v[j + 2] = b * c - a * r + pivot;
            floor = min(floor, s.v[j + 2]);
          }
          actor.position.z -= floor * actor.scale.z;
        }
        actor.updateMatrix();
        s.publish();
        published = true;
        landmark(head, headAt);
        if (i === 0) {
          landmark(bulb, bulbAt);
          g.bulb = bulbAt;
          u.reflector.value.fromArray(bulbAt).add(root.position);
        }
        if (i < 2) {
          landmark(heel[0], feet);
          landmark(heel[1], feet, 3);
        }
      }
      mesh.visible = true;
      if (g.death > 1.38) mesh.layers.disable(6);
      else mesh.layers.enable(6);
      if (g.impact) {
        if (g.contact != null) {
          ink
            .fromArray(s.pos, g.contact * 3)
            .applyMatrix4(actor.matrix)
            .add(root.position);
          u.scar.value.copy(ink);
        } else
          u.scar.value.set(
            QN.hallX + g.x + g.impact[0],
            190 + g.y + g.impact[1],
            QN.hallZ + g.impact[2],
          );
      } else u.scar.value.set(0, 0, -20);
      u.injuryCount.value = g.injuries.length;
      for (let j = 0; j < g.injuries.length; j++) {
        const m = g.injuries[j],
          d = m.contact * 3;
        const radius = m.radius * (0.57 + 0.43 * ramp(w.time - m.t, 0, 0.73));
        const src = m.site;
        u.injuries.value[j].set(
          src?.[0] ?? s.skin[d],
          src?.[1] ?? s.skin[d + 1],
          src?.[2] ?? s.skin[d + 2],
          radius,
        );
      }
      g.focus = headAt;
      g.cast = castRay;
      if (i < 2) g.feet = feet;
      u.awake.value = rouse;
      u.wound.value = g.hit * (w.flashes ? 0.21 : 1);
      u.dissolve.value = ramp(g.death, 0.83, 1.72);
      u.bleach.value = g.bleach + 0.53 * g.stagger;
      u.siren.value = rage;
      storm.visible = !!g.death;
      storm.material.uniforms.clock.value = f + g.death;
      if (i === 0) {
        const pulse =
          w.reel?.id === "guest"
            ? ramp(w.reel.t, 2.1, 2.36) * (1 - ramp(w.reel.t, 2.37, 2.88))
            : 0;
        const poseLight =
          0.279 * ramp(g.alert, 0.1, 0.86) + pulse * (w.flashes ? 0.18 : 0.74);
        const exposure =
          ramp(g.attack, 0, g.lock) *
          (1 - ramp(g.attack, g.wind, g.wind + 0.24));
        const plate = w.reel
          ? 0
          : 0.72 * (g.charge || 0) ** 2 +
            2.41 * (1 - ramp(w.time - (g.firedAt ?? -10), 0, 0.205));
        u.signal.value =
          g.signal ??
          (poseLight +
            exposure * (w.flashes ? 0.22 : 0.88) +
            plate * (w.flashes ? 0.042 : 1)) *
            (1 - u.dissolve.value);
        if (i === 0 && g.exitTime != null) {
          const p = u.reflector.value;
          u.returnLamp.value.set(p.x, p.y, p.z, u.signal.value);
        }
      }
      return dirty;
    }

    const random = lcg32(817 + i * 211);
    const particles = new T.BufferGeometry();
    particles.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        Array.from({ length: 900 }, () => [
          random(),
          random(),
          random(),
        ]).flat(),
        3,
      ),
    );
    const storm = new T.Points(
      particles,
      new T.ShaderMaterial({
        uniforms: { ...u, clock: { value: 0 } },
        depthWrite: false,
        transparent: true,
        vertexShader: `uniform float t,dissolve,awake,clock;varying float a,b;
       void main(){
         float age=fract(position.z+.18*clock*(1.4+position.y));
         float angle=6.28*position.x+age*2.3+.91*position.y;
         float r=.113+position.y*.29+.084*sin(6.*age)+dissolve*(.16+position.y*.82);
         vec3 p=vec3(cos(angle)*r,sin(angle)*r*.76,age*2.19+dissolve*(1.95*position.y-.13));
         vec4 v=modelViewMatrix*vec4(p,1.);
         gl_Position=projectionMatrix*v;
         gl_PointSize=clamp((2.4+position.x*11.+dissolve*13.)/max(.11,-v.z),1.,16.);
         a=(.68+.27*position.y)*sin(3.14159*age)*(1.-smoothstep(.39,1.,dissolve))*(.13+awake*.56+dissolve);
         b=step(.875-.17*dissolve,position.y)*(.63+.31*sin(t*6.+angle));
       }`,
        fragmentShader: `uniform vec3 pulse;varying float a,b;void main(){
       vec2 q=gl_PointCoord-.5;
       gl_FragColor=vec4(mix(vec3(.003,.004,.006),pulse,b),a*(1.-smoothstep(.12,.51,length(q*vec2(1.52,1.)))));
     }`,
      }),
    );
    storm.frustumCulled = false;
    actor.add(storm);
    return { update };
  }
  return { read, make };
})();
export { Inhabitants };
