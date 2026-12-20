import { Inhabitants } from "./inhabitants.js";
import { winterLens } from "./lens.js";
import { QN } from "./world.js";
import { Summit04 } from "./summit.js";
import { NorthRelief } from "./alpine.js";
import { NorthLibrary } from "./library.js";
import { winterPass } from "./pass.js";
import { winterEncounters } from "./encounters.js";
import { Body04 } from "./body.js";
import { northPalma } from "./camera-hands.js";
import { transitHall } from "./hall.js";
import { Bridge04 } from "./bridge.js";
import { BorealLine } from "./funicular.js";
import { Prologue04 } from "./prologue.js";
import { Immersion04 } from "./immersion.js";
import { windowReach } from "./reach.js";
import { NorthPower } from "./power.js";
import { assets, unpack } from "./assets.js";
import { economyScale } from "./projection.js";

const QUALITY_TIERS = {
  low: {
    maxW: 1280,
    maxPx: 921600,
    maxDpr: 1,
    postMode: 0,
    shadowMode: 0,
    iceReflect: false,
    snowRatio: 0.55,
  },
  balanced: {
    maxW: 1600,
    maxPx: 1440000,
    maxDpr: 1,
    postMode: 1,
    shadowMode: 1,
    iceReflect: false,
    snowRatio: 0.8,
  },
  high: {
    maxW: 2048,
    maxPx: 2621440,
    maxDpr: 1.25,
    postMode: 2,
    shadowMode: 2,
    iceReflect: true,
    snowRatio: 1.0,
  },
};
const normalizeQuality = (q) =>
  q === true
    ? "low"
    : q === false
      ? "balanced"
      : q in QUALITY_TIERS
        ? q
        : "low";

