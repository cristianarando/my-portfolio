import {
  Vector3,
  Color,
  NormalBlending,
  Vector4,
  InstancedBufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  DataTexture,
  RedFormat,
  FloatType,
  NearestFilter,
  ShaderMaterial,
  Vector2,
  Matrix4,
  Mesh,
  Group,
  SpriteMaterial,
  Sprite,
} from "three";

function createDustField({
  count = 4000,
  box = new Vector3(24, 10, 24),
  center = new Vector3(0, 4, 0),
  wind = new Vector3(-1, -0.4, 0.2),
  size = 0.03,
  color = new Color("#ffffff"),
  opacity = 0.9,
  turbulence = 0.6,
  flutter = 0.1,
  gust = 1,
  shutter = 1 / 40,
  aperture = 0.5,
  focus = 10,
  nearFade = 0.5,
  sunDir = new Vector3(0, 1, 0),
  phaseG = 0.3,
  ambient = 0.9,
  sunStrength = 0.4,
  blending = NormalBlending,
  heightFn = null,
  heightArea = new Vector4(-20, -20, 40, 40),
  seed = 1,
} = {}) {
  const geo = new InstancedBufferGeometry();
  geo.setAttribute(
    "position",
    new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  let s = seed >>> 0;
  const rand = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const baseArr = new Float32Array(count * 3);
  const seedArr = new Float32Array(count * 4);
  for (let i = 0; i < count * 3; i++) baseArr[i] = rand();
  for (let i = 0; i < count * 4; i++) seedArr[i] = rand();
  geo.setAttribute("aBase", new InstancedBufferAttribute(baseArr, 3));
  geo.setAttribute("aSeed", new InstancedBufferAttribute(seedArr, 4));
  geo.instanceCount = count;

  let heightTex = null;
  if (heightFn) {
    const data = new Float32Array(192 * 192);
    for (let y = 0; y < 192; y++) {
      for (let x = 0; x < 192; x++) {
        data[y * 192 + x] = heightFn(
          heightArea.x + ((x + 0.5) / 192) * heightArea.z,
          heightArea.y + ((y + 0.5) / 192) * heightArea.w,
        );
      }
    }
    heightTex = new DataTexture(data, 192, 192, RedFormat, FloatType);
    heightTex.minFilter = heightTex.magFilter = NearestFilter;
    heightTex.needsUpdate = true;
  }

  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending,
    uniforms: {
      uTime: { value: 0 },
      uViewport: { value: new Vector2(1, 1) },
      uBox: { value: box.clone() },
      uCenter: { value: center.clone() },
      uWind: { value: wind.clone() },
      uSize: { value: size },
      uColor: { value: color.clone() },
      uOpacity: { value: opacity },
      uTurb: { value: turbulence },
      uFlutter: { value: flutter },
      uGust: { value: gust },
      uGustBoost: { value: 0 },
      uShutter: { value: shutter },
      uAperture: { value: aperture },
      uFocus: { value: focus },
      uNearFade: { value: nearFade },
      uFogDensity: { value: 0 },
      uSunDir: { value: sunDir.clone().normalize() },
      uPhaseG: { value: phaseG },
      uAmbient: { value: ambient },
      uSunStrength: { value: sunStrength },
      uHeight: { value: heightTex },
      uHeightArea: { value: heightArea.clone() },
      uUseHeight: { value: heightFn ? 1 : 0 },
      uCursor: { value: new Vector3(1e5, 1e5, 1e5) },
      uCursorRadius: { value: 1.2 },
      uCursorStrength: { value: 0 },
      uLift: { value: 0 },
      uAttract: { value: 0 },
      uAttractPos: { value: new Vector3() },
      uAttractRadius: { value: 4 },
      uCrackMap: { value: null },
      uCrackMat: { value: new Matrix4() },
      uCrackFace: { value: new Vector3(1, 1, 0) },
      uCrackI: { value: 0 },
      uCrackColor: { value: new Color(1, 1, 1) },
    },
    vertexShader: `
      uniform float uTime, uSize, uOpacity, uTurb, uFlutter, uGust, uGustBoost, uShutter;
      uniform float uAperture, uFocus, uNearFade, uFogDensity, uPhaseG, uAmbient, uSunStrength, uUseHeight;
      uniform vec2 uViewport;
      uniform vec3 uBox, uCenter, uWind, uSunDir;
      uniform sampler2D uHeight;
      uniform vec4 uHeightArea;
      uniform vec3 uCursor;
      uniform float uCursorRadius, uCursorStrength, uAttract, uAttractRadius, uLift;
      uniform vec3 uAttractPos;
      uniform sampler2D uCrackMap;
      uniform mat4 uCrackMat;
      uniform vec3 uCrackFace;
      uniform float uCrackI;
      varying float vCrack;
      attribute vec3 aBase;
      attribute vec4 aSeed;
      varying vec2 vUv;
      varying float vSeg, vBokeh, vAlpha, vLight;

      vec3 flow(float t) {
        float speed = 0.55 + aSeed.x * 0.9;
        vec3 p = aBase * uBox;
        float g = sin(t * 0.23 + aBase.x * 2.3 + aBase.z * 1.1) * 1.6 + sin(t * 0.61 + aBase.z * 3.7) * 0.5;
        p += uWind * (t * speed + g * uGust + uGustBoost * (0.5 + aSeed.y));
        vec3 q = p * 0.33;
        p += vec3(sin(q.y + t * 0.5 + q.z), sin(q.z * 1.3 + t * 0.37) * 0.6, sin(q.x + t * 0.43 + q.y * 0.7)) * uTurb;
        float f = 1.6 + aSeed.y * 2.8;
        float ph = aSeed.w * 6.2831853;
        p += vec3(cos(t * f + ph), sin(t * f * 1.7 + ph) * 0.35, sin(t * f + ph)) * uFlutter * (0.35 + aSeed.z);
        return p;
      }

      void main() {
        vec3 p1 = flow(uTime);
        vec3 delta = p1 - flow(uTime - uShutter);
        vec3 lo = uCenter - uBox * 0.5;
        vec3 pw = mod(p1 - lo, uBox) + lo;
        vec3 e = abs(pw - uCenter) / (uBox * 0.5);
        float edge = 1.0 - smoothstep(0.82, 1.0, max(max(e.x, e.y), e.z));
        if (uUseHeight > 0.5) {
          vec2 huv = (pw.xz - uHeightArea.xy) / uHeightArea.zw;
          pw.y += texture2D(uHeight, clamp(huv, 0.0, 1.0)).r - lo.y;
          edge *= smoothstep(0.0, 0.04, huv.x) * smoothstep(1.0, 0.96, huv.x) * smoothstep(0.0, 0.04, huv.y) * smoothstep(1.0, 0.96, huv.y);
        }
        pw.y += uLift * (0.1 + aSeed.y * aSeed.y * 1.1) + sin(uTime * (0.4 + aSeed.x) + aSeed.w * 6.28) * 0.05 * uLift;
        vec3 dc = pw - uCursor;
        dc.y *= 0.6;
        float dd = length(dc);
        float push = uCursorStrength * exp(-dd * dd / (uCursorRadius * uCursorRadius)) * (0.6 + aSeed.z * 0.8);
        pw += normalize(dc + vec3(0.0, 0.002, 0.0)) * push * uCursorRadius * 0.7;
        pw.y += push * 0.35;
        if (uAttract > 0.001) {
          float ot = uTime * (0.35 + aSeed.x * 0.5) + aSeed.w * 6.2831;
          vec3 orbit = vec3(cos(ot), sin(ot * 1.3 + aSeed.z * 6.2831) * 0.6, sin(ot)) * (0.12 + aSeed.y * 0.6);
          float da = distance(pw.xz, uAttractPos.xz);
          float wa = uAttract * smoothstep(uAttractRadius, uAttractRadius * 0.15, da) * (0.35 + 0.65 * aSeed.x);
          pw = mix(pw, uAttractPos + orbit, wa);
        }
        vec3 pp = pw - delta;

        vec4 mv1 = viewMatrix * vec4(pw, 1.0);
        vec4 c1 = projectionMatrix * mv1;
        vec4 c0 = projectionMatrix * viewMatrix * vec4(pp, 1.0);
        float depth = -mv1.z;
        if (depth < 0.06 || c0.w < 0.06) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

        vec2 s1 = c1.xy / c1.w * 0.5 * uViewport;
        vec2 s0 = c0.xy / c0.w * 0.5 * uViewport;
        vec2 dir = s1 - s0;
        float len = min(length(dir), 120.0);

        float sizePx = uSize * (0.45 + aSeed.y * 1.1) * projectionMatrix[1][1] * 0.5 * uViewport.y / depth;
        float coc = uAperture * abs(depth - uFocus) / depth * uViewport.y * 0.012;
        float core = max(sizePx, 0.85);
        float radius = core + coc;
        float energy = min(1.0, (sizePx * sizePx) / (radius * radius));
        float halfLen = radius + len * 0.5;
        energy *= radius / halfLen;

        vec2 ax = len > 0.001 ? dir / max(len, 0.001) : vec2(1.0, 0.0);
        vec2 ay = vec2(-ax.y, ax.x);
        vec2 sp = (s1 + s0) * 0.5 + ax * position.x * (halfLen + 1.0) + ay * position.y * (radius + 1.0);
        gl_Position = vec4(sp / (0.5 * uViewport) * c1.w, c1.z, c1.w);

        vUv = position.xy * vec2((halfLen + 1.0) / halfLen, (radius + 1.0) / radius);
        vSeg = (len * 0.5) / halfLen;
        vBokeh = coc / radius;

        float fog = exp(-pow(uFogDensity * depth, 2.0));
        float near = smoothstep(uNearFade * 0.4, uNearFade, depth);
        vAlpha = uOpacity * energy * edge * fog * near * (0.45 + aSeed.w * 0.55);

        float mu = dot(normalize(pw - cameraPosition), uSunDir);
        float g = uPhaseG;
        float hg = (1.0 - g * g) / pow(max(1e-4, 1.0 + g * g - 2.0 * g * mu), 1.5);
        vLight = uAmbient + uSunStrength * hg;

        vCrack = 0.0;
        if (uCrackI > 0.0) {
          vec3 pl = (uCrackMat * vec4(pw, 1.0)).xyz;
          float dd = pl.z - uCrackFace.z;
          if (dd > 0.0 && dd < 2.5) {
            vec2 cuv = vec2(pl.x / uCrackFace.x + 0.5, pl.y / uCrackFace.y);
            vec2 off = max(abs(cuv - 0.5) - 0.5, 0.0) * uCrackFace.xy;
            float side = exp(-dot(off, off) / (0.01 + dd * dd * 1.2));
            float lod = log2(max((0.005 + dd * 0.5) * float(textureSize(uCrackMap, 0).x) / uCrackFace.x, 1.0));
            vCrack = textureLod(uCrackMap, clamp(cuv, 0.0, 1.0), lod).r * side * uCrackI;
          }
        }
      }
    `,
    fragmentShader: `
      uniform vec3 uColor, uCrackColor;
      varying vec2 vUv;
      varying float vSeg, vBokeh, vAlpha, vLight, vCrack;
      void main() {
        float dx = max(abs(vUv.x) - vSeg, 0.0) / max(1.0 - vSeg, 1e-3);
        float d = length(vec2(dx, vUv.y));
        if (d > 1.0) discard;
        float soft = exp(-d * d * 3.2);
        float disc = smoothstep(1.0, 0.8, d) * (0.78 + 0.32 * smoothstep(0.4, 0.92, d));
        float shape = mix(soft, disc * 0.85, smoothstep(0.25, 0.75, vBokeh));
        float a = shape * vAlpha;
        if (a < 0.0015) discard;
        gl_FragColor = vec4(uColor * vLight + uCrackColor * vCrack, a);
      }
    `,
  });

  const mesh = new Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const uniforms = material.uniforms;
  mesh.update = (timeVal, { focus: focusVal, fogDensity, viewport } = {}) => {
    uniforms.uTime.value = timeVal;
    if (focusVal !== undefined) uniforms.uFocus.value = focusVal;
    if (fogDensity !== undefined) uniforms.uFogDensity.value = fogDensity;
    if (viewport) uniforms.uViewport.value.copy(viewport);
  };
  return mesh;
}

