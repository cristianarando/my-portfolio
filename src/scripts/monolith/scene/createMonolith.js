import basaltGlslSource from "../shaders/basalt.glsl?raw";
import {
  Vector2,
  Color,
  RepeatWrapping,
  MeshPhysicalMaterial,
  Vector4,
  Vector3,
  BufferGeometry,
  BufferAttribute,
  Mesh,
  PlaneGeometry,
  Group,
  BoxGeometry,
  MeshBasicMaterial,
  RectAreaLight,
  UniformsLib,
  Sprite,
  SpriteMaterial,
  AdditiveBlending,
} from "three";
import { assetUrl } from "./assetUrl.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { createFractureMaps } from "./fractureMaps.js";
import { createFractureVolume } from "./fracture.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { createHaloTexture } from "./sky.js";

export async function createMonolith({
  textures,
  detailTexture: preloadedDetail,
  baseHeight,
  scene,
  palette,
  signal,
  initialMaps,
}) {
  // Exact 1:4:9 proportions (2001: A Space Odyssey)
  const height = 3.6;
  const width = (height * 4) / 9;
  const depth = height / 9;
  const bevel = 0.006;
  const stoneGLSL = basaltGlslSource;

  const stoneUniforms = {
    uStoneGrain: { value: 2.6 },
    uStoneFill: { value: new Vector2(0.16, 0.07) },
    uStoneFillCol: { value: new Color("#9ca4b8") },
  };

  const fractureMaps = initialMaps ?? (await createFractureMaps(signal));
  const [previewDepth, previewSlot] = fractureMaps.initial;
  const detailTexture =
    preloadedDetail ??
    textures.load(assetUrl("/monolith/monolith/rock_detail.webp"));
  detailTexture.wrapS = detailTexture.wrapT = RepeatWrapping;
  detailTexture.anisotropy = 8;

  const frontMaterial = new MeshPhysicalMaterial({
    color: 0x1c1e26,
    roughness: 0.34,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.2,
  });

  const fractureUniforms = {
    uFracA: { value: previewDepth },
    uFracB: { value: previewSlot },
    uDepthM: { value: 0.045 },
    uFaceSize: { value: new Vector2(width, height) },
    uFracTexel: {
      value: new Vector2(
        1 / previewDepth.image.width,
        1 / previewDepth.image.height,
      ),
    },
    uUvBox: {
      value: new Vector4(
        bevel / width,
        bevel / height,
        1 - bevel / width,
        1 - bevel / height,
      ),
    },
    uCamLocal: { value: new Vector3(0, 0, 10) },
    uTime: { value: 0 },
    uGlowI: { value: 3.2 },
    uCap: { value: 7 },
    uHaloI: { value: 0.05 },
    uWallI: { value: 0.22 },
    uReveal: { value: -0.3 },
    uGather: { value: new Vector3(0.5, 0.5, 0) },
    uGlowCol: { value: new Color(palette.fractureCore) },
    uHotCol: { value: new Color(palette.fractureHot) },
    uDetail: { value: detailTexture },
    uDetailK: { value: 0 },
    uDetailTile: { value: new Vector2(0.006, 0.017) },
    uDetailAmp: { value: new Vector2(0.0035, 0.009) },
  };

  frontMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, fractureUniforms, stoneUniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vFaceUv; varying vec3 vFaceLocal; varying vec3 vFaceT; varying vec3 vFaceB; varying vec3 vFaceN;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vFaceUv = uv; vFaceLocal = position;
        vFaceT = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
        vFaceB = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
        vFaceN = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform sampler2D uFracA, uFracB;
        uniform float uDepthM, uTime, uGlowI, uCap, uHaloI, uWallI, uReveal;
        uniform vec2 uFaceSize, uFracTexel;
        uniform vec4 uUvBox;
        uniform vec3 uGather;
        uniform vec3 uCamLocal, uGlowCol, uHotCol;
        uniform sampler2D uDetail;
        uniform float uDetailK;
        uniform vec2 uDetailTile, uDetailAmp;
        varying vec2 vFaceUv; varying vec3 vFaceLocal; varying vec3 vFaceT; varying vec3 vFaceB; varying vec3 vFaceN;
        float fracD(vec2 uv, vec2 gx, vec2 gy){
          vec2 a = textureGrad(uFracA, uv, gx, gy).rg;
          return mix(a.g * 0.0625, a.r, smoothstep(0.045, 0.06, a.r));
        }
        const mat2 fRotB = mat2(0.8, 0.6, -0.6, 0.8);
        vec4 fDetailS(vec2 pm, vec2 gxm, vec2 gym, float tile, bool turned){
          vec2 q = turned ? fRotB * pm / tile + 0.37 : pm / tile;
          vec2 qx = turned ? fRotB * gxm / tile : gxm / tile, qy = turned ? fRotB * gym / tile : gym / tile;
          return textureGrad(uDetail, q, qx, qy);
        }
        float fDetailH(vec2 pm, vec2 gxm, vec2 gym){
          return (fDetailS(pm, gxm, gym, uDetailTile.x, false).r - 0.5) * uDetailAmp.x
               + (fDetailS(pm, gxm, gym, uDetailTile.y, true).r - 0.5) * uDetailAmp.y;
        }
        vec4 fDetail3(vec3 P, vec3 n, float pix){
          vec3 w = pow(abs(n), vec3(4.0)); w /= dot(w, vec3(1.0));
          vec3 g = vec3(0.0); float tone = 0.0;
          for (int s = 0; s < 3; s++) {
            float tile = s == 0 ? uDetailTile.x : s == 1 ? uDetailTile.y : uDetailTile.y * 2.9;
            float amp = (s == 0 ? uDetailAmp.x : s == 1 ? uDetailAmp.y : uDetailAmp.y * 2.2) * uDepthM;
            float e = max(1.5 * pix, tile / 1024.0);
            vec2 gr = vec2(1.5 * pix / tile, 0.0);
            for (int k = 0; k < 3; k++) {
              float wk = k == 0 ? w.x : k == 1 ? w.y : w.z;
              if (wk < 0.02) continue;
              vec2 a = k == 0 ? P.yz : k == 1 ? P.xz : P.xy;
              if (s == 1) a = fRotB * a;
              a = a / tile + float(s) * 0.31 + float(k) * 0.17;
              vec4 c = textureGrad(uDetail, a, gr, gr.yx);
              float hx = textureGrad(uDetail, a + vec2(e / tile, 0.0), gr, gr.yx).r;
              float hy = textureGrad(uDetail, a + vec2(0.0, e / tile), gr, gr.yx).r;
              vec2 d2 = -vec2(hx - c.r, hy - c.r) / e * amp;
              if (s == 1) d2 = transpose(fRotB) * d2;
              g += wk * (k == 0 ? vec3(0.0, d2) : k == 1 ? vec3(d2.x, 0.0, d2.y) : vec3(d2, 0.0));
              if (s < 2) tone += wk * c.g * (s == 0 ? 0.45 : 0.55);
            }
          }
          return vec4(g, tone / 0.43);
        }
        float fracDD(vec2 uv, vec2 gx, vec2 gy){
          float d = fracD(uv, gx, gy);
          if (uDetailK <= 0.0) return d;
          return max(d + uDetailK * smoothstep(0.0, 0.012, d) * fDetailH(uv * uFaceSize, gx * uFaceSize, gy * uFaceSize), 0.0);
        }
        float fh12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        vec3 fnoised(vec2 x){
          vec2 i = floor(x), f = fract(x);
          vec2 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
          float a = fh12(i), b = fh12(i + vec2(1.0, 0.0)), c = fh12(i + vec2(0.0, 1.0)), d = fh12(i + vec2(1.0, 1.0));
          return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
        }
        ${stoneGLSL}`,
      )
      .replace(
        "#include <map_fragment>",
        `
        vec2 fGx = dFdx(vFaceUv), fGy = dFdy(vFaceUv);
        vec3 fV = normalize(vFaceLocal - uCamLocal);
        float fVz = max(-fV.z, 0.12);
        vec2 fStep = (fV.xy / fVz) * uDepthM / uFaceSize;
        float fSteps = mix(28.0, 12.0, fVz);
        float fDl = 1.0 / fSteps;
        vec2 fUv = vFaceUv;
        float fLayer = 0.0;
        float fD = fracDD(fUv, fGx, fGy);
        vec2 fPrevUv = fUv; float fPrevD = fD; float fPrevL = 0.0;
        for (int i = 0; i < 28; i++) {
          if (fLayer >= fD || float(i) >= fSteps) break;
          fPrevUv = fUv; fPrevD = fD; fPrevL = fLayer;
          fUv += fStep * fDl;
          fLayer += fDl;
          bool fIn = all(greaterThanEqual(fUv, uUvBox.xy)) && all(lessThanEqual(fUv, uUvBox.zw));
          fD = fIn ? fracDD(fUv, fGx, fGy) : 0.0;
        }
        if (fLayer > 0.0) {
          if (uDetailK > 0.0) {
            vec2 fA = fPrevUv, fBu = fUv; float fLa = fPrevL, fLb = fLayer;
            for (int k = 0; k < 4; k++) {
              vec2 fMu = (fA + fBu) * 0.5; float fLm = (fLa + fLb) * 0.5;
              if (fLm >= fracDD(fMu, fGx, fGy)) { fBu = fMu; fLb = fLm; } else { fA = fMu; fLa = fLm; }
            }
            fUv = fBu;
          } else {
            float fAfter = fD - fLayer, fBefore = fPrevD - fPrevL;
            fUv = mix(fUv, fPrevUv, clamp(fAfter / min(fAfter - fBefore, -1e-5), 0.0, 1.0));
          }
        }
        fUv = clamp(fUv, uUvBox.xy, uUvBox.zw);
        float fDh = fracDD(fUv, fGx, fGy);
        float fFoot = max(length(fGx / uFracTexel), length(fGy / uFracTexel));
        vec2 fE = uFracTexel * clamp(fFoot, 1.0, 6.0);
        vec2 fGrad = vec2(
          (fracD(fUv + vec2(fE.x, 0.0), fGx, fGy) - fracD(fUv - vec2(fE.x, 0.0), fGx, fGy)) / (2.0 * fE.x * uFaceSize.x),
          (fracD(fUv + vec2(0.0, fE.y), fGx, fGy) - fracD(fUv - vec2(0.0, fE.y), fGx, fGy)) / (2.0 * fE.y * uFaceSize.y)) * uDepthM;
        float fM = smoothstep(0.004, 0.03, fDh);
        float fWall = smoothstep(0.02, 0.15, fDh);
        vec2 fPm = fUv * uFaceSize;
        float fPix = max(length(fGx * uFaceSize), length(fGy * uFaceSize));
        vec2 fMicro = vec2(0.0);
        float fRock = 0.0;
        if (fM > 0.001) {
          float fAmp = 0.6, fFreq = 70.0;
          for (int o = 0; o < 5; o++) {
            float vis = smoothstep(2.0, 5.0, 1.0 / (fFreq * fPix));
            if (vis <= 0.0) break;
            vec3 nd = fnoised(fPm * fFreq + float(o) * 17.3);
            float rg = 1.0 - abs(2.0 * nd.x - 1.0);
            fMicro += -2.0 * sign(nd.x - 0.5) * nd.yz * rg * fAmp * vis;
            fRock += (rg * rg - 0.4) * fAmp * vis;
            fFreq *= 2.2; fAmp *= 0.6;
          }
        }
        vec2 fWave = (fnoised(fPm * 3.1 + 4.0).yz * 3.1 * 0.6 + fnoised(fPm * 7.3 + 9.0).yz * 7.3 * 0.25) * 0.0025;
        vec3 fNm = normalize(vec3(fGrad + fWave * (1.0 - fM), 1.0));
        vec3 fT1 = normalize(cross(abs(fNm.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), fNm));
        vec3 fT2 = cross(fNm, fT1);
        vec3 fN = normalize(fNm + (fT1 * fMicro.x + fT2 * fMicro.y) * 0.9 * fM * (1.0 - 0.6 * uDetailK));
        float fCrys = 1.0;
        if (uDetailK > 0.0) {
          vec4 fD3 = fDetail3(vec3(fPm, -fDh * uDepthM), fNm, fPix);
          vec3 fG = fD3.xyz * uDetailK * mix(0.1, 1.0, fM);
          fN = normalize(fN - (fG - dot(fG, fN) * fN));
          fCrys = mix(1.0, fD3.w, uDetailK * mix(0.6, 1.0, fM));
        }
        #include <map_fragment>`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float sTone = stoneTone(fPm, fPix);
        diffuseColor.rgb *= exp(uStoneGrain * sTone) + 0.8 * stoneFleck(fPm, fPix);
        diffuseColor.rgb *= fCrys;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.25 + 0.006, fM);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `
        normal = normalize(mat3(vFaceT, vFaceB, vFaceN) * fN);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * (1.0 + 1.2 * sTone), 0.15, 0.7);
        roughnessFactor = mix(roughnessFactor, 0.88, fM);`,
      )
      .replace(
        "#include <lights_physical_fragment>",
        `#include <lights_physical_fragment>
        material.clearcoat *= 1.0 - fM;
        material.specularColor *= 1.0 - fM * 0.85;`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse += material.diffuseColor * uStoneFillCol
          * mix(uStoneFill.x, uStoneFill.y, smoothstep(0.0, 0.75, vFaceLocal.y / uFaceSize.y + 0.5));`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `
        vec3 fB = textureGrad(uFracB, fUv, fGx, fGy).rgb;
        vec2 fFv = fB.gb - 0.5;
        float fPh = dot(fFv, fFv) > 1e-4 ? atan(fFv.y, fFv.x) : 0.0;
        float fSwell = smoothstep(0.0, 1.0, 0.5 + 0.5 * sin(fPh * 0.5 - uTime * 0.45));
        vec2 fTo = dot(fGrad, fGrad) > 1e-8 ? normalize(fGrad) : vec2(0.0);
        float fLam = clamp(dot(fN, normalize(vec3(fTo * 0.75, -0.65))), 0.0, 1.0);
        float fSlot = fB.r * mix(1.0, 3.2, smoothstep(1.5, 8.0, fFoot));
        float fSharp = uDetailK * smoothstep(1.2, 0.3, fFoot);
        if (fSharp > 0.0) {
          float fJag = fDetailS(fPm, fGx * uFaceSize, fGy * uFaceSize, uDetailTile.x * 0.8, true).b;
          fSlot = mix(fSlot, smoothstep(0.55, 0.9, fB.r + (fJag - 0.5) * 0.22) * 1.2 + fB.r * 0.22, fSharp);
        }
        vec3 fEm = uGlowCol * fSlot * (0.35 + 0.9 * fSwell) + uHotCol * pow(min(fSlot, 1.6), 2.2) * (0.3 + 0.9 * fSwell);
        float fField = textureGrad(uFracA, fUv, fGx, fGy).b;
        fEm += uGlowCol * fField * smoothstep(0.1, 0.28, fDh) * pow(fLam, 1.5) * clamp(0.55 + fRock * 1.8, 0.1, 1.3) * uWallI * (0.55 + 0.45 * fSwell);
        fEm *= uGlowI;
        vec2 fGd = (fUv - uGather.xy) * uFaceSize;
        fEm *= 1.0 + uGather.z * (2.2 * exp(-dot(fGd, fGd) / 0.16) + 0.12);
        fEm += uGlowCol * texture2D(uFracA, vFaceUv).b * uHaloI * uGlowI * (1.0 - fM) * (0.6 + 0.4 * fSwell);
        fEm *= 1.0 - smoothstep(uReveal - 0.22, uReveal, vFaceUv.y);
        float fMax = max(fEm.r, max(fEm.g, fEm.b));
        totalEmissiveRadiance = fEm * min(1.0, uCap / max(fMax, 1e-4));`,
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
        float fAO = 1.0 - 0.85 * smoothstep(0.02, 0.8, fDh);
        reflectedLight.indirectDiffuse *= fAO;
        reflectedLight.indirectSpecular *= fAO;
        reflectedLight.directDiffuse *= mix(mix(1.0, 0.5, fM), 0.4, fWall);
        reflectedLight.directSpecular *= mix(1.0, 0.3, fWall);`,
      );
  };

  const bodyMaterial = new MeshPhysicalMaterial({
    color: 0x16181f,
    roughness: 0.55,
    envMapIntensity: 0.04,
  });
  bodyMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, stoneUniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec2 vStoneP;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vStoneP = uv;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vStoneP;
        ${stoneGLSL}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float sTone = stoneTone(vStoneP, max(length(dFdx(vStoneP)), length(dFdy(vStoneP))));
        diffuseColor.rgb *= exp(uStoneGrain * sTone);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * (1.0 + 1.2 * sTone), 0.2, 0.9);`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse += material.diffuseColor * uStoneFillCol * 0.35 * mix(uStoneFill.x, uStoneFill.y, smoothstep(-1.8, 0.9, vStoneP.y));`,
      );
  };

  const applyStoneDither = (mat) => {
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      if (prev) prev.call(mat, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        if (any(isnan(gl_FragColor)) || any(isinf(gl_FragColor))) gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(16.0));`,
      );
    };
  };
  applyStoneDither(frontMaterial);
  applyStoneDither(bodyMaterial);

  let bodyGeometry = new RoundedBoxGeometry(width, height, depth, 2, bevel);
  {
    const pos = bodyGeometry.attributes.position;
    const nrm = bodyGeometry.attributes.normal;
    const keep = [];
    for (let i = 0; i < pos.count; i += 3) {
      const front =
        nrm.getZ(i) > 0.9999 &&
        nrm.getZ(i + 1) > 0.9999 &&
        nrm.getZ(i + 2) > 0.9999;
      if (!front) keep.push(i, i + 1, i + 2);
    }
    const P = new Float32Array(keep.length * 3);
    const R = new Float32Array(keep.length * 3);
    const UV = new Float32Array(keep.length * 2);
    keep.forEach((idx, j) => {
      const x = pos.getX(idx);
      const y = pos.getY(idx);
      const z = pos.getZ(idx);
      P.set([x, y + height / 2, z], j * 3);
      R.set([nrm.getX(idx), nrm.getY(idx), nrm.getZ(idx)], j * 3);
      UV.set([x + z, y], j * 2);
    });
    bodyGeometry.dispose();
    bodyGeometry = new BufferGeometry();
    bodyGeometry.setAttribute("position", new BufferAttribute(P, 3));
    bodyGeometry.setAttribute("normal", new BufferAttribute(R, 3));
    bodyGeometry.setAttribute("uv", new BufferAttribute(UV, 2));
  }

  const bodyMesh = new Mesh(bodyGeometry, bodyMaterial);
  const faceGeometry = new PlaneGeometry(width - 2 * bevel, height - 2 * bevel);
  {
    const uvAttr = faceGeometry.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(
        i,
        bevel / width + uvAttr.getX(i) * (1 - (2 * bevel) / width),
        bevel / height + uvAttr.getY(i) * (1 - (2 * bevel) / height),
      );
    }
  }
  const faceMesh = new Mesh(faceGeometry, frontMaterial);
  faceMesh.position.set(0, height / 2, depth / 2);
  bodyMesh.castShadow =
    bodyMesh.receiveShadow =
    faceMesh.castShadow =
    faceMesh.receiveShadow =
      true;

  const monolith = new Group();
  monolith.add(bodyMesh, faceMesh);
  monolith.position.set(0, baseHeight(0, 0) - 0.06, 0);
  monolith.rotation.y = -0.34;
  scene.add(monolith);

  const hitBox = new Mesh(
    new BoxGeometry(width * 1.5, height * 1.06, depth * 2.5),
    new MeshBasicMaterial({ visible: false }),
  );
  hitBox.position.set(0, monolith.position.y + height / 2, 0);
  hitBox.rotation.y = monolith.rotation.y;
  scene.add(hitBox);

  const fractureVolume = createFractureVolume({
    slotMap: fractureUniforms.uFracB.value,
    width,
    height,
    faceZ: depth / 2,
    color: new Color(palette.fractureCore),
  });
  const volumeUniforms = fractureVolume.material.uniforms;
  volumeUniforms.uTexW.value = previewSlot.image.width;

  function requestFractureDetail(onMapsChanged) {
    return fractureMaps.requestDetail((depthMap, slotMap) => {
      fractureUniforms.uFracA.value = depthMap;
      fractureUniforms.uFracB.value = slotMap;
      fractureUniforms.uFracTexel.value.set(
        1 / depthMap.image.width,
        1 / depthMap.image.height,
      );
      volumeUniforms.uSlot.value = slotMap;
      volumeUniforms.uTexW.value = slotMap.image.width;
      onMapsChanged?.(slotMap);
    });
  }
  monolith.add(fractureVolume);

  if (!UniformsLib.LTC_FLOAT_1) RectAreaLightUniformsLib.init();
  const fractureLight = new RectAreaLight(
    new Color(palette.fractureLight),
    0,
    width * 0.9,
    height * 0.85,
  );
  fractureLight.position.set(0, height * 0.48, depth / 2 + 0.03);
  fractureLight.rotation.y = Math.PI;
  monolith.add(fractureLight);
  monolith.updateMatrixWorld(true);

  const fractureUV = { u: 150 / 255, v: 1 - 360 / 575 };
  const fracturePoint = new Vector3(
    (fractureUV.u - 0.5) * width,
    fractureUV.v * height,
    depth / 2 + 0.002,
  ).applyMatrix4(monolith.matrixWorld);
  const faceNormal = new Vector3(0, 0, 1).applyQuaternion(monolith.quaternion);

  const halo = new Sprite(
    new SpriteMaterial({
      map: createHaloTexture(palette.skyGlow),
      color: new Color(palette.skyGlow).lerp(new Color("#ffffff"), 0.35),
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.45,
      fog: false,
    }),
  );
  halo.position.set(0, monolith.position.y + height * 0.9, -2.8);
  halo.scale.setScalar(9);
  scene.add(halo);

  return {
    height,
    width,
    depth,
    stoneUniforms,
    frontMaterial,
    fractureUniforms,
    bodyMaterial,
    faceMesh,
    monolith,
    hitBox,
    fractureVolume,
    fractureLight,
    fracturePoint,
    requestFractureDetail,
    disposeFractureMaps: fractureMaps.dispose,
    faceNormal,
    halo,
  };
}
