const WARP_VERT = `#version 300 es
void main() {
  vec2 vertex = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(vertex * 2.0 - 1.0, 0.0, 1.0);
}`;

const WARP_FRAG = `#version 300 es
precision highp float;

uniform vec2 uRes;
uniform vec2 uCenter;
uniform vec2 uPan;
uniform float uRadius;
uniform float uProgress;
uniform float uTime;
uniform vec3 uAccent;
out vec4 fragColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise2d(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x),
             mix(hash12(i + vec2(0, 1)), hash12(i + 1.0), f.x), f.y);
}

vec3 stars(vec2 sky, float cells, float seed, float pixel) {
  vec2 grid = sky * cells + seed;
  vec2 tile = floor(grid);
  float brightness = hash12(tile);
  if (brightness < 0.90) return vec3(0.0);

  // Keep each star's subpixel footprint inside its own cell as the camera moves.
  vec2 offset = vec2(hash12(tile + 13.4), hash12(tile + 39.7));
  vec2 delta = fract(grid) - mix(vec2(0.18), vec2(0.82), offset);
  float width = max(cells * pixel * 0.78, 0.018 + 0.026 * offset.x);
  float intensity = exp(-dot(delta, delta) / (width * width));
  vec3 tint = mix(vec3(0.53, 0.70, 1.0), vec3(1.0, 0.79, 0.59), offset.y);
  return tint * intensity * (0.04 + 0.58 * pow((brightness - 0.90) * 10.0, 3.0));
}

float gasBands(vec2 plane, float radius, float footprint) {
  vec2 radial = plane / max(radius, 0.01);
  float twist = (3.5 + uProgress * 0.95) / (0.48 + radius);
  vec2 flow = mat2(cos(twist), -sin(twist), sin(twist), cos(twist)) * radial;
  float fold = noise2d(flow * 3.2 + radius * 0.35);
  float strand = noise2d(vec2(radius * 10.0 + fold * 2.8, flow.x * 3.0 + flow.y));
  float fine = noise2d(vec2(radius * 29.0 + strand * 2.0, flow.y * 5.0));
  float eddies = noise2d(flow * 18.0 + vec2(0.9, 1.6) * (radius * 2.1 + fold));
  strand = mix(strand, 0.5, smoothstep(0.025, 0.14, footprint));
  fine = mix(fine, 0.5, smoothstep(0.012, 0.055, footprint));
  return (0.23 + 0.46 * fold + 0.69 * strand * strand + 0.19 * fine)
       * (1.0 + (eddies - 0.5) * 0.58 * (1.0 - smoothstep(0.015, 0.08, footprint)));
}

void main() {
  vec2 screen = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec2 offset = screen - uCenter;
  vec2 q = mat2(0.84805, -0.52992, 0.52992, 0.84805) * offset / uRadius;
  float r = length(q);
  float pixel = 1.0 / uRes.y;
  float aa = min(0.22, pixel / uRadius);
  float arrival = smoothstep(0.79, 0.99, uProgress);

  // A dim horizon matches the atmospheric value of the basalt scene at handoff.
  float haze = exp(-abs(screen.y + 0.07) * 3.8);
  float dust = noise2d(screen * vec2(4.5, 10.0) + vec2(6.0 + uTime * 0.14, 4.0 + uTime * 0.06));
  float breath = 0.96 + 0.04 * sin(uTime * 1.35);
  vec3 space = vec3(0.0013, 0.0018, 0.0032);
  vec3 air = vec3(0.0016, 0.0022, 0.0044)
           + vec3(0.0040, 0.0053, 0.0078) * haze * (0.52 + dust * 0.6) * breath;
  vec3 light = mix(space, air, arrival);

  if (r > 0.98) {
    vec2 lensed = screen - uPan - offset * (0.85 / (r * r + 0.6));
    float travel = uProgress * uProgress;
    float farScale = 1.0 / (1.0 + travel * 0.13);
    float nearScale = 1.0 / (1.0 + travel * 0.60);
    vec3 sky = stars(lensed * farScale, 48.0, 7.3, pixel * farScale)
             + stars(lensed * nearScale, 24.0, 32.7, pixel * nearScale);
    light += sky * smoothstep(0.98, 1.10, r);
  }

  if (r < 9.0) {
    float boost = 0.5 - 0.5 * q.x / max(r, 0.01);
    vec3 copper = vec3(0.51, 0.165, 0.065);
    vec3 ivory = vec3(1.0, 0.81, 0.61);
    vec3 hot = mix(ivory, vec3(0.93, 0.95, 1.0), boost * boost * 0.8);
    float beam = 0.34 + 1.20 * boost * boost;

    // The far side curves over the shadow. Its lower image is thinner and dimmer.
    float top = smoothstep(-0.22, 0.31, q.y);
    float arc = length(vec2(q.x, q.y / mix(0.90, 1.12, top))) - 1.22;
    float arcWidth = 0.068 + 0.06 * top + aa;
    float arcBand = exp(-abs(arc) / arcWidth);
    float rim = exp(-abs(r - 1.015) / (0.012 + aa * 0.7));
    float arcTexture = noise2d(q * 5.0 + vec2(uProgress * 0.35, 8.0));
    light += mix(copper, hot, 0.32 + 0.57 * arcBand)
           * arcBand * (0.14 + 0.84 * top) * (0.58 + arcTexture) * beam;
    light += hot * rim * (0.28 + 0.54 * top) * beam;

    vec2 plane = vec2(q.x, q.y * 4.5);
    float diskRadius = length(plane);
    if (diskRadius > 1.18 && diskRadius < 7.0) {
      float inner = smoothstep(1.18, 1.70, diskRadius);
      float falloff = exp(-0.77 * max(0.0, diskRadius - 1.70));
      float edge = 1.0 - smoothstep(4.8, 7.0, diskRadius);
      // Foreground gas crosses the shadow; the rear half is occulted.
      float nearSide = 1.0 - smoothstep(-0.18, 0.08, q.y);
      float visible = mix(smoothstep(0.96, 1.06, r), 1.0, nearSide);
      float density = inner * falloff * edge * visible;
      float heat = falloff * (0.50 + 0.43 * boost);
      float filaments = gasBands(plane, diskRadius, aa * 4.5);
      light *= 1.0 - 0.99 * smoothstep(0.006, 0.48, density);
      light += mix(copper, hot, heat) * density * filaments * beam * 2.35;
    }

    // The unresolved core and polar jets are visible early in the approach.
    float unresolved = 1.0 - smoothstep(0.12, 0.46, uProgress);
    float jetWidth = 0.04 + 0.025 * abs(q.y) + aa;
    float jet = exp(-abs(q.x) / jetWidth - abs(q.y) * 0.46)
              * smoothstep(0.60, 1.5, abs(q.y));
    light += mix(vec3(0.7, 0.82, 1.0), uAccent, 0.22) * jet
           * (0.09 + 0.55 * unresolved) * (0.52 + 0.48 * top);
    light += hot * exp(-r * r * 3.8) * unresolved;
  }

  // A soft exposure shoulder keeps hot gas detailed against the dark sky.
  vec3 mapped = light / (1.0 + light);
  vec3 color = mix(12.92 * mapped, 1.055 * pow(mapped, vec3(1.0 / 2.4)) - 0.055,
                   step(vec3(0.0031308), mapped));
  float dither = (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
  // Keep the core solid while the sky behind it changes from the page's
  // actual theme colour to deep space. Composite in premultiplied sRGB.
  float reach = 1.0 - smoothstep(0.0, 0.85, length(offset));
  float lead = 0.22 * reach * smoothstep(0.0, 0.32, uProgress);
  float approach = smoothstep(0.0, 0.69, uProgress + lead);
  float core = 1.0 - smoothstep(1.25, 5.5, r);
  float coverage = mix(core, 1.0, approach);
  fragColor = vec4((color + dither) * coverage, coverage);
}`;

