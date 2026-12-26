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
import { prepareRoomGeometry } from "./bedroom.js";
import { wardrobePuma } from "./puma.js";
import { Immersion04 } from "./immersion.js";
import { windowReach } from "./reach.js";
import { NorthPower } from "./power.js";
import { assets, gateSkin, unpack } from "./assets.js";
import { economyScale } from "./projection.js";
import {
  createSkyMesh,
  createWorldMaterial,
  torchFalloff,
} from "./stage-shaders.js";
import { createPostPipeline } from "./stage-post.js";
import { mix, smooth as s } from "./math.js";
import { disposeTree } from "./dispose.js";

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
    const [
      skyMap,
      slate,
      powder,
      bark,
      massif,
      fleece,
      bough,
      portrait,
      photograph,
    ] = surface;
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
    const sky = createSkyMesh(THREE, U);
    scene.add(sky);
    const mat = createWorldMaterial(THREE, U);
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
    prepareRoomGeometry(fixed.room.geometry);
    let puma = wardrobePuma(THREE, fixed.room, U, portrait);
    let books = NorthLibrary.install(THREE, scene, U, torchFalloff, library);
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
    // The lodge facade, trees and surrounding ranges are on layer 2. The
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
    const { rt, post, ortho, diffusion, optics, scatter, fx } =
      createPostPipeline(THREE, renderer, camera, U);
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
    const gateHand = gateSkin(loader, renderer);
    const body = Body04.create(THREE, scene, camera, U, (...args) =>
      northPalma(...args, hand, gateHand.skin),
    );
    const gallery = transitHall(THREE, scene, U, actors);
    const pass04 = Bridge04.create(THREE, scene, U);
    let cableWay = null;
    const prologue = Prologue04.create(THREE, scene, U, photograph);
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
      puma.dispose();
      puma = null;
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
        (!latest || latest.relief || time - latest.born > 0.27)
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
      if (!hotelReleased && crest > 171 && crest < 226) gateHand.prepare();
      if (world.intro >= 8.6 || viewCut?.eye) {
        if (world.reach && !hands)
          hands = windowReach(
            THREE,
            mat,
            scene,
            bedroomReleased ? [] : morphs.filter((r) => r.o.start === 273),
          );
        const base = world.eye();
        const e = viewCut?.eye || (hands ? hands.eye(world, base) : base);
        zoom *= e.zoom ?? 1;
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
        (world.intro >= 8.6 || viewCut?.eye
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
        if (interior) puma.update(world);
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
        // Indoors there is less suspended snow close to the lens.
        const indoor =
          (world.player.y < 5 && world.player.x > 0) ||
          (world.player.y > 190 && world.player.y < 212);
        fx.shaft.value =
          world.torchOwned && world.light ? (indoor ? 0.31 : 1) : 0;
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
          prologue.releaseVisitor();
          pass04.release?.();
          water.dispose();
        }
        if (!hotelReleased && world.player.y > 305) {
          hotelReleased = true;
          gateHand.dispose();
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
      gateHand.dispose();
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
      disposeTree([scene, post, optics], {
        disposeTextures: true,
        callObjectDispose: true,
        skipDispose: books,
        extraTextures: Object.values(U)
          .map((u) => u.value)
          .filter((v) => v?.isTexture),
      });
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
