import { clamp, smoothRange } from "./math.js";

// The person on the span goes missing when the player opens the winch box.
// Beyond the bridge two steps echo the player's cadence. The coat can only
// advance when it is behind the camera, and never while the ice is giving way.
export function followAcross(w, dt, ground) {
  const p = w.player,
    b = w.bridge;
  if (p.y < 73 || p.y > 135 || w.fall || w.reel) {
    w.double = null;
    return;
  }
  if (!b.inspected && !b.repaired && !b.broken && p.y < 90) {
    const coat = (w.double ??= { x: -1.23, y: 99.62, yaw: 0 });
    coat.opacity = smoothRange(73, 81, p.y);
    // The first sighting is optional. Looking at the winch or walking
    // backwards shouldn't give away the figure on the broken span.
    if (!b.sawCoat && coat.opacity > 0.6) {
      const dx = coat.x - p.x,
        dy = coat.y - p.y;
      // Project the sight line onto the winch at the near pair of posts.
      // The path approaches at an angle that briefly hides him behind it.
      const crossing = p.x + ((89.78 - p.y) * dx) / dy;
      const height = ground(coat.x, coat.y) + 1.35 - ground(p.x, p.y) - 1.62;
      const pitch = Math.atan2(height, Math.hypot(dx, dy));
      const seen =
        Math.abs(crossing + 1.2) < 0.42 &&
        p.faces(coat.x, coat.y, 0.9) &&
        Math.abs(p.pitch - pitch) < 0.32;
      coat.gaze = seen ? (coat.gaze || 0) + dt : 0;
      if (coat.gaze >= 0.14) {
        b.sawCoat = true;
        w.fx("watch", [coat.x, coat.y, ground(coat.x, coat.y) + 1.45]);
        w.say("onBridge");
      }
    }
    return;
  }
  if (
    !b.broken ||
    p.y < 117 ||
    w.crack ||
    w.swim ||
    w.gesture === "knock" ||
    w.firstHit
  ) {
    w.double = null;
    return;
  }
  if (
    !w.followed &&
    p.y >= 119 &&
    p.y < 125 &&
    p.faces(p.x, p.y + 1, 0.55) &&
    (!p.moving || p.y >= 121)
  ) {
    w.followed = true;
    w.double = {
      x: p.x + 0.86,
      y: p.y - 6.3,
      yaw: Math.PI,
      opacity: 0,
      gap: clamp(w.interval ?? 0.51, 0.36, 0.81),
      age: 0,
      steps: 0,
      gaze: 0,
    };
    w.caption("behind", 2.4);
  }
  const coat = w.double;
  if (!coat?.gap) {
    w.double = null;
    return;
  }
  coat.age += dt;
  const visible = p.faces(coat.x, coat.y, 0.2);
  if (coat.steps < 2 && coat.age >= coat.steps * coat.gap) {
    if (coat.steps && !visible) {
      coat.x -= 0.18;
      coat.y += 0.79;
    }
    w.fx("follower", [coat.x, coat.y, ground(coat.x, coat.y) + 0.09]);
    coat.steps++;
  }
  if (visible && p.faces(coat.x, coat.y, 0.92) && Math.abs(p.pitch) < 0.49)
    coat.gaze += dt * (w.light ? 1.6 : 1);
  if (
    !coat.fading &&
    (coat.gaze > 1.1 ||
      coat.age > 6.5 ||
      Math.hypot(coat.x - p.x, coat.y - p.y) < 3.4)
  ) {
    coat.fading = true;
    if (coat.gaze > 0.45)
      w.fx("watch", [coat.x, coat.y, ground(coat.x, coat.y) + 1.45]);
  }
  coat.opacity = clamp(coat.opacity + dt * (coat.fading ? -1.1 : 2.3));
  if (coat.fading && !coat.opacity) w.double = null;
}