export interface WarpFlightOptions {
  canvas: HTMLCanvasElement;
  originX: number;
  originY: number;
  /** Width of the source glyph in CSS pixels. */
  originSize?: number;
  accentRgb: readonly [number, number, number];
  reducedMotion: boolean;
  onCrossed: () => void;
  onDone: () => void;
}

export interface WarpFlightHandle {
  dispose: () => void;
}

const FLIGHT_MS = 2450;
const MAX_PIXELS = 850_000;

export function startWarpFlight({
  canvas,
  originX,
  originY,
  originSize = 96,
  accentRgb,
  reducedMotion,
  onCrossed,
  onDone,
}: WarpFlightOptions): WarpFlightHandle {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let raf = 0;
  let crossed = false;
  let finished = false;

  const cross = () => {
    if (signal.aborted || crossed) return;
    crossed = true;
    onCrossed();
  };
  const finish = () => {
    if (signal.aborted || finished) return;
    finished = true;
    onDone();
  };
  const fallback = () => {
    if (signal.aborted || finished) return;
    cancelAnimationFrame(raf);
    canvas.hidden = true;
    const crossing = window.setTimeout(cross, 100);
    const end = window.setTimeout(finish, 240);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(crossing);
        clearTimeout(end);
      },
      { once: true },
    );
  };

  canvas.hidden = true;
  const dispose = () => {
    lifetime.abort();
    cancelAnimationFrame(raf);
  };
  if (reducedMotion) {
    fallback();
    return { dispose };
  }

  // Defer context creation until the click handler has returned.
  raf = requestAnimationFrame(() => {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
    });
    if (!gl) return fallback();

    const program = gl.createProgram();
    const vs = gl.createShader(gl.VERTEX_SHADER);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    const release = () => {
      gl.useProgram(null);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
    if (!program || !vs || !fs) {
      release();
      return fallback();
    }
    gl.shaderSource(vs, WARP_VERT);
    gl.shaderSource(fs, WARP_FRAG);
    gl.compileShader(vs);
    gl.compileShader(fs);
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      release();
      return fallback();
    }

    gl.useProgram(program);
    const resolution = gl.getUniformLocation(program, "uRes");
    const center = gl.getUniformLocation(program, "uCenter");
    const pan = gl.getUniformLocation(program, "uPan");
    const radius = gl.getUniformLocation(program, "uRadius");
    const progress = gl.getUniformLocation(program, "uProgress");
    const timeUniform = gl.getUniformLocation(program, "uTime");
    gl.uniform3f(gl.getUniformLocation(program, "uAccent"), ...accentRgb);

    let initialRadius = 0;
    let finalRadius = 0;
    let aspect = 1;
    let t = 0;

    const draw = (elapsedSec = 0) => {
      const aim = Math.min(1, Math.max(0, (t - 0.06) / 0.69));
      const eased = aim * aim * (3 - 2 * aim);
      const x = (originX - 0.5) * aspect;
      const y = 0.5 - originY;
      gl.uniform2f(center, x * (1 - eased), y * (1 - eased));
      gl.uniform2f(pan, -x * eased * 0.84, -y * eased * 0.84);
      gl.uniform1f(
        radius,
        initialRadius * (finalRadius / initialRadius) ** (t * t * (2 - t)),
      );
      gl.uniform1f(progress, t);
      gl.uniform1f(timeUniform, elapsedSec);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const resize = () => {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      const scale = Math.min(
        window.devicePixelRatio || 1,
        1.25,
        Math.sqrt(MAX_PIXELS / (width * height)),
      );
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      aspect = width / height;
      initialRadius = Math.max(1.5, originSize * 0.048) / height;
      finalRadius = 2.2 * Math.hypot(aspect, 1);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(resolution, canvas.width, canvas.height);
      draw();
    };

    canvas.hidden = false;
    resize();
    window.addEventListener("resize", resize, { signal });
    canvas.addEventListener(
      "webglcontextlost",
      (event) => {
        event.preventDefault();
        if (!signal.aborted) fallback();
      },
      { signal, once: true },
    );
    signal.addEventListener(
      "abort",
      () => {
        release();
        canvas.hidden = true;
        canvas.width = canvas.height = 1;
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      },
      { once: true },
    );

    const start = performance.now();
    const frame = (now: number) => {
      const elapsedSec = (now - start) / 1000;
      t = Math.min(1, (now - start) / FLIGHT_MS);
      draw(elapsedSec);
      if (t >= 0.94) cross();
      if (t >= 1) finish();
      if (!signal.aborted) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  });
  return { dispose };
}
