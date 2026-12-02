import {
  Color,
  MeshStandardMaterial,
  Plane,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { createDustField, createMist } from "./atmosphere.js";
import { createFogBank } from "./landscape.js";
import { clamp, createNoise3D, fractalNoise } from "./noise.js";
import { cloudTexture } from "./particles.js";
import { applySandShader, createSandVeil } from "./sand.js";
import { glowDirection } from "./sky.js";
import { createBasaltHeight, createTerrain } from "./terrain.js";

export function createBasaltField({
  terrainDiffTex,
  terrainNorTex,
  terrainRoughTex,
  quality,
  palette,
  applyGlowFog,
  scene,
}) {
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

  const sandColor = new Color("#4c5163");
  const rockColor = new Color("#212530");
  const vertexColor = new Color();
  const terrain = createTerrain({
    width: 680,
    depth: 680,
    segX: quality.terrainSegments,
    segZ: quality.terrainSegments,
    warp: 2.35,
    height: groundHeight,
    material: new MeshStandardMaterial({
      vertexColors: true,
      map: terrainDiffTex,
      normalMap: terrainNorTex,
      roughnessMap: terrainRoughTex,
      normalScale: new Vector2(1.6, 1.6),
      roughness: 1,
      envMapIntensity: 0.4,
    }),
    colorFn: ({ x, z, slope }) => {
      const n =
        fractalNoise(terrainNoise, x * 0.4, 9.3, z * 0.4, 3) * 0.5 + 0.5;
      return vertexColor
        .copy(sandColor)
        .lerp(rockColor, clamp(slope * 2.2 + (n - 0.5) * 0.6, 0, 1))
        .multiplyScalar(
          1 - 0.24 * Math.exp(-((footprintDistance(x, z) / 0.75) ** 2)),
        );
    },
  });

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

  return { baseHeight, groundHeight, terrain, sand };
}

export function createAtmosphericLayers({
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
}) {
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

  const groundPlane = new Plane(new Vector3(0, 1, 0), -0.2);
  const groundHit = new Vector3();
  const dustTarget = new Vector3(0, 1.2, 1.4);

  return {
    setCrackMap(map) {
      surfaceDust.material.uniforms.uCrackMap.value = map;
    },
    update({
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
      monolithPosition,
      fractureGlowI,
      viewport,
    }) {
      const dustUniforms = surfaceDust.material.uniforms;
      dustUniforms.uWind.value.set(0.04, 0, 0.015);
      dustUniforms.uLift.value = weightlessness * 0.9 + scrollImpulse * 0.16;
      if (
        progress < 0.1 &&
        raycaster.ray.intersectPlane(groundPlane, groundHit)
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
      dustUniforms.uCrackI.value = (2.6 * fractureGlowI) / 3.2;

      const simDelta = dt * (1 - 0.6 * lensPull);
      const focus = camera.position.distanceTo(monolithPosition);
      surfaceDust.update(simulationTime, {
        focus,
        fogDensity: 0.012,
        viewport,
      });
      nearMist.update(simDelta);
      farMist.update(simDelta);
      midFog.update(simDelta);
      nearFog.update(simDelta);
      farFog.update(simDelta);
      veils.forEach((v) => v.update(sandTime));
      windDust.update(sandTime, {
        focus,
        fogDensity: 0.012,
        viewport,
      });
    },
  };
}