// One silhouette, made from a hood, a torn waxed coat and heavy boots.
// Keep the hands low and the head slightly off-axis. They read from the bank.
function winterCoat(shapes, parent) {
  const { ovoid, line, tri, cloth, bake } = shapes(parent);
  const wool = [0.046, 0.063, 0.089],
    rubber = [0.012, 0.017, 0.028],
    seam = [0.098, 0.108, 0.122];
  const pad = (p, r, c, tilt) => ovoid(p, r, c, tilt, true);
  const { cos, sin, PI } = Math;
  pad([0, 0, 0.017], [0.65, 0.57, 0.016], [0, 0, 0, 2]);

  // Cut horizontal rings through each garment. Follow the bent elbows,
  // shifting the folds around the sides as they run down to the hem.
  function garment(rings, colour, frayed = false) {
    cloth(
      frayed ? 40 : 16,
      rings.length - 1,
      (u, v, i) => {
        const [z, x, y, rx, ry] = rings[i];
        const a = u * PI * 2;
        const r =
          1 +
          0.081 * sin(7 * a + 1.94 * z) +
          0.043 * cos(11 * a + 3 * v) +
          0.034 * cos(17 * a - v);
        const fringe = frayed
          ? (1 - v) ** 5 *
            (0.046 * sin(3 * a) +
              0.036 * sin(8 * a) +
              0.028 * cos(13 * a) -
              0.087 * Math.max(0, sin(a)))
          : 0;
        return [x + rx * cos(a) * r, y + ry * sin(a) * r, z + fringe];
      },
      colour,
    );
  }
  for (const s of [-1, 1]) {
    const x = s * 0.109,
      y = s * 0.092;
    pad([x, y - 0.056, 0.082], [0.074, 0.165, 0.081], rubber);
    line([x, y, 0.064], [x, y, 0.277], 0.065, 0.083, rubber);
    garment(
      [
        [0.18, x, y, 0.062, 0.08],
        [0.237, x, y, 0.089, 0.096],
        [0.287, x, y, 0.074, 0.076],
        [0.33, x, y, 0.091, 0.1],
        [0.502, x, y - 0.014, 0.089, 0.087],
        [0.561, x, y - 0.026, 0.081, 0.1],
        [0.94, x * 0.81, 0, 0.106, 0.129],
      ],
      wool,
    );
    const drop = s > 0 ? 0.062 : 0;
    garment(
      [
        [0.804 - drop, s * 0.332, -0.159, 0.058, 0.069],
        [0.891 - drop, s * 0.341, -0.127, 0.082, 0.083],
        [1.03 - drop, s * 0.34, -0.04, 0.066, 0.08],
        [1.093 - drop, s * 0.326, -0.032, 0.094, 0.096],
        [1.172 - drop, s * 0.312, 0, 0.079, 0.101],
        [1.361 - drop, s * 0.264, 0, 0.098, 0.117],
        [1.521 - drop * 0.6, s * 0.219, -0.016, 0.101, 0.141],
        [1.589 - drop * 0.5, s * 0.193, -0.026, 0.048, 0.083],
      ],
      wool,
    );
    pad(
      [s * 0.33, -0.178, 0.755 - drop],
      [0.053, 0.061, 0.109],
      rubber,
      [-0.24, 0, 0],
    );
    for (let j = 0; j < 4; j++)
      line(
        [s * 0.341 + (j - 1.5) * 0.019, -0.192, 0.71 - drop],
        [
          s * 0.318 + (j - 1.5) * 0.022,
          -0.201 + 0.012 * j,
          0.589 - drop + 0.018 * Math.abs(j - 1),
        ],
        0.013,
        0.007,
        rubber,
      );
    if (s === -1) {
      const cord = [0.42, 0.078, 0.045];
      line(
        [-0.338, -0.133, 0.844],
        [-0.342, -0.126, 0.875],
        0.082,
        0.085,
        cord,
      );
      tri(
        [-0.382, -0.191, 0.851],
        [-0.42, -0.154, 0.838],
        [-0.439, -0.187, 0.579],
        cord,
      );
    }
  }
  garment(
    [
      [0.539, 0.016, 0.028, 0.271, 0.208],
      [0.638, 0.01, 0.022, 0.268, 0.203],
      [0.805, 0, 0.022, 0.236, 0.18],
      [1.043, 0, 0, 0.196, 0.153],
      [1.191, 0, -0.018, 0.202, 0.16],
      [1.464, 0.001, -0.048, 0.266, 0.185],
      [1.531, 0.016, -0.069, 0.245, 0.173],
      [1.596, 0.029, -0.089, 0.155, 0.114],
      [1.639, 0.046, -0.095, 0.098, 0.089],
    ],
    wool,
    true,
  );
  line([0, -0.227, 1.472], [0, -0.167, 1.035], 0.006, 0.008, seam);
  pad([0.028, -0.062, 1.569], [0.185, 0.188, 0.102], rubber, [0.16, 0.081, 0]);
  ovoid([0.074, -0.115, 1.761], [0.139, 0.174, 0.19], wool, [0.31, 0.28, 0]);
  ovoid(
    [0.071, -0.226, 1.711],
    [0.104, 0.103, 0.134],
    [0.0004, 0.001, 0.003],
    [0.34, 0.28, 0],
  );
  return bake();
}

