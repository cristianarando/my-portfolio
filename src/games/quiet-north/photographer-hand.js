import { pulse, ramp } from "./math.js";
import { hallX, hallY, hallZ } from "./geography.js";

// A fully articulated left hand from the first touch over the player's
// shoulder to the last involuntary movement on the tiles.
export function grasp(T, model) {
  const hand = model.hand.clone(true);
  const fingers = hand.children
    .slice(0, 4)
    .map((base) => [base, base.children[0], base.children[0].children[0]]);
  const thumb = [hand.children[4], hand.children[4].children[0]];
  const free = new T.Vector3(),
    turn = new T.Quaternion(),
    from = new T.Quaternion(),
    angles = new T.Euler();
  hand.scale.set(-1.119, 1.182, 1.123);
  function update(theft, pistol, actor) {
    if (!actor) return false;
    const t = actor.exitTime;
    const on = (a, b, c, d) => pulse(t, a, b, c, d);
    const shoulder = on(3.95, 4.384, 4.652, 5.19);
    const grip = theft?.grip || 0;
    const snap = ramp(t, 6.866, 7.035);
    const fly = on(6.41, 6.932, 7.15, 7.953);
    const chase = on(8.63, 10.27, 10.42, 10.753);
    const fall = ramp(t, 10.432, 10.792);
    const tremble =
      on(10.733, 10.87, 10.92, 11.24) + 0.552 * on(11.57, 11.843, 11.923, 12.7);
    const reach = theft ? theft.reach * (1 - ramp(t, 6.939, 7.061)) : 0;
    const hold =
      0.889 * shoulder + 0.53 * chase + 0.172 * fall + 0.79 * tremble;
    const aim = (actor.grab ??= new T.Vector3());
    aim.set(
      0.381 - 0.096 * shoulder + 0.304 * fly - 0.29 * chase - 0.021 * fall,
      -0.334 - 0.475 * shoulder - 0.212 * fly - 0.687 * chase - 0.815 * fall,
      1.094 +
        0.376 * shoulder +
        0.496 * fly +
        0.185 * chase -
        1.025 * fall +
        0.043 * tremble,
    );
    free.set(
      hallX + actor.x - aim.x * 1.056,
      hallY + actor.y - aim.y * 1.056,
      hallZ + 0.012 + aim.z * 1.056,
    );
    from.setFromEuler(
      angles.set(
        -1.03 + 0.82 * shoulder + 0.69 * fly + 0.63 * chase + 0.916 * fall,
        0.054 + 0.896 * shoulder + 0.184 * fly + 0.22 * chase - 0.109 * fall,
        0.18 + 0.176 * shoulder + 1.498 * fly - 0.28 * chase + 0.354 * fall,
        "ZXY",
      ),
    );
    if (reach > 0) {
      hand.position
        .set(0.089, 0.115, 0.101 + 0.033 * (1 - grip))
        .applyQuaternion(pistol.quaternion)
        .add(pistol.position);
      hand.position.lerp(free, 1 - reach);
      hand.position.z += 0.112 * Math.sin(Math.PI * reach);
      turn.setFromEuler(angles.set(-0.061, 0.034, 1.814, "ZXY"));
      hand.quaternion
        .copy(pistol.quaternion)
        .multiply(turn)
        .slerp(from, 1 - reach);
      aim
        .set(
          hallX + actor.x - hand.position.x,
          hallY + actor.y - hand.position.y,
          hand.position.z - hallZ - 0.012,
        )
        .multiplyScalar(1 / 1.056);
    } else {
      hand.position.copy(free);
      hand.quaternion.copy(from);
    }
    const curl = Math.max(hold, grip * (1 - snap));
    fingers.forEach((chain, i) => {
      const shut = ramp(t, 5.249 - 0.017 * i, 5.453 - 0.017 * i) * (1 - snap);
      const f = shut + 0.315 * hold;
      const loose = 0.13 * (1 - fall) * (1 - curl) * Math.sin(t * 9 + i);
      chain[0].rotation.set(
        -0.171 - 1.462 * f + loose + 0.138 * fall,
        0.058 * (i - 1.4),
        (1 - shut) * (1.5 - i) * (0.169 - 0.046 * shoulder + 0.088 * chase),
      );
      chain[1].rotation.x = -0.198 - 1.084 * f - 0.152 * hold + 0.07 * fall;
      chain[2].rotation.x = -0.208 - 0.791 * f - 0.138 * hold + 0.087 * fall;
    });
    thumb[0].rotation.set(
      -0.622 - 0.504 * curl,
      -0.378,
      0.98 - 0.86 * curl,
      "ZXY",
    );
    thumb[1].rotation.x = -0.231 - 0.716 * curl;
    hand.updateMatrixWorld(true);
    return true;
  }
  return { hand, fingers, thumb, update };
}

