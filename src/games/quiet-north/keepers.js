import { Inhabitants } from "./inhabitants.js";

// One deformed mesh per guest, with the live lighting and ballistics of the hotel.
function bellKeepers(ctx, cast) {
  const { T, root, V, uniforms, glow } = ctx;
  const { sin, cos, PI, abs, min, max } = Math;
  const sat = (t) => max(0, min(1, t)),
    fade = (t) => sat(t) ** 2 * (3 - 2 * sat(t));
  const guards = [0, 1, 2].map((i) => Inhabitants.make(ctx, cast, i));
  // Muzzle, brass and wall impacts share a bounded pool. One dynamic draw
  // for sparks and powder regardless of how often the player fires.
  const flash = glow(0, 0, 0, 0xffb24f, 1, 0.83),
    core = glow(0, 0, 0, 0xfff2c6, 0.26, 1);
  const impacts = new T.BufferGeometry(),
    total = 16 * 43;
  const xy = new T.BufferAttribute(new Float32Array(total * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const attrs = new T.BufferAttribute(new Float32Array(total * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  impacts.setAttribute("position", xy);
  impacts.setAttribute("trace", attrs);
  const embers = new T.Points(
    impacts,
    new T.ShaderMaterial({
      vertexShader: `attribute vec3 trace;varying vec3 kind;
    void main(){kind=trace;
      vec4 e=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*e;
      gl_PointSize=clamp(trace.z/max(.013,-e.z),1.,68.);
    }`,
      fragmentShader: `varying vec3 kind;
    void main(){
      vec2 q=gl_PointCoord-.5;float m=length(q);
      vec3 c=kind.x<.2?vec3(.009,.008,.007):kind.x<.52?vec3(.18,.21,.22):vec3(1.54,.56,.136);
      if(kind.x<.0){
        m=length(q*vec2(1.38,.92));
        c=mix(vec3(.13,.002,.004),vec3(.68,.012,.018),1.-smoothstep(.0,.31,m));
      }
      float a=1.-smoothstep(kind.x<.2?.34:.07,.5,m);
      gl_FragColor=vec4(c,a*kind.y);
    }`,
      transparent: true,
      depthWrite: false,
    }),
  );
  embers.frustumCulled = false;
  root.add(embers);
  const cylinders = new T.InstancedMesh(
    new T.CylinderGeometry(0.006, 0.006, 0.025, 7),
    new T.MeshBasicMaterial({ color: 0x996438 }),
    5,
  );
  cylinders.frustumCulled = false;
  root.add(cylinders);
  const temp = new T.Object3D();
  let prevN = 0;
  function impact(w, body, near) {
    const h = w.hall;
    flash.visible = core.visible = !!h.flash && near;
    if (h.flash) {
      flash.position.copy(body.muzzle).sub(root.position);
      core.position.copy(flash.position);
      flash.material.opacity = h.flash * (w.flashes ? 0.12 : 0.96);
      core.material.opacity = flash.material.opacity;
      flash.scale.setScalar(0.45 * h.flash + 0.1);
      core.scale.setScalar(0.16 * h.flash + 0.031);
    }
    let n = 0,
      j = 0,
      moving = false;
    const dot = (a, b, c, f, k, r) => {
      xy.setXYZ(n, a, b, c);
      attrs.setXYZ(n++, f, k, r);
    };
    if (near)
      for (const e of h.events) {
        const t = w.time - e.t,
          tail = 1 - fade(t / 0.54);
        const [x, y, z] = e.to,
          [a, b, c] = e.from;
        if (!e.hit && e.kind !== "air")
          dot(x - 0.02 * e.u, y - 0.02 * e.v, z - 0.02 * e.j, 0.05, 0.78, 21);
        if (t > 1.06) continue;
        moving = true;
        if (tail > 0.005) {
          for (let i = 0; i < 33; i++) {
            const r = (0.8 + 0.31 * cos(i)) * t,
              angle = 6.28 * sin(i * 1.48),
              f = sin(2.33 * i);
            const value = e.hit
              ? e.kind === "shell" && i % 4 === 0
                ? 0.76
                : -0.4
              : i % 2
                ? 0.45
                : 0.96;
            dot(
              x + r * (sin(angle) * 1.7 - e.u),
              y + r * (cos(angle) * 1.7 - e.v),
              z + t * (f * 2.17 + 0.65) - 4.905 * t * t,
              value,
              tail,
              e.hit ? (e.crit ? 18 : 12) + abs(f) * 24 : 6 + abs(f) * 18,
            );
          }
        }
        if (t < 0.84 && j < 5) {
          temp.position.set(
            a + 0.39 * e.u + (0.081 + 1.6 * t) * e.v,
            b + 0.39 * e.v - (0.081 + 1.6 * t) * e.u,
            c + 0.39 * e.j - 0.074 + 1.78 * t - 4.905 * t * t,
          );
          temp.position.z = max(0.038, temp.position.z);
          temp.rotation.set(t * 17, sin(t * 4), t * 4);
          temp.updateMatrix();
          cylinders.setMatrixAt(j++, temp.matrix);
        }
        if (t < 0.77)
          for (let i = 0; i < 6; i++) {
            const d = 0.649 + i * 0.039 + t * 0.34;
            dot(
              a + e.u * d + sin(i + t) * 0.015,
              b + e.v * d,
              c + e.j * d - 0.038 + 0.123 * t + 0.023 * sin(i),
              0.37,
              0.148 * (1 - t / 0.77),
              16 + t * 52,
            );
          }
      }
    cylinders.visible = j > 0;
    cylinders.count = j;
    cylinders.instanceMatrix.needsUpdate = j > 0;
    embers.visible = n > 0;
    impacts.setDrawRange(0, n);
    if (n && (moving || n !== prevN)) {
      xy.clearUpdateRanges();
      xy.addUpdateRange(0, n * 3);
      attrs.clearUpdateRanges();
      attrs.addUpdateRange(0, n * 3);
      xy.needsUpdate = attrs.needsUpdate = true;
    }
    prevN = n;
  }
  return {
    update(w, camera, body, near, showWest = near, showEast = near) {
      let dirty = false;
      for (let i = 0; i < w.hall.guards.length; i++) {
        // A pursuit can cross a portal. Keep the last metre on either
        // side live so a glove can enter the hall before its owner.
        const g = w.hall.guards[i];
        const vis = g.x < -5.45 ? showWest : g.x > 5.45 ? showEast : near;
        if (guards[i].update(g, w, vis)) dirty = true;
      }
      impact(w, body, near);
      return dirty;
    },
    dispose() {
      cylinders.geometry.dispose();
      cylinders.material.dispose();
      cylinders.dispose();
      embers.geometry.dispose();
      embers.material.dispose();
      for (const tx of cast.skins) tx.dispose();
      guards.length = 0;
    },
  };
}
export { bellKeepers };
