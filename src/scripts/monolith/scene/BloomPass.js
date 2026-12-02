import {
  ShaderMaterial,
  Vector2,
  AdditiveBlending,
  Color,
  WebGLRenderTarget,
  HalfFloatType,
  LinearFilter,
} from "three";
import { Pass, FullScreenQuad } from "three/addons/postprocessing/Pass.js";

const quadVertexShader =
  "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";

const downsampleMaterial = () =>
  new ShaderMaterial({
    uniforms: {
      tSrc: { value: null },
      uTexel: { value: new Vector2() },
      uPrefilter: { value: 0 },
      uThreshold: { value: 1 },
      uKnee: { value: 0.5 },
    },
    vertexShader: quadVertexShader,
    fragmentShader: `
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uPrefilter, uThreshold, uKnee;
    varying vec2 vUv;
    vec3 tap(vec2 o){
      vec3 c = texture2D(tSrc, vUv + o * uTexel).rgb;
      if (uPrefilter > 0.5) {
        c = min(c, vec3(24.0));
        float br = max(c.r, max(c.g, c.b));
        float q = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
        q = q * q / (4.0 * uKnee + 1e-5);
        c *= max(q, br - uThreshold) / max(br, 1e-5);
      }
      return c;
    }
    void main(){
      vec3 a = tap(vec2(-2.0, 2.0)), b = tap(vec2(0.0, 2.0)), c = tap(vec2(2.0, 2.0));
      vec3 d = tap(vec2(-2.0, 0.0)), e = tap(vec2(0.0, 0.0)), f = tap(vec2(2.0, 0.0));
      vec3 g = tap(vec2(-2.0, -2.0)), h = tap(vec2(0.0, -2.0)), i = tap(vec2(2.0, -2.0));
      vec3 j = tap(vec2(-1.0, 1.0)), k = tap(vec2(1.0, 1.0)), l = tap(vec2(-1.0, -1.0)), m = tap(vec2(1.0, -1.0));
      vec3 col = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
      gl_FragColor = vec4(col, 1.0);
    }`,
    depthTest: false,
    depthWrite: false,
  });

const upsampleMaterial = () =>
  new ShaderMaterial({
    uniforms: {
      tSrc: { value: null },
      uTexel: { value: new Vector2() },
      uWeight: { value: 1 },
    },
    vertexShader: quadVertexShader,
    fragmentShader: `
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uWeight;
    varying vec2 vUv;
    vec3 tap(vec2 o){ return texture2D(tSrc, vUv + o * uTexel).rgb; }
    void main(){
      vec3 col = tap(vec2(0.0)) * 4.0
        + (tap(vec2(1.0, 0.0)) + tap(vec2(-1.0, 0.0)) + tap(vec2(0.0, 1.0)) + tap(vec2(0.0, -1.0))) * 2.0
        + tap(vec2(1.0, 1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, -1.0));
      gl_FragColor = vec4(col / 16.0 * uWeight, 1.0);
    }`,
    blending: AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });

const compositeMaterial = () =>
  new ShaderMaterial({
    uniforms: {
      tScene: { value: null },
      tBloom: { value: null },
      uTexel: { value: new Vector2() },
      uStrength: { value: 1 },
      uTint: { value: new Color(1, 1, 1) },
    },
    vertexShader: quadVertexShader,
    fragmentShader: `
    uniform sampler2D tScene, tBloom; uniform vec2 uTexel; uniform float uStrength; uniform vec3 uTint;
    varying vec2 vUv;
    vec3 tap(vec2 o){ return texture2D(tBloom, vUv + o * uTexel).rgb; }
    void main(){
      vec3 bloom = tap(vec2(0.0)) * 4.0
        + (tap(vec2(1.0, 0.0)) + tap(vec2(-1.0, 0.0)) + tap(vec2(0.0, 1.0)) + tap(vec2(0.0, -1.0))) * 2.0
        + tap(vec2(1.0, 1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, -1.0));
      vec4 scene = texture2D(tScene, vUv);
      gl_FragColor = vec4(scene.rgb + bloom / 16.0 * uStrength * uTint, scene.a);
    }`,
    depthTest: false,
    depthWrite: false,
  });

class BloomPass extends Pass {
  constructor({
    levels = 7,
    strength = 0.8,
    radius = 0.85,
    threshold = 1,
    knee = 0.6,
  } = {}) {
    super();
    this.levels = levels;
    this.strength = strength;
    this.radius = radius;
    this.threshold = threshold;
    this.knee = knee;
    this.tint = new Color(1, 1, 1);
    this.mips = [];
    for (let i = 0; i < levels; i++) {
      this.mips.push(
        new WebGLRenderTarget(1, 1, {
          type: HalfFloatType,
          depthBuffer: false,
          minFilter: LinearFilter,
          magFilter: LinearFilter,
        }),
      );
    }
    this.down = downsampleMaterial();
    this.up = upsampleMaterial();
    this.composite = compositeMaterial();
    this.quad = new FullScreenQuad(null);
  }

  setSize(w, h) {
    let mw = Math.max(1, Math.round(w / 2));
    let mh = Math.max(1, Math.round(h / 2));
    for (const mip of this.mips) {
      mip.setSize(mw, mh);
      mw = Math.max(1, Math.round(mw / 2));
      mh = Math.max(1, Math.round(mh / 2));
    }
  }

  render(renderer, writeBuffer, readBuffer) {
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    this.quad.material = this.down;
    let srcTex = readBuffer.texture;
    let srcW = readBuffer.width;
    let srcH = readBuffer.height;

    for (let i = 0; i < this.levels; i++) {
      const u = this.down.uniforms;
      u.tSrc.value = srcTex;
      u.uTexel.value.set(1 / srcW, 1 / srcH);
      u.uPrefilter.value = i === 0 ? 1 : 0;
      u.uThreshold.value = this.threshold;
      u.uKnee.value = this.knee;
      renderer.setRenderTarget(this.mips[i]);
      renderer.clear();
      this.quad.render(renderer);
      srcTex = this.mips[i].texture;
      srcW = this.mips[i].width;
      srcH = this.mips[i].height;
    }

    this.quad.material = this.up;
    for (let i = this.levels - 1; i > 0; i--) {
      const u = this.up.uniforms;
      u.tSrc.value = this.mips[i].texture;
      u.uTexel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      u.uWeight.value = this.radius;
      renderer.setRenderTarget(this.mips[i - 1]);
      this.quad.render(renderer);
    }

    const cu = this.composite.uniforms;
    cu.tScene.value = readBuffer.texture;
    cu.tBloom.value = this.mips[0].texture;
    cu.uTexel.value.set(1 / this.mips[0].width, 1 / this.mips[0].height);
    cu.uStrength.value = this.strength;
    cu.uTint.value.copy(this.tint);
    this.quad.material = this.composite;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    if (!this.renderToScreen) renderer.clear();
    this.quad.render(renderer);
    renderer.autoClear = prevAutoClear;
  }

  dispose() {
    this.mips.forEach((m) => m.dispose());
    this.down.dispose();
    this.up.dispose();
    this.composite.dispose();
    this.quad.dispose();
  }
}

export { BloomPass };
