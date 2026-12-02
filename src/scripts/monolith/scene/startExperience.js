import { fetchRockModels, populateRocks } from "./populateRocks.js";
import { createMonolith } from "./createMonolith.js";
import { createFractureMaps } from "./fractureMaps.js";
import { fetchMountainData, decodeMountainRanges } from "./bakedMountains.js";
import {
  WebGLRenderer,
  NeutralToneMapping,
  PCFSoftShadowMap,
  Scene,
  PerspectiveCamera,
  Color,
  FogExp2,
  Vector3,
  Mesh,
  SphereGeometry,
  WebGLCubeRenderTarget,
  HalfFloatType,
  LinearMipmapLinearFilter,
  CubeCamera,
  PMREMGenerator,
  HemisphereLight,
  DirectionalLight,
  PointLight,
  SpotLight,
  TextureLoader,
  LoadingManager,
  RepeatWrapping,
  SRGBColorSpace,
  MeshStandardMaterial,
  Vector2,
  Vector4,
  Raycaster,
  Plane,
  MathUtils,
} from "three";
import {
  skyZenith,
  skyHorizon,
  skyGlow,
  createSkyMaterial,
  glowDirection,
} from "./sky.js";
import { createNoise3D, fractalNoise, smoothstep, clamp } from "./noise.js";
import { createBasaltHeight, createTerrain } from "./terrain.js";
import { applySandShader, createSandVeil } from "./sand.js";
import { createMountainMaterial, createFogBank } from "./landscape.js";
import { createMeteors } from "./meteors.js";
import { createDustField, createMist } from "./atmosphere.js";
import { cloudTexture } from "./particles.js";
import { createPostProcessing } from "./lens.js";
import { BloomPass } from "./BloomPass.js";
import { CameraRig, fractureViewingDistance } from "./CameraRig.js";
import { ScrollTravel } from "./ScrollTravel.js";
import { createAdaptiveResolution, qualityPresets } from "./quality.js";
import { createSceneFrameLoop } from "./frameLoop.js";
import { createStrata } from "./strata.js";
import {
  createSceneSession,
  prepareScenePrograms,
  releaseObjects,
} from "./session.js";
import { assetUrl } from "./assetUrl.js";

const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(resolve));