export function watcher(T, shapes, scene, U) {
  const coat = winterCoat(shapes, scene);
  coat.visible = false;
  coat.renderOrder = 26;
  coat.material = new T.ShaderMaterial({ side: T.DoubleSide });
  coat.material.transparent = true;
  coat.material.forceSinglePass = true;
  coat.material.uniforms = {
    tilt: { value: 0.84 },
    time: { value: 0 },
    windMap: U.windMap,
    fade: { value: 1 },
    base: { value: coat.position },
    beams: U.beams,
    directions: U.directions,
    light04: U.light04,
  };
  coat.material.vertexShader = `
      uniform float tilt,time;
      attribute vec4 dye;
      varying vec4 tone;
      varying vec3 W,N;
      void main(){
        vec3 p=position;
        // Turn around the base of the neck. Drop one shoulder, then let
        // the cuff and loose edge of the coat follow the crosswind.
        float head=smoothstep(1.49,1.69,p.z);
        float a=tilt*head;
        mat2 rot=mat2(cos(a),-sin(a),sin(a),cos(a));
        p.xz=rot*(p.xz-vec2(.02,1.545))+vec2(.02,1.545);
        p.z-=.19*position.x*smoothstep(.41,1.34,position.z);
        p.y-=.06*smoothstep(1.31,1.72,position.z);
        float fabric=smoothstep(.33,.58,p.z)*(1.-smoothstep(.6,.97,p.z));
        p.x+=fabric*.015*sin(9.*p.y+2.41*time)+.021*sin(1.4*time)*smoothstep(.69,1.61,p.z);
        W=(modelMatrix*vec4(p,1.)).xyz;
        vec3 n=normal;
        n.xz=rot*n.xz;
        N=normalize(mat3(modelMatrix)*n);
        tone=dye;
        gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
      }`;
  coat.material.fragmentShader = `
      uniform float fade, light04;
      uniform sampler2D windMap;
      uniform vec3 beams[2], directions[2];
      uniform vec3 base;
      varying vec4 tone;
      varying vec3 W,N;
      void main(){
        vec3 p=W-base;
        if (tone.a>1.5){
          float d=length(p.xy*vec2(1.5,1.76));
          gl_FragColor=vec4(0.,.003,.008,fade*.88*(1.-smoothstep(.14,1.,d)));
          return;
        }
        vec3 n=normalize(N), eye=normalize(cameraPosition-W);
        if(dot(n,eye)<0.)n=-n;
        float rim=pow(1.-abs(dot(n,eye)),3.);
        vec3 away=W-beams[0];
        float beam=light04*smoothstep(.95,.996,dot(normalize(away),directions[0]))/(1.+.11*dot(away,away));
        float fold=texture2D(windMap,(p.xz+p.y*.7)*vec2(.82,.103)).r;
        float wrinkle=sin(53.*p.z+4.*sin(19.*p.x+5.*p.z)+19.*fold);
        float weave=fract(52.982*fract(dot(floor(W.xz*500.+W.y*230.),vec2(.06711,.005837))));
        vec3 col=tone.rgb*(.071+.17*rim+beam*(.16+1.24*max(0.,dot(n,eye))));
        col*=.41+.36*weave+.146*wrinkle+.68*fold;
        float wet=pow(max(0.,dot(n,normalize(eye+vec3(.64,.24,.78)))),23.);
        col+=vec3(.029,.042,.056)*(.22+.78*fold)*(wet*1.82+.47*max(0.,n.z));
        col+=vec3(.026,.04,.063)*rim*(.3+.7*weave)*smoothstep(.04,.89,p.z);
        float mist=smoothstep(9.,39.,distance(cameraPosition,W));
        float fog=smoothstep(0.,.44,fade*1.44-(1.-smoothstep(.0,1.95,p.z))*.72-.28*fold);
        gl_FragColor=vec4(mix(col,vec3(.061,.089,.108),mist),fog*fade);
      }`;
  function update(w, ground) {
    const figure = w.reel ? w.reel.view?.figure : w.double;
    coat.visible = !!figure && figure.opacity > 0.001 && !w.fall;
    if (!coat.visible) return;
    coat.position.set(figure.x, figure.y, ground(figure.x, figure.y) - 0.016);
    coat.rotation.z = figure.yaw;
    const u = coat.material.uniforms;
    u.fade.value = figure.opacity;
    u.time.value = w.reduced ? 0 : w.time;
    const turn =
      figure.turn ??
      (w.reduced ? 0 : smoothRange(0.22, 0.88, figure.gaze || 0));
    u.tilt.value = 0.81 - 0.945 * turn;
  }
  return { coat, update };
}
