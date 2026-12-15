import {
  Color,
  BufferGeometry,
  BufferAttribute,
  ShaderMaterial,
  DoubleSide,
  Mesh,
  Vector3,
} from "three";
import { surfaceShader } from "./surfaceShader.js";

const sandNoiseGLSL = `
  float ah(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float an(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(ah(i), ah(i + vec2(1.0, 0.0)), f.x), mix(ah(i + vec2(0.0, 1.0)), ah(i + vec2(1.0, 1.0)), f.x), f.y); }
  float afbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a * an(p); p = p * 2.07 + 13.1; a *= 0.5; } return s; }`;

function applySandShader(
  material,
  {
    glowDir,
    color = "#6d748a",
    glowColor = "#d8c6b8",
    speed = 2.6,
    amount = 0.85,
  },
) {
  const uniforms = {
    uSandT: { value: 0 },
    uAnomaly: { value: new Vector3() },
    uResonance: { value: new Vector3() },
    uSandSpeed: { value: speed },
    uSandAmt: { value: amount },
    uSandCol: { value: new Color(color) },
    uSandGlow: { value: new Color(glowColor) },
    uSandGlowDir: { value: glowDir },
  };
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vSandW;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vSandW = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uSandT, uSandSpeed, uSandAmt; uniform vec3 uSandCol, uSandGlow, uSandGlowDir;
        varying vec3 vSandW;
        ${sandNoiseGLSL}
        ${surfaceShader}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float sandAmt = 0.0;
        {
          vec2 w = vSandW.xz; float t = uSandT;
          float vis = 1.0 - smoothstep(0.3, 0.9, fwidth(w.y * 2.4) * 3.0);
          if (vis > 0.0) {
            float gust = smoothstep(0.3, 0.8, afbm(vec2(w.x * 0.035 - t * 0.16, w.y * 0.06)));
            vec2 q = vec2((w.x - t * uSandSpeed) * 0.3, w.y * 2.4);
            q.y += 0.9 * an(vec2(w.x * 0.07 - t * 0.3, w.y * 0.25));
            float s = smoothstep(0.46, 0.74, afbm(q));
            sandAmt = s * (0.3 + 0.7 * gust) * vis;
            diffuseColor.rgb = mix(diffuseColor.rgb, uSandCol, sandAmt * uSandAmt);
          }
        }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += uSandGlow * sandAmt * uSandAmt * pow(max(dot(normalize(vSandW - cameraPosition), uSandGlowDir), 0.0), 10.0) * 0.08;`,
      )
      .replace(
        "#include <opaque_fragment>",
        `if(uAnomaly.x>0.) outgoingLight=projectedShadow(outgoingLight,vSandW.xz);
         if(uResonance.z>0.) outgoingLight+=nodalSand(vSandW.xz);
         #include <opaque_fragment>`,
      );
  };
  return uniforms;
}

function createSandVeil({
  heightFn,
  z,
  width = 120,
  height = 6,
  speed = 1.2,
  scale = 0.07,
  opacity = 0.25,
  color = "#282e42",
  glowColor = "#d8c6b8",
  glowDir,
  near = 3,
  seed = 1,
}) {
  const segX = Math.ceil(width);
  const segY = 3;
  const sink = 0.25;
  const positions = new Float32Array((segX + 1) * (segY + 1) * 3);
  const uvs = new Float32Array((segX + 1) * (segY + 1) * 2);
  const indices = [];
  for (let i = 0, k = 0; i <= segX; i++) {
    const u = i / segX;
    const x = (u - 0.5) * width;
    const baseY = heightFn(x, z) - sink;
    for (let j = 0; j <= segY; j++, k++) {
      const v = j / segY;
      positions.set([x, baseY + v * height, 0], k * 3);
      uvs.set([u, v], k * 2);
    }
  }
  for (let i = 0; i < segX; i++) {
    for (let j = 0; j < segY; j++) {
      const a = i * (segY + 1) + j;
      const b = a + segY + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(positions, 3));
  geo.setAttribute("uv", new BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();

  const uniforms = {
    uTime: { value: 0 },
    uSpeed: { value: speed },
    uScale: { value: scale },
    uOpacity: { value: opacity },
    uSeed: { value: seed },
    uHeight: { value: height },
    uSink: { value: sink },
    uNear: { value: near },
    uColor: { value: new Color(color) },
    uGlowCol: { value: new Color(glowColor) },
    uGlowDir: { value: glowDir },
  };
  const mat = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `varying vec3 vW; varying vec2 vUv;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uTime, uSpeed, uScale, uOpacity, uSeed, uHeight, uSink, uNear; uniform vec3 uColor, uGlowCol, uGlowDir;
      varying vec3 vW; varying vec2 vUv;
      ${sandNoiseGLSL}
      void main(){
        float h = vUv.y * uHeight - uSink;
        float prof = smoothstep(0.0, 0.6, h) * exp(-h / (0.4 * uHeight)) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float d = distance(cameraPosition, vW);
        float mask = prof * edge * smoothstep(uNear, uNear * 2.5, d) * uOpacity;
        if (mask < 0.002) discard;
        float t = uTime;
        vec2 q = vec2((vW.x - t * uSpeed) * uScale * 0.55, h * uScale * 2.2) + uSeed * 3.1;
        vec2 wv = vec2(afbm(q * 0.5 + vec2(0.0, t * 0.02)), afbm(q * 0.5 + vec2(5.2, -t * 0.017)));
        float smoke = smoothstep(0.4, 0.78, afbm(q + wv * 2.0));
        float lit = pow(max(dot(normalize(vW - cameraPosition), uGlowDir), 0.0), 6.0);
        gl_FragColor = vec4(mix(uColor, uGlowCol, lit * 0.8), smoke * mask * (1.0 + 0.8 * lit));
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.position.z = z;
  mesh.update = (timeVal) => {
    uniforms.uTime.value = timeVal;
  };
  return mesh;
}

export { applySandShader, createSandVeil };