export async function startExperience({
  element,
  context,
  audio,
  signal,
  reducedMotion,
  palette,
  labels,
  whenCrossed,
  whenVisible,
  onProgress,
  onReady,
  onNavigation,
  onFailure,
}) {
  signal.throwIfAborted();
  const session = createSceneSession(signal);
  const canvas = element.querySelector("[data-monolith-gl]");
  let viewWidth = Math.max(1, element.clientWidth);
  let viewHeight = Math.max(1, element.clientHeight);
  const light =
    viewWidth <= 768 ||
    (viewHeight <= 768 && window.matchMedia("(pointer: coarse)").matches) ||
    Boolean(navigator.connection?.saveData);
  const quality = light ? qualityPresets.light : qualityPresets.balanced;

  let completedGroups = 0;
  function downloaded(asset) {
    session.check();
    onProgress(++completedGroups * 0.05);
    return asset;
  }

  const [mountainData, initialMaps, rockSources] = await Promise.all([
    fetchMountainData(quality.mountainProfile, signal).then(downloaded),
    createFractureMaps(signal, {
      light,
      maxTextureSize: context.getParameter(context.MAX_TEXTURE_SIZE),
    }).then(downloaded),
    fetchRockModels(signal, session.own, light).then(downloaded),
    whenCrossed,
  ]);
  session.check();

  const pixelX = (event) =>
    (event.clientX - element.getBoundingClientRect().left) / viewWidth;
  const pixelY = (event) =>
    (event.clientY - element.getBoundingClientRect().top) / viewHeight;

  const renderer = new WebGLRenderer({
    canvas,
    context,
    antialias: false,
    powerPreference: "high-performance",
  });
  session.own(() => {
    renderer.dispose();
  });

  canvas.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      if (!signal.aborted) {
        onFailure(new Error("WebGL context lost"));
      }
    },
    { signal },
  );

  const maxDpr = Math.min(devicePixelRatio, quality.maxDpr);
  const pixelBudget = 33e5;
  const targetFps = light ? 30 : 60;
  const resolution = createAdaptiveResolution(targetFps);
  const pixelRatio = () =>
    Math.max(
      0.5,
      Math.min(
        maxDpr,
        Math.sqrt(pixelBudget / Math.max(1, viewWidth * viewHeight)),
      ) * resolution.scale,
    );

  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(viewWidth, viewHeight, false);
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new Scene();
  session.own(() => releaseObjects(scene));

  const camera = new PerspectiveCamera(
    34,
    viewWidth / viewHeight || 16 / 9,
    0.1,
    400,
  );

  const sceneColors = {
    top: new Color(palette.skyTop),
    horizon: new Color(palette.skyHorizon),
    glow: new Color(palette.skyGlow),
    mist: new Color(palette.mist),
  };

  skyZenith.copy(sceneColors.top);
  skyHorizon.copy(sceneColors.horizon);
  skyGlow.copy(sceneColors.glow).multiplyScalar(0.8);
  scene.fog = new FogExp2(new Color(palette.fog), 0.0036);

  const lightTarget = new Vector3(0, 30, -340);
  const cameraOrigin = new Vector3(0, 2.35, 13);
  const sky = new Mesh(new SphereGeometry(300, 64, 32));
  {
    const rt = new WebGLCubeRenderTarget(512, {
      type: HalfFloatType,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    });
    session.own(() => rt.dispose());
    const bakeScene = new Scene();
    const bakeMesh = new Mesh(
      new SphereGeometry(10, 64, 32),
      createSkyMaterial(true, { bake: true }),
    );
    bakeScene.add(bakeMesh);
    new CubeCamera(0.1, 100, rt).update(renderer, bakeScene);
    bakeMesh.geometry.dispose();
    bakeMesh.material.dispose();
    sky.material.dispose();
    sky.material = createSkyMaterial(true, {
      nebula: rt.texture,
      background: true,
    });
  }
  sky.renderOrder = Number.MAX_SAFE_INTEGER;
  scene.add(sky);

  await nextFrame();
  session.check();

  const environmentGenerator = new PMREMGenerator(renderer);
  const environmentScene = new Scene();
  const reflectionSky = createSkyMaterial(false, {
    nebula: sky.material.uniforms.uNebula.value,
  });
  environmentScene.add(new Mesh(new SphereGeometry(10, 64, 32), reflectionSky));
  const environmentTarget = environmentGenerator.fromScene(
    environmentScene,
    0.02,
  );
  scene.environment = environmentTarget.texture;
  reflectionSky.uniforms.uNebula.value = null;
  releaseObjects(environmentScene);
  session.own(() => environmentTarget.dispose());
  scene.environmentIntensity = 0.85;
  environmentGenerator.dispose();
  onProgress(0.22);

  await nextFrame();
  session.check();

  scene.add(
    new HemisphereLight(
      sceneColors.horizon.clone().multiplyScalar(0.6),
      0x08090e,
      0.42,
    ),
  );
  const keyLight = new DirectionalLight(0xdce4f4, 0.52);
  keyLight.position.set(-9, 11, 7);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1536, 1536);
  Object.assign(keyLight.shadow.camera, {
    left: -12,
    right: 12,
    top: 12,
    bottom: -12,
    near: 1,
    far: 45,
  });
  keyLight.shadow.bias = -4e-4;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);

  const backLight = new PointLight(
    sceneColors.glow.clone().lerp(new Color("#ffffff"), 0.2),
    24,
    26,
    1.7,
  );
  backLight.position.set(0, 2.3, -3.4);
  scene.add(backLight);

  // Secondary spotlight without shadow pass (-40% geometry shadow draw calls)
  const spotlight = new SpotLight(0xcdd6ea, 36, 22, 0.55, 0.85, 1.4);
  spotlight.position.set(1.5, 9, 6);
  spotlight.target.position.set(0, 0.6, 0);
  spotlight.castShadow = false;
  scene.add(spotlight, spotlight.target);

  const terrainNoise = createNoise3D(5);
  const baseHeight = createBasaltHeight(terrainNoise);
  const footprint = {
    hx: 0.8,
    hz: 0.2,
    c: Math.cos(-0.34),
    s: Math.sin(-0.34),
  };
  const footprintDistance = (x, z) => {
    const rx = x * footprint.c - z * footprint.s;
    const rz = x * footprint.s + z * footprint.c;
    return Math.hypot(
      Math.max(Math.abs(rx) - footprint.hx, 0),
      Math.max(Math.abs(rz) - footprint.hz, 0),
    );
  };
  const groundHeight = (x, z) => {
    const d = footprintDistance(x, z);
    if (d > 3) return baseHeight(x, z);
    const mound =
      0.13 *
      Math.exp(-((d / 0.34) ** 2)) *
      (0.65 +
        0.7 *
          (fractalNoise(terrainNoise, x * 2.6, 7.7, z * 2.6, 2) * 0.5 + 0.5));
    const grain =
      0.025 *
      fractalNoise(terrainNoise, x * 7, 2.2, z * 7, 2) *
      Math.exp(-((d / 1.2) ** 2));
    return baseHeight(x, z) + mound + grain;
  };

  const applyContactShade = (material, power = 1) => {
    const prev = material.onBeforeCompile;
    material.onBeforeCompile = (shader, r) => {
      if (prev) prev.call(material, shader, r);
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float lumG = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = vec3(pow(lumG, ${power.toFixed(2)})) * diffuse;`,
      );
    };
  };

  const manager = new LoadingManager();
  let finishTextures;
  const texturesReady = new Promise((resolve) => {
    finishTextures = resolve;
  });
  manager.itemStart("scene-materials");
  manager.onLoad = finishTextures;
  const textures = new TextureLoader(manager);
  const loadTexture = (url, { srgb = false, repeat = 1, flip = true } = {}) => {
    const tex = textures.load(url);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.anisotropy = 8;
    tex.flipY = flip;
    if (srgb) tex.colorSpace = SRGBColorSpace;
    return tex;
  };

  const sandColor = new Color("#4c5163");
  const rockColor = new Color("#212530");
  const terrain = createTerrain({
    width: 680,
    depth: 680,
    segX: quality.terrainSegments,
    segZ: quality.terrainSegments,
    warp: 2.35,
    height: groundHeight,
    material: new MeshStandardMaterial({
      vertexColors: true,
      map: loadTexture(assetUrl("/monolith/ph/moon_dusted_01/diff.webp"), {
        srgb: true,
        repeat: 70,
      }),
      normalMap: loadTexture(assetUrl("/monolith/ph/moon_dusted_01/nor.webp"), {
        repeat: 70,
      }),
      roughnessMap: loadTexture(
        assetUrl("/monolith/ph/moon_dusted_01/rough.webp"),
        { repeat: 70 },
      ),
      normalScale: new Vector2(1.6, 1.6),
      roughness: 1,
      envMapIntensity: 0.4,
    }),
    colorFn: ({ x, z, slope }) => {
      const n =
        fractalNoise(terrainNoise, x * 0.4, 9.3, z * 0.4, 3) * 0.5 + 0.5;
      return sandColor
        .clone()
        .lerp(rockColor, clamp(slope * 2.2 + (n - 0.5) * 0.6, 0, 1))
        .multiplyScalar(
          1 - 0.24 * Math.exp(-((footprintDistance(x, z) / 0.75) ** 2)),
        );
    },
  });

  const fogUniforms = {
    uGlowDirView: { value: new Vector3(0, 0, -1) },
    uGlowFog: { value: sceneColors.glow.clone().multiplyScalar(0.65) },
  };
  const applyGlowFog = (mat) => {
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, r) => {
      if (prev) prev.call(mat, shader, r);
      Object.assign(shader.uniforms, fogUniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
uniform vec3 uGlowDirView, uGlowFog;`,
        )
        .replace(
          "#include <fog_fragment>",
          `#include <fog_fragment>
          #ifdef USE_FOG
            float gIn = pow(max(dot(normalize(-vViewPosition), uGlowDirView), 0.0), 5.0);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uGlowFog, fogFactor * gIn * 0.9);
          #endif`,
        );
    };
  };

  terrain.material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vRipW;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vRipW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vRipW;
        float rh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(rh(i), rh(i + vec2(1.0, 0.0)), f.x), mix(rh(i + vec2(0.0, 1.0)), rh(i + vec2(1.0, 1.0)), f.x), f.y); }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec2 w = vRipW.xz;
          vec2 dir = normalize(vec2(1.0, 0.32));
          float ph = dot(w, dir) * 15.0 + 3.4 * rn(w * 0.45) + 1.6 * rn(w * 1.4 + 7.0) + 0.6 * rn(w * 3.1 + 2.0);
          float patchy = smoothstep(0.35, 0.75, rn(w * 0.12 + 3.0)) * (0.6 + 0.4 * rn(w * 0.7 + 9.0));
          float vis = 1.0 - smoothstep(0.25, 0.75, fwidth(ph));
          vec2 sl = vec2(${footprint.c.toFixed(5)}, ${footprint.s.toFixed(5)});
          vec2 lp = vec2(w.x * sl.x - w.y * sl.y, w.x * sl.y + w.y * sl.x);
          float dSlab = length(max(abs(lp) - vec2(${footprint.hx.toFixed(3)}, ${footprint.hz.toFixed(3)}), 0.0));
          float calm = smoothstep(0.5, 1.6, dSlab);
          float slope = (cos(ph) + 0.5 * cos(2.0 * ph)) * 0.12 * patchy * vis * calm;
          normal = normalize(normal + (viewMatrix * vec4(-dir.x * slope, 0.0, -dir.y * slope, 0.0)).xyz);
        }`,
      );
  };
  applyGlowFog(terrain.material);
  const sand = applySandShader(terrain.material, {
    glowDir: glowDirection,
    color: "#6d748a",
    glowColor: palette.skyGlow,
  });
  scene.add(terrain);
  onProgress(0.38);

  await nextFrame();
  session.check();

  const mountainMaterial = createMountainMaterial({
    map: loadTexture(assetUrl("/monolith/ph/rock_08/diff.webp"), {
      srgb: true,
    }),
    roughnessMap: loadTexture(assetUrl("/monolith/ph/rock_08/rough.webp")),
    scale: 1 / 26,
    color: "#6b7085",
  });
  applyGlowFog(mountainMaterial);
  const ranges = decodeMountainRanges(mountainData, mountainMaterial);
  session.check();
  for (const range of ranges) scene.add(range);

  const rimLight = new DirectionalLight(new Color(palette.skyGlow), 2.1);
  rimLight.position.copy(lightTarget);
  rimLight.target.position.set(0, 0, -60);
  scene.add(rimLight, rimLight.target);

  const meteors = createMeteors({
    reducedMotion,
    color: palette.skyGlow,
  });
  scene.add(meteors);
  onProgress(0.5);

  await nextFrame();
  session.check();

  const {
    height,
    width,
    depth,
    disposeFractureMaps,
    requestFractureDetail,
    fractureUniforms,
    faceMesh,
    monolith,
    hitBox,
    fractureVolume,
    fractureLight,
    fracturePoint,
    faceNormal,
    halo,
  } = await createMonolith({
    initialMaps,
    textures,
    signal,
    baseHeight,
    scene,
    palette,
  });
  session.own(disposeFractureMaps);
  session.check();

  const { rocks, rockFields, rockCount } = await populateRocks({
    models: rockSources,
    signal,
    own: session.own,
    applyContactShade,
    groundHeight,
    applyGlowFog,
    cameraOrigin,
    scene,
  });
  session.check();

  const strata = createStrata({
    scene,
    monolith,
    faceMesh,
    fracturePoint,
    rockDetail: fractureUniforms.uDetail.value,
    width,
    height,
    depth,
    groundHeight,
    audio,
    rockFields,
    reducedMotion,
  });
  session.own(() => strata.dispose());
  onProgress(0.68);

  await nextFrame();
  session.check();

  const surfaceDust = createDustField({
    seed: 7,
    count: quality.surfaceDustCount,
    box: new Vector3(18, 0.4, 14),
    center: new Vector3(0, 0.2, 1.5),
    wind: new Vector3(0.04, 0, 0.015),
    size: 0.0105,
    color: new Color("#9ca5ba"),
    opacity: 0.4,
    turbulence: 0.06,
    flutter: 0.01,
    gust: 0.2,
    aperture: 0.12,
    nearFade: 1.2,
    sunDir: glowDirection,
    phaseG: 0.5,
    ambient: 0.5,
    sunStrength: 0.15,
    heightFn: groundHeight,
    heightArea: new Vector4(-14, -10, 28, 26),
  });
  surfaceDust.material.uniforms.uCursorRadius.value = 1.1;
  Object.assign(surfaceDust.material.uniforms.uCrackFace.value, {
    x: width,
    y: height,
    z: depth / 2,
  });
  surfaceDust.material.uniforms.uCrackMap.value = fractureUniforms.uFracB.value;
  surfaceDust.material.uniforms.uCrackMat.value
    .copy(monolith.matrixWorld)
    .invert();
  surfaceDust.material.uniforms.uCrackColor.value.set(palette.fractureCore);
  scene.add(surfaceDust);

  const nearMist = createMist({
    texture: cloudTexture(256, 4),
    count: 16,
    area: 34,
    y: 0.05,
    scale: 12,
    color: "#" + sceneColors.mist.getHexString(),
    opacity: 0.2,
    center: new Vector3(0, 0, -2),
    direction: 1,
  });
  scene.add(nearMist);

  const farMist = createMist({
    texture: cloudTexture(256, 12),
    count: 14,
    area: 70,
    y: 0.8,
    scale: 26,
    color: "#" + sceneColors.mist.getHexString(),
    opacity: 0.22,
    center: new Vector3(0, 0, -34),
    direction: 1,
  });
  scene.add(farMist);

  const mistTexture = cloudTexture(256, 44);
  const baseFogTint = new Color("#36415c");
  const glowFogTint = new Color(palette.skyGlow);
  const nearFog = createFogBank({
    texture: mistTexture,
    count: 20,
    z: -74,
    area: 220,
    y: 0.2,
    yJitter: 2.5,
    scale: 30,
    opacity: 0.34,
    base: baseFogTint,
    glow: glowFogTint,
    seed: 13,
  });
  const midFog = createFogBank({
    texture: mistTexture,
    count: 26,
    z: -126,
    area: 320,
    y: 0.5,
    yJitter: 5,
    scale: 52,
    opacity: 0.4,
    base: baseFogTint,
    glow: glowFogTint,
    seed: 3,
  });
  const farFog = createFogBank({
    texture: mistTexture,
    count: 26,
    z: -205,
    area: 520,
    y: 1,
    yJitter: 9,
    scale: 90,
    opacity: 0.42,
    base: baseFogTint,
    glow: glowFogTint,
    seed: 8,
  });
  scene.add(nearFog, midFog, farFog);

  const veils = [
    createSandVeil({
      heightFn: groundHeight,
      z: 3.2,
      width: 44,
      height: 1.5,
      speed: 0.8,
      scale: 0.24,
      opacity: 0.2,
      color: "#282e42",
      glowColor: palette.skyGlow,
      near: 2.5,
      glowDir: glowDirection,
      seed: 1,
    }),
    createSandVeil({
      heightFn: groundHeight,
      z: -7,
      width: 90,
      height: 3.5,
      speed: 1.1,
      scale: 0.14,
      opacity: 0.28,
      color: "#282e42",
      glowColor: palette.skyGlow,
      glowDir: glowDirection,
      seed: 2,
    }),
    createSandVeil({
      heightFn: groundHeight,
      z: -19,
      width: 130,
      height: 6,
      speed: 1.5,
      scale: 0.1,
      opacity: 0.34,
      color: "#282e42",
      glowColor: palette.skyGlow,
      glowDir: glowDirection,
      seed: 3,
    }),
    createSandVeil({
      heightFn: groundHeight,
      z: -34,
      width: 170,
      height: 9,
      speed: 2,
      scale: 0.075,
      opacity: 0.38,
      color: "#282e42",
      glowColor: palette.skyGlow,
      glowDir: glowDirection,
      seed: 4,
    }),
  ];
  veils.forEach((v) => scene.add(v));

  const windDust = createDustField({
    seed: 19,
    count: quality.windDustCount,
    box: new Vector3(64, 5, 44),
    center: new Vector3(0, 2.5, -13),
    wind: new Vector3(1.4, 0.04, 0.08),
    size: 0.018,
    color: new Color("#9ca6bd"),
    opacity: 0.58,
    turbulence: 0.5,
    flutter: 0.05,
    gust: 1,
    aperture: 0.1,
    nearFade: 2,
    sunDir: glowDirection,
    phaseG: 0.55,
    ambient: 0.35,
    sunStrength: 0.15,
  });
  scene.add(windDust);

  const post = createPostProcessing(renderer, scene, camera, {
    samples: light ? 0 : 2,
    bloomPass: new BloomPass({
      levels: quality.bloomLevels,
      strength: 0.95,
      radius: 0.9,
      threshold: 0.85,
      knee: 0.6,
    }),
  });
  post.bloom.tint.set(palette.fractureLight);
  const worldPasses = post.composer.passes.slice(0, -1);
  session.own(() => {
    for (const pass of post.composer.passes) pass.dispose?.();
    post.composer.dispose();
  });

  const lens = post.lens.uniforms;
  lens.uVignette.value = 0.97;
  lens.uVigInner.value = 0.06;
  lens.uVigOuter.value = 0.68;
  lens.uAberration.value = 35e-5;
  lens.uFade.value = 1;
  lens.uFadeColor.value.set("#04050a").convertLinearToSRGB();

  const divePosition = new Vector3();
  const diveLookAt = new Vector3();
  const cameraRig = new CameraRig(camera, {
    target: new Vector3(0, 1.9, 0),
    distance: 13,
    azimuth: 0,
    elevation: 0.035,
    range: { x: 0.1, y: 0.045 },
    shift: { x: 0.6, y: 0.26 },
    drift: reducedMotion ? 0 : 0.25,
  });
  session.own(() => cameraRig.dispose());
  if (reducedMotion) {
    cameraRig.range = { x: 0, y: 0 };
    cameraRig.shift = { x: 0, y: 0 };
    cameraRig.roll = 0;
  }

  cameraRig.frameArrival(monolith.rotation.y, reducedMotion ? 0 : 1);
  cameraRig.update(0);

  const raycaster = new Raycaster();
  const pointer = new Vector2(9, 9);
  let hovering = false;
  let held = false;
  let pointerActive = true;
  let pointerSpeed = 0;
  const groundPlane = new Plane(new Vector3(0, 1, 0), -0.2);
  const groundHit = new Vector3();
  const dustTarget = new Vector3(0, 1.2, 1.4);
  const scroll = new ScrollTravel({
    reducedMotion,
    length: 2600,
    damping: 2.8,
    onTargetChange: () => frameLoop.wake(),
  });

  function movePointer(event) {
    pointerActive = true;
    const x = pixelX(event) * 2 - 1;
    const y = 1 - pixelY(event) * 2;
    pointerSpeed = Math.min(
      1,
      pointerSpeed + Math.hypot(x - pointer.x, y - pointer.y) * 2,
    );
    pointer.set(x, y);
  }

  function toggleGravity(event) {
    if (event.target.closest("button, label, input, a, [role=radio]")) return;
    pointer.set(pixelX(event) * 2 - 1, 1 - pixelY(event) * 2);
    raycaster.setFromCamera(pointer, camera);
    if (held || raycaster.intersectObject(hitBox).length) {
      held = !held;
      audio.blip(held ? 1400 : 900);
    }
  }

  function connectInput() {
    cameraRig.connect(element);
    scroll.connect(element, signal);
    element.addEventListener("pointermove", movePointer, { signal });
    element.addEventListener("pointerleave", () => pointer.set(9, 9), {
      signal,
    });
    element.addEventListener("pointerdown", toggleGravity, { signal });
  }

  const telemetry = {
    grav: element.querySelector("[data-monolith-grav]"),
    note: element.querySelector("[data-monolith-grav-note]"),
    mag: element.querySelector("[data-monolith-mag]"),
    aloft: element.querySelector("[data-monolith-aloft]"),
    sig: element.querySelector("[data-monolith-sig]"),
  };
  const viewport = new Vector2();

  let viewportConfigured = false;
  let firstFrameReady = false;
  let presented = false;

  function resize(force = false) {
    if (signal.aborted) return;
    const w = Math.max(1, element.clientWidth);
    const h = Math.max(1, element.clientHeight);
    if (!force && viewportConfigured && w === viewWidth && h === viewHeight)
      return;
    viewportConfigured = true;
    viewWidth = w;
    viewHeight = h;
    camera.aspect = viewWidth / viewHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(viewWidth, viewHeight, false);
    post.composer.setPixelRatio(renderer.getPixelRatio());
    post.setSize(viewWidth, viewHeight);
    sky.material.uniforms.uPixelAngle.value =
      MathUtils.degToRad(camera.fov) / (viewHeight * renderer.getPixelRatio());
    if (firstFrameReady && !presented) {
      try {
        renderFrame(0);
      } catch (error) {
        onFailure(error);
      }
    } else if (presented && !force) frameLoop.wake();
  }

  const observer = new ResizeObserver(() => resize());
  observer.observe(element);
  session.own(() => observer.disconnect());
  resize();

  manager.itemEnd("scene-materials");
  await texturesReady;
  session.check();
  await prepareScenePrograms(renderer, scene, camera, signal);
  session.check();
  onProgress(0.95);

  let time = 0;
  let introProgress = reducedMotion ? 1 : 0;
  let singularitySoundPlayed = false;
  let weightlessness = 0;
  let hoverAmount = 0;
  let simulationTime = 0;
  let sandTime = 0;
  const baseFov = camera.fov;
  const monolithCenter = new Vector3(0, monolith.position.y + height * 0.5, 0);
  const projectedCenter = new Vector3();
  let lastSuspended = null;
  let outroVisible = false;
  let shakeOffset = 0;
  let shakeVelocity = 0;
  const addImpact = (impulse) => {
    shakeVelocity += impulse * 45;
  };
  let approached = false;
  let detailRequested = false;
  let nextTelemetryTime = 0;

  let lastShadowTime = -Infinity;
  let shadowsDirty = false;

  const facePlane = new Plane().setFromNormalAndCoplanarPoint(
    faceNormal,
    faceMesh.getWorldPosition(new Vector3()),
  );
  const faceHit = new Vector3();
  const localHit = new Vector3();
  const gatherUV = new Vector2(0.5, 0.5);
  let gatherStrength = 0;
  let scrollImpulse = 0;

  const renderFrame = (elapsedDelta) => {
    time += elapsedDelta;
    const dt = Math.min(elapsedDelta, 0.05);
    const navigationDelta = Math.min(elapsedDelta, 0.25);

    if (resolution.sample(elapsedDelta)) {
      const samples = !light && resolution.scale >= 0.99 ? 2 : 0;
      post.composer.renderTarget1.samples = samples;
      post.composer.renderTarget2.samples = samples;
      resize(true);
    }

    introProgress = Math.min(1, introProgress + navigationDelta / 3.2);
    const introEase = 1 - Math.pow(1 - introProgress, 3);
    scroll.update(navigationDelta);
    const progress = scroll.progress;

    if (
      !detailRequested &&
      Math.max(progress, scroll.target / scroll.length) > 0
    ) {
      detailRequested = true;
      requestFractureDetail((map) => {
        surfaceDust.material.uniforms.uCrackMap.value = map;
      });
    }

    const dive = smoothstep(0.1, 0.9, progress);
    raycaster.setFromCamera(pointer, camera);
    hitBox.scale.setScalar(hovering ? 1.18 : 1);
    hitBox.updateMatrixWorld();
    if (progress > 0.3) pointerActive = false;

    const hitMonolith =
      introProgress > 0.6 &&
      progress < 0.3 &&
      pointerActive &&
      raycaster.intersectObject(hitBox).length > 0;
    if (hitMonolith !== hovering) {
      hovering = hitMonolith;
      element.classList.toggle("is-hovering", hitMonolith);
    }

    const suspended = hovering || held;
    if (suspended !== lastSuspended) {
      lastSuspended = suspended;
      rockFields.forEach((field) => field.setGravity(!suspended));
      if (suspended) audio.whoosh();
      if (telemetry.note) {
        telemetry.note.textContent = suspended
          ? labels.gravSuspended
          : labels.gravNominal;
      }
    }

    weightlessness +=
      ((suspended ? 1 : 0) - weightlessness) *
      (1 - Math.exp(-dt * (suspended ? 1.6 : 4)));
    pointerSpeed *= Math.exp(-dt * 3);
    rockFields.forEach((field) =>
      field.update(
        dt,
        time,
        progress < 0.1 ? raycaster.ray : null,
        0.6 + pointerSpeed * 4,
      ),
    );

    const { shake, pulse: strataPulse } = strata.update(dt, {
      camera,
      progress,
      suspended,
    });
    if (shake && !reducedMotion) addImpact(shake);
    for (let s = 0; s < 4; s++) {
      const subDt = dt / 4;
      shakeVelocity += (-800 * shakeOffset - 17 * shakeVelocity) * subDt;
      shakeOffset += shakeVelocity * subDt;
    }

    scrollImpulse +=
      ((progress < 0.6 ? Math.min(1, Math.abs(scroll.velocity) * 3) : 0) -
        scrollImpulse) *
      (1 - Math.exp(-dt * 3));
    if (scroll.velocity > 0) {
      rockFields.forEach((field) => field.tremble(scrollImpulse, dt));
    }

    let pointerInfluence = 0;
    if (
      progress < 0.05 &&
      introProgress > 0.6 &&
      raycaster.ray.intersectPlane(facePlane, faceHit)
    ) {
      faceMesh.worldToLocal(localHit.copy(faceHit));
      const u = localHit.x / width + 0.5;
      const v = localHit.y / height + 0.5;
      const d = Math.hypot(
        Math.max(Math.abs(u - 0.5) - 0.5, 0) * width,
        Math.max(Math.abs(v - 0.5) - 0.5, 0) * height,
      );
      pointerInfluence = Math.exp(-(d * d) / 0.35);
      const blend = 1 - Math.exp(-dt * 2.2);
      gatherUV.x += (MathUtils.clamp(u, 0, 1) - gatherUV.x) * blend;
      gatherUV.y += (MathUtils.clamp(v, 0, 1) - gatherUV.y) * blend;
    }
    gatherStrength +=
      (pointerInfluence - gatherStrength) * (1 - Math.exp(-dt * 1.6));
    fractureUniforms.uGather.value.set(gatherUV.x, gatherUV.y, gatherStrength);

    const takeover = smoothstep(0.72, 0.93, progress);
    const pulse = 1 + 0.12 * Math.sin(time * 0.8) * Math.sin(time * 0.31 + 1);
    const reveal = smoothstep(0.12, 0.95, introProgress);
    fractureUniforms.uReveal.value = 0.42 + reveal * 0.93;
    const glowScale =
      0.7 + 0.3 * Math.max(weightlessness, smoothstep(0, 0.25, progress));
    fractureUniforms.uGlowI.value =
      3.4 * glowScale * pulse * (0.2 + 0.8 * reveal) +
      takeover * takeover * 2.4 +
      strataPulse * 1.8;
    fractureUniforms.uCap.value = 7 + weightlessness * 3;
    fractureLight.intensity =
      (11 * glowScale + weightlessness * 14) *
      pulse *
      (1 - smoothstep(0.2, 0.6, dive));
    backLight.intensity = 22 + weightlessness * 24;
    halo.material.opacity = 0.45 + weightlessness * 0.2;
    halo.scale.setScalar(13 + weightlessness * 2.5);

    const nearHover = !reducedMotion && hovering && progress < 0.12;
    hoverAmount +=
      ((nearHover ? 1 : 0) - hoverAmount) *
      (1 - Math.exp(-dt * (nearHover ? 0.8 : 2.4)));
    const lensPull = hoverAmount * (1 - smoothstep(0, 0.12, progress));
    const cameraLift = reducedMotion ? 0 : weightlessness;
    const pushIn = lensPull * 1.9;

    cameraRig.frameArrival(
      monolith.rotation.y,
      1 - introEase,
      cameraLift,
      pushIn,
    );
    cameraRig.update(dt);

    const distance = cameraRig.base.distance + cameraRig.offset.distance;
    const targetFov = MathUtils.radToDeg(
      2 *
        Math.atan(
          Math.tan(MathUtils.degToRad(baseFov / 2)) *
            ((distance + pushIn) / distance),
        ),
    );
    if (Math.abs(camera.fov - targetFov) > 0.001) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
      sky.material.uniforms.uPixelAngle.value =
        MathUtils.degToRad(targetFov) / (viewHeight * renderer.getPixelRatio());
    }

    simulationTime += dt * (1 - 0.6 * lensPull);
    sandTime += dt * (1 - 0.6 * lensPull) * (1 - 0.85 * weightlessness);

    if (progress > 0.001) {
      const diveBlend = smoothstep(0, 0.3, progress);
      const distToFace = fractureViewingDistance(dive);
      divePosition.copy(fracturePoint).addScaledVector(faceNormal, distToFace);
      divePosition.y += 0.15 * (1 - dive);
      camera.position.lerp(divePosition, diveBlend);
      diveLookAt.copy(cameraRig._lookAt).lerp(fracturePoint, diveBlend);
      camera.lookAt(diveLookAt);
      if (!reducedMotion) camera.rotateZ(dive * 0.25);
      const nearPlane = Math.min(0.1, Math.max(0.0015, distToFace * 0.25));
      if (Math.abs(camera.near - nearPlane) > 1e-4) {
        camera.near = nearPlane;
        camera.updateProjectionMatrix();
      }
    } else if (camera.near !== 0.1) {
      camera.near = 0.1;
      camera.updateProjectionMatrix();
    }

    const bloomBlend = smoothstep(0.12, 0.45, progress);
    post.bloom.radius =
      0.9 - 0.3 * bloomBlend - 0.25 * smoothstep(0.45, 0.68, progress);
    const macro = smoothstep(0.4, 0.75, progress);
    post.bloom.strength = 0.95 - 0.4 * bloomBlend - 0.22 * macro;
    lens.uGrain.value = 0.04 - 0.028 * macro;

    glowDirection.copy(lightTarget).sub(camera.position).normalize();
    fogUniforms.uGlowDirView.value
      .copy(glowDirection)
      .transformDirection(camera.matrixWorldInverse);
    renderer.getDrawingBufferSize(viewport);

    const dustUniforms = surfaceDust.material.uniforms;
    dustUniforms.uWind.value.set(0.04, 0, 0.015);
    dustUniforms.uLift.value = weightlessness * 0.9 + scrollImpulse * 0.16;
    if (
      raycaster.ray.intersectPlane(groundPlane, groundHit) &&
      progress < 0.1
    ) {
      dustTarget.lerp(groundHit, 1 - Math.exp(-dt * 8));
      dustUniforms.uCursor.value.copy(dustTarget);
      dustUniforms.uCursor.value.y =
        groundHeight(dustTarget.x, dustTarget.z) + 0.15;
    }

    const dustStrength =
      weightlessness * (0.55 + Math.min(pointerSpeed, 1) * 0.6);
    dustUniforms.uCursorStrength.value +=
      (dustStrength - dustUniforms.uCursorStrength.value) *
      (1 - Math.exp(-dt * 4));
    dustUniforms.uAttract.value = 0;
    dustUniforms.uCrackI.value = (2.6 * fractureUniforms.uGlowI.value) / 3.2;
    fractureUniforms.uTime.value = time;

    audio.update({ weightless: weightlessness, dive, takeover });

    const simDelta = dt * (1 - 0.6 * lensPull);
    surfaceDust.update(simulationTime, {
      focus: camera.position.distanceTo(monolith.position),
      fogDensity: 0.012,
      viewport,
    });
    nearMist.update(simDelta);
    farMist.update(simDelta);
    midFog.update(simDelta);
    nearFog.update(simDelta);
    farFog.update(simDelta);
    meteors.update(simDelta);
    sand.uSandT.value = sandTime;
    veils.forEach((v) => v.update(sandTime));
    windDust.update(sandTime, {
      focus: camera.position.distanceTo(monolith.position),
      fogDensity: 0.012,
      viewport,
    });

    if (time >= nextTelemetryTime) {
      nextTelemetryTime = time + 0.12;
      let objectsAloft = 0;
      for (const field of rockFields) {
        for (const rock of field.rocks) {
          if (rock.y > 0.04) objectsAloft++;
        }
      }
      const levitation = rocks.levitation;
      if (telemetry.grav) {
        telemetry.grav.textContent = (
          3.71 *
          (1 - clamp(Math.max(levitation, weightlessness * 0.97), 0, 1))
        ).toFixed(2);
      }
      if (telemetry.aloft) {
        telemetry.aloft.textContent = `${String(objectsAloft).padStart(3, "0")} / ${rockCount}`;
      }
      if (telemetry.mag) {
        telemetry.mag.textContent = `${(
          1.2 +
          weightlessness * 41.8 +
          Math.sin(time * 5) * weightlessness * 1.5
        ).toFixed(1)} µT`;
      }
      if (telemetry.sig) {
        telemetry.sig.textContent =
          weightlessness > 0.5 ? labels.signalActive : labels.signalIdle;
      }
    }

    lens.uTime.value = time;
    lens.uAberration.value = 35e-5 + weightlessness * 3e-4;
    lens.uWarp.value = dive * 0.12;
    projectedCenter.copy(monolithCenter).project(camera);
    lens.uPullCenter.value.set(
      projectedCenter.x * 0.5 + 0.5,
      projectedCenter.y * 0.5 + 0.5,
    );
    lens.uAspect.value = viewWidth / viewHeight;
    lens.uPull.value = lensPull * (0.88 + 0.12 * Math.sin(time * 0.9));

    const chamberDarkAt = 0.96;
    const singularityFade = smoothstep(0.86, chamberDarkAt, progress);
    if (singularityFade > 0.45 && !singularitySoundPlayed) {
      singularitySoundPlayed = true;
      audio.singularity();
    } else if (singularityFade < 0.2) {
      singularitySoundPlayed = false;
    }

    lens.uFade.value = Math.max(
      singularityFade,
      reducedMotion ? 0 : 0.14 * (1 - introEase),
    );

    const nearFracture = progress >= 0.12;
    const inside = outroVisible
      ? singularityFade >= 0.4
      : singularityFade > 0.75;
    if (nearFracture !== approached || inside !== outroVisible) {
      approached = nearFracture;
      outroVisible = inside;
      onNavigation({ approached, outro: inside });
    }

    faceMesh.worldToLocal(
      fractureUniforms.uCamLocal.value.copy(camera.position),
    );
    fractureUniforms.uDetailK.value = smoothstep(
      0.7,
      0.2,
      Math.abs(facePlane.distanceToPoint(camera.position)),
    );
    fractureVolume.update(
      camera,
      time,
      (12 * fractureUniforms.uGlowI.value * (1 - 0.8 * macro)) / 3.4,
    );

    const shakeY = shakeOffset * 0.02;
    const shakeRotation = shakeOffset * 0.0035;
    camera.position.y += shakeY;
    camera.rotateX(shakeRotation);
    camera.updateMatrixWorld();

    if (rockFields.some((field) => field.moving)) shadowsDirty = true;
    if (
      shadowsDirty &&
      (elapsedDelta < 1.2 / targetFps || time - lastShadowTime >= 1 / 30)
    ) {
      renderer.shadowMap.needsUpdate = true;
      lastShadowTime = time;
      shadowsDirty = false;
    }

    // Keep the last dark frame under the HTML outro.
    const worldVisible = progress < chamberDarkAt;
    if (worldPasses[0].enabled !== worldVisible) {
      for (const pass of worldPasses) pass.enabled = worldVisible;
    }

    post.composer.render(dt);
    camera.rotateX(-shakeRotation);
    camera.position.y -= shakeY;
    camera.updateMatrixWorld();
    return !scroll.restBeyond(chamberDarkAt);
  };

  const frameLoop = createSceneFrameLoop(
    (delta) => {
      try {
        return renderFrame(delta);
      } catch (error) {
        onFailure(error);
        return false;
      }
    },
    () => audio.update({ weightless: weightlessness, dive: 1, takeover: 1 }),
    signal,
  );

  let inView = false;
  function visibility() {
    const visible = !document.hidden && inView && !signal.aborted;
    frameLoop.setVisible(presented && visible);
    if (audio.ctx && audio.on) {
      const op = visible ? audio.ctx.resume() : audio.ctx.suspend();
      op.catch(() => {});
    }
  }

  const intersection = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (!signal.aborted) visibility();
  });
  intersection.observe(element);
  session.own(() => intersection.disconnect());
  document.addEventListener("visibilitychange", visibility, { signal });

  renderFrame(0);
  firstFrameReady = true;
  onReady({
    seek: (value) => {
      if (presented && !signal.aborted) scroll.seek(value);
    },
    selectFrequency: (value) => {
      if (presented && !signal.aborted) strata.selectFrequency(value);
    },
  });

  if (whenVisible) await whenVisible;
  if (signal.aborted) return;
  presented = true;
  connectInput();
  visibility();
}
