uniform vec3 uTop, uHorizon, uGlow, uDir; uniform float uStars, uPixelAngle, uCore, uEnvHorizon; varying vec3 vDir;
#ifdef BAKED
  uniform samplerCube uNebula;
#endif
float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }

vec3 stars(vec3 d, float scale, float density, float bright){
  vec3 q = d * scale; vec3 id = floor(q); vec3 f = fract(q) - 0.5;
  if (h13(id) > density) return vec3(0.0);
  vec3 sp = (h33(id) - 0.5) * 0.6;
  float r = length(f - sp);
  float sigma = max(uPixelAngle * scale * 0.9, 0.03);
  float k = exp(-r * r / (2.0 * sigma * sigma)) * (0.0012 / (sigma * sigma + 0.0004));
  float mag = pow(h13(id + 5.0), 5.0) * bright + 0.05;
  vec3 tint = mix(vec3(0.76, 0.84, 1.0), vec3(1.0, 0.92, 0.82), h13(id + 9.0));
  return tint * k * mag;
}

void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.32, h));
  float above = smoothstep(-0.03, 0.12, h);

  vec3 bandN = normalize(vec3(0.62, 0.35, 0.25));
  float band = exp(-pow(dot(d, bandN), 2.0) * 5.0);
#ifdef BAKED
  vec4 nb = textureCube(uNebula, d);
  vec3 cloudCol = nb.rgb; float laneK = nb.a;
#else
  vec3 q = d * 2.4;
  vec3 w = vec3(fbm(q + 1.7), fbm(q + 9.2), fbm(q + 4.4));
  float n = fbm(q * 1.4 + w * 1.8);
  float clouds = smoothstep(0.42, 0.8, n) * (0.3 + 0.7 * band);
  float lanes = smoothstep(0.52, 0.72, fbm(q * 3.2 + w * 2.4)) * band;
  // Realistic mineral galactic band: deep cold slate-indigo + subtle pale stellar dust
  vec3 neb = mix(vec3(0.08, 0.12, 0.22), vec3(0.46, 0.52, 0.68), smoothstep(0.55, 0.95, n));
  neb = mix(neb, vec3(0.92, 0.88, 0.84), smoothstep(0.82, 1.0, n) * 0.45);
  float laneK = 1.0 - lanes * 0.9;
  vec3 cloudCol = neb * clouds * 0.9 * laneK * above;
#endif
#ifdef BAKE
  gl_FragColor = vec4(cloudCol, laneK);
  return;
#endif
  vec3 gd = normalize(uDir);
  float azd = atan(d.x, -d.z) - atan(gd.x, -gd.z);
  azd = mod(azd + 3.14159265, 6.2831853) - 3.14159265;
  float el = asin(clamp(d.y, -1.0, 1.0)) - asin(clamp(gd.y, -1.0, 1.0)) + 0.05;
  float elU = max(el, 0.0);
  float fan = exp(-abs(azd) / (0.06 + elU * 0.85)) * exp(-elU * 3.2);
  float hEl = asin(clamp(d.y, -1.0, 1.0));
  float hband = exp(-abs(hEl - 0.012) * 34.0) * exp(-abs(azd) * 1.2);
  float core = exp(-(azd * azd) / 0.0035 - (el * el) / 0.0016);
  float below = el < 0.0 ? exp(el * 12.0) : 1.0;
  col += cloudCol * (0.55 + 2.4 * fan);

  float g = max(dot(d, uDir), 0.0);
  col += uGlow * (fan * 1.15 * below + hband * 0.8 + pow(g, 2.0) * 0.05) + vec3(1.0, 0.94, 0.86) * core * 3.1 * uCore;

  col = mix(col, vec3(0.008, 0.01, 0.016), smoothstep(-0.01, -0.09, h));
  col = mix(col, vec3(0.018, 0.022, 0.036), uEnvHorizon * (1.0 - smoothstep(0.0, 0.16, h)) * 0.85);
  if (uStars > 0.5){
    vec3 st = stars(d, 90.0, 0.05, 2.2) + stars(d, 210.0, 0.09, 1.0) + stars(d, 480.0, 0.16 + band * 0.25, 0.6);
    col += st * 2.6 * above * laneK * (0.6 + band * 0.6);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
