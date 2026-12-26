import { railDrop } from "./exit-motion.js";
import { lcg32 } from "./math.js";

// Two sheets of droplets leave the lower rail at different heights. Advance
// them on the film clock, including a short skid where they meet the tiles.
// A single instanced draw, no simulation to catch up after a seek or skip.
export function thresholdBlood(T, root, clock, lamp) {
  const count = 243;
  const geo = new T.SphereGeometry(1, 6, 4);
  const jets = [],
    speeds = [];
  const random = lcg32(39001);
  for (let i = 0; i < count; i++) {
    const low = i >= 106;
    const age = (low ? 0.183 : 0) + 0.117 * random();
    const side = random() > 0.5 ? 1 : -1;
    const x = -0.121 + side * (0.033 + 0.231 * random());
    const z = Math.max(0.061, 3.22 - 4.905 * (10.459 + age - railDrop) ** 2);
    jets.push(x, 20.665 + 0.113 * random(), z, 10.459 + age);
    const r = random();
    speeds.push(
      side * (0.23 + (low ? 2.76 : 2.19) * r),
      0.34 + random() * (low ? 3.05 : 2.19),
      (low ? 0.79 : -0.43) + random() * 1.76,
      0.0027 + random() ** 3 * (low ? 0.017 : 0.011),
    );
  }
  geo.setAttribute(
    "birth",
    new T.InstancedBufferAttribute(new Float32Array(jets), 4),
  );
  geo.setAttribute(
    "speed",
    new T.InstancedBufferAttribute(new Float32Array(speeds), 4),
  );
  const material = new T.ShaderMaterial({
    uniforms: { age: clock, lamp },
    vertexShader: `
      attribute vec4 birth,speed;
      uniform float age;
      varying vec3 N,W;
      varying float pigment,landed;
      void main() {
        float t=age-birth.w;
        if(t<0.) {gl_Position=vec4(-2.,0.,0.,1.);return;}
        float z0=birth.z-.008;
        float floorTime=(speed.z+sqrt(speed.z*speed.z+19.62*z0))/9.81;
        float k=min(t,floorTime), rest=clamp((t-floorTime)*18.,0.,1.);
        vec3 center=birth.xyz+speed.xyz*k;
        center.z-=4.905*k*k;
        center.xy+=.012*speed.xy*rest;
        vec3 velocity=speed.xyz-vec3(.0,.0,9.81*k);
        vec3 forward=normalize(mix(velocity,vec3(velocity.xy,0.),rest));
        vec3 side=normalize(vec3(-forward.y,forward.x,0.));
        mat3 basis=mat3(forward,side,cross(forward,side));
        vec3 radius=speed.w*mix(vec3(2.61,.68,.65),vec3(1.86,1.29,.169),rest);
        vec3 p=center+basis*(position*radius);
        W=(modelMatrix*vec4(p,1.)).xyz;
        N=basis*normalize(normal/radius);
        landed=rest;
        pigment=.415+speed.w*32.;
        gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
      }`,
    fragmentShader: `
      uniform vec4 lamp;
      varying vec3 N,W;
      varying float pigment,landed;
      void main() {
        vec3 v=normalize(cameraPosition-W),n=normalize(N),d=lamp.xyz-W,l=normalize(d);
        float power=lamp.w/(.12+dot(d,d));
        float shine=pow(max(0.,dot(n,normalize(v+l))),33.);
        vec3 c=vec3(.215,.003,.006)*pigment*(.55+.42*max(.0,n.z)+power);
        c+=vec3(.55,.393,.224)*(.23+power)*shine;
        c+=vec3(.134,.097,.097)*pow(1.-max(.0,dot(n,v)),5.);
        gl_FragColor=vec4(mix(c,vec3(.056,.001,.002)*pigment+.17*c,landed),1.);
      }`,
  });
  const mesh = new T.InstancedMesh(geo, material, count);
  mesh.name = "Boreal • North gate spray";
  mesh.frustumCulled = false;
  mesh.visible = false;
  root.add(mesh);
  return mesh;
}
