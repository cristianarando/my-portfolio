// Schwarzschild, source and observer at infinity, units G=M=c=1.
// rho = b / b_critical. This integral applies outside capture only.
export function alpha(rho, N = 256) {
  if (
    !(rho > 1) ||
    !Number.isFinite(rho) ||
    !Number.isInteger(N) ||
    N < 2 ||
    N % 2
  )
    throw new RangeError("rho > 1, even N >= 2");
  const b = 3 * Math.sqrt(3) * rho;
  const r0 = ((2 * b) / Math.sqrt(3)) * Math.cos(Math.acos(-1 / rho) / 3);
  let sum = 0;
  for (let j = 0; j <= N; ++j) {
    const x = 1 - (j / N) ** 2;
    const denom = 1 + x - (2 / r0) * (1 + x + x * x);
    const weight = j === 0 || j === N ? 1 : j % 2 ? 4 : 2;
    sum += (weight * 4) / Math.sqrt(denom);
  }
  return sum / (3 * N) - Math.PI;
}

// 1024 samples of log2(rho - 1) in [-16, 12]. Packed RGBA8. Unit is radian.
export function deflectionBytes() {
  const out = new Uint8Array(1024 * 4);
  for (let i = 0; i < 1024; i++) {
    const a = alpha(1 + 2 ** (-16 + (28 * i) / 1023));
    const n = Math.round(Math.min(1, Math.max(0, a / 12)) * 65535);
    out.set([n >> 8, n & 255, 0, 255], i * 4);
  }
  return out;
}

export function lensTexture(THREE) {
  const t = new THREE.DataTexture(
    deflectionBytes(),
    1024,
    1,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

// WebGL2 fragment shader fragment. Call unconditionally in a sky pass.
// Input D = world ray, B = unit direction towards lens. R = art-directed angular
// shadow radius, radians. Output xyz = direction into original sky, w = visibility.
export const lensGLSL = `
uniform highp sampler2D uAlpha;
vec4 qnSkyRay(vec3 D, vec3 B, float R) {
    D = normalize(D); B = normalize(B);
    float c = clamp(dot(D,B), -1.0, 1.0);
    vec3 v = D - c*B;
    float s = length(v);
    float theta = atan(s,c);
    float aa = max(fwidth(theta), 0.00001);
    if (R <= 0.0 || theta >= 1.57079633) return vec4(D,1.0);
    if (theta < R-aa || s < 1e-7) return vec4(D,0.0);
    float rho = s / max(sin(R),1e-7);
    float f = clamp((log2(max(rho-1.0, exp2(-16.0)))+16.0)/28.0, 0.0, 1.0);
    vec2 rg = textureLod(uAlpha, vec2((0.5+1023.0*f)/1024.0,0.5),0.0).rg;
    float a = dot(rg,vec2(256.0,1.0))*(12.0/257.0);
    // Art controls: stable far field, limit unresolved higher-order images.
    a *= (1.0-smoothstep(0.96,1.57079633,theta)) *
         (1.0-smoothstep(2048.0,4096.0,rho));
    float angle = theta-a;
    vec3 sky = normalize(cos(angle)*B + sin(angle)*(v/s));
    return vec4(sky, smoothstep(R-aa,R+aa,theta));
}
`;
