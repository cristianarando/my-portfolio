import { torchFalloff } from "./stage-shaders.js";

// The shelf, puma and torch now have interactive counterparts. Remove
// their baked triangles once instead of discarding pixels in every frame.
export function prepareRoomGeometry(geometry) {
  const points = geometry.attributes.position.array;
  const paint = geometry.attributes.paint.array;
  const ix = geometry.index.array;
  function replaced(i) {
    const x = points[3 * i],
      y = points[3 * i + 1],
      z = points[3 * i + 2],
      tag = paint[4 * i + 3];
    const book =
      x > 3.602 &&
      x < 3.919 &&
      y > 2.447 &&
      y < 3.516 &&
      z > 1.3173 &&
      z < 1.705;
    const puma =
      x <= 0.74 &&
      y >= 3.2 &&
      y <= 3.94 &&
      z >= 1.24 &&
      (tag === 8 || (z > 2.51 && x > 0.2 && (tag === 0 || tag === 6)));
    const torch =
      x > 2.076 &&
      x < 2.144 &&
      y > 0.172 &&
      y < 0.383 &&
      z > 0.564 &&
      z < 0.634;
    return book || puma || torch;
  }
  let keep = 0;
  for (let j = 0; j < ix.length; j += 3) {
    if (replaced(ix[j]) && replaced(ix[j + 1]) && replaced(ix[j + 2])) continue;
    ix[keep++] = ix[j];
    ix[keep++] = ix[j + 1];
    ix[keep++] = ix[j + 2];
  }
  geometry.setDrawRange(0, keep);
}

// These pieces share the existing room hardware batch. The photograph, glaze
// and clock get their own surface treatment without adding any draw calls.
export function furnish(T, U, parts, photograph) {
  const { sin, cos, PI } = Math;
  const { block, line, cloth, bake } = parts;
  const black = [0.014, 0.016, 0.019],
    walnut = [0.12, 0.067, 0.039],
    brass = [0.33, 0.205, 0.119, 4],
    bone = [0.51, 0.456, 0.352];

  // A set of narrow picture rails hides the light leaks between room panels.
  for (const x of [0.016, 3.98]) {
    block([x, 2.5, 2.974], [0.035, 4.99, 0.053], bone);
    for (const y of [0.012, 4.987])
      block([x, y, 1.498], [0.032, 0.031, 2.99], bone);
  }
  block([0.013, 4.012, 2.49], [0.026, 0.04, 0.97], bone);
  for (const y of [0.018, 4.977])
    block([2, y, 2.974], [3.99, 0.037, 0.053], bone);

  // Dark moulding, a brass slip and a recessed silver gelatin print.
  const x = 0.948,
    z = 1.667;
  block([x, 0.022, z], [1.031, 0.044, 0.727], walnut);
  block([x, 0.044, z], [0.993, 0.009, 0.694], brass);
  block([x, 0.051, z], [0.987, 0.009, 0.687], black);
  block([x, 0.055, z], [0.953, 0.007, 0.648], bone);
  block([x, 0.06, z], [0.868, 0.004, 0.581], black);
  block([x, 0.062, z], [0.858, 0.002, 0.572], [1, 1, 1, 3]);

  // The time on the nightstand matches the last signature in the ledger.
  const housing = [0.052, 0.042, 0.032, 4],
    shutter = [0.011, 0.008, 0.007];
  block([2.102, 0.195, 0.627], [0.237, 0.104, 0.104], housing);
  block([2.102, 0.246, 0.627], [0.226, 0.008, 0.091], brass);
  block([2.102, 0.251, 0.627], [0.224, 0.005, 0.089], black);
  block([2.102, 0.254, 0.627], [0.217, 0.002, 0.083], [0.021, 0.006, 0.006, 5]);
  block([2.093, 0.197, 0.682], [0.087, 0.032, 0.009], housing);
  for (let i = 0; i < 3; i++)
    block([2.155 + 0.018 * i, 0.197, 0.682], [0.012, 0.028, 0.01], brass);
  for (const dx of [-0.085, 0.085])
    block([2.102 + dx, 0.184, 0.573], [0.035, 0.061, 0.008], black);
  // Louvres on the speaker end and a fine seam between case halves.
  for (let i = 0; i < 11; i++)
    block([1.983, 0.169 + 0.0048 * i, 0.629], [0.0014, 0.002, 0.06], shutter);
  block([2.102, 0.229, 0.627], [0.238, 0.0016, 0.105], black);
  const ember = [1, 0.153, 0.027, 2],
    off = [0.083, 0.012, 0.008, 5];
  for (const [i, bits] of ["abcdef", "abcdef", "bc", "abcdg"].entries()) {
    const x = 2.102 + [0.081, 0.037, -0.033, -0.081][i];
    for (const id of "abcdefg") {
      const side = "bcef".includes(id);
      const dx = side ? ("bc".includes(id) ? -0.015 : 0.015) : 0;
      const dz = side
        ? "bf".includes(id)
          ? 0.0145
          : -0.0145
        : id === "a"
          ? 0.029
          : id === "d"
            ? -0.029
            : 0;
      // Chamfer each lit segment and shear the whole digit slightly.
      cloth(
        1,
        3,
        (u, v, row) => {
          const l = [-0.0136, -0.0116, 0.0116, 0.0136][row];
          const w = (u - 0.5) * (row === 0 || row === 3 ? 0.00012 : 0.00364);
          const z = dz + (side ? l : w);
          return [x + dx + (side ? w : l) - 0.069 * z, 0.2555, 0.627 + z];
        },
        bits.includes(id) ? ember : off,
      );
    }
  }
  for (const dz of [-0.012, 0.012])
    block([2.102, 0.2555, 0.627 + dz], [0.004, 0.0006, 0.004], ember);

  // A half-finished cup on the desk. Use a ring for the inner lip so the
  // dark surface sits below the glaze even when seen from above.
  const glaze = [0.258, 0.198, 0.147, 4],
    cupX = 3.734,
    cupY = 1.923;
  const profile = [
    [0.035, 0.793],
    [0.047, 0.807],
    [0.05, 0.902],
    [0.049, 0.905],
    [0.045, 0.905],
    [0.044, 0.877],
  ];
  cloth(
    32,
    profile.length - 1,
    (u, v, i) => {
      const [r, h] = profile[i];
      return [cupX + r * cos(2 * PI * u), cupY + r * sin(2 * PI * u), h];
    },
    glaze,
  );
  line(
    [cupX, cupY, 0.874],
    [cupX, cupY, 0.88],
    0.046,
    0.046,
    [0.035, 0.012, 0.004, 4],
  );
  let last;
  for (let i = 0; i <= 10; i++) {
    const a = (i * PI) / 10,
      p = [
        cupX - 0.04 - 0.042 * sin(a),
        cupY + 0.01 * sin(a),
        0.849 + 0.034 * cos(a),
      ];
    if (last) line(last, p, 0.007, 0.007, glaze);
    last = p;
  }
  line(
    [3.51, 2.067, 0.798],
    [3.681, 2.125, 0.798],
    0.005,
    0.005,
    [0.46, 0.175, 0.022],
  );
  line([3.51, 2.067, 0.798], [3.492, 2.061, 0.798], 0.005, 0.0006, bone);

  const item = bake();
  item.material = roomMaterial(T, U, photograph);
}

