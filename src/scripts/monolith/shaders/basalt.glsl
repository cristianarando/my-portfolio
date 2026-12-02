uniform float uStoneGrain;
uniform vec2 uStoneFill;      // bounce light from the lit sand: at the foot, at the top
uniform vec3 uStoneFillCol;
float stH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float stN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(stH(i), stH(i + vec2(1.0, 0.0)), f.x), mix(stH(i + vec2(0.0, 1.0)), stH(i + vec2(1.0, 1.0)), f.x), f.y); }
float stoneTone(vec2 p, float pix){
  const float A[7] = float[7](0.3, 0.42, 0.5, 0.45, 0.36, 0.27, 0.2);
  float s = 0.0, f = 2.0;
  for (int o = 0; o < 7; o++){
    float vis = smoothstep(2.5, 6.0, 1.0 / (f * pix));
    if (vis <= 0.0) break;
    s += A[o] * (stN(p * f + float(o) * 7.31) - 0.5) * vis;
    p = mat2(0.8, 0.6, -0.6, 0.8) * p;
    f *= 2.13;
  }
  return s;
}
float stoneFleck(vec2 p, float pix){ return smoothstep(0.74, 0.9, stN(p * 240.0 + 3.7)) * smoothstep(3.0, 7.0, 1.0 / (240.0 * pix)); }
