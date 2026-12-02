import {
  Color,
  Vector3,
  BoxGeometry,
  Vector2,
  ShaderMaterial,
  AdditiveBlending,
  FrontSide,
  Mesh,
  BackSide,
} from "three";

export function createFractureVolume({
  slotMap,
  width,
  height,
  faceZ,
  depth = 1.3,
  margin = 0.7,
  top = 0.6,
  color = new Color("#e8b882"),
}) {
  const boxMin = new Vector3(-width / 2 - margin, 0.03, faceZ + 0.002);
  const boxMax = new Vector3(width / 2 + margin, height + top, faceZ + depth);
  const size = boxMax.clone().sub(boxMin);
  const geo = new BoxGeometry(size.x, size.y, size.z);
  geo.translate(
    (boxMin.x + boxMax.x) / 2,
    (boxMin.y + boxMax.y) / 2,
    (boxMin.z + boxMax.z) / 2,
  );

  const uniforms = {
    uSlot: { value: slotMap },
    uCamLocal: { value: new Vector3() },
    uBoxMin: { value: boxMin },
    uBoxMax: { value: boxMax },
    uFaceSize: { value: new Vector2(width, height) },
    uFaceZ: { value: faceZ },
    uTexW: { value: 2048 },
    uTime: { value: 0 },
    uIntensity: { value: 1 },
    uColor: { value: color },
  };

  const mat = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: FrontSide,
    vertexShader: `
      varying vec3 vLocal;
      void main(){ vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uSlot;
      uniform vec3 uCamLocal, uBoxMin, uBoxMax, uColor;
      uniform vec2 uFaceSize;
      uniform float uFaceZ, uTexW, uTime, uIntensity;
      varying vec3 vLocal;

      float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float n3(vec3 x){
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
      }

      void main(){
        vec3 ro = uCamLocal;
        vec3 rd = normalize(vLocal - uCamLocal);
        vec3 rs = sign(rd) * max(abs(rd), vec3(1e-5));
        vec3 t0 = (uBoxMin - ro) / rs, t1 = (uBoxMax - ro) / rs;
        vec3 tn = min(t0, t1), tf = max(t0, t1);
        float ta = max(max(max(tn.x, tn.y), tn.z), 0.0);
        float tb = min(min(tf.x, tf.y), tf.z);
        if (tb <= ta) discard;

        const int N = 24;
        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        bool toward = rd.z < 0.0;
        vec3 acc = vec3(0.0);
        for (int i = 0; i < N; i++) {
          float s = (float(i) + jit) / float(N);
          float w = toward ? 1.0 - (1.0 - s) * (1.0 - s) : s * s;
          float dw = toward ? 2.0 * (1.0 - s) : 2.0 * s;
          vec3 p = ro + rd * mix(ta, tb, w);
          float d = max(p.z - uFaceZ, 0.0);
          vec2 uv = vec2(p.x / uFaceSize.x + 0.5, p.y / uFaceSize.y);
          vec2 off = max(abs(uv - 0.5) - 0.5, 0.0) * uFaceSize;
          float side = exp(-dot(off, off) / (0.01 + d * d * 1.2));
          float blurM = 0.005 + d * 0.5;
          float lod = log2(max(blurM * uTexW / uFaceSize.x, 1.0));
          vec3 sl = textureLod(uSlot, clamp(uv, 0.0, 1.0), lod).rgb;
          vec2 fv = sl.gb - 0.5;
          float ph = dot(fv, fv) > 1e-5 ? atan(fv.y, fv.x) : 0.0;
          float swell = smoothstep(0.0, 1.0, 0.5 + 0.5 * sin(ph * 0.5 - uTime * 0.45));
          float L = sl.r * (0.4 + 0.8 * swell) * side * exp(-d * 2.3);
          float dens = 0.3 + 1.25 * pow(n3(p * vec3(2.4, 1.7, 2.4) + vec3(0.0, -uTime * 0.05, uTime * 0.025)), 1.4);
          dens *= mix(1.15, 0.65, smoothstep(0.0, uFaceSize.y, p.y));
          float fade = smoothstep(uBoxMax.z, uBoxMax.z - 0.45, p.z)
                     * smoothstep(uBoxMin.x, uBoxMin.x + 0.35, p.x) * smoothstep(uBoxMax.x, uBoxMax.x - 0.35, p.x)
                     * smoothstep(uBoxMax.y, uBoxMax.y - 0.35, p.y) * smoothstep(uBoxMin.y, uBoxMin.y + 0.05, p.y);
          acc += L * dens * fade * dw;
        }
        acc *= (tb - ta) / float(N);
        float g = 0.35, ct = -rd.z;
        float phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * ct, 1.5);
        vec3 col = uColor * acc * phase * uIntensity;
        gl_FragColor = vec4(min(col, vec3(8.0)), 1.0);
      }`,
  });

  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.update = (camera, timeVal, intensity) => {
    mesh.parent.worldToLocal(uniforms.uCamLocal.value.copy(camera.position));
    const cam = uniforms.uCamLocal.value;
    const inside =
      cam.x > boxMin.x - 0.02 &&
      cam.x < boxMax.x + 0.02 &&
      cam.y > boxMin.y - 0.02 &&
      cam.y < boxMax.y + 0.02 &&
      cam.z > boxMin.z - 0.02 &&
      cam.z < boxMax.z + 0.02;
    const side = inside ? BackSide : FrontSide;
    if (mat.side !== side) {
      mat.side = side;
      mat.depthTest = !inside;
      mat.needsUpdate = true;
    }
    uniforms.uTime.value = timeVal;
    uniforms.uIntensity.value = intensity;
  };
  return mesh;
}