function roomMaterial(T, U, photograph) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      photograph: { value: photograph },
      pulse: U.pulse,
      opening: U.opening,
      beams: U.beams,
      directions: U.directions,
      light04: U.light04,
    },
    vertexShader: `
      attribute vec4 dye;
      varying vec4 tone;
      varying vec3 W,N;
      void main(){
        W=position;
        N=normal;
        tone=dye;
        gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
      }`,
    fragmentShader: `
      uniform float pulse,opening,light04;
      uniform vec3 beams[2],directions[2];
      uniform sampler2D photograph;
      varying vec4 tone;
      varying vec3 W,N;
      ${torchFalloff}
      void main(){
        vec3 v=normalize(cameraPosition-W),n=normalize(N);
        if(dot(n,v)<0.)n=-n;
        int id=int(tone.a+.5);
        vec3 sun=normalize(vec3(2.02,4.7,1.71)-W);
        float grain=fract(52.982*fract(dot(floor(578.*(W.xz+.69*W.y)),vec2(.06711,.005837))));
        float sky=.22+.78*max(0.,dot(n,sun));
        float reflection=max(0.,dot(n,normalize(v+sun)));
        float room=(.62+.38*n.z)*(.42+.45*max(0.,dot(n,normalize(vec3(1.96,2.86,2.72)-W))));
        vec3 light=vec3(.041,.067,.098)*room+vec3(.044,.112,.134)*sky*(.44+opening);
        light+=vec3(.095,.058,.023)/(1.+.95*dot(W-vec3(2.3,.66,1.12),W-vec3(2.3,.66,1.12)));
        light+=vec3(.46,.61,.82)*pulse;
        float beam=lamp(W,n,beams[0],directions[0])*light04;
        light+=vec3(1.,.96,.87)*beam;
        vec3 albedo=tone.rgb;
        if(id==2){
          gl_FragColor=vec4(albedo*vec3(1.1,.66,.25)*(.88+.18*grain),1.);
          return;
        }
        if(id==3){
          vec2 uv=vec2(.5-(W.x-.948)/.858,.5+(W.z-1.667)/.572);
          float ink=texture2D(photograph,uv).r;
          albedo=vec3(.885,.759,.568)*(.021+ink*ink);
          albedo*=1.-.45*dot(uv-.5,uv-.5);
          light+=vec3(.067,.067,.064);
        }
        vec3 c=albedo*light*(.87+.24*grain);
        if(id==5){
          // Light from the window skims dust trapped behind the red glass.
          float d=abs(W.x-2.1-.065*v.x+.032-.34*(W.z-.62));
          float glow=exp(-140.*d)+.53*exp(-860.*abs(d-.011));
          c+=vec3(.012,.028,.033)*(.28+.72*grain)*glow;
          c+=vec3(.012,.001,.001)*(.26+grain);
          c+=vec3(.056,.081,.094)*smoothstep(.995,1.,grain);
        }
        if(id==3 || id==4){
          c+=vec3(.07,.14,.185)*pow(reflection,24.)*(.42+opening);
          c+=vec3(.34,.32,.26)*pow(max(dot(n,v),0.),62.)*beam*(id==4?1.:.19);
        }
        gl_FragColor=vec4(c,1.);
      }`,
  });
}