// A wound strip of dark linen covers the wrist seam in close-up. Build
// in bind space and drive it with the actual radius/ulna transform.
export function photographerCuff(T, actor, u, bones) {
  const geo = new T.PlaneGeometry(1, 1, 48, 64);
  const wrist = new T.Vector3(...bones[15][1]);
  const axis = new T.Vector3(...bones[14][1]).sub(wrist).normalize();
  const side = new T.Vector3(0, 1, 0).cross(axis).normalize();
  const back = axis.clone().cross(side);
  const p = new T.Vector3();
  const { position, uv } = geo.attributes;
  for (let j = 0; j < position.count; j++) {
    const a = uv.getX(j) * Math.PI * 2,
      v = uv.getY(j);
    const fold = 6 * v + 0.272 * Math.sin(a + 0.76) + 0.048 * Math.sin(3 * a);
    const rim = 1 - Math.min(1, Math.abs(fold - Math.round(fold)) * 12);
    const h = v * 0.182 - 0.008 + 0.004 * Math.cos(2 * a + v);
    const width =
      0.038 + 0.021 * v + 0.003 * rim + 0.0016 * Math.cos(5 * a + v * 9);
    p.copy(wrist)
      .addScaledVector(axis, h)
      .addScaledVector(side, width * Math.cos(a))
      .addScaledVector(back, width * (0.701 + 0.257 * v) * Math.sin(a));
    position.setXYZ(j, p.x, p.y, p.z);
  }
  geo.computeVertexNormals();
  const mat = new T.ShaderMaterial({
    uniforms: u,
    side: T.DoubleSide,
    vertexShader: `
      varying vec3 W, N;
      varying vec2 cloth;
      void main() {
        W=(modelMatrix*vec4(position,1.)).xyz;
        N=mat3(modelMatrix)*normal;
        cloth=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
      }`,
    fragmentShader: `
      varying vec3 W,N;
      varying vec2 cloth;
      uniform sampler2D slate,bark;
      uniform vec3 bo,bd;
      uniform vec4 returnLamp;
      uniform float lit;
      void main(){
        vec3 v=normalize(cameraPosition-W), n=normalize(N);
        if(dot(n,v)<.0)n=-n;
        float a=6.2831853*cloth.x,u=cloth.y;
        float f=6.*u+.272*sin(a+.76)+.048*sin(3.*a);
        vec3 grit=texture2D(slate,cloth*vec2(1.,.86)).rgb;
        float thread=texture2D(bark,cloth*vec2(3.,.37)+.018*grit.rg).r;
        float edge=fract(f+.05*grit.r);
        float seam=1.-smoothstep(.0,.072,min(edge,1.-edge));
        float fiber=.77+.13*sin(248.*f+.4*sin(67.*a))+.09*cos(311.*a+.8*f);
        float strap=smoothstep(.2,.214,u)*(1.-smoothstep(.393,.4,u));
        float stitch=(1.-smoothstep(.003,.012,abs(abs(u-.3)-.069)))*step(.27,fract(46.*cloth.x));
        float rust=smoothstep(.52,.74,thread+.19*grit.b+.12*sin(a*4.+f*.1));
        vec3 clothDye=vec3(.213,.169,.14)*(.197+1.15*grit.r+.66*thread)*fiber*(1.-.62*seam);
        clothDye*=mix(vec3(1.),vec3(.403,.163,.113),rust);
        vec3 leather=vec3(.071,.046,.034)*(.392+.84*thread+.47*grit.g)+vec3(.141,.085,.05)*stitch;
        vec3 L=returnLamp.xyz-W;
        float cone=max(0.,dot(n,normalize(L)));
        float spec=pow(max(.0,dot(n,normalize(v+normalize(L)))),41.);
        float beam=lit*smoothstep(.881,.985,dot(normalize(W-bo),bd));
        vec3 light=vec3(.174,.209,.253)*(.689+.31*n.z)+vec3(.53,.531,.542)*beam*max(0.,dot(n,v));
        light+=returnLamp.w*vec3(1.,.57,.379)*(.12+.88*cone)/(.41+dot(L,L));
        vec3 c=mix(clothDye,leather,strap)*light+vec3(.052,.047,.041)*spec*strap;
        c*=.62+.38*smoothstep(.023,.14,u);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const band = new T.Mesh(geo, mat);
  band.name = "Boreal • linen and leather";
  band.visible = band.matrixAutoUpdate = band.frustumCulled = false;
  actor.add(band);
  return band;
}
