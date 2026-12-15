// The basalt edges occlude a distant sky. Project view rays, not the stone's
// texture coordinates, so opening the fracture never stretches the galaxy.
export const riftSky = /* glsl */ `
uniform sampler2D uGalaxy;
uniform vec2 uLook;
uniform float uRift;
varying vec3 vRay;
varying float vAspect;

vec3 nearbyStars(vec2 ray) {
  // One sparse layer in front of the photograph. Screen-space filtering
  // keeps faint stars subpixel-sized across changes in render resolution.
  vec2 grid = ray * 22.;
  vec2 id = floor(grid);
  vec3 h = fract(id.xyx * vec3(.1031, .1030, .0973));
  h += dot(h, h.yzx + 33.33);
  vec3 seed = fract((h.xxy + h.yzz) * h.zyx);
  vec2 delta = fract(grid) - (.16 + .68 * seed.xy);
  float pixel = length(fwidth(grid)) * .7071;
  float variance = .00012 + .28 * pixel * pixel;
  float distance2 = dot(delta, delta) / variance;
  float light = exp(-distance2) + .035 * exp(-.075 * distance2);
  float flux = pow(seed.z, 9.) * min(1., .00024 / variance);
  return mix(vec3(.6,.78,1.),vec3(1.,.86,.7),seed.y) * light * flux;
}

vec3 throughRift() {
  vec2 ray = vRay.xy / vRay.z;
  // The camera can lean past the aperture. Distant light moves much less
  // than the foreground. Keep the frame independent of the window's aspect.
  vec2 sight = ray + uLook * vec2(.025, .014);
  vec2 plate = mat2(.959, -.283, .283, .959) * sight;
  float width = min(1.3, .65 * vAspect);
  vec2 uv = vec2(.496, .548) + plate / (width * vec2(1., .48));
  vec2 border = min(uv, 1. - uv);
  float coverage = smoothstep(0., .13, min(border.x, border.y));
  vec3 plateColor = texture2D(uGalaxy, clamp(uv, .001, .999)).rgb;
  float intensity = dot(plateColor, vec3(.2126,.7152,.0722));
  vec3 tint = mix(vec3(.69,.8,1.), vec3(1.16,1.,.84), smoothstep(.18,.95,intensity));
  vec3 sky = vec3(.003, .007, .015);
  sky += coverage * plateColor * tint * (.64 + .51 * intensity);
  sky += nearbyStars(ray + uLook * vec2(.097, .054));
  return sky;
}
`;