function createMist({
  texture,
  count = 18,
  area = 30,
  y = 0.6,
  scale = 9,
  color = "#ffffff",
  opacity = 0.18,
  center = new Vector3(),
  direction = -1,
}) {
  const group = new Group();
  for (let i = 0; i < count; i++) {
    const mat = new SpriteMaterial({
      map: texture,
      color,
      transparent: true,
      depthWrite: false,
      opacity: opacity * (0.5 + Math.random() * 0.5),
      fog: true,
    });
    mat.rotation = Math.random() * Math.PI * 2;
    const sprite = new Sprite(mat);
    sprite.position.set(
      center.x + (Math.random() - 0.5) * area,
      y + Math.random() * 1.2,
      center.z + (Math.random() - 0.5) * area,
    );
    const s = scale * (0.6 + Math.random() * 0.8);
    sprite.scale.set(s, s * 0.45, 1);
    sprite.userData.speed = 0.15 + Math.random() * 0.3;
    sprite.userData.spin = (Math.random() - 0.5) * 0.04;
    group.add(sprite);
  }
  group.update = (dt) => {
    for (const child of group.children) {
      child.position.x += child.userData.speed * dt * direction;
      child.material.rotation += child.userData.spin * dt;
      if (child.position.x < center.x - area / 2) child.position.x += area;
      if (child.position.x > center.x + area / 2) child.position.x -= area;
    }
  };
  return group;
}

export { createDustField, createMist };
