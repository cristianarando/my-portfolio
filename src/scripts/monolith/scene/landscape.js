import {
  Group,
  SpriteMaterial,
  Sprite,
  RepeatWrapping,
  MeshStandardMaterial,
} from "three";
import { seededRandom } from "./noise.js";

function createFogBank({
  texture,
  count,
  z,
  area,
  y,
  yJitter = 4,
  scale,
  opacity,
  base,
  glow,
  seed = 9,
}) {
  const rand = seededRandom(seed);
  const group = new Group();
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * area;
    const centerBias = Math.exp(-Math.abs(x) / (area * 0.16));
    const material = new SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      fog: false,
      color: base.clone().lerp(glow, centerBias * 0.85),
      opacity: opacity * (0.55 + rand() * 0.45) * (0.7 + centerBias * 0.5),
    });
    material.rotation = rand() * Math.PI * 2;
    const sprite = new Sprite(material);
    sprite.position.set(
      x,
      y + rand() * yJitter,
      z + (rand() - 0.5) * area * 0.12,
    );
    const w = scale * (0.6 + rand() * 0.8);
    sprite.scale.set(w * 1.6, w * 0.42, 1);
    sprite.userData.speed = 0.25 + rand() * 0.6;
    group.add(sprite);
  }
  group.update = (dt) => {
    for (const child of group.children) {
      child.position.x += child.userData.speed * dt;
      if (child.position.x > area / 2) {
        child.position.x -= area;
      }
    }
  };
  return group;
}

function createMountainMaterial({
  map,
  roughnessMap,
  scale = 1 / 22,
  color = "#6b7085",
}) {
  map.wrapS = map.wrapT = RepeatWrapping;
  roughnessMap.wrapS = roughnessMap.wrapT = RepeatWrapping;
  const material = new MeshStandardMaterial({
    color,
    roughness: 0.92,
    metalness: 0,
    vertexColors: true,
    envMapIntensity: 0.3,
  });
  const uniforms = {
    uRock: { value: map },
    uRockRough: { value: roughnessMap },
    uTriScale: { value: scale },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vTriPos;
varying vec3 vTriNrm;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vTriPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vTriNrm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform sampler2D uRock, uRockRough; uniform float uTriScale;
        varying vec3 vTriPos; varying vec3 vTriNrm;
        vec3 triW(){ vec3 w = pow(abs(normalize(vTriNrm)), vec3(4.0)); return w / (w.x + w.y + w.z); }
        float triSample(sampler2D t, float s){
          vec3 w = triW();
          vec3 L = vec3(0.299, 0.587, 0.114);
          return dot(texture2D(t, vTriPos.zy * s).rgb, L) * w.x + dot(texture2D(t, vTriPos.xz * s).rgb, L) * w.y + dot(texture2D(t, vTriPos.xy * s).rgb, L) * w.z;
        }`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float rockL = triSample(uRock, uTriScale) * 0.65 + triSample(uRock, uTriScale * 4.7) * 0.35;
        diffuseColor.rgb *= mix(0.35, 1.25, rockL);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.75, 1.0, triSample(uRockRough, uTriScale));`,
      );
  };
  return material;
}

export { createFogBank, createMountainMaterial };