// Open the graphics context while the packed streams and maps are in flight.
// The two extra steps are module startup and assembling the finished scene.
async function loadNorth(
  THREE,
  library,
  initialQuality = "low",
  progress = () => {},
  onAutoQuality = null,
) {
  let quality = normalizeQuality(initialQuality);
  const stats = { frames: 0, lensFrames: 0, backend: "WebGL 2", fps: 0 };
  const loader = new THREE.TextureLoader();
  // Defer context creation until all fetches have been submitted.
  const context = Promise.resolve().then(() => {
    const r = new THREE.WebGLRenderer({
      canvas: document.querySelector("#world"),
      alpha: false,
      antialias: false,
      powerPreference:
        quality === "high"
          ? "high-performance"
          : quality === "low"
            ? "low-power"
            : "default",
    });
    const g = r.getContext(),
      inf = g.getExtension("WEBGL_debug_renderer_info");
    const gpuName = inf
      ? String(g.getParameter(inf.UNMASKED_RENDERER_WEBGL))
      : "";
    const sw = /SwiftShader|llvmpipe|Basic Render/i.test(gpuName);
    const weak = sw || /Intel.*(?:UHD|HD)\s*Graphics/i.test(gpuName);
    return { r, sw, weak };
  });
  const lensJob =
    quality === "low"
      ? Promise.resolve(null)
      : context.then(({ r, sw }) =>
          sw ? null : winterLens(r.domElement, stats),
        );
  const jobs = [
    context,
    unpack(assets.room),
    unpack(assets.occlusion),
    unpack(assets.range),
    unpack(assets.hand),
    Inhabitants.read(THREE, assets.guests),
    ...assets.surface.map((url) => loader.loadAsync(url)),
    lensJob,
  ];
  let failed = false,
    loaded = 1;
  const total = jobs.length + 2;
  progress(loaded, total);
  const results = await Promise.all(
    jobs.map(async (job) => {
      const value = await job;
      if (!failed) progress(++loaded, total);
      return value;
    }),
  ).catch(async (error) => {
    failed = true;
    const lensFn = await lensJob.catch(() => null);
    lensFn?.dispose?.();
    const ctxObj = await context.catch(() => null);
    ctxObj?.r?.dispose();
    ctxObj?.r?.forceContextLoss();
    throw error;
  });
  const [
    { r: renderer, sw: software, weak: weakGpu },
    buffer,
    gridBytes,
    heightsBuffer,
    hand,
    actors,
    ...rest
  ] = results;
  results.length = 0;
  if (weakGpu && quality !== "low") {
    const accepted = onAutoQuality ? onAutoQuality("low") !== false : true;
    if (accepted) quality = "low";
  }
  const finish = rest.pop();
  const surface = rest;
  const gl = renderer.getContext();
  const inflight = [];
  try {
    const headerSize = new DataView(buffer).getUint32(0, true);
    const sceneData = JSON.parse(
      new TextDecoder().decode(new Uint8Array(buffer, 4, headerSize)),
    );
    const read = (ref, type = Float32Array) =>
      new type(buffer, 4 + headerSize + ref[0], ref[1]);
    // Reverse temporal and index deltas in place. Signed overflow is intentional.
    function unfold(data, stride) {
      for (let i = stride; i < data.length; i++) data[i] += data[i - stride];
      return data;
    }
    const lightData = new Uint8Array(gridBytes);
    if (lightData.length !== 80 * 100 * 60 * 4)
      throw Error("Incomplete interior light field");
    const roomLight = new THREE.Data3DTexture(lightData, 80, 100, 60);
    roomLight.minFilter = roomLight.magFilter = THREE.LinearFilter;
    roomLight.needsUpdate = true;
    const tinyLight3D = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1);
    tinyLight3D.needsUpdate = true;
    const [skyMap, slate, powder, bark, massif, fleece, bough] = surface;
    for (const map of [slate, powder, bark, massif]) {
      map.wrapS = THREE.RepeatWrapping;
      if (map !== massif) map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = 2;
    }
    const elevations = new Int16Array(heightsBuffer);
    skyMap.colorSpace = THREE.SRGBColorSpace;
    skyMap.wrapS = THREE.RepeatWrapping;
    skyMap.generateMipmaps = false;
    skyMap.minFilter = THREE.LinearFilter;
    fleece.generateMipmaps = false;
    fleece.minFilter = THREE.LinearFilter;
    renderer.setPixelRatio(1);
    const cap = software ? 1110 : 2560;
    let checkpoint = performance.now(),
      submitted = 0;
    // One tile of interpolated noise replaces per-fragment hashing in each octave.
    const noiseBytes = new Uint8Array(256 * 256);
    for (let j = 0, r = 232371; j < noiseBytes.length; j++) {
      r = (Math.imul(r, 1664525) + 1013904223) >>> 0;
      noiseBytes[j] = r >>> 24;
    }
    const lut = new THREE.DataTexture(noiseBytes, 256, 256, THREE.RedFormat);
    lut.wrapS = lut.wrapT = THREE.RepeatWrapping;
    lut.magFilter = lut.minFilter = THREE.LinearFilter;
    lut.needsUpdate = true;
    const economy = economyScale();
    let drawn = 0,
      dynamicScale = 1,
      avg = 33,
      lastCap = 30,
      lastResize = 0;
    let singlePass = false,
      softPost = false;
    const frustum = new THREE.Frustum(),
      pv = new THREE.Matrix4();

    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(54, 1, 0.023, 350);
    bough.anisotropy = 4;
    const U = {
      hotelPower: { value: 1 },
      bough: { value: bough },
      fleece: { value: fleece },
      iceScene: { value: null },
      iceProjection: { value: new THREE.Matrix4() },
      iceWeight: { value: 0 },
      slate: { value: slate },
      massif: { value: massif },
      powder: { value: powder },
      bark: { value: bark },
      beams: { value: [new THREE.Vector3(), new THREE.Vector3()] },
      directions: { value: [new THREE.Vector3(), new THREE.Vector3()] },
      felledPine: { value: 0 },
      light04: { value: 0 },
      echo04: { value: 0 },
      heat04: { value: new THREE.Vector3() },
      red04: { value: 0 },
      break04: { value: 0 },
      submerged: { value: 0 },
      impact04: { value: new THREE.Vector2() },
      opening04: { value: new THREE.Vector2() },
      edge04: { value: 0 },
      act: { value: 0 },
      shiftMix: { value: 0 },
      passageTime: { value: 0 },
      summitEye: { value: new THREE.Vector3() },
      sink: { value: -1 },
      climax: { value: -1 },
      maw: { value: 0 },
      strike: { value: -1 },
      reverie: { value: 0 },
      totality: { value: 0 },
      ascent: { value: 0 },
      stress: { value: 0 },
      plunge: { value: -1 },
      puncture: { value: new THREE.Vector2() },
      icePatches: { value: QN.icePatches.map((v) => new THREE.Vector4(...v)) },
      windMap: { value: lut },
      squall: { value: 0 },
      heightBase: { value: 0 },
      zenith: { value: 0 },
      still: { value: 0 },
      halo: { value: 0 },
      iceTime: { value: -99 },
      depress: { value: 0 },
      leaving: { value: -1 },
      trackBase: { value: new THREE.Vector2() },
      roomLight: { value: roomLight },
      tracks: { value: null },
      seconds: { value: 0 },
      tm: { value: 0 },
      skyMap: { value: skyMap },
      opening: { value: 0 },
      latch: { value: 0 },
      pulse: { value: 0 },
      torch: { value: 0 },
      lcd: { value: 0 },
      notebook: { value: 0 },
      shutter: { value: 0 },
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(242, 60, 44),
      new THREE.ShaderMaterial({
        uniforms: U,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 ray;void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: ` uniform float tm,squall,halo,zenith,totality,maw;uniform sampler2D skyMap,windMap;varying vec3 ray;
    void main(){vec3 n=normalize(ray);
    vec2 uv=vec2(.5+atan(n.x,n.y)/6.2831853,(.11+asin(n.z))/1.62);
    float aurora=smoothstep(.15,.44,n.z)*smoothstep(.02,.13,length(vec2(n.x+.11,n.z-.309)));
    uv.x+=aurora*(.0021*sin(tm*.45+uv.y*6.)-.006*sin(tm*.157));
    uv.y+=aurora*.0045*sin(uv.x*51.-tm*.18);
    vec3 axis=normalize(vec3(-.11,.944,.31));
    if(totality>0.){
      float r=length(n-axis);
      float spin=totality*(.35+maw*3.)*exp(-r*2.3);
      vec3 fl=n-axis*dot(n,axis);
      vec3 swirl=normalize(n+fl*(cos(spin)-1.)+cross(axis,fl)*sin(spin));
      uv+=vec2((atan(swirl.x,swirl.y)-atan(n.x,n.y))/6.2831853,(asin(clamp(swirl.z,-1.,1.))-asin(clamp(n.z,-1.,1.)))/1.62);
    }
    vec3 c=texture2D(skyMap,uv).rgb;
    c*=.83+.148*sin(tm*.53+uv.x*22.);
    float wave=.5+.5*sin(uv.x*74.+tm*.092+.76*sin(uv.x*154.+tm*.051));
    c*=vec3(.74,.97,1.09)*(.65+.46*halo);
    c+=vec3(.081,.017,.139)*aurora*wave*smoothstep(.08,.37,c.g)*(.71+zenith);
    vec2 cloud=n.xy/(.14+abs(n.z))*.088+vec2(tm*.00231,.008*sin(tm*.05));
    float stratus=texture2D(windMap,cloud*.148).r*.61+texture2D(windMap,cloud*.452).r*.25+texture2D(windMap,cloud*1.02).r*.14;
    float overcast=clamp(squall*1.15+.53*smoothstep(.47,.84,stratus)*(1.-smoothstep(.23,.63,n.z)),0.,1.);
    c=mix(c,vec3(.022,.036,.067)*(.53+.84*stratus),overcast*(.64+.25*smoothstep(.025,.11,length(n-axis))));
    c+=vec3(.042,.116,.112)*zenith*exp(-12.*abs(n.z-.17));
    c=mix(c,vec3(.027,.083,.146),1.-smoothstep(.025,.135,n.z));
    c+=.042*vec3(.74,.85,1.)*exp(-66.*abs(n.z-.084));
    vec2 front=n.xy/(.23+max(n.z,-.08))*.095+vec2(tm*.0027,tm*.00021);
    float deck=texture2D(windMap,front*.161).r*.46+texture2D(windMap,front*.37).r*.29+texture2D(windMap,front*.84).r*.14+texture2D(windMap,front*2.03).r*.11;
    float polar=exp(-length(n-axis)*5.4);
    vec3 nightCloud=mix(vec3(.009,.016,.039),vec3(.043,.084,.126),.36*deck+.64*(1.-smoothstep(.0,.52,n.z)));
    nightCloud*=.53+.71*deck;
    nightCloud+=vec3(.048,.103,.097)*polar*(1.27-deck);
    c=mix(c,nightCloud,squall*squall*.74);
    c+=vec3(.036,.093,.098)*polar*halo*(1.-.6*stratus);
    c*=mix(vec3(.33,.253,.342),vec3(.82,.76,.86),zenith*.69);
    if(totality>.0001){
      // A dark disc grows over the moon. The corona follows magnetic field lines.
      vec3 pole=normalize(vec3(-.11,.944,.31));
      vec3 cross1=normalize(cross(pole,vec3(0.,0.,1.)));
      vec2 r=vec2(dot(n,cross1),dot(n,cross(cross1,pole)));
      float d=length(n-pole);
      float a=atan(r.y,r.x);
      float sun=.026+.068*totality+maw*.98;
      float lensWarp=atan(r.y,r.x)+1.47*log(max(.001,d-sun+.064))-.31*tm;
      float lightArc=texture2D(windMap,vec2(.21*cos(lensWarp),.17*sin(lensWarp))+vec2(d*.4,tm*.013)).r;
      c+=vec3(.14,.21,.23)*totality*exp(-abs(d-sun)*8.)*smoothstep(.37,.81,lightArc);
      float roil=.46+.54*texture2D(windMap,vec2(.049*cos(a),.049*sin(a))+vec2(tm*.0081,d*.14)).r;
      float fray=texture2D(windMap,vec2(.26*cos(a),.26*sin(a))+tm*.002).r;
      float strands=.77+.23*sin(39.*a+4.7*roil+d*22.-tm*.39);
      float limb=abs(d-sun-.0029*roil);
      float edge=exp(-limb*236.)*(.58+.8*fray);
      float flare=exp(-limb*(12.+21.*(1.-fray)))*roil*roil*strands;
      vec3 glow=mix(vec3(.073,.31,.49),vec3(.754,.806,.93),smoothstep(.07,.117,sun));
      c*=1.-totality*vec3(.52,.83,.7);
      c+=totality*(vec3(1.04,1.21,1.32)*edge+glow*flare+.041*glow*exp(-4.*limb));
      c+=totality*vec3(.69,.84,.98)*exp(-170.*abs(r.y+.002)-7.*abs(r.x)) * max(0.,dot(n,pole));
      c=mix(c,vec3(.0011,.002,.006),totality*(1.-smoothstep(sun-.003,sun,d)));
    }

    gl_FragColor=vec4(c,1.);}`,
      }),
    );
    sky.renderOrder = 5;
    scene.add(sky);
    // The room and the separate cloth-bound book mesh see the same reflector.
    const torchFalloff = `
    float lamp(vec3 p,vec3 n,vec3 src,vec3 axis){
      vec3 d=p-src; float l=length(d);d/=max(.01,l);
      float a= dot(d,axis);
      float hot=smoothstep(.960,.998,a),ring=exp(-abs(a-.971)*389.);
      float radiance=.104*smoothstep(.864,.979,a)+.26*smoothstep(.932,.982,a)+.84*hot+.088*ring;
      return radiance*(.185+.815*max(0.,dot(n,-d)))/(.97+.062*l*l);
    }`;
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: U,
      vertexShader: `
    attribute vec4 paint;
    uniform float tm,squall,sink,leaving,depress; varying float twinRidge;uniform vec3 summitEye;
    varying vec3 world,N,albedo,objectCoord; varying float kind; varying float lifted;
    void main(){
      mat4 transform=modelMatrix;
      #ifdef USE_INSTANCING
        transform=modelMatrix*instanceMatrix;
      #endif
      twinRidge=step(modelMatrix[2].z,0.);objectCoord=position;
      world=(transform*vec4(position,1.)).xyz;
      if(depress>0.&&abs(position.z-1.02)<.0145&&abs(position.x)<.11&&abs(position.x)>.061&&abs(position.y-4.737)<.097){
        world.z-=depress*(4.803-position.y)*.181;
      }
      // Close subpixel gaps between bevels. Filter the grout in physical units below.
      if(abs(paint.a*255.-1.)<.4){
        float shift=.32*mod(floor(position.x*5.),3.);
        world.x=.2*round(position.x*5.);
        world.y=clamp(shift+1.2*round((position.y-shift)/1.2),0.,5.);
        if(position.y<.01)world.y=0.;
        if(position.y>4.99)world.y=5.;
      }
      if(abs(paint.a*255.-22.)<.4){
        float bend=smoothstep(.01,.56,position.z);
        world.x+=bend*(.018+.127*squall)*(.42+sin(tm*2.46+world.y*.74+world.x*.86)+.31*sin(tm*5.9+world.y*2.12));
      }
      if(abs(paint.a*255.-21.)<.4){
        // Dive below the snowfield at the camera-facing foot of each massif.
        world.z-=34.*(1.-smoothstep(34.,43.,position.y));
      }
      if(abs(paint.a*255.-19.)<.45&&paint.b<.57){
          float age=leaving-(paint.b<.31?2.19:2.86);
          float depression=smoothstep(.0,.124,age-.095*clamp((world.y-(world.y<100.?(paint.b<.31?32.422:33.093):(paint.b<.31?213.151:213.816)))*3.1,.0,1.));
          world.z+=(paint.g*255.-105.)*.00034235*depression;
          objectCoord.z=world.z;
      }
      lifted=0.;
       if(sink>0.){
         vec3 rel=world-summitEye;
         float radius=length(rel);
         float ridge=1.-step(.4,abs(paint.a*255.-21.));
         float nearGround=1.-smoothstep(2.,32.,radius);
         float crack=sin(.34*world.x+2.*sin(world.y*.17))*.45;
         float begin=mix(5.5+nearGround*3.35,2.9,ridge)+crack;
         float u=smoothstep(begin,begin+5.3,sink);
         if(u>0.){
           lifted=u;
           vec3 axis=normalize(vec3(-.11,.944,.31));
           vec3 lateral=rel-axis*dot(rel,axis);
           float a=u*u*.91;
           vec3 arc=cos(a)*lateral+sin(a)*cross(axis,lateral);
           world=summitEye+mix(dot(rel,axis),95.,u)*axis+arc*(1.-u);
         }
       }
       N=normalize(transpose(inverse(mat3(transform)))*normal);
      albedo=paint.rgb*paint.rgb;kind=paint.a*255.;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
      fragmentShader: `
    varying vec3 world,N,albedo,objectCoord; varying float kind; varying float lifted;
    varying float twinRidge;  uniform float reverie,sink,maw;uniform float tm,opening,latch,pulse,torch,lcd,notebook,squall,heightBase,zenith,still,halo,iceTime,totality,stress,plunge;
    uniform sampler2D slate,powder,bark,iceScene;uniform mat4 iceProjection;uniform float iceWeight;
    uniform vec4 icePatches[2];
    uniform vec2 puncture;
    uniform sampler2D skyMap,windMap;
    uniform vec2 trackBase;
    uniform highp sampler3D roomLight;
    uniform sampler2D tracks;uniform float seconds,leaving;
    float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float noise(vec2 p){return textureLod(windMap,(p+.5)/256.,0.).r;}
    float fall(vec3 v,float r){return 1./(1.+dot(v,v)*r);}
    float lamp(vec3 n,vec3 p,float r){vec3 l=p-world;return (.11+.89*max(0.,dot(n,normalize(l))))*fall(l,r);}
    float spot(vec2 v){return exp(-dot(v,v));}
    float fb(vec2 p){
      float a=noise(p)*.55;
      p=mat2(1.8,-1.23,1.23,1.8)*p;
      a+=.254*noise(p);
      p=mat2(1.87,-1.04,1.04,1.87)*p;
      return a+.196*noise(p);
    }
    uniform vec3 beams[2],directions[2],heat04;
    uniform float felledPine,light04,echo04,red04,submerged,break04,edge04;
    uniform vec2 opening04,impact04;
    ${Summit04.snowpack}
    ${torchFalloff}
    void main(){
      vec3 p=world,v=normalize(cameraPosition-p),n=normalize(N);if(dot(n,v)<0.)n=-n;
      float dist=distance(cameraPosition,p);
      int tag=int(kind+.4);
      if(tag==21&&twinRidge>.5)discard;
      if(tag==19){
        if(p.y>90.&&p.y<108.)discard;
        if(submerged>.5)discard;
        if(break04>.5&&(distance(p.xy,opening04)<1.04||distance(p.xy,impact04)<1.03))discard;
      }
      if(abs(p.x-2.11)<.034&&p.y>.172&&p.y<.383&&p.z>.5719&&p.z<.634)discard;
      if(sink>0.){
        float angular=length(-v-normalize(vec3(-.11,.944,.31)));
        if(angular<.025+.068*totality+.98*maw && (dist>6.||sink>10.)) discard;
        if(sink>7.1 && tag!=21){
          // Let the last ground split below the camera, clear before the dive.
          float dissolve=smoothstep(7.1,9.,sink);
          if(dissolve>fb(objectCoord.xy*.37+objectCoord.z*.023)*.78)discard;
        }
        if(lifted>.13){
          float cracks=fb(objectCoord.xy*.22+objectCoord.z*.05);
          if(lifted>.15+.43*cracks)discard;
        }
      }
      vec3 a=albedo;
      float rim=pow(1.-abs(dot(n,v)),3.);
      vec3 color=vec3(0.);
      vec3 warm=vec3(1.,.74,.53);
      vec3 cold=vec3(.36,.64,1.);
      vec3 mint=vec3(.015,1.,.71);
      vec3 moon=normalize(vec3(.328,1.,.483));
      bool exterior=p.x<-.087||p.y>5.08||p.z>3.22||p.x>4.11;
      vec2 cloth=vec2(p.x*.73+p.y*.68,p.z*.96+p.x*.24-p.y*.36);
      float pixel=length(fwidth(cloth));
      if(tag==1||tag==2){
        // Local length follows the north-facing axis of the porcelain tiles.
        vec2 co=tag==1?p.yx:vec2(p.y+p.x,p.z+.05*p.y);
        if(tag==2&&abs(n.x)>.8)co=vec2(p.z,p.y);
        float offset=fb(co*vec2(1.36,5.63))-.5;
        float pores=fb(co*vec2(17.,274.)+vec2(0.,offset*4.));
        float ring=.5+.5*sin(co.y*461.+offset*53.+4.*pores);
        float grain=noise(co*vec2(3.,103.)+offset*2.);
        a*=.55+.48*pores+.31*grain+.112*ring;
        if(tag==1){
          n=normalize(n+.058*vec3(grain-.5,.2*(pores-.5),0.));
          float column=floor(co.y*5.);
          float run=(co.x-.32*mod(column,3.))/1.2;
          vec2 joint=abs(fract(vec2(co.y*5.,run)+.5)-.5)*vec2(.2,1.2);
          vec2 filterWidth=max(fwidth(co.yx),vec2(.0001));
          vec2 grout=1.-smoothstep(vec2(0.),.0012+.59*filterWidth,joint);
          a*=(.96+.11*hash(vec2(column,floor(run))))*(1.-.36*max(grout.x,grout.y));
        }
      }
      if(tag==8||tag==12||tag==14||tag==15||tag==17){
        vec2 coord=abs(n.z)>.75?p.xy:cloth;
        float speck=noise(coord*584.);
        float knit=.5+.5*sin(coord.x*963.+1.4*sin(coord.y*1271.))*cos(coord.y*1179.);
        float detail=mix(.5,knit,1.-smoothstep(.0008,.003,pixel));
        a*=.69+.17*detail+.42*speck;
        if(tag==15){
          vec2 quilt=mat2(.707,.707,-.707,.707)*coord*7.43;
          vec2 cells=abs(fract(quilt)-.5);
          float hem=max(cells.x,cells.y);
          a*=.89+.26*smoothstep(.43,.46,hem)-.44*smoothstep(.462,.496,hem);
          a*=.9+.194*noise(coord*vec2(89.,243.));
        }
        if(tag==8){
          float seam=abs(fract((coord.x+.007*sin(39.*coord.y))*27.)-.5);
          float ribs=noise(coord*vec2(1772.,89.));
          a*=.78+.33*ribs+.16*smoothstep(.434,.482,seam);
          n=normalize(n+vec3(.043*(ribs-.5),.03*(detail-.5),.04*(speck-.5)));
        }
        if(tag==14)a*=.87+.33*fb(p.xy*112.);
        if(tag==17)a*=.62+.39*smoothstep(.0,1.,abs(n.y));
        if(tag==12){
          vec2 folds=vec2(p.x+p.y*.69,p.z+p.y*.31);
          float aged=fb(folds*vec2(13.,32.));
          n=normalize(n+vec3(speck-.5,detail-.5,aged-.5)*.084);
          a*=.77+.43*aged;
        }
      }
      if(exterior){
        float ndl=max(0.,dot(n,moon));
        float slope=.79+.22*noise(p.xy*1.67+p.z*.47);
        float edge=.09+.069*cos(p.y*1.02+.32*tm)+.048*sin(p.x*3.1+p.y*1.82);
        float pathX=-1.20+smoothstep(23.,48.,p.y)*(3.66*sin(p.y*.064)+1.73*cos(p.y*.117))*(1.-smoothstep(68.,86.,p.y)+smoothstep(220.,269.,p.y));
        float trough=1.-.33*smoothstep(1.4,5.1,abs(p.x-pathX));
        color=a*(vec3(.092,.166,.347)*(.184+.85*ndl)+vec3(.008,.096,.109)*max(0.,n.z)*trough+edge*vec3(.036,.12,.174))*slope;
        color+=vec3(.003,.012,.018)*rim;
        if(tag==2){
          vec3 fibre=texture2D(bark,vec2(p.x+.76*p.y,p.z)*.85).rgb;
          color*=.38+1.15*fibre.b+.41*fibre.r;
          color+=vec3(.003,.004,.005)*smoothstep(.46,.81,fibre.r);
        }
        if(tag==10){
          // Object-scale scan. Weight the tangent frames, rather than stretching a
          // planar projection down the sides of a boulder. World anchored snow line.
          vec3 weights=pow(abs(n),vec3(4.));
          weights/=max(.001,weights.x+weights.y+weights.z);
          vec3 v1=texture2D(slate,p.zy*.475).rgb,v2=texture2D(slate,p.xz*.475).rgb,v3=texture2D(slate,p.xy*.475).rgb;
          vec3 rock=v1*weights.x+v2*weights.y+v3*weights.z;
          vec3 stoneNormal=normalize(n+1.55*(
             vec3(.0,v1.g-.5,v1.r-.5)*weights.x+vec3(v2.r-.5,.0,v2.g-.5)*weights.y+vec3(v3.r-.5,v3.g-.5,.0)*weights.z));
          vec2 ledge=p.xy+vec2(.77,.51)*p.z;
          float shale=fb(3.7*ledge);
          float damp=smoothstep(.13,.66,rock.b+shale*.26-.07);
          float wear=texture2D(powder,ledge*.88).b;
          float coat=smoothstep(.38,.59,.73*n.z+.27*stoneNormal.z+.56*(shale-.48)+.32*(wear-.5)-.045);
          vec3 granite=mix(vec3(.003,.004,.009),vec3(.036,.041,.049),damp)*(.32+1.03*rock.b);
          float l=.32+.86*max(0.,dot(stoneNormal,normalize(vec3(-.53,.44,.72))));
          color=mix(granite*l,vec3(.145,.226,.301)*(.53+.62*wear)*(.64+.44*shale)*(.52+.61*max(0.,dot(n,moon))),coat);
          color+=vec3(.011,.022,.026)*pow(max(0.,dot(stoneNormal,normalize(moon+v))),12.)*(1.-coat)*damp;
          color*=.59+.41*smoothstep(.03,.66,objectCoord.z+.29);
          n=mix(stoneNormal,n,coat);
        }else if(tag==21){
          vec2 rock=objectCoord.xz+vec2(.61,.38)*objectCoord.y;
          float grain=fb(rock*vec2(4.21,1.73)),ledges=fb(rock*vec2(.78,.27)+grain*.29);
          float strata=fb(rock*vec2(2.7,8.2)+.91*grain);
          float snowpack=smoothstep(.51,.73,n.z+.54*(grain-.42)+.62*(ledges-.5)+.29*(strata-.5)+.007*objectCoord.z);
          vec3 ridges=mix(vec3(.008,.019,.043),vec3(.142,.238,.356),snowpack);
          color=ridges*(.3+.78*max(0.,dot(n,normalize(vec3(-.67,.08,.71)))))*(.29+.68*ledges+.32*grain+.44*strata);
        }else if(tag==7||tag==19){
          if(tag==19){
            vec2 q=p.xy;
            // Packed physical normal + compacted height at two incommensurate
            // scales. The texture follows the ground instead of the viewer.
            vec3 crust=texture2D(powder,mat2(.45,.13,-.13,.45)*q).rgb;
            vec3 sweep=texture2D(powder,mat2(.103,-.13,.169,.084)*q+.46).rgb;
            vec2 detail=(crust.xy-.5)*.78+(sweep.xy-.5)*.45;
            float drift=.32*fb(q*vec2(1.6,3.46))+.68*sweep.b;
            float texture1=crust.b;
            float crystals=noise(q*376.);
            float near=1.-smoothstep(3.,19.,dist);
            float glitter=pow(max(.0,crystals),30.)*(.28+.72*abs(sin(13.*dot(v,moon)+q.x)));
            float shadow=fb(q*vec2(.53,.42)+.16*drift);
            float ripple=fb(q*vec2(.73,9.3)+vec2(0.,2.68*drift));
            vec3 powderN=normalize(n+vec3(detail,0.));
            float sparkle=max(0.,dot(powderN,normalize(vec3(.41,.82,.372))));
            float sharp=pow(max(0.,dot(powderN,normalize(v+moon))),26.);
            float detailAO=smoothstep(.04,.64,crust.b*.7+sweep.b*.3);
            float underPines=smoothstep(.55,4.23,abs(q.x-pathX));
            float canopy=fb(vec2(q.x*.63+q.y*.29,q.y*.83)+.37*drift);
            float occult=smoothstep(.16,.91,1.-a.r)*(.29+.41*canopy);
            float skylight=.53+.47*powderN.z;
            vec3 diffuse=vec3(.039,.077,.134)*skylight+vec3(.151,.217,.293)*sparkle;
            color=diffuse*(.58+.42*detailAO)*(.60+.55*shadow+.22*drift+.17*texture1)*(.88+.24*ripple);
            color+=vec3(.07,.148,.164)*sharp*detailAO*halo;
            color*=(1.-.38*occult)*(.26+.74*sqrt(a.r));
            // The pine bridges two banks. Keep the soft shadow on the snow as
            // the bole reaches the far side, leaving room to crawl below it.
            if(abs(p.y-70.)<2.3&&felledPine>.001){
              float trunkY=69.78+.108*sin(.7*(p.x-pathX+4.15))-.04*sin(1.93*p.x);
              float reach=smoothstep(-4.52,-3.72,p.x-pathX)*(1.-smoothstep(-4.12+10.1*felledPine,-3.12+10.1*felledPine,p.x-pathX));
              float across=abs(p.y-trunkY+.21);
              color*=1.-reach*(.11*exp(-.89*across*across)+(.24+.09*drift)*exp(-7.78*across*across))*sqrt(felledPine);
            }
            // Soft amber falloff from the caged lamp next to the report.
            if(abs(p.y-89.6)<4.4)color+=vec3(.21,.083,.02)*lamp(powderN,vec3(-.243,89.595,3.129),1.31)*(.57+.63*drift);
            color*=1.-.53*smoothstep(.33,.8,canopy)*underPines;
            color*=mix(1.,.74,smoothstep(1.54,4.9,abs(p.x-pathX)));
            color+=near*vec3(.42,.68,.73)*(.006*crystals+glitter*.073)*(.36+.64*(1.-smoothstep(.001,.012,pixel)));
            float scour=fb(vec2(q.x*4.15,q.y*46.)+drift*7.);
            color*=.93+.14*scour;
            if(a.b<.34&&leaving>2.18){
               vec3 face=normalize(cross(dFdx(p),dFdy(p)));
               float compaction=1.-smoothstep(-.031,-.002,p.z-heightBase);
               float sinkArt=clamp((105.-sqrt(a.g)*255.)/79.,-.39,1.);
               float imprint=smoothstep(0.,.167,leaving-(a.b<.1?2.19:2.86));
               float ridge=dot(face,normalize(vec3(-.50,.76,.42)));
               color*=mix(1.,(.77+.53*ridge)*(1.-.632*sinkArt),imprint);
               color+=imprint*pow(max(0.,ridge),5.)*vec3(.016,.025,.041);
            }
            vec2 uvFoot=(q-trackBase)/vec2(10.,17.);
            if(all(greaterThan(uvFoot,vec2(0.)))&&all(lessThan(uvFoot,vec2(1.)))){
              vec4 printData=texture2D(tracks,uvFoot);
              float mark=printData.r*smoothstep(0.,.14,seconds-(24.+printData.g*16.));
              color*=1.-.84*mark;
              color+=mark*printData.b*vec3(.058,.093,.15);
              color+=vec3(.011,.021,.031)*max(0.,texture2D(tracks,uvFoot+vec2(0.,.0014)).r-printData.r);
            }
            // Aurora and lunar disc reflected in the ice. The second pulse lags behind.
            float ice=smoothstep(110.,123.,q.y)*(1.-smoothstep(172.,187.,q.y))*(1.-smoothstep(13.,19.,abs(q.x)));
            if(ice>0.){
              vec3 rr=reflect(-v,normalize(vec3(.021*(texture1-.5),.022*(ripple-.5),1.)));
              vec2 uv=vec2(.5+atan(rr.x,rr.y)/6.2831853,(.11+asin(clamp(rr.z,-1.,1.)))/1.62);
              uv+=vec2(.004*(drift-.5)+.003*sin(q.y+tm*.4),.007*(ripple-.5));
              vec3 refl=textureLod(skyMap,uv,1.7).rgb;
              if(iceWeight>.001){
                vec4 clip=iceProjection*vec4(p.xy,1.42,1.);
                vec2 pos=.5+.5*clip.xy/max(.0001,clip.w);
                vec2 st=pos+.013*detail+.003*vec2(ripple-.5,drift-.5);
                float margin=max(abs(pos.x-.5),abs(pos.y-.5));
                vec3 env=texture2D(iceScene,clamp(st,.002,.998)).rgb;
                float fresnel=clamp(1.-abs(v.z),0.,1.);
                refl=mix(refl,env*vec3(1.31,1.12,1.31),iceWeight*smoothstep(.22,.94,fresnel)*(1.-smoothstep(.41,.495,margin))*.96);
              }
              float veining=abs(fract(q.y*.21+.29*q.x+.78*drift+.084*texture1)-.5);
              float fissure=1.-smoothstep(.002,.015,veining);
              float circle=length(q-vec2(-1.21,141.9));
              float waveTime=iceTime>=4.?iceTime-4.:iceTime;
              float ring=exp(-abs(circle-1.7*max(waveTime,.0)-.22*(drift-.5))*14.)*step(.0,iceTime)*(1.-smoothstep(3.,4.,waveTime));
              vec2 fan=q-vec2(-1.21,141.9);
              float spokes=abs(sin(5.*atan(fan.y,fan.x)+.57*drift+.21*texture1));
              float spread=smoothstep(.0,1.25,iceTime)*(1.-smoothstep(1.7,6.5,circle));
              fissure+=spread*(1.-smoothstep(.001,.041,spokes));
              float sheen=.16+.69*pow(1.-max(0.,v.z),2.);
              vec3 frozen=vec3(.006,.022,.043)+refl*sheen*vec3(.36,.53,.66)+vec3(.147,.289,.344)*(ring+.17*fissure+.022*crystals);
              frozen+=vec3(.31,.57,.61)*exp(-112.*distance(rr,vec3(.09+.13*sin(tm*.41),.94,.31)))*still;
              vec2 cell0=(q-icePatches[0].xy)/icePatches[0].zw;
              vec2 cell1=(q-icePatches[1].xy)/icePatches[1].zw;
              float radius=min(length(cell0),length(cell1));
              float floes=fb(q*vec2(.96,.83));
              float lip=radius+.109*(drift-.49)+.052*(texture1-.51)+.21*(floes-.51);
              float thin=1.-smoothstep(.957,1.04,lip);
              float rimIce=exp(-abs(lip-1.)*68.);
              vec2 loc=q-puncture;
              float lens=atan(loc.y,loc.x);
              float reach=length(loc)+.24*(drift-.52);
              float seams=abs(sin(7.*lens+drift*.88+1.27*sin(3.*lens)+.13*texture1));
              float splits=abs(sin(7.2*reach+3.7*drift+.47*texture1+sin(13.*lens)));
              float fault=(1.-smoothstep(.014,.064,seams))+.6*(1.-smoothstep(.01,.069,splits));
              float warning=smoothstep(.0,.18,stress)*(1.-smoothstep(1.+8.37*stress,2.8+8.36*stress,reach));
              vec3 water=vec3(.002,.010,.018)+refl*.052+vec3(.021,.068,.085)*(.41*drift+.18*texture1);
              water+=vec3(.081,.13,.17)*(.9*fissure+.18*crystals+.31*ring);


               frozen=mix(frozen,water,thin);
              frozen+=vec3(.23,.56,.63)*rimIce*(.45+.23*drift);
              frozen+=vec3(.32,.66,.81)*min(1.,fault)*warning*(.29+.69*stress);
              float safeBand=smoothstep(1.05,1.44,lip)*(1.-smoothstep(1.81,2.5,lip));
              frozen+=vec3(.073,.123,.146)*safeBand*(.32+.65*drift+.21*texture1);
              if(all(greaterThanEqual(uvFoot,vec2(0.)))&&all(lessThan(uvFoot,vec2(1.)))){
                vec4 tread=texture2D(tracks,uvFoot);
                frozen=frozen*(1.-.79*tread.r)+.20*tread.r*vec3(.76,.89,.93);
              }
              color=mix(color,frozen,ice*(1.-(1.-thin)*.78*smoothstep(.54,.81,drift+texture1*.093)));
              if(plunge>=0.){
                vec2 offset=q-puncture;
                float angle=atan(offset.y,offset.x);
                float hole=length(offset)*(.98+.072*cos(7.*angle)+.11*cos(4.*angle))+.07*texture1;
                float open=smoothstep(0.,.36,plunge)*1.12;
                if(hole<open){
                  float glare=pow(max(0.,1.-abs(hole-open)*2.51),3.);
                  vec3 deep=vec3(.0018,.006,.011)+refl*.049*(.55+texture1);
                  color=deep+vec3(.025,.09,.14)*glare*(.54+ripple);
                }
                color+=vec3(.27,.62,.79)*exp(-31.*abs(open-hole));
              }
            }
            color*=vec3(.82,.92,.94);
            color+=vec3(.019,.042,.037)*halo*max(0.,n.z)*(.42+.6*texture1);
          }else {
            float needles=fb(cloth*vec2(54.,93.));
            color*=.54+.64*needles;
            if(p.z>.8&&dist<21.)color*=.84+.19*needles;
          }
        }
        if(tag==22){
          color*=.74+.47*noise(cloth*74.);
          color+=vec3(.009,.012,.015)*(.3+rim);
        }
        if(tag==11){color*=.52+.68*noise(cloth*118.);color+=vec3(.002,.008,.009)*max(0.,n.z);}
        float layer=1.-exp(-.017*max(0.,dist-4.));
        float mist=exp(-.21*abs(p.z-heightBase-1.13))*smoothstep(6.,39.,dist);
        float depth=.33+.63*fb(p.xy*.147+vec2(.015*tm,0.));
        color=mix(color,vec3(.019,.043,.079),.72*layer);
        color=mix(color,vec3(.084,.17,.265),mist*depth*.66);
        color+=vec3(.003,.013,.017)*smoothstep(36.,76.,dist)*smoothstep(9.,23.,p.z-heightBase);
        if(tag!=21)color=mix(color,vec3(.044,.086,.119),smoothstep(24.,67.,dist)*.77);
        float screenFog=1.-exp(-max(0.,dist-.91)*squall*squall*(.032+.027*depth));
        float fogBelt=exp(-abs(p.z-heightBase-.77)*1.26)*smoothstep(3.2,16.,dist);
        float rolling=fb(vec2(p.x*.113+p.y*.084+tm*.092,p.z*.66+p.y*.027));
        float haze=clamp(screenFog+fogBelt*(.038+.76*squall)*rolling,0.,1.);
        color=mix(color,vec3(.030,.060,.094)*(.61+.52*rolling),haze);
        if(tag==19&&p.y>181.&&p.y<220.&&n.z<.81){
          vec2 wall=p.yz*.147+vec2(.062,.13)*p.x;
          vec3 face=texture2D(slate,wall).rgb;
          float ledges=fb(wall*vec2(1.3,6.1));
          vec3 facet=mix(vec3(.011,.018,.029),vec3(.132,.215,.3),smoothstep(.28,.81,n.z+.36*(ledges-.5)+.47*(face.b-.5)));
          color=mix(color,facet*(.53+face.b),.72*(1.-haze));
        }
        if(totality>0.){
          color*=1.-totality*vec3(.19,.57,.44);
          color+=vec3(.13,.043,.013)*totality*pow(max(.0,dot(n,vec3(-.2,.69,.69))),4.);
        }
        if(zenith>.0){
          float basin=smoothstep(3.5,14.1,heightBase-p.z)*zenith;
          vec2 fogUV=v.xy/max(v.z,.042)*.083+vec2(.005*tm,.0);
          float vapour=texture2D(windMap,fogUV*.22).r*.65+texture2D(windMap,fogUV*.77).r*.35;
          color=mix(color,vec3(.039,.088,.141)*(.72+.51*vapour),basin);
        }
        // Restrict reflected sky light on snow. Preserve detail in travel lanes and thin ice.
        float valley=smoothstep(.8,4.7,abs(p.x-pathX));
        float lakeBand=smoothstep(109.,121.,p.y)*(1.-smoothstep(174.,185.,p.y));
        float level=mix(.389-.191*valley,.49,lakeBand);
        level=mix(level,.85,zenith);
        color*=level*vec3(1.01,.898,.91);
        if(tag==21&&sink>1.7){
          float grain=fb(p.xy*.4);
          float lines=fb(objectCoord.xy*.072+vec2(objectCoord.z*.116,.23*grain));
          float ink=smoothstep(1.7,6.,sink+grain*1.7-1.65);
          color=mix(color,vec3(.081,.115,.152)*(.58+.63*lines)*(.50+.52*grain+.29*n.z),.52*ink);
        }
        if(tag==13)color+=vec3(.065,.083,.094)*pow(max(0.,dot(reflect(-v,n),normalize(vec3(.33,-.52,.79)))),22.);
      }else{
        vec4 visibility=texture(roomLight,(p+n*.046)/vec3(4.,5.,3.));
        float occl=.19+.81*visibility.a;
        float sideLight=.17+.83*visibility.g;
        float windowLight=.15+.85*visibility.b;
        vec3 toWindow=vec3(2.,4.76,1.74)-p;
        float s=abs(p.x-2.)-1.102;
        float slit=spot(vec2(s*4.75,(4.96-p.y)*4.8))*exp(-max(abs(p.z-1.59)-.74,0.)*2.2);
        float bounce=lamp(n,vec3(2.54,2.50,2.55),.39);
        float panel=lamp(n,vec3(2.,2.5,2.88),.26);
        float rimlight=lamp(n,vec3(2.34,4.64,1.17),.75);
        float wave=.61+.24*sin(tm*.62-.22*p.x)+.15*sin(1.22*tm+.36*p.z);
        // Only the vertical margins of the casement transmit light when shut.
        // A soft shadow cuts through the right-hand rim before the first look.
        float across=1.-.83*(1.-opening)*smoothstep(.48,.96,sin(tm*.39-1.43+.44*p.z-.53*p.x));
        vec3 l=vec3(.014,.022,.033)+cold*.14*bounce;
        l+=vec3(.84,.92,1.)*panel*1.15*pulse*(.21+.79*visibility.r);
        l+=mix(cold,mint,.57)*(.97*slit+sideLight*(.33*lamp(n,vec3(2.,4.61,2.26),.55)+.26*rimlight))*(.81+.3*wave)*across;
        float dx=abs(p.x-2.)-1.13;
        float depth=max(.0,4.95-p.y);
        float shafts=exp(-25.*pow(abs(dx-depth*.138),1.4))+.52*exp(-12.*pow(abs(dx+depth*.18),1.75));
        float reflection=pow(max(.0,dot(reflect(-v,n),normalize(vec3(2.+sign(p.x-2.)*1.08,4.95,1.64)-p))),18.);
        l+=vec3(.028,.181,.213)*across*shafts*(.35+.61*wave+1.2*reflection)*max(0.,n.z)*exp(-.52*depth)*(1.-opening);
        l+=vec3(.019,.056,.079)*windowLight*opening*max(0.,dot(n,normalize(toWindow)));
        l+=cold*opening*windowLight*lamp(n,vec3(2.,4.81,1.8),.47)*1.8;
        l+=cold*(.23+1.57*latch)*lamp(n,vec3(.008,4.49,1.48),1.04);
        l+=warm*.29*lamp(n,vec3(2.6,3.185,1.846),.58);
        l+=vec3(.61,.87,1.)*.18*lamp(n,vec3(2.14,1.07,.87),1.57);
        float floorShadow=1.;
        if(p.z<.052){
          floorShadow-=.69*spot((p.xy-vec2(2.,4.41))*vec2(1.21,2.47));
          floorShadow-=.42*spot((p.xy-vec2(3.13,1.74))*vec2(1.47,1.66));
        }
        if(p.z<.039){
          floorShadow*=.62+.38*smoothstep(.035,.47,min(min(p.x,4.-p.x),min(p.y,5.-p.y)));
          floorShadow*=.4+.60*smoothstep(.013,.4,max(p.x-1.78,p.y-1.96));
          floorShadow*=.54+.46*smoothstep(.012,.38,max(3.62-p.x,abs(p.y-2.982)-.54));
          floorShadow*=.64+.36*smoothstep(.012,.27,max(p.x-.616,abs(p.y-2.95)-.91));
        }
        if(tag==16)l*=.6+.4*smoothstep(.0,.62,min(p.z,3.-p.z));
        color=a*l*max(.074,floorShadow)*occl;
        if(tag==16)color+=a*vec3(.012,.088,.092)*slit*across;
        if(tag==17){
          float pleat=pow(1.-abs(n.y),1.2);
          float edgeSeep=smoothstep(.87,1.1,abs(p.x-2.))*across;
          float linen=noise(p.xz*vec2(356.,770.));
          color*=.73+.34*linen;
          color+=vec3(.002,.007,.009)*pleat*(.34+opening);
          color+=vec3(.003,.044,.047)*edgeSeep*(.42+pleat)*wave*(.86+.28*linen);
        }
        float spec=pow(max(0.,dot(reflect(-v,n),normalize(toWindow))),tag==6?24.:12.);
        color+=(.008+.018*opening+float(tag==6)*.14)*spec*mint;
        color+=rim*(.006+.021*rimlight)*cold*occl;
        if(tag==18){
          float pores=noise(cloth*813.);
          float shade=fb(cloth*149.);
          float warmEdge=1.-smoothstep(.035,.54,abs(p.y-4.61));
          n=normalize(n+vec3(.037*(pores-.5),.071*(shade-.5),.013*(pores-.5)));
          vec3 key=normalize(vec3(.41,-.39,.85));
          float diffuse=.23+.68*max(0.,dot(n,key));
          float scatter=.083+.19*max(0.,dot(n,vec3(-.7,-.4,.55)));
          color=(.78+.14*pores+.27*shade)*a*(vec3(.33,.39,.47)*diffuse+vec3(.18,.38,.54)*scatter);
          color+=a*vec3(.055,.036,.04)*warmEdge*rim;
          color+=vec3(.002,.008,.013)*rim*(.5+opening);
          color+=vec3(.056,.19,.27)*pow(1.-abs(dot(n,v)),5.)*opening;
        }
        if(tag==13)color+=vec3(.076,.096,.112)*pow(max(0.,dot(reflect(-v,n),normalize(vec3(.13,-.62,.67)))),14.);
        if(tag==1||tag==12){
          float refl=pow(max(0.,dot(reflect(-v,n),normalize(toWindow))),5.);
          vec3 reflected=reflect(-v,n);
          float h=(4.82-p.y)/max(.001,reflected.y);
          vec2 hit=p.xz+h*reflected.xz-vec2(2.,1.6);
          float glow=spot(vec2((abs(hit.x)-1.062)*3.6,hit.y*.97))*smoothstep(.1,.37,reflected.y);
          float gloss=.38+.62*smoothstep(.0,1.,rim);
          color+=vec3(.018,.156,.135)*glow*gloss*sideLight;
          color+=vec3(.04,.109,.121)*refl*(.14+opening*.59)*windowLight;
          if(tag==12)color+=vec3(.044,.053,.059)*pow(max(dot(normalize(vec3(2.,2.5,2.91)-p),reflected),0.),13.)*(.22+pulse)*occl;
          color+=.008*vec3(.10,1.,.84)*exp(-1.07*abs(abs(p.x-2.)-1.12))*smoothstep(1.6,4.3,p.y);
        }
        if(tag==3)color+=vec3(.84,.92,1.)*pulse*1.87;
        if(tag==4){
          float lensEdge=length((p.xz-vec2(2.11,.599))/.027);
          color=color*.14+vec3(.31,1.,.93)*torch*2.65*(1.-.56*smoothstep(.57,1.,lensEdge));
        }
        if(tag==5){
          bool laptop=p.x<2.96;
          vec2 uv=laptop?(p.xz-vec2(2.74,1.102))/vec2(.337,.202):(p.xz-vec2(3.3,1.11))/vec2(.593,.335);
          float phase=fract(tm*(laptop?.74:.61)+.23);
          float band=exp(-pow(abs(uv.y+.64-phase*1.28)*8.,2.));
          float electronic=(.99-.53*dot(uv,uv))*(.84+.21*band+.045*noise(vec2(uv.y*135.,floor(tm*13.))));
          color+=(laptop?vec3(.16,.44,.68)*notebook*.65:vec3(.12,.54,.61)*lcd*.58)*electronic;
        }else if(p.x>2.26&&p.x<3.96&&p.y>1.25&&p.y<2.01&&p.z<1.015){
          float spill=lcd*spot((p.xy-vec2(3.3,1.79))*vec2(2.68,4.91))
            +notebook*spot((p.xy-vec2(2.74,1.885))*vec2(4.6,5.17));
          color+=vec3(.018,.06,.084)*spill*max(0.,n.z)*smoothstep(.74,.79,p.z);
        }
        if(tag==6)color+=vec3(.038,.048,.059)*max(n.z,0.);
        if(tag==5){
          float grazing=pow(1.-abs(dot(v,n)),2.);
          color+=vec3(.008,.022,.025)*(.14+grazing)*(.56+.44*max(n.z,0.));
        }
        if(p.x>2.27&&p.y>1.32&&p.y<2.23&&p.z>.754&&p.z<1.34&&tag!=5){
          float beam=lamp(n,vec3(3.12,1.45,1.93),1.48)*smoothstep(2.27,2.48,p.x)*(1.-smoothstep(3.74,3.95,p.x))
            *smoothstep(1.32,1.51,p.y)*(1.-smoothstep(2.09,2.23,p.y))*smoothstep(.754,.81,p.z)*(1.-smoothstep(1.25,1.34,p.z));
          color+=a*vec3(.13,.156,.21)*beam;
        }
      }
      if(tag==20){
        // A closed, opaque walnut inset with a recessed edge.
        vec2 uv=vec2((3.229-p.y)/.558,(p.z-.9895)/.853);
        float grain=fb(vec2(uv.x*94.,uv.y*4.1)+.82*fb(uv*6.1));
        float border=max(abs(uv.x-.5),abs(uv.y-.5));
        float bevel=smoothstep(.433,.448,border)-smoothstep(.453,.47,border);
        color=vec3(.021,.014,.011)*(.38+.54*grain+.34*bevel)*(vec3(.15,.28,.39)+pulse*.35+opening*vec3(.1,.25,.31));
      }
      if(tag==19&&p.y>376.){
        color=mix(color,crestSnow(p,n),smoothstep(376.,396.,p.y)*(1.-smoothstep(4.,10.,abs(p.x))));
      }
      if(light04>0.){
        float incidence=lamp(p,n,beams[0],directions[0])*light04;
        incidence*=mix(.213,1.,smoothstep(.154,.796,distance(p,beams[0])));
        // Preserve the dark grain and the ruts, even at the centre of the beam.
        vec3 response=clamp(sqrt(max(color,vec3(.0)))*3.71,vec3(.083),vec3(1.34));
        color+=vec3(1.04,.996,.906)*incidence*response;
      }

      // Handle plate and enamel. Work in door space to keep the brushed
      // grain fixed to the leaf while the hinges turn.
      if(abs(objectCoord.x)<.102&&abs(objectCoord.y-4.477)<.427&&objectCoord.z<1.999){
         vec2 uv=objectCoord.yz;
         float d=length((uv-vec2(4.806,1.017))*vec2(1.,.53));
         float scuff=noise(uv*vec2(51.,324.));
         if(abs(objectCoord.x)>.061&&abs(objectCoord.z-1.02)<.018&&abs(uv.x-4.737)<.1){
            float stripe=abs(sin(25.*uv.x+3.5*scuff));
            vec3 refl=reflect(-v,n);
            color=color*(.45+scuff*.24)+vec3(.073,.113,.125)*(.36+stripe*.27+pow(1.-abs(dot(n,v)),2.)+.58*max(.0,refl.z));
         }else if(abs(objectCoord.x)<.038){
            vec3 enamel=texture2D(slate,uv*vec2(1.51,.39)).rgb;
            color*=.66+.27*enamel.b+.21*scuff;
            color*=.39+.61*smoothstep(.026,.064,d);
            color*=1.-.63*exp(-.81*dot((uv-vec2(4.752,.966))*vec2(10.,49.),(uv-vec2(4.752,.966))*vec2(10.,49.)));
         }else if(abs(uv.x-4.802)<.027&&abs(uv.y-1.02)<.071){
            float screw=length(vec2(uv.x-4.802,abs(uv.y-1.02)-.046));
            color*=.64+.21*scuff+.46*smoothstep(.017,.027,abs(uv.x-4.802));
            color*=.32+.68*smoothstep(.002,.004,screw);
         }
      }
      if(p.x< -1.84&&p.x> -2.78&&p.y>2.18&&p.y<6.32&&p.z>.08&&p.z<1.32){
        // Fresh bark beneath the powder on the trunk blocking the west path.
        float cy=p.z-(.43+.0491*(p.y-2.25)),cx=p.x+2.38-.0607*(p.y-2.25);
        vec2 grain=vec2(atan(cy,cx)*.83,p.y*.36);
        vec3 barkTone=texture2D(bark,grain+fb(grain*2.3)*.167).rgb;
        if(tag==2){
           float cut=step(.66,abs(n.y));
           float ring=sin(208.*length(vec2(cy,cx))+.87*noise(p.xz*39.));
           color*=.256+barkTone.r*.73+.28*cut;
           color+=vec3(.008,.004,.002)*(.78+.61*ring)*cut;
        }
        if(tag==7){
           float bump=texture2D(powder,p.xy*1.7).b;
           color*=.65+.45*bump+.27*max(0.,n.z);
        }
      }
      gl_FragColor=vec4(max(color,vec3(0.)),1.);
    }`,
    });
    function geometry(desc) {
      const g = new THREE.BufferGeometry();
      const xyz = Float32Array.from(
        unfold(read(desc.v, Int16Array), 3),
        (x) => x / desc.scale,
      );
      g.setAttribute("position", new THREE.BufferAttribute(xyz, 3));
      const indices = unfold(read(desc.index, Int32Array), 1);
      g.setIndex(
        new THREE.BufferAttribute(
          xyz.length / 3 < 65536
            ? Uint16Array.from(indices)
            : new Uint32Array(
                indices.buffer,
                indices.byteOffset,
                indices.length,
              ),
          1,
        ),
      );
      g.setAttribute(
        "normal",
        new THREE.BufferAttribute(read(desc.n, Int8Array), 3, true),
      );
      g.setAttribute(
        "paint",
        new THREE.BufferAttribute(read(desc.color, Uint8Array), 4, true),
      );
      return g;
    }
    function add(g) {
      const m = new THREE.Mesh(g, mat);
      scene.add(m);
      return m;
    }
    const fixed = Object.fromEntries(
      Object.entries(sceneData.fixed).map(([k, v]) => [k, add(geometry(v))]),
    );

    const relief = NorthRelief.create(THREE, scene, U, elevations);
    let books = NorthLibrary.install(
      THREE,
      scene,
      fixed.room,
      U,
      torchFalloff,
      library,
    );
    const doorPivot = new THREE.Group();
    doorPivot.position.set(0, 4.064, 0);
    scene.add(doorPivot);
    doorPivot.add(fixed.door);
    fixed.door.position.y = -4.064;
    const forest = sceneData.trees.map((tr) => tr.instances);
    const terrain = winterPass(
      THREE,
      scene,
      mat,
      add,
      forest,
      fixed,
      frustum,
      U,
    );
    const encounter = winterEncounters(THREE, scene, U);
    const morphs = sceneData.morph.map((o) => {
      const g = new THREE.BufferGeometry();
      const points = unfold(read(o.v, Int16Array), o.v[1] / o.count),
        pos = new THREE.BufferAttribute(
          new Float32Array(points.length / o.count),
          3,
        );
      g.setIndex(new THREE.BufferAttribute(read(o.ix, Uint16Array), 1));
      g.setAttribute("position", pos);
      g.setAttribute(
        "paint",
        new THREE.BufferAttribute(read(o.color, Uint8Array), 4, true),
      );
      const m = add(g);
      m.frustumCulled = false;
      return { m, g, pos, points, o, previous: -1 };
    });
    // A reflected camera samples the actual shore, sky and mountain field.
    // Only terrain, trees and the surrounding ranges are on layer 2. The
    // projected matrix is retained between refreshes so turning does not smear.
    const iceCamera = new THREE.PerspectiveCamera(65, 1, 0.055, 350);
    iceCamera.layers.set(2);
    iceCamera.up.set(0, 0, 1);
    const iceTarget = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
    const iceLook = new THREE.Vector3(),
      iceAxis = new THREE.Vector3();
    let iceTime = -1000;
    function reflectIce(world, now) {
      const y = camera.position.y;
      const h = 1.42;
      U.iceWeight.value = 0;
      if (
        tier().iceReflect &&
        !softPost &&
        !software &&
        !world.under &&
        !world.swim &&
        y > 106 &&
        y < 186 &&
        camera.position.z > h + 0.2
      ) {
        sky.layers.enable(2);
        if (iceTarget.width === 1) iceTarget.setSize(512, 288);
        camera.getWorldDirection(iceLook);
        if (now - iceTime > 126 || iceAxis.dot(iceLook) < 0.984) {
          iceAxis.copy(iceLook);
          iceTime = now;
          iceCamera.aspect = camera.aspect;
          iceCamera.fov = Math.min(123, camera.fov + 16);
          iceCamera.updateProjectionMatrix();
          iceCamera.position.copy(camera.position);
          iceCamera.position.z = h * 2 - camera.position.z;
          iceLook.z *= -1;
          iceCamera.lookAt(iceLook.add(iceCamera.position));
          iceCamera.updateMatrixWorld();
          U.iceProjection.value.multiplyMatrices(
            iceCamera.projectionMatrix,
            iceCamera.matrixWorldInverse,
          );
          U.iceScene.value = null;
          renderer.setRenderTarget(iceTarget);
          renderer.render(scene, iceCamera);
          U.iceScene.value = iceTarget.texture;
        }
        U.iceWeight.value = s((y - 106) / 10) * (1 - s((y - 171) / 15));
      } else if (iceTarget.width > 1) {
        iceTarget.setSize(1, 1);
        U.iceScene.value = null;
        iceTime = -1000;
      }
    }
    const doors = [190, 212].map(
      (y) =>
        new THREE.Box3(
          new THREE.Vector3(QN.hallX - 1.75, y - 0.5, QN.hallZ - 0.11),
          new THREE.Vector3(QN.hallX + 1.75, y + 0.5, QN.hallZ + 5.14),
        ),
    );
    let hands;
    const flakes = new Float32Array(17200 * 3);
    let state = 34588;
    for (let i = 0; i < flakes.length; i++)
      flakes[i] =
        ((state = Math.imul(state, 16807) >>> 0) / 4294967296) *
        (i % 3 === 2 ? 12 : 26);
    const dust = new THREE.BufferGeometry();
    dust.setAttribute("position", new THREE.BufferAttribute(flakes, 3));
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.985, 1.94),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 st;
    float hash(vec2 p){vec3 h=fract(vec3(p.xyx)*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
    float noise(vec2 p){vec2 f=fract(p);p=floor(p);f=f*f*(3.-2.*f);return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),mix(hash(p+vec2(0,1)),hash(p+1.),f.x),f.y);}
    void main(){
      vec2 r=abs(st-.5);
      float border=max(r.x,r.y);
      float grit=noise(st*482.);
      float crystals=.43*noise(st*38.)+.31*noise(st*91.)+.25*grit;
      float frost=smoothstep(.437,.548,border+.119*(crystals-.43));
      gl_FragColor=vec4(.56,.836,.906,.012+.62*frost*(.45+.55*grit));
    }`,
      }),
    );
    glass.position.set(2, 5.016, 1.51);
    glass.rotation.x = Math.PI / 2;
    scene.add(glass);
    const snow = new THREE.Points(
      dust,
      new THREE.ShaderMaterial({
        uniforms: U,
        transparent: true,
        depthWrite: false,
        vertexShader: ` uniform float tm,squall,heightBase,totality,ascent,light04;uniform vec3 beams[2],directions[2]; varying float amount,blow,gleam;
    void main(){
      vec3 q=position;
      float seed=fract(q.x*30.85+q.y*1.98), gust=sin(tm*.84+q.z*.37);
      q.z-=(tm-ascent)*(.49+.51*seed);q.y+=ascent*(.83+.7*seed);
      gleam= totality*seed;
      q.x+=tm*(.63+.52*seed)+.68*gust+sin(q.y+tm*1.82)*.26;
      q.y+=.29*sin(q.x+tm)+tm*.23;

      vec3 p=mod(q-cameraPosition,vec3(26.,26.,12.))+cameraPosition-vec3(13.,13.,6.);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      float d=max(.01,-mv.z);
      blow=squall;

      float localDust=light04*smoothstep(.946,.991,dot(normalize(p-beams[0]),directions[0]));
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp((6.+seed*8.+9.*squall)/d,1.1,14.);
      amount=(.29+.16*seed+1.34*localDust)*smoothstep(.2,1.,d)*(1.-smoothstep(8.,13.,d))
        *smoothstep(-.02,.31,p.z-heightBase)*smoothstep(.0,.15,max(p.y-5.12,-p.x))
        *smoothstep(seed-.11,seed+.19,.22+.87*squall+.62*totality) * (1.-smoothstep(18.,27.,ascent))
        *(1.-smoothstep(345.,374.,cameraPosition.y))
        *(1.-smoothstep(189.87,190.03,p.y)*(1.-smoothstep(211.97,212.13,p.y)));
    }`,
        fragmentShader: `varying float amount,blow,gleam;void main(){
      vec2 u=gl_PointCoord-.5;
      u=mat2(.8,-.6,.6,.8)*u;
      u.y*=1.25+2.1*blow;
      gl_FragColor=vec4(mix(vec3(.78,.89,.98),vec3(1.7,.94,.44),gleam),amount*(1.-smoothstep(.05,.49,length(u))));}`,
      }),
    );
    snow.frustumCulled = false;
    scene.add(snow);
    // Depth based contact shading, eyelids and film response.
    const rt = new THREE.WebGLRenderTarget(1, 1, {
      samples: 0,
      type: renderer.extensions.has("EXT_color_buffer_float")
        ? THREE.HalfFloatType
        : THREE.UnsignedByteType,
      depthTexture: new THREE.DepthTexture(1, 1),
    });
    const post = new THREE.Scene(),
      ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // Diffusion before tone mapping. Downsample four bilinear footprints,
    // isolate bright sources, then spread their energy in a separable kernel.
    const diffusion = [0, 1].map(
      () =>
        new THREE.WebGLRenderTarget(1, 1, {
          type: rt.texture.type,
          depthBuffer: false,
        }),
    );
    const optics = new THREE.Scene();
    const opticPass = {
      image04: { value: rt.texture },
      step04: { value: new THREE.Vector2() },
      first04: { value: 1 },
    };
    optics.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms: opticPass,
          depthTest: false,
          depthWrite: false,
          vertexShader: `varying vec2 t;void main(){t=uv;gl_Position=vec4(position.xy,0.,1.);}`,
          fragmentShader: `varying vec2 t;uniform vec2 step04;uniform sampler2D image04;uniform float first04;
    vec3 tap(vec2 d){return texture2D(image04,t+d).rgb;}
    void main(){
      vec2 k=step04;
      vec3 c;
      if(first04>.5){
        c=.25*(tap(k)+tap(-k)+tap(vec2(-k.x,k.y))+tap(vec2(k.x,-k.y)));
        float brightness=max(c.r,max(c.g,c.b));
        c=min(c,vec3(1.78))*smoothstep(.108,.47,brightness);
      }else{
        c=tap(vec2(0.))*.227027;
        c+=.316216*(tap(1.384615*k)+tap(-1.384615*k));
        c+=.07027*(tap(3.230769*k)+tap(-3.230769*k));
      }
      gl_FragColor=vec4(c,1.);
    }`,
        }),
      ),
    );
    function scatter() {
      const a = diffusion[0],
        b = diffusion[1];
      const stride = 1.42 * Math.max(0.79, a.height / 222);
      opticPass.image04.value = rt.texture;
      opticPass.first04.value = 1;
      opticPass.step04.value.set(1 / rt.width, 1 / rt.height);
      renderer.setRenderTarget(a);
      renderer.render(optics, ortho);
      opticPass.first04.value = 0;
      opticPass.image04.value = a.texture;
      opticPass.step04.value.set(stride / a.width, 0);
      renderer.setRenderTarget(b);
      renderer.render(optics, ortho);
      opticPass.image04.value = b.texture;
      opticPass.step04.value.set(0, stride / b.height);
      renderer.setRenderTarget(a);
      renderer.render(optics, ortho);
    }
    const fx = {
      ...U,
      shaft: { value: 0 },
      sourceGlass: { value: new THREE.Vector3() },
      sourceAxis: { value: new THREE.Vector3() },
      aperture: { value: new THREE.Vector3(0, 0, 1) },
      localLens: { value: 0 },
      breathing: { value: 0 },
      haze04: { value: diffusion[0].texture },
      toWorld: { value: new THREE.Matrix4() },
      observer: { value: camera.position },
      wakeBlur: { value: 0 },
      closed: { value: 0 },
      postMode: { value: 0 },
      picture: { value: rt.texture },
      depth: { value: rt.depthTexture },
      res: { value: new THREE.Vector2() },
    };
    post.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms: fx,
          depthTest: false,
          depthWrite: false,
          vertexShader: `varying vec2 t;void main(){t=uv;gl_Position=vec4(position.xy,0.,1.);}`,
          fragmentShader: `varying vec2 t;uniform sampler2D picture,depth,haze04,windMap;uniform mat4 toWorld;uniform vec3 observer;uniform float heightBase,squall,tm,submerged,localLens,breathing,light04,shaft;uniform vec3 sourceGlass,sourceAxis;uniform vec3 beams[2],directions[2]; uniform vec3 aperture;uniform float postMode,shutter,wakeBlur,closed,plunge,climax,strike,maw,sink;uniform vec2 res;
      float zAt(vec2 p){return .023/(1.0-.9999342857*texture2D(depth,p).x);}
      vec3 tone(vec3 c){return clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),.0,1.);}
      void main(){
        float z=zAt(t),ao=0.;
        vec2 source=t;
        vec3 c=texture2D(picture,clamp(source,.001,.999)).rgb;
        if(postMode>.5){
          // Blend subpixel silhouettes along the local high-contrast edge.
          vec2 px=1./res;
          vec3 l=texture2D(picture,t-vec2(px.x,0.)).rgb,r=texture2D(picture,t+vec2(px.x,0.)).rgb;
          vec3 u=texture2D(picture,t+vec2(0.,px.y)).rgb,b=texture2D(picture,t-vec2(0.,px.y)).rgb;
          vec3 w=vec3(.21,.72,.07);
          vec2 edge=vec2(dot(u-b,w),dot(l-r,w));
          float span=length(edge);
          float contrast=smoothstep(.035,.36,span/(.05+dot(c,w)));
          edge=px*edge/(span+.0003);
          vec3 antialias=.5*(texture2D(picture,t+.74*edge).rgb+texture2D(picture,t-.74*edge).rgb);
          c=mix(c,.73*antialias+.0675*(l+r+u+b),contrast*.56);
          c+=.183*(1.-contrast)*(c-.25*(u+l+b+r));
          c=max(vec3(0.),c);
        }
        if(z<20.&&climax<5.&&postMode>.5){
          float radius=clamp(.048*res.y/z,5.,.054*res.y);
          int taps=postMode>1.5?5:3;
          for(int i=0;i<5;i++){
            if(i>=taps)break;
            float a=float(i)*2.39996;
            vec2 dir=vec2(cos(a),sin(a))*radius*(.17+float(i)*.16)/res;
            float near=z-zAt(t+dir);
            float far=zAt(t-dir)-z;
            ao+=smoothstep(.008,.046,near-far)*(1.-smoothstep(.061,.34,abs(near)));
          }
          c*=1.-(postMode>1.5?.105:.15)*ao;
        }
        // Physical depth in metres. The circle of confusion scales with
        // dioptres, so the same pull works on a tiny bell and a distant ridge.
        // In normal play the branch is closed. In the offline pass we can
        // afford an aperture with many more taps than an interactive frame.
        if(aperture.y>0.&&postMode>.5){
          float focal=1./max(.026,aperture.x);
          float defocus=min(.026,aperture.y*abs(1./z-focal));
          if(defocus*res.y>.54){
            vec3 blur=c;float count=1.;
            float jitter=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
            for(int i=1;i<=42;i++){
              float a=float(i)*2.39996+jitter;
              vec2 d=defocus*sqrt(float(i)/42.)*vec2(cos(a)*res.y/res.x,sin(a));
              float d2=zAt(t+d);
              float take=1.-smoothstep(.08,.32,abs(1./d2-1./z))*(1.-smoothstep(.05,.45,abs(1./d2-focal)));
              take*=.17+.83*smoothstep(z*.72,z*.98,d2);
              vec3 v=texture2D(picture,t+d).rgb;
              take*=1.+min(.82,dot(v,vec3(.13,.4,.07)));
              blur+=take*v;
              count+=take;
            }
            c=mix(c,blur/count,smoothstep(.54,1.54,defocus*res.y));
          }
        }
        c*=aperture.z;
        // Momentary loss of near focus on the first blink. Normal play
        // never pays for these taps, and reduced motion skips the effect.
        if(wakeBlur>.01){
          vec3 falloff=c;
          for(int i=1;i<=9;i++){
            float a=2.4*float(i);
            vec2 dp=vec2(cos(a),sin(a))*(.0041*wakeBlur*sqrt(float(i)))*vec2(res.y/res.x,1.);
            falloff+=texture2D(picture,t+dp).rgb;
          }
          c=mix(c,.1*falloff,smoothstep(.0,.4,wakeBlur));
        }
        if(postMode>.5){
          // Project a point back onto this sightline. The shallow banks of
          // ice dust remain in the valley as the player looks around.
          if(z>3.&&observer.y>5.1&&(observer.y<190.||observer.y>212.)&&submerged<.5&&climax<3.){
            vec3 ray=(toWorld*vec4(t*2.-1.,1.,1.)).xyz;
            float span=min(z,41.);
            vec3 field=observer+ray*span*.68;
            vec2 p=vec2(field.x*.29+field.y*.103+tm*(.089+.2*squall),field.z*.81+.066*field.y);
            float billow=texture2D(windMap,p/256.).r*.68+texture2D(windMap,(p*2.9+vec2(.42*tm,7.))/256.).r*.32;
            float slope=field.z-heightBase-.35;
            float dust=exp(-abs(slope)*.61)*smoothstep(.13,.96,billow)*smoothstep(3.,24.,span);
            c=mix(c,vec3(.036,.08,.135),dust*(.28+.38*squall));
          }
          c+=texture2D(haze04,t).rgb*.173;
          // A short cone of light in ice crystals or dust. Stop at the
          // visible wall and start just beyond the actual glass emitter.
          if(light04>.012&&z>.6&&submerged<.5){
             vec3 ray=(toWorld*vec4(t*2.-1.,1.,1.)).xyz;
             vec3 f=observer-beams[0];
             float span=min(z,10.);
             float scatter=0.;
             for(int i=0;i<4;i++){
                float dis=.68+(float(i)+.53)*.25*(span-.68);
                vec3 v=f+ray*dis;
                float a=dot(normalize(v),directions[0]);
                scatter+=(.45*smoothstep(.936,.985,a)+.47*smoothstep(.971,.997,a))/(1.+.161*dis*dis);
             }
             float level=.47+texture2D(windMap,t*.097+vec2(.018,-.005)*tm).r;
             c+=vec3(.0026,.0028,.0031)*light04*scatter*level*max(0.,span-.68)*(.81+squall);
          }
        }
        // Local single scattering projected from the end of the barrel.
        // Work in metres along the optical axis. A continuous closest-point
        // test avoids bright slices on small targets and costs no extra pass.
        if(shaft>.001&&light04>.012&&z>.13&&submerged<.5){
          vec3 ray=(toWorld*vec4(t*2.-1.,1.,1.)).xyz;
          vec3 f=observer-sourceGlass;
          float axial=dot(ray,sourceAxis);
          float start=-dot(f,sourceAxis);
          if(axial>.28&&start>.056&&axial*z>start){
            vec3 stepRay=ray/axial;
            vec3 atGlass=f+stepRay*start;
            vec3 slope=stepRay-sourceAxis;
            float u=-dot(atGlass,slope)/max(.0001,dot(slope,slope));
            float endZ=min(1.34,axial*z-start);
            float s=clamp(u,.0,endZ);
            float d=length(atGlass+slope*s);
            float rad=.026+.158*s;
            float shell=1.-smoothstep(.31,1.75,d/rad);
            float core=1.-smoothstep(.13,1.03,d/rad);
            float fade=(1.-smoothstep(.41,1.34,s))*smoothstep(.0,.055,endZ);
            fade*=smoothstep(-.031,.032,u)*(1.-smoothstep(endZ,endZ+.112,u));
            float fog=mix(.72,1.,step(postMode,.5))+.23*squall;
            c+=vec3(.96,1.,.918)*shaft*light04*fog*fade*(.236*shell+1.13*core)/(1.+s*(9.5+24.*s));
          }
        }
        vec2 q=t*2.-1.;
        c*=1.03-(.145+closed*.089)*dot(q,q);
        if(closed>.0){
          float shade=exp(-.62*dot(q,q));
          c=mix(c,c*vec3(.985,1.012,1.03)*(.76+.29*shade),closed);
        }
        // Meter the ambient snow and walls separately from sky and torch.
        // One linear pass preserves the dark flank of an unlit creature
        // without crushing the cone, a window, or the horizon in a dissolve.
        float home=(1.-smoothstep(4.89,6.35,observer.y))*smoothstep(-1.1,.13,observer.x);
        float interior=smoothstep(187.,191.4,observer.y)*(1.-smoothstep(210.76,214.4,observer.y));
        float ridge=smoothstep(372.,405.,observer.y);
        float skyFraction=smoothstep(110.,193.,z);
        float lake=smoothstep(109.,125.,observer.y)*(1.-smoothstep(158.,179.,observer.y));
        float climb=smoothstep(217.,267.,observer.y);
        float mid=mix(.1937,.2579,climb)+.0298*lake;
        mid=mix(mid,.4554,ridge);
        mid=mix(mid,.4592,home);
        mid=mix(mid,.242,interior);
        if(light04>.025 && z<24.){
          vec3 viewRay=(toWorld*vec4(t*2.-1.,1.,1.)).xyz;
          vec3 cone=observer-beams[0]+viewRay*z;
          float axis=dot(cone,directions[0]);
          float fill=smoothstep(.878,.989,axis*axis/max(dot(cone,cone),.0001));
          fill*=smoothstep(.045,.59,axis)*(1.-smoothstep(8.,21.,z))*smoothstep(.05,.44,light04);
          mid=mix(mid,mix(.318,.477,interior),fill*(1.-home));
        }
        mid=mix(mid,.65+.06*ridge,skyFraction);
        float y0=dot(c,vec3(.2126,.7152,.0722));
        mid=mix(mid,.793,smoothstep(.245,1.17,y0));
        mid=mix(mid,.853,smoothstep(.0,6.,climax));
        c=tone(c*mid);
        c=pow(c,vec3(.48));
        // Keep breath, contrast and colour in the main pass on GPUs where
        // the second canvas and the cross-API copy exceed the frame budget.
        if(localLens>.5){
          c=mix(c,vec3(dot(c,vec3(.22,.7,.08))),.045+.13*squall);
          if(breathing>.0&&t.y<.56){
            float ex=fract(tm*.186);
            vec2 a=(vec2(t.x,1.-t.y)-vec2(.522-.11*ex,1.06-.29*ex))*vec2(4.,5.2)/(ex+.51);
            float plume=exp(-dot(a,a)*2.2)*sin(3.141593*ex);
            float speckle=.73*texture2D(windMap,(a*5.+vec2(-tm*.54,tm*.27))/256.).r+.27*texture2D(windMap,(a*11.-tm*.48)/256.).r;
            c+=vec3(.66,.78,.85)*plume*smoothstep(.11,.92,speckle)*.23*breathing;
          }
        }
        c+=.009*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5);
        c*=1.-smoothstep(shutter-.13,shutter+.03,abs(q.y)+.102*q.x*q.x);
        if(plunge>=0.){
          vec2 p=q*vec2(res.x/res.y,1.);
          float immersion=smoothstep(.29,.62,plunge);
          float foam=sin(32.*p.x+2.*sin(p.y*22.+plunge*9.)+plunge*3.)*sin(p.y*26.+6.*sin(p.x*17.-plunge*6.));
          float godray=pow(.5+.5*cos(11.*p.x/(1.4-.57*p.y)+.4*sin(2.*plunge+p.x*7.)),5.);
          vec3 deep=vec3(.005,.039,.063)+vec3(.046,.215,.249)*pow(.5+.5*p.y,3.)*(.83+.17*foam+.46*godray);
          c=mix(c,deep+c*.11,immersion*.18);
          c+=vec3(.08,.15,.16)*exp(-18.*abs(p.y+1.2-(plunge-.71)*5.))*(1.+foam);
          c*=1.-.85*smoothstep(.87,2.04,plunge);
        }
        if(strike>=0.){
          c*=vec3(.91,.81,.83)*(1.-smoothstep(.07,.74,strike));
          c*=1.-smoothstep(.06,1.23,dot(q,q))*.68;
        }

        gl_FragColor=vec4(c,1.);
      }`,
        }),
      ),
    );
    const eye = read(sceneData.eye);
    const q = new THREE.Quaternion(),
      q1 = new THREE.Quaternion(),
      q2 = new THREE.Quaternion();
    const tier = () => QUALITY_TIERS[quality];
    function effPostMode() {
      const base = tier().postMode;
      return softPost && base > 0 ? base - 1 : base;
    }
    function effShadowMode() {
      const base = tier().shadowMode;
      return softPost && base > 0 ? base - 1 : base;
    }
    // Only the live canvas is needed. Even the film uses the player's actual contacts.
    function resize() {
      const cfg = tier();
      const ratio = Math.max(1, innerWidth) / Math.max(1, innerHeight);
      const maxWidth = Math.min(cap, cfg.maxW, Math.sqrt(cfg.maxPx * ratio));
      const w = Math.max(
        2,
        Math.round(
          Math.min(
            innerWidth * Math.min(cfg.maxDpr, devicePixelRatio),
            maxWidth,
          ) * dynamicScale,
        ),
      );
      const h = Math.max(2, Math.round(w / ratio));
      const pm = effPostMode();
      finish?.suspend?.(pm === 0 || singlePass);
      fx.postMode.value = pm;
      dust.setDrawRange(
        0,
        Math.floor(
          dust.attributes.position.count *
            (softPost ? cfg.snowRatio * 0.85 : cfg.snowRatio),
        ),
      );
      stats.quality = quality;
      stats.economy = quality === "low";
      lastResize = performance.now();
      renderer.setSize(w, h, false);
      rt.setSize(w, h);
      fx.res.value.set(w, h);
      for (const target of diffusion)
        target.setSize(
          pm === 0 ? 1 : Math.ceil(w / 4),
          pm === 0 ? 1 : Math.ceil(h / 4),
        );
    }
    resize();
    window.addEventListener("resize", resize);
    function s(x) {
      x = Math.max(0, Math.min(1, x));
      return x * x * (3 - 2 * x);
    }
    const mix = (a, b, u) => a + (b - a) * u;
    const sample = (values, i, j, u, k) => mix(values[i + k], values[j + k], u);
    function transform(obj, src, i, j, u) {
      const number = (k) => sample(src, i, j, u, k);
      obj.position.set(number(0), number(1), number(2));
      q1.fromArray(src, i + 3);
      q2.fromArray(src, j + 3);
      obj.quaternion.copy(q1.slerp(q2, u));
      return number;
    }
    const summit04 = Summit04.create(THREE, scene, camera, U);
    const body = Body04.create(THREE, scene, camera, U, (...args) =>
      northPalma(...args, hand),
    );
    const gallery = transitHall(THREE, scene, U, actors);
    const pass04 = Bridge04.create(THREE, scene, U);
    let cableWay = null;
    const prologue = Prologue04.create(THREE, scene, U);
    const water = Immersion04.create(THREE, scene, U);
    let bedroomReleased = false,
      fieldReleased = false,
      timberReleased = false,
      crossingReleased = false,
      hotelReleased = false,
      cableReleased = false,
      reliefReleased = false;
    function releaseBedroom() {
      if (bedroomReleased) return;
      bedroomReleased = true;
      prologue.releaseRoom?.();
      if (books) {
        books.dispose?.();
        scene.remove(books);
        books = null;
      }
      for (const rec of morphs) {
        scene.remove(rec.m);
        rec.g.dispose();
      }
      morphs.length = 0;
      scene.remove(glass);
      glass.geometry.dispose();
      glass.material.dispose();
      scene.remove(fixed.room);
      fixed.room.geometry.dispose();
      doorPivot.remove(fixed.door);
      fixed.door.geometry.dispose();
      U.roomLight.value = tinyLight3D;
      roomLight.dispose();
    }
    function releaseField() {
      if (fieldReleased) return;
      fieldReleased = true;
      scene.remove(fixed.field);
      fixed.field.geometry.dispose();
    }
    // All first-person views share these samplers. Upload them before shader
    // linking so the first live frame after the film need not decode the maps.
    // Leave distant geometry and the full-screen book atlas for later.
    if (!software) {
      for (const texture of surface) renderer.initTexture(texture);
      renderer.initTexture(roomLight);
      renderer.initTexture(lut);
    }
    gallery.uploadSkins(renderer);
    books?.releaseAtlas?.(renderer);
    prologue.releaseCanvas?.(renderer);
    if (!software) {
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      try {
        renderer.compile(scene, camera);
        if (quality !== "low") renderer.compile(optics, ortho);
      } finally {
        renderer.setRenderTarget(previous);
      }
      renderer.compile(post, ortho);
      gl.flush();
    }
    renderer.info.autoReset = false;
    const trackCanvas = document.createElement("canvas");
    trackCanvas.width = 640;
    trackCanvas.height = 1088;
    const pen = trackCanvas.getContext("2d");
    const activePrints = new THREE.CanvasTexture(trackCanvas);
    activePrints.flipY = false;
    activePrints.generateMipmaps = false;
    activePrints.minFilter = THREE.LinearFilter;
    U.tracks.value = activePrints;
    let lastStep,
      lastMarks = -1,
      lastSection = -1;
    function livePrints(walker, marks, time, world) {
      const latest = marks.at(-1);
      const section = Math.floor(walker.y / 4);
      if (
        section === lastSection &&
        lastStep === walker.contacts.at(-1) &&
        lastMarks === marks.length &&
        (!latest || time - latest.born > 0.27)
      )
        return;
      lastSection = section;
      lastMarks = marks.length;
      lastStep = walker.contacts.at(-1);
      U.trackBase.value.set(Math.floor(walker.x) - 5, Math.floor(walker.y) - 9);
      pen.clearRect(0, 0, 640, 1088);
      function oval(x, y, r, h) {
        pen.beginPath();
        pen.ellipse(x, y, r, h, 0, 0, Math.PI * 2);
        pen.fill();
      }
      const combined = walker.contacts.concat(marks);
      if (walker.y > 103 && walker.y < 181) {
        for (let j = 0; j < 78; j++) {
          const y = 116.6 + j * 0.681;
          if (Math.abs(y - walker.y) < 9)
            combined.push({
              x: -1.21 + 0.135 * Math.sin(y * 0.46) + (j % 2 ? 0.11 : -0.11),
              y,
              angle: Math.PI * 0.5 + 0.057 * Math.sin(j),
              left: !(j % 2),
            });
        }
      }
      if (walker.y >= 285 && walker.y < 322 && world.line?.car >= 0) {
        // Same damaged heel as the print at the exit. The last impression
        // faces back towards the stopped carriage. Absolutely none above it.
        for (let j = 0; j <= 19; j++) {
          const y = 295.878 + 0.673 * j;
          if (Math.abs(y - walker.y) < 9)
            combined.push({
              x: QN.trail(y) + (j % 2 ? 0.086 : -0.152),
              y,
              angle:
                j === 19 ? -1.627 : Math.PI / 2 + 0.103 * Math.sin(j * 0.41),
              left: !!(j % 2),
            });
        }
      }
      for (const stamp of combined) {
        if (stamp.relief) continue;
        pen.save();
        pen.translate(
          64 * (stamp.x - U.trackBase.value.x),
          64 * (stamp.y - U.trackBase.value.y),
        );
        pen.rotate(stamp.angle);
        if (stamp.born != null) {
          const k = s((time - stamp.born) / 0.22);
          pen.scale(1.06, 1.07 * k + 0.01);
          pen.fillStyle = "rgb(78,0,146)";
          oval(0, 0.84, 9.7, 4);
        }
        Body04.stamp(pen, stamp.left);

        pen.restore();
      }
      activePrints.needsUpdate = true;
    }
    const origin = new THREE.Vector3(),
      north = new THREE.Vector3(0, 0, 1),
      right = new THREE.Vector3(1, 0, 0);
    const forward = new THREE.Vector3();
    function display(world) {
      const sec = world.intro;
      let zoom = 1;
      const now = performance.now();
      // A second buffer lets the CPU prepare the next frame while the GPU completes this one.
      while (inflight.length) {
        if (gl.clientWaitSync(inflight[0], 0, 0) === gl.TIMEOUT_EXPIRED) break;
        gl.deleteSync(inflight.shift());
      }
      if (inflight.length >= 2) return;
      const slowCap = world.fpsCap === 30;
      const nextQuality = normalizeQuality(world.quality);
      if (nextQuality !== quality) {
        quality = nextQuality;
        softPost = false;
        dynamicScale = 1;
        avg = slowCap ? 33 : 20;
        lastCap = world.fpsCap;
        resize();
      } else if (world.fpsCap !== lastCap) {
        lastCap = world.fpsCap;
        avg = slowCap ? 33 : 20;
      }
      if (!drawn || now - drawn >= 250 || !slowCap || quality !== "low")
        economy.reset();
      if (drawn && now - drawn < 250) {
        avg = avg * 0.94 + 0.06 * (now - drawn);
        // Require sustained headroom and do not thrash framebuffer allocations near thresholds.
        const isLow = quality === "low";
        const floor = isLow || software ? 0.66 : 0.7;
        const downMs = slowCap ? 43 : 32;
        const softMs = slowCap ? 47 : 35;
        const singleMs = slowCap ? 43 : 31.5;
        const upMs = slowCap ? 35.5 : 19.5;
        const recoverMs = slowCap ? 35 : 18.5;
        if (isLow && slowCap && weakGpu) {
          const scale = economy.next(
            dynamicScale,
            now - drawn,
            avg,
            now - lastResize,
          );
          if (scale !== dynamicScale) {
            avg = scale < dynamicScale ? 36 : 33;
            dynamicScale = scale;
            resize();
          }
        } else if (
          finish &&
          !singlePass &&
          !isLow &&
          now - lastResize > 1500 &&
          avg > singleMs
        ) {
          singlePass = true;
          finish.suspend(true);
          lastResize = now;
          avg = slowCap ? 34 : 22;
        } else if (
          !isLow &&
          !softPost &&
          now - lastResize > 1500 &&
          avg > softMs &&
          dynamicScale <= 0.86
        ) {
          softPost = true;
          avg = slowCap ? 34 : 22;
          resize();
        } else if (
          now - lastResize > 1500 &&
          avg > downMs &&
          dynamicScale > floor + 0.001
        ) {
          dynamicScale = Math.max(floor, dynamicScale - 0.075);
          avg = slowCap ? 36 : 24;
          resize();
        } else if (now - lastResize > 4800 && avg < upMs && dynamicScale < 1) {
          dynamicScale = Math.min(1, dynamicScale + 0.085);
          avg = slowCap ? 33 : 19;
          resize();
        } else if (
          softPost &&
          !isLow &&
          dynamicScale >= 0.999 &&
          now - lastResize > 6000 &&
          avg < recoverMs
        ) {
          softPost = false;
          avg = slowCap ? 33 : 19;
          resize();
        }
      }
      world.softPost = softPost;
      world.shadowMode = effShadowMode();
      drawn = now;
      const viewCut = world.reel?.view;
      const clock = world.time + (world.pictureOffset || 0);
      U.leaving.value =
        world.player.y < 112
          ? world.reel?.id === "prints"
            ? world.reel.t
            : world.pairPressed
              ? 8
              : -1
          : world.reel?.id === "depart"
            ? world.reel.t
            : world.hall.departed
              ? 8
              : -1;
      const anim = sec;
      const current = Math.min(480, Math.max(0, anim * 12)),
        i = Math.floor(current),
        j = Math.min(480, i + 1),
        u = current - i;
      const get = transform(camera, eye, i * 9, j * 9, u);
      renderer.info.reset();
      const crest = world.player.y;
      if (world.intro >= 8.6) {
        if (world.reach && !hands)
          hands = windowReach(
            THREE,
            mat,
            scene,
            bedroomReleased ? [] : morphs.filter((r) => r.o.start === 273),
          );
        const base = world.eye();
        const e = viewCut?.eye || (hands ? hands.eye(world, base) : base);
        body.approach?.(world, e);
        if (!world.reduced && world.player.runBlend > 0)
          e.pitch +=
            0.0041 * world.player.runBlend * Math.sin(world.player.gait * 2);
        camera.position.set(e.x, e.y, e.z);
        camera.quaternion
          .setFromAxisAngle(north, -e.yaw)
          .multiply(q.setFromAxisAngle(right, Math.PI * 0.5 + e.pitch));
      }
      if (!world.reduced && world.swim) {
        const a = world.swim;
        camera.rotateZ(
          0.137 * s(a / 0.373) * (1 - s((a - 0.542) / 0.771)) -
            0.037 * Math.sin(a * 3.87) * s((a - 1) / 0.23),
        );
      }
      if (!world.reduced && world.knee && world.knee < 4.08) {
        const a = world.knee;
        camera.rotateZ(
          -0.098 * s(a / 0.57) +
            0.213 * s((a - 0.566) / 0.331) -
            0.173 * s((a - 0.892) / 0.674) +
            0.058 * s((a - 1.961) / 1.83),
        );
      }
      if (!world.reduced && world.fall?.kind === "bridge")
        camera.rotateZ(0.351 * s(world.fall.t / 0.71));
      if (viewCut) {
        if (viewCut.roll) camera.rotateZ(viewCut.roll);
        zoom *= viewCut.zoom;
        fx.aperture.value.set(viewCut.focus, 0, viewCut.exposure);
      } else fx.aperture.value.set(0, 0, 1);
      // Match object-fit:cover throughout the dissolve, then let the player
      // regain the full view. On 16:9 monitors this is an identity operation.
      const match = world.reel?.framing || 0,
        release = world.lensRelease;
      if (match || release) {
        let k = match;
        if (release) {
          const elapsed = world.time - release.at;
          if (elapsed < 0 || elapsed >= 0.36 || world.reduced)
            world.lensRelease = null;
          else k = Math.max(k, release.weight * (1 - s(elapsed / 0.36)));
        }
        const a = innerWidth / innerHeight;
        if (k)
          zoom *=
            1 +
            (Math.max(a, 16 / 9) / Math.min(1.85, Math.max(1.31, a)) - 1) * k;
      }
      const rawPitch = Math.asin(
        THREE.MathUtils.clamp(
          forward.set(0, 0, -1).applyQuaternion(camera.quaternion).z,
          -1,
          1,
        ),
      );
      camera.quaternion.multiply(
        q.setFromAxisAngle(
          right,
          THREE.MathUtils.clamp(0, -1.51 - rawPitch, 1.51 - rawPitch),
        ),
      );
      const lens =
        (world.intro >= 8.6
          ? world.player.eye(world.time).lens *
            (world.closeLens || 1) *
            (1 + 0.428 * world.hall.ads)
          : get(7)) * zoom;
      camera.aspect = innerWidth / innerHeight;
      camera.fov =
        (2 *
          Math.atan(18 / lens / Math.min(1.85, Math.max(1.31, camera.aspect))) *
          180) /
        Math.PI;

      camera.updateProjectionMatrix();
      const t = 11.6 + world.curtain;
      U.seconds.value = 41;
      U.tm.value = clock;
      if (crest < 190 || crest > 212 || world.reel?.id === "depart")
        livePrints(world.player, world.marks, world.time, world);
      else {
        lastMarks = -1;
        U.trackBase.value.set(-500, -500);
      }
      U.opening.value = 0.5 * (s((t - 12.04) / 1.61) + s((t - 13.68) / 1.58));
      U.depress.value =
        world.gesture === "door"
          ? s((world.gestureT - 0.304) / 0.117) *
            (1 - s((world.gestureT - 0.77) / 0.22))
          : 0;
      U.latch.value = s(world.door);
      // The cloth track can stop at either end. Electrical time follows the world instead.
      const powerTime = clock;
      const [panel, flashlight, screen, laptop] = NorthPower.sample(powerTime);
      const intensity = world.flashes ? 0.13 : 1;
      const electricity = NorthPower.circuit(powerTime, world.flashes);
      U.hotelPower.value = electricity.grid;

      U.pulse.value = panel * intensity;
      U.torch.value = flashlight * intensity;
      U.lcd.value = screen * intensity;
      U.notebook.value = laptop * intensity;
      const blink =
        world.reduced || sec >= 3
          ? 0
          : Math.exp(-(((sec - 1.72) / 0.138) ** 2));
      U.shutter.value = -0.1 + 1.5 * s((sec - 0.13) / 1.19) - 1.42 * blink;
      fx.wakeBlur.value = world.reduced
        ? 0
        : (1 - s((sec - 0.68) / 1.54)) * 0.8 + blink * 0.35;
      fx.closed.value =
        world.player.x > 0.1 && world.player.y < 5.12
          ? (1 - U.opening.value) * 0.93
          : 0;
      doorPivot.rotation.z = 1.611 * U.latch.value;
      const outside =
        U.opening.value > 0.001 ||
        U.latch.value > 0.001 ||
        world.player.x < 0 ||
        world.player.y > 5;
      summit04.update(world, quality === "low");
      water.update(world, camera);
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(
        pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      const climate = QN.weather(camera.position.y, clock);
      climate.storm = world.storm;
      U.squall.value = climate.storm;
      U.halo.value = climate.halo;
      U.zenith.value = climate.top;
      U.still.value = climate.still;
      U.heightBase.value = climate.ridge;
      U.iceTime.value = world.crack > 0 ? world.time - world.crack : -100;
      U.stress.value = world.danger;
      U.strike.value = world.fall?.t ?? -1;
      U.plunge.value = world.swim && !world.under ? world.swim : -1;
      U.submerged.value = +world.under;
      U.felledPine.value = s(((world.pine || 0) - 2.21) / 1.19);
      U.break04.value = +!!world.impact;
      if (world.impact) {
        U.impact04.value.set(...world.impact);
        U.opening04.value.set(world.impact[0], world.hole[1]);
      }
      U.puncture.value.set(world.player.x, world.player.y);
      const beam = world.beamPose();
      const hotelMix = s((crest - 183) / 7) * (1 - s((crest - 212) / 5));
      U.light04.value = beam.lit
        ? (0.705 - 0.147 * hotelMix) *
          NorthPower.beamPower(world, electricity) *
          (1 - s((crest - 401.4) / 3.48)) *
          (1 - world.stowed())
        : 0;
      U.beams.value[0].copy(beam.position);
      U.directions.value[0].set(0, 0, -1).applyQuaternion(beam.rotation);
      const h = world.hall;
      const south =
        h.leaves ??
        (h.age || h.picked
          ? 1
          : world.directed
            ? 0
            : s((crest - 185.94) / 3.47));
      const southOpen = !h.sealed || south > 0.01;
      const inHotel = crest > 191 && crest < 211;
      const inWing = inHotel && Math.abs(camera.position.x - QN.hallX) > 4.1;
      const southVisible =
        !inWing && southOpen && frustum.intersectsBox(doors[0]);
      const northVisible = !inWing && frustum.intersectsBox(doors[1]);
      const northPeepOnly =
        inHotel && !southVisible && northVisible && h.gate < 0.05;
      const enclosed = inHotel && !southVisible && !northVisible;
      sky.visible = !enclosed && crest < 374 && !world.under;
      sky.renderOrder = -310;
      encounter(world, camera, clock, climate);
      if (!reliefReleased)
        relief(
          camera.position,
          outside && !world.under && !enclosed && !northPeepOnly,
        );
      terrain(
        camera,
        outside && world.collapse < 10.8,
        climate.storm,
        world.collapse,
        enclosed,
        northPeepOnly,
        quality === "low",
      );
      snow.visible =
        (crest < 189.92 || crest > 212.03) &&
        outside &&
        crest < 374 &&
        !world.under;
      if (!fieldReleased)
        fixed.field.visible = outside && camera.position.y < 63;
      const interior = !bedroomReleased && camera.position.y < 41;
      if (!bedroomReleased) {
        glass.visible = interior && U.opening.value > 0.001;
        prologue.glazing?.(glass, world);
        fixed.room.visible = fixed.door.visible = interior;
        for (const rec of morphs) {
          const { m, g, pos, points, o } = rec;
          m.visible = interior;
          if (!m.visible) continue;
          const k = Math.max(
            0,
            Math.min(
              o.count - 1,
              (o.start === 273 ? t * 12 : current) - (o.start - 1) / 2,
            ),
          );
          if (rec.previous === k) continue;
          rec.previous = k;
          const lo = Math.floor(k),
            hi = Math.min(lo + 1, o.count - 1),
            alpha = k - lo;
          const a = pos.array,
            n = a.length;
          for (let z = 0; z < n; z++)
            a[z] = mix(points[n * lo + z], points[n * hi + z], alpha) / 1200;
          pos.needsUpdate = true;
          g.computeVertexNormals();
        }
      }
      hands?.display(world, camera.position);
      body.update(world);
      fx.shaft.value = 0;
      if (world.reel?.id === "runout" && world.reel.t >= 0)
        body.mesh.visible = false;
      else if (!viewCut?.hide && body.beamDir.lengthSq() > 0.8) {
        const grip = body.mesh.material.uniforms;
        fx.shaft.value = world.torchOwned && world.light ? 1 : 0;
        fx.sourceAxis.value.copy(grip.along.value);
        fx.sourceGlass.value
          .copy(grip.barrel.value)
          .addScaledVector(fx.sourceAxis.value, 0.121);
        U.beams.value[0].copy(body.beam);
        U.directions.value[0].copy(body.beamDir);
      }
      if (viewCut?.hide) {
        body.mesh.visible = false;
        // In a cutaway the viewer is closer, the source of the beam stays back.
        const anchor = world.eye();
        body.beam.set(anchor.x - 0.14, anchor.y + 0.12, anchor.z - 0.283);
        if (world.reel.id === "salon" || world.reel.id === "ward") {
          // These inserts are lit by an emergency light on the wall.
          body.beam.copy(camera.position);
          camera.getWorldDirection(U.directions.value[0]);
          U.beams.value[0].copy(body.beam);
          U.light04.value = 0.433 * electricity.grid;
        } else if (viewCut.target) {
          U.directions.value[0]
            .fromArray(viewCut.target)
            .sub(body.beam)
            .normalize();
          U.beams.value[0].copy(body.beam);
        } else if (viewCut.insert === "slam") {
          body.beam.copy(camera.position);
          camera.getWorldDirection(U.directions.value[0]);
          U.beams.value[0].copy(body.beam);
        } else if (viewCut.insert === "trace" || viewCut.insert === "heel") {
          const target =
            viewCut.insert === "trace" ? QN.firstPair[0] : [-1.318, 213.309];
          const f = s((world.reel.t - 2.42) / 0.5);
          U.directions.value[0]
            .set(
              target[0] + 0.231 * f,
              target[1] + 0.669 * f,
              QN.ground(...target),
            )
            .sub(body.beam)
            .normalize();
          U.beams.value[0].copy(body.beam);
        } else if (viewCut.insert === "grain") {
          U.directions.value[0]
            .set(QN.trail(70) - 4.1, 70, QN.altitude(70) + 1.97)
            .sub(body.beam)
            .normalize();
        } else if (viewCut.insert === "negative") {
          U.directions.value[0]
            .set(-0.881, 206.3, 4.7)
            .sub(body.beam)
            .normalize();
        } else if (viewCut.insert === "brass") {
          U.directions.value[0]
            .set(1.61, 194.64, 4.24)
            .sub(body.beam)
            .normalize();
        }
      }
      if (!world.reel) {
        if (!bedroomReleased && world.player.y > 42) releaseBedroom();
        if (!fieldReleased && world.player.y > 75) releaseField();
        if (!timberReleased && world.player.y > 125) {
          timberReleased = true;
          prologue.releaseTimber?.();
        }
        if (!crossingReleased && world.player.y > 215) {
          crossingReleased = true;
          pass04.release?.();
          water.dispose();
        }
        if (!hotelReleased && world.player.y > 305) {
          hotelReleased = true;
          gallery.release?.();
        }
        if (!reliefReleased && world.player.y > 355) {
          reliefReleased = true;
          relief.release?.();
        }
        if (
          !cableReleased &&
          cableWay &&
          world.player.y > 386 &&
          world.line.swept
        ) {
          cableReleased = true;
          cableWay.release?.();
          cableWay = null;
        }
      }
      if (!cableReleased && !cableWay && world.player.y > 212.5) {
        cableWay = BorealLine(THREE, scene, U);
        cableWay.releaseAtlases?.(renderer);
      }
      if (!hotelReleased)
        gallery.update(world, camera, body, renderer, frustum);
      prologue.update(world);
      pass04.update(world);
      cableWay?.update(world, camera, frustum);
      sky.position.copy(camera.position);
      if (books) {
        books.visible = interior;
        if (interior) books.update?.(world, camera);
      }
      reflectIce(world, now);
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      const pm = effPostMode();
      if (pm > 0) {
        fx.toWorld.value
          .extractRotation(camera.matrixWorld)
          .multiply(camera.projectionMatrixInverse);
        scatter();
      }
      const outdoors = world.player.y > 5.35 ? 1 : 0;
      fx.localLens.value = +(
        pm > 0 &&
        (singlePass || stats.backend === "WebGL 2")
      );
      fx.breathing.value =
        outdoors *
        (1 - (world.hall.fade || 0)) *
        (1 - climate.still) *
        (world.reduced ? 0 : 1);
      renderer.setRenderTarget(null);
      renderer.render(post, ortho);
      if (pm > 0 && !singlePass)
        finish?.(clock, outdoors, climate, fx.breathing.value, 0);
      Object.assign(stats, {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        ...renderer.info.memory,
        scale: dynamicScale,
      });

      stats.frames++;
      submitted++;
      if (now - checkpoint >= 800) {
        stats.fps = Math.round((submitted * 1000) / (now - checkpoint));
        checkpoint = now;
        submitted = 0;
      }
      {
        inflight.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0));
        gl.flush();
      }
    }
    const dispose = () => {
      window.removeEventListener("resize", resize);
      for (const sync of inflight) gl.deleteSync(sync);
      inflight.length = 0;
      if (!hotelReleased) gallery.dispose();
      if (!reliefReleased) relief.release?.();
      summit04.dispose();
      if (!crossingReleased) {
        water.dispose();
        pass04.dispose?.();
      }
      if (!cableReleased) cableWay?.dispose();
      prologue.dispose?.();
      books?.dispose?.();
      tinyLight3D.dispose();
      const geos = new Set(),
        mats = new Set(),
        texs = new Set();
      for (const root of [scene, post, optics])
        root.traverse((o) => {
          if (o.geometry) geos.add(o.geometry);
          const list = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of list) {
            if (!m) continue;
            mats.add(m);
            for (const key of [
              "map",
              "alphaMap",
              "emissiveMap",
              "roughnessMap",
              "metalnessMap",
              "normalMap",
            ])
              if (m[key]?.isTexture) texs.add(m[key]);
            if (m.uniforms)
              for (const u of Object.values(m.uniforms)) {
                if (u?.value?.isTexture) texs.add(u.value);
                else if (Array.isArray(u?.value))
                  for (const item of u.value)
                    if (item?.isTexture) texs.add(item);
              }
          }
          if (o !== books) o.dispose?.();
        });
      for (const u of Object.values(U))
        if (u.value?.isTexture) texs.add(u.value);
      for (const t of texs) t.dispose();
      for (const m of mats) m.dispose();
      for (const g of geos) g.dispose();
      for (const r of [rt, iceTarget, ...diffusion]) r.dispose();
      finish?.dispose?.();
      renderer.dispose();
      renderer.forceContextLoss();
    };
    progress(total, total);
    return { display, dispose };
  } catch (error) {
    for (const sync of inflight) gl.deleteSync(sync);
    inflight.length = 0;
    finish?.dispose?.();
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
}
export { loadNorth };
