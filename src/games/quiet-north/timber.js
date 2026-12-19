// A single indexed pine, including the jagged break, branch collars, a little
// snow retained on the windward bark and curved, double-sided sprays.
// All vertices stay in the hinge's local coordinates throughout the fall.
function hingedPine(T, parent, U) {
  const { sin, cos, PI, max, min } = Math,
    tau = 2 * PI,
    V = (...v) => new T.Vector3(...v);
  let seed = 701288;
  const rnd = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pos = [],
    uv = [],
    tags = [],
    idx = [];
  const vertex = (v, u, w, type, layer = 1) => {
    pos.push(...v.toArray());
    uv.push(u, w);
    tags.push(type, layer);
  };
  const panel = (a, b, c, d) => idx.push(a, b, d, a, d, c);
  const clamp = (v) => max(0, min(1, v));
  const core = (z) =>
    V(
      0.033 * sin(z * 1.49) - 0.042 * sin(z * 1.05) + 0.011 * sin(4.3 * z),
      0.107 * sin(0.7 * z) + 0.018 * sin(2.4 * z) - 0.105 * clamp(z / 3),
      z,
    );
  const radius = (z) =>
    0.225 * (1 - clamp(z / 11.1)) ** 0.84 + 0.037 * Math.exp(-z * 0.65) + 0.019;
  // Taper, scars, trunk flutes and a shallow natural bend. The broken surface
  // can be seen from underneath as the crown rotates away from the stump.
  const count = 28,
    rows = 92;
  for (let j = 0; j <= rows; j++) {
    for (let k = 0; k <= count; k++) {
      const a = (k / count) * tau,
        v = j / rows,
        z = v * 11.06;
      const r =
        radius(z) *
          (1 +
            0.036 * sin(7 * a + z) +
            0.026 * cos(a * 15 + 0.96 * z) +
            0.024 * sin(4.1 * z + 2 * a)) +
        0.0025 * cos(4 * a + z * 17);
      const g = core(z).add(
        V(cos(a) * r, sin(a) * r, j ? 0 : -0.064 - 0.054 * sin(11 * a)),
      );
      const i = pos.length / 3;
      vertex(g, (2 * k) / count, z * 0.67, 0, 0.92 + 0.086 * sin(a * 13 + z));
      if (k && j) panel(i - count - 2, i - count - 1, i - 1, i);
    }
  }
  // Irregular clumps remain on the sheltered side of the bole.
  for (let j = 0; j < 50; j++) {
    const offset = rnd() * 9.9,
      a = PI + (rnd() - 0.5) * 1.52,
      w = 0.23 + 0.64 * rnd(),
      l = 0.12 + rnd() * 0.81;
    for (let k = 0; k <= 8; k++)
      for (let m = 0; m <= 5; m++) {
        const u = k / 8,
          q = m / 5,
          z = offset + l * u,
          t = a + (q - 0.5) * 2 * w + 0.063 * sin(17 * u + j);
        const h = sin(PI * q) * sin(PI * u),
          d = radius(z) * (0.885 + 0.31 * h + 0.036 * cos(11 * t + z));
        const i = pos.length / 3;
        vertex(
          core(z).add(V(cos(t) * d, sin(t) * d, 0)),
          q * w * 0.44,
          u * l,
          2,
          h,
        );
        if (m && k) panel(i - 7, i - 6, i - 1, i);
      }
  }
  function stem(start, end, width, r2, cut) {
    const f = end.clone().sub(start),
      length = f.length(),
      u = f.clone().normalize();
    const right = u
        .clone()
        .cross(V(0, 0, 1))
        .normalize(),
      up = u.clone().cross(right);
    const n = width > 0.035 ? 10 : 6;
    for (let row = 0; row < 3; row++)
      for (let k = 0; k <= n; k++) {
        const a = (tau * k) / n,
          t = [0, 0.33, 1][row],
          r = (width + (r2 - width) * t) * (row ? 1 : 1.29);
        const v = start
          .clone()
          .addScaledVector(right, cos(a) * r)
          .addScaledVector(up, sin(a) * r);
        v.addScaledVector(f, t).addScaledVector(
          u,
          row === 2 && cut ? r2 * 0.343 * cos(a * 4) : 0,
        );
        const i = pos.length / 3;
        vertex(
          v,
          (k / n) * width * 4,
          length * t * 0.82,
          0.1,
          0.85 + 0.11 * sin(a),
        );
        if (row && k) panel(i - n - 2, i - n - 1, i - 1, i);
      }
    if (cut) {
      const base = pos.length / 3;
      for (let k = 0; k <= n; k++) {
        const a = (tau * k) / n;
        vertex(
          end
            .clone()
            .addScaledVector(right, cos(a) * r2)
            .addScaledVector(up, sin(a) * r2)
            .addScaledVector(u, r2 * 0.343 * cos(a * 4)),
          cos(a),
          sin(a),
          3,
        );
        if (k >= 2) idx.push(base, base + k - 1, base + k);
      }
    }
  }
  function frond(a, dir, w, depth, tint) {
    const axis = dir.clone().normalize(),
      across = axis
        .clone()
        .cross(V(0, 0, 1))
        .normalize();
    across.applyAxisAngle(axis, depth);
    for (let j = 0; j <= 5; j++)
      for (let k = -1; k <= 1; k++) {
        const t = j / 5,
          q = a.clone().addScaledVector(dir, t);
        q.addScaledVector(across, k * w * (1 - 0.3 * t)).add(
          V(
            0,
            0,
            -w * (0.62 * t * t + 0.25 * Math.abs(k)) +
              0.02 * sin(t * 8 + depth),
          ),
        );
        const i = pos.length / 3;
        vertex(q, t, k ? 1 : 0, 1, tint);
        if (j && k > -1) panel(i - 4, i - 3, i - 1, i);
      }
  }
  for (let j = 0; j < 93; j++) {
    const z = 0.13 + j * 0.114 + rnd() * 0.073,
      a = j * 2.4 + rnd() * 0.38,
      c = cos(a),
      s = sin(a),
      length = 1.95 * (1 - z / 11.31) ** 0.61;
    const corridor = z > 1.63 && z < 6.53;
    // Keep a real crawl space under the trunk. Snapped branches near eye
    // height point away from the path. No invisible interaction is required.
    const broken =
      z < 1.746 ||
      (corridor && (c > -0.36 || j % 5 === 0)) ||
      rnd() < (corridor ? 0.18 : 0.12);
    const r = radius(z),
      width = 0.029 * (0.95 + r * 2.3) * (0.8 + 0.52 * rnd()) * (1.1 - z / 17);
    const span = broken
      ? r + (0.04 + rnd() * 0.26) * (c > 0 ? 0.16 : 1)
      : length * (0.73 + 0.48 * rnd()) * (corridor ? 0.53 : 1.41);
    const centre = core(z),
      b = V(c, s, -0.41 + rnd() * 0.31);
    const start = centre.clone().addScaledVector(b, r * 0.62);
    const knee = centre
      .clone()
      .addScaledVector(b, broken ? span : r + 0.34 * span);
    stem(start, knee, width, width * 0.58, broken);
    if (broken) continue;
    const tip = centre
      .clone()
      .addScaledVector(b, span)
      .add(V(-0.052, rnd() * 0.14 - 0.07, 0.078));
    stem(knee, tip, width * 0.6, 0.005, false);
    const tint = 0.45 + 0.55 * rnd(),
      spread = 0.5 + rnd() * 0.35;
    frond(
      knee,
      tip.clone().sub(knee).multiplyScalar(1.15),
      span * 0.44,
      0.49 * sin(a + z),
      tint,
    );
    frond(
      start,
      tip.clone().sub(start).multiplyScalar(1.18),
      span * 0.402,
      1.46 + 0.49 * cos(z),
      tint,
    );
    for (let k = 0; k < 6; k++) {
      const side = k % 2 === 0 ? -1 : 1,
        at = knee.clone().lerp(tip, 0.12 * k);
      const q = V(
        c * spread - s * side * 0.61,
        s * spread + c * side * 0.61,
        -0.14 + 0.32 * rnd(),
      )
        .normalize()
        .multiplyScalar((0.71 - 0.056 * k) * span);
      frond(
        at,
        q,
        span * (0.191 + 0.09 * rnd()),
        0.11 + side * (0.07 + 0.61 * rnd()),
        tint * (0.71 + 0.28 * rnd()),
      );
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("flavour", new T.Float32BufferAttribute(tags, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: U,
    vertexShader: `attribute vec2 flavour;varying vec3 N,W;varying vec4 D;
    void main(){W=(modelMatrix*vec4(position,1.)).xyz;N=mat3(modelMatrix)*normal;D=vec4(uv,flavour);
       gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
    fragmentShader: `varying vec3 N,W;varying vec4 D;uniform sampler2D bark,powder,bough;
    uniform vec3 beams[2],directions[2];uniform float light04,squall;
    void main(){
      vec3 v=cameraPosition-W,n=normalize(N);float dist=length(v);v/=max(.001,dist);
      if(dot(n,v)<0.)n=-n;
      vec3 moon=normalize(vec3(-.41,.45,.77)),c;
      vec3 d=W-beams[0];float g=light04*smoothstep(.839,.993,dot(normalize(d),directions[0]))/(1.+.207*dot(d,d));
      if(D.z<.6){
        vec3 bark0=texture2D(bark,D.xy).rgb,detail=texture2D(bark,D.xy*vec2(2.46,2.22)+.14).rgb;
        vec3 up=normalize(dFdy(W)*dFdx(D.x)-dFdx(W)*dFdy(D.x)+vec3(.0000001));
        vec3 tan0=cross(n,up);
        n=normalize(n+(bark0.r-.5)*tan0*1.54+(bark0.g-.5)*up*1.04+(detail.r-.5)*tan0*.54);
        float grain=clamp(bark0.b*.8+detail.b*.24,0.,1.);
        float l=.30+.86*max(0.,dot(n,moon))+.14*n.z;
        c=mix(vec3(.005,.005,.008),vec3(.065,.058,.056),pow(grain,1.64))*l;
        c+=vec3(.014,.026,.037)*smoothstep(.53,.94,bark0.b+.27*detail.b+.34*n.z-.34);
        c+=g*vec3(.86,.72,.55)*(.085+grain*.38)*(.28+.72*max(0.,dot(n,-normalize(d))));
      }else if(D.z<1.5){
        vec4 b=texture2D(bough,D.xy);
        if(b.a<.366-.118*smoothstep(4.,22.,dist))discard;
        float l=(.62+.47*abs(dot(n,moon)))*(.59+.31*D.x);
        c=mix(vec3(.002,.008,.009)+b.rgb*vec3(.015,.041,.061),vec3(.082,.145,.222)*b.b*b.b*1.66,smoothstep(.4,.76,b.b))*l;
        c+=g*vec3(.19,.254,.277)*(.43+b.b);
      }else if(D.z<2.5){
        vec3 m=texture2D(powder,D.xy*1.34).rgb;
        c=vec3(.10,.189,.278)*(.48+.78*m.b)*(.48+.53*max(.0,dot(n,moon)))+g*vec3(.42,.59,.73);
      }else{c=vec3(.102,.055,.028)*(.28+.62*max(.0,dot(n,moon))+g*2.2)*(.87+.13*sin(length(D.xy)*22.));}
      c*=.49+.51*D.w;
      c+=vec3(.012,.023,.042)*pow(1.-clamp(dot(v,n),0.,1.),3.);
      gl_FragColor=vec4(mix(c,vec3(.017,.033,.059),clamp(smoothstep(6.,39.,dist)+squall*.46*(1.-exp(-dist*.045)),0.,1.)),1.);
    }`,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.layers.enable(1);
  parent.add(mesh);
  return mesh;
}

export { hingedPine };
