import {
  LoadingManager,
  MathUtils,
  NeutralToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Plane,
  Raycaster,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { assetUrl } from "./assetUrl.js";
import { decodeMountainRanges, fetchMountainData } from "./bakedMountains.js";
import { createAtmosphericLayers, createBasaltField } from "./basaltField.js";
import { BloomPass } from "./BloomPass.js";
import { CameraRig, fractureViewingDistance } from "./CameraRig.js";
import { createMonolith } from "./createMonolith.js";
import { applyContactShade, createSceneEnvironment } from "./environment.js";
import { createFractureMaps } from "./fractureMaps.js";
import { createSceneFrameLoop } from "./frameLoop.js";
import { createMountainMaterial } from "./landscape.js";
import { createPostProcessing } from "./lens.js";
import { createMeteors } from "./meteors.js";
import { smoothstep } from "./noise.js";
import { fetchRockModels, populateRocks } from "./populateRocks.js";
import { createAdaptiveResolution, qualityPresets } from "./quality.js";
import { ScrollTravel } from "./ScrollTravel.js";
import {
  createSceneSession,
  prepareScenePrograms,
  releaseObjects,
} from "./session.js";
import { glowDirection } from "./sky.js";
import { createStrata } from "./strata.js";
import { createSurfaceSignals } from "./surfaceSignals.js";
import { createTelemetryDisplay } from "./telemetry.js";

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
  let viewLeft = 0;
  let viewTop = 0;
  let viewWidth = Math.max(1, element.clientWidth);
  let viewHeight = Math.max(1, element.clientHeight);
  let cameraRig = null;
  const maxTextureSize = context.getParameter(context.MAX_TEXTURE_SIZE);
  const light = maxTextureSize < 4608;
  const quality = light ? qualityPresets.light : qualityPresets.balanced;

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
    session.own(() => tex.dispose());
    return tex;
  };

  // Start downloading scene WebP textures concurrently with warp flight.
  const terrainDiffTex = loadTexture(
    assetUrl("/monolith/ph/moon_dusted_01/diff.webp"),
    { srgb: true, repeat: 70 },
  );
  const terrainNorTex = loadTexture(
    assetUrl("/monolith/ph/moon_dusted_01/nor.webp"),
    { repeat: 70 },
  );
  const terrainRoughTex = loadTexture(
    assetUrl("/monolith/ph/moon_dusted_01/rough.webp"),
    { repeat: 70 },
  );
  const mountainDiffTex = loadTexture(
    assetUrl("/monolith/ph/rock_08/diff.webp"),
    { srgb: true },
  );
  const mountainRoughTex = loadTexture(
    assetUrl("/monolith/ph/rock_08/rough.webp"),
  );
  const rockDetailTex = loadTexture(
    assetUrl("/monolith/monolith/rock_detail.webp"),
  );
  // M104 — NASA, and the Hubble Heritage Team (STScI/AURA).
  // https://science.nasa.gov/asset/hubble/sombrero-galaxy/
  const riftMap = loadTexture(assetUrl("/monolith/monolith/m104.webp"), {
    srgb: true,
  });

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
      maxTextureSize,
    }).then(downloaded),
    fetchRockModels(signal, session.own, light).then(downloaded),
    whenCrossed,
  ]);
  session.check();

  const pixelX = (event) => (event.clientX - viewLeft) / viewWidth;
  const pixelY = (event) => (event.clientY - viewTop) / viewHeight;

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

  const {
    sceneColors,
    sky,
    lightTarget,
    cameraOrigin,
    backLight,
    fogUniforms,
    applyGlowFog,
  } = await createSceneEnvironment({
    renderer,
    scene,
    palette,
    session,
    nextFrame,
    onProgress,
  });

  const { baseHeight, groundHeight, sand } = createBasaltField({
    terrainDiffTex,
    terrainNorTex,
    terrainRoughTex,
    quality,
    palette,
    applyGlowFog,
    scene,
  });
  onProgress(0.38);

  await nextFrame();
  session.check();

  const mountainMaterial = createMountainMaterial({
    map: mountainDiffTex,
    roughnessMap: mountainRoughTex,
    scale: 1 / 26,
    color: "#6b7085",
  });
  applyGlowFog(mountainMaterial);
  const ranges = decodeMountainRanges(mountainData, mountainMaterial);
  session.check();
  for (const range of ranges) scene.add(range);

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
    detailTexture: rockDetailTex,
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
    riftMap,
    width,
    height,
    depth,
    groundHeight,
    audio,
    rockFields,
    resonanceUniform: sand.uResonance.value,
    reducedMotion,
  });
  session.own(() => strata.dispose());
  const shadowSignal = reducedMotion
    ? null
    : createSurfaceSignals(scene, sand, halo.material.map);
  onProgress(0.68);

  await nextFrame();
  session.check();

  const atmosphere = createAtmosphericLayers({
    quality,
    groundHeight,
    width,
    height,
    depth,
    fractureUniforms,
    monolith,
    sceneColors,
    palette,
    scene,
  });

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
  const surveyPosition = new Vector3(0, 4.25, 7.45);
  const surveyTarget = new Vector3(-1.22, 0.68, 1.4);
  const riftLook = new Vector2();
  const faceRight = new Vector3(faceNormal.z, 0, -faceNormal.x);
  cameraRig = new CameraRig(camera, {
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
  let allowHover = true;
  let pointerSpeed = 0;
  const scroll = new ScrollTravel({
    reducedMotion,
    length: 2600,
    damping: 2.8,
    onTargetChange: () => frameLoop.wake(),
  });

  function movePointer(event) {
    allowHover = true;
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

  const telemetry = createTelemetryDisplay(element, labels);
  const viewport = new Vector2();

  let viewportConfigured = false;
  let firstFrameReady = false;
  let presented = false;

  function resize(force = false) {
    if (signal.aborted) return;
    const rect = element.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      viewLeft = rect.left;
      viewTop = rect.top;
      cameraRig?.setRect(rect);
    }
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
  let atRift = false;
  let detailRequested = false;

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
      requestFractureDetail((map) => atmosphere.setCrackMap(map));
    }

    const dive = smoothstep(0.1, 0.9, progress);
    let hitMonolith = false;
    if (progress < 0.3) {
      raycaster.setFromCamera(pointer, camera);
      hitBox.scale.setScalar(hovering ? 1.18 : 1);
      hitBox.updateMatrixWorld();
      hitMonolith =
        introProgress > 0.6 &&
        allowHover &&
        raycaster.intersectObject(hitBox).length > 0;
    } else {
      // Returning with the wheel must not re-suspend gravity until the mouse moves.
      allowHover = false;
    }
    if (hitMonolith !== hovering) {
      hovering = hitMonolith;
      element.classList.toggle("is-hovering", hitMonolith);
    }

    const suspended = hovering || held;
    const looking = Math.abs(pointer.x) <= 1 && !reducedMotion;
    const desiredX = looking ? pointer.x : 0;
    shadowSignal?.(time, suspended, progress, desiredX);
    const rift = smoothstep(0.44, 0.6, progress);
    const follow = -Math.expm1(-dt * 7);
    riftLook.x += (desiredX - riftLook.x) * follow;
    riftLook.y += ((looking ? pointer.y : 0) - riftLook.y) * follow;
    if (suspended !== lastSuspended) {
      lastSuspended = suspended;
      rockFields.forEach((field) => field.setGravity(!suspended));
      if (suspended) audio.whoosh();
      telemetry.setSuspended(suspended);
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
      rift,
      look: riftLook,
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
      // Raise the sight line for the spectral dial, then let the existing
      // approach take over. At the rift the camera can peer past either lip.
      const survey =
        smoothstep(0.015, 0.18, progress) *
        (1 - smoothstep(0.235, 0.405, progress));
      camera.position.lerp(surveyPosition, survey);
      diveLookAt.lerp(surveyTarget, survey);
      camera.position.addScaledVector(faceRight, riftLook.x * rift * 0.075);
      camera.position.y += riftLook.y * rift * 0.04;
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
    fractureUniforms.uTime.value = time;

    audio.update({ weightless: weightlessness, dive, takeover });

    const simDelta = dt * (1 - 0.6 * lensPull);
    meteors.update(simDelta);
    sand.uSandT.value = reducedMotion ? 0 : sandTime;
    atmosphere.update({
      dt,
      simulationTime,
      sandTime,
      lensPull,
      weightlessness,
      scrollImpulse,
      pointerSpeed,
      progress,
      raycaster,
      camera,
      monolithPosition: monolith.position,
      fractureGlowI: fractureUniforms.uGlowI.value,
      viewport,
    });

    if (!approached && !outroVisible) {
      telemetry.update({
        time,
        rockFields,
        rocks,
        rockCount,
        weightlessness,
      });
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
    const lookingInside = progress >= 0.49;
    if (
      nearFracture !== approached ||
      inside !== outroVisible ||
      atRift !== lookingInside
    ) {
      approached = nearFracture;
      atRift = lookingInside;
      outroVisible = inside;
      onNavigation({ approached, rift: atRift, outro: inside });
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
      (12 * fractureUniforms.uGlowI.value * (1 - 0.8 * macro) * (1 - rift)) /
        3.4,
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
  await nextFrame();
  session.check();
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
