import skyFragSource from "../shaders/sky.frag?raw";
import {
  Color,
  Vector3,
  ShaderMaterial,
  BackSide,
  CanvasTexture,
  SRGBColorSpace,
} from "three";

const skyHorizon = new Color("#121624");
const skyZenith = new Color("#04050a");
const skyGlow = new Color("#d8c6b8");
const glowDirection = new Vector3(0, 0.12, -1).normalize();

function createSkyMaterial(
  withStars,
  { bake = false, nebula = null, background = false } = {},
) {
  return new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    defines: bake ? { BAKE: "" } : nebula ? { BAKED: "" } : {},
    uniforms: {
      uNebula: { value: nebula },
      uTop: { value: skyZenith },
      uHorizon: { value: skyHorizon },
      uGlow: { value: skyGlow },
      uDir: { value: glowDirection },
      uStars: { value: withStars ? 1 : 0 },
      uPixelAngle: { value: 0.001 },
      uCore: { value: withStars ? 1 : 0.2 },
      uEnvHorizon: { value: withStars ? 0 : 1 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        ${background ? "gl_Position.z = gl_Position.w;" : ""}
      }`,
    fragmentShader: skyFragSource,
  });
}

function createHaloTexture(tintHex = "#d8c6b8") {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const c = new Color(tintHex);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(255,248,240,0.95)");
  grad.addColorStop(0.18, `rgba(${r},${g},${b},0.48)`);
  grad.addColorStop(0.5, `rgba(${r},${g},${b},0.12)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export {
  skyHorizon,
  skyZenith,
  skyGlow,
  glowDirection,
  createSkyMaterial,
  createHaloTexture,
};
