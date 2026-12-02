import { Vector2, Color, WebGLRenderTarget, HalfFloatType } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const LensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new Vector2(1, 1) },
    uAberration: { value: 0.0015 },
    uVignette: { value: 0.35 },
    uVigInner: { value: 0.2 },
    uVigOuter: { value: 0.85 },
    uGrain: { value: 0.06 },
    uTint: { value: new Color(1, 1, 1) },
    uLift: { value: new Color(0, 0, 0) },
    uFade: { value: 0 },
    uFadeColor: { value: new Color(0, 0, 0) },
    uWarp: { value: 0 },
    uPull: { value: 0 },
    uPullCenter: { value: new Vector2(0.5, 0.5) },
    uAspect: { value: 16 / 9 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uAberration;
    uniform float uVignette, uVigInner, uVigOuter;
    uniform float uGrain;
    uniform vec3 uTint;
    uniform vec3 uLift;
    uniform float uFade;
    uniform vec3 uFadeColor;
    uniform float uWarp;
    uniform float uPull;
    uniform vec2 uPullCenter;
    uniform float uAspect;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(443.897, 441.423));
      p += dot(p, p.yx + 19.19);
      return fract((p.x + p.y) * p.x);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    vec3 lensSample(vec2 uv, vec2 dir) {
      return vec3(texture2D(tDiffuse, uv + dir).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dir).b);
    }

    void main() {
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      float r2 = dot(c, c);

      uv = 0.5 + c * (1.0 - uWarp * r2 * 0.6);
      c = uv - 0.5;

      float edge = smoothstep(0.16, 0.95, length((uv - uPullCenter) * vec2(uAspect, 1.0))) * uPull;
      vec2 wv = vec2(vnoise(uv * 3.0 + uTime * 0.06), vnoise(uv * 3.0 + 17.0 - uTime * 0.05)) - 0.5;
      uv += wv * 0.014 * edge;

      vec2 dir = c * (uAberration * (1.0 + r2 * 8.0)) * (1.0 + edge * 3.0);
      vec3 col;
      if (edge > 0.002) {
        vec2 toC = uPullCenter - uv;
        float len = 0.17 * edge;
        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec3 acc = vec3(0.0);
        float ws = 0.0;
        for (int i = 0; i < 12; i++) {
          float t = (float(i) + jit) / 12.0;
          float w = 1.0 - 0.7 * t;
          acc += (i == 0 ? lensSample(uv + toC * len * t, dir) : texture2D(tDiffuse, uv + toC * len * t).rgb) * w;
          ws += w;
        }
        col = acc / ws;
      } else {
        col = lensSample(uv, dir);
      }

      float lumP = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(lumP) * vec3(0.86, 0.90, 1.0), edge * 0.45);
      col *= 1.0 - edge * 0.35;

      col = col * uTint + uLift * (1.0 - col);

      float vig = smoothstep(uVigOuter, uVigInner, length(c * vec2(1.0, 0.85)));
      col *= mix(1.0 - uVignette, 1.0, vig);

      float g = hash(uv * uResolution + fract(uTime * 13.17) * 100.0) - 0.5;
      col += g * uGrain;

      col = mix(col, uFadeColor, uFade);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createPostProcessing(
  renderer,
  scene,
  camera,
  {
    bloomStrength = 0.6,
    bloomRadius = 0.6,
    bloomThreshold = 0.8,
    samples = 4,
    bloomPass = null,
  } = {},
) {
  const size = renderer.getSize(new Vector2());
  const rt = new WebGLRenderTarget(size.x, size.y, {
    type: HalfFloatType,
    samples,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom =
    bloomPass ||
    new UnrealBloomPass(
      new Vector2(size.x, size.y),
      bloomStrength,
      bloomRadius,
      bloomThreshold,
    );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const lens = new ShaderPass(LensShader);
  composer.addPass(lens);

  function setSize(w, h) {
    composer.setSize(w, h);
    const pr = renderer.getPixelRatio();
    lens.uniforms.uResolution.value.set(w * pr, h * pr);
  }
  setSize(size.x, size.y);

  return { composer, bloom, lens, setSize };
}
