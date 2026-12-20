import books from "./data/books.json" with { type: "json" };
const bookPlate = new URL("./assets/books.webp", import.meta.url).href;

const NorthLibrary = (() => {
  const catalog = [
    { cloth: "#533136", w: 45, h: 306, author: 0 },
    { cloth: "#283e43", w: 62, h: 354, author: 0 },
    { cloth: "#69302b", w: 73, h: 362, author: 0 },
    { cloth: "#52656b", w: 41, h: 302, author: 0 },
    { cloth: "#3a4135", w: 77, h: 377, author: 1 },
    { cloth: "#673b28", w: 63, h: 377, author: 1 },
    { cloth: "#2a4743", w: 74, h: 345, author: 2 },
    { cloth: "#4b2231", w: 61, h: 361, author: 3 },
    { cloth: "#614929", w: 40, h: 310, author: 4 },
    { cloth: "#374236", w: 48, h: 332, author: 5 },
    { cloth: "#332f31", w: 43, h: 317, author: 6 },
    { cloth: "#493234", w: 54, h: 338, author: 6 },
    { cloth: "#444d56", w: 55, h: 323, author: 7 },
    { cloth: "#1c3c51", w: 64, h: 369, author: 8 },
    { cloth: "#705034", w: 55, h: 350, author: 9 },
    { cloth: "#654130", w: 55, h: 350, author: 9 },
    { cloth: "#37483f", w: 45, h: 314, author: 10 },
    { cloth: "#5b3432", w: 42, h: 314, author: 10 },
  ];
  function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  function rng(seed) {
    return () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  }
  let weave, weaveUrl;
  function linen() {
    if (weave) return weave;
    weave = canvas(224, 224);
    const c = weave.getContext("2d"),
      image = c.createImageData(224, 224),
      rand = rng(42304);
    for (let i = 0; i < image.data.length; i += 4) {
      const v =
        rand() -
        0.5 +
        ((i / 4) % 2 ? 0.11 : -0.11) +
        (Math.floor(i / 896) % 3 === 0 ? 0.21 : -0.09);
      image.data[i] = image.data[i + 1] = image.data[i + 2] = v > 0.0 ? 245 : 6;
      image.data[i + 3] = Math.abs(v) * 87;
    }
    c.putImageData(image, 0, 0);
    return weave;
  }
  function linenUrl() {
    return (weaveUrl ??= linen().toDataURL());
  }
  const bindings = [8, 11, 0, 7];
  // Leave tighter, muted cloth on the archived volumes. Only the four marked
  // copies stand forward, each with a linen ribbon and an individual gilt stamp.
  const order = [1, 2, 3, 4, 5, 6, 9, ...bindings, 10, 12, 13, 14, 15, 16, 17];
  // Casebound editions in millimetres, ordered by catalogue number.
  const widths = [
    34, 39, 47, 23, 53, 43, 49, 48, 31, 25, 24, 42, 34, 38, 32, 33, 21, 20,
  ];
  const heights = [
    217, 224, 229, 198, 236, 236, 227, 231, 207, 210, 201, 229, 209, 234, 216,
    216, 198, 198,
  ];
  const stamp = ["✤", "△", "§", "✧"];
  function spine(c, i, copy, w, h) {
    const b = catalog[i],
      rand = rng(90251 + i * 182);
    function fill(color) {
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
    }
    const metal = c.createLinearGradient(0, 0, w, 0);
    ["#a68856", "#efd99c", "#ffeec8", "#dfc38f", "#ae854f"].forEach((s, i) =>
      metal.addColorStop(i / 4, s),
    );
    fill(b.cloth);
    const shade = c.createLinearGradient(0, 0, w, 0);
    [
      [0, "#000b"],
      [0.045, "#12060048"],
      [0.11, "#efdad119"],
      [0.14, "#140f0c28"],
      [0.19, "#ffedc31f"],
      [0.4, "#fff4c909"],
      [0.77, "#04030a0f"],
      [0.9, "#03040a4a"],
      [0.95, "#e2c68e0d"],
      [1, "#020509d1"],
    ].forEach(([x, t]) => shade.addColorStop(x, t));
    fill(shade);
    const sep = (at, line) => {
      const y = Math.floor(h * at);
      c.fillStyle = "#130d09b5";
      c.fillRect(0.07 * w, y + 2, 0.86 * w, line);
      c.fillStyle = metal;
      c.fillRect(0.07 * w, y, 0.86 * w, line);
    };
    const style = i % 4;
    sep(0.038, 2);
    sep(0.957, 3);
    if (style !== 2) {
      sep(0.048, 1);
      sep(0.945, 1);
    }
    if (style === 1 || style === 0) {
      for (const y of [0.146, 0.82]) {
        const g = c.createLinearGradient(0, h * y - 10, 0, h * y + 10);
        g.addColorStop(0, "#ffffff00");
        g.addColorStop(0.37, "#f2dfb232");
        g.addColorStop(0.65, "#03050950");
        g.addColorStop(1, "#00000000");
        c.fillStyle = g;
        c.fillRect(0, h * y - 10, w, 20);
        sep(y, 2);
      }
    } else {
      sep(0.149, 1);
      sep(0.809, 1);
    }
    c.fillStyle = metal;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "500 " + Math.round(w * 0.22) + "px Georgia,serif";
    const id = bindings.indexOf(i);
    if (id >= 0) {
      c.font = Math.round(w * 0.31) + "px Georgia,serif";
      c.fillText(stamp[id], w * 0.5, h * 0.095);
      c.strokeStyle = metal;
      c.lineWidth = 0.95;
      c.beginPath();
      c.ellipse(w * 0.5, h * 0.093, w * 0.217, h * 0.042, 0, 0, Math.PI * 2);
      c.stroke();
    } else c.fillText(copy.authors[b.author][0], w * 0.5, h * 0.095);
    c.save();
    c.translate(w * 0.5, h * 0.476);
    const title = copy.titles[i];
    c.fillStyle = "#ffe9bd";
    c.shadowColor = "#110a09";
    c.shadowOffsetY = 2;
    c.shadowBlur = 3;
    c.rotate(-Math.PI / 2);
    const size = Math.round(Math.min(w * 0.365, h * 0.064));
    c.font = "500 " + size + 'px Georgia,"Times New Roman",serif';
    const long = c.measureText(title).width > h * 0.7;
    if (!long) c.fillText(title, 0, 0, h * 0.635);
    else {
      const split = title.split(" ");
      let a = "",
        b = "",
        best = Infinity;
      for (let l = 1; l < split.length; l++) {
        const left = split.slice(0, l).join(" "),
          right = split.slice(l).join(" ");
        const q = Math.max(
          c.measureText(left).width,
          c.measureText(right).width,
        );
        if (q < best) {
          a = left;
          b = right;
          best = q;
        }
      }
      c.font = "500 " + Math.floor(size * 0.94) + "px Georgia,serif";
      c.fillText(a, 0, -size * 0.52, h * 0.625);
      c.fillText(b, 0, size * 0.52, h * 0.625);
    }
    c.restore();
    c.font = "600 " + Math.floor(w * 0.13) + 'px "Segoe UI",sans-serif';
    c.fillText(
      copy.authors[b.author].toUpperCase(),
      w * 0.5,
      h * 0.879,
      w * 0.79,
    );
    c.globalAlpha = 0.47;
    fill(c.createPattern(linen(), "repeat"));
    c.globalAlpha = 1;
    for (let n = 0; n < 1200; n++) {
      c.fillStyle = rand() > 0.45 ? "#3121123b" : "#e6d0a01f";
      const x = w * (rand() > 0.5 ? 0.076 * rand() : 1 - 0.068 * rand());
      c.fillRect(x, rand() * h, 0.3 + 2.7 * rand(), rand() * 4.2);
    }
  }
  // The shell is baked as one indexed mesh. Remove only the upper row of old
  // volumes and their gold bands. Preserve the cabinet and the printer shelf.
  function install(T, scene, room, U, torchFalloff, copy) {
    const g = room.geometry,
      points = g.attributes.position.array,
      ix = g.index.array;
    let n = 0;
    function inBooks(i) {
      const j = i * 3;
      return (
        points[j] > 3.602 &&
        points[j] < 3.919 &&
        points[j + 1] > 2.447 &&
        points[j + 1] < 3.516 &&
        points[j + 2] > 1.3173 &&
        points[j + 2] < 1.705
      );
    }
    for (let j = 0; j < ix.length; j += 3) {
      if (inBooks(ix[j]) && inBooks(ix[j + 1]) && inBooks(ix[j + 2])) continue;
      ix[n++] = ix[j];
      ix[n++] = ix[j + 1];
      ix[n++] = ix[j + 2];
    }
    g.index.needsUpdate = true;
    g.setDrawRange(0, n);
    const atlas = canvas(2048, 2048),
      ctx = atlas.getContext("2d");
    const texture = new T.CanvasTexture(atlas);
    texture.anisotropy = 4;
    catalog.forEach((book, i) => {
      ctx.save();
      ctx.translate(12 + 224 * (i % 9), 12 + 1000 * Math.floor(i / 9));
      ctx.scale(214 / (book.w * 3), 970 / (book.h * 3));
      spine(ctx, i, copy, book.w * 3, book.h * 3);
      ctx.restore();
    });
    texture.needsUpdate = true;
    const points3 = [],
      uv = [],
      indices = [];
    function quad(a, b, c, d, u1, v1, u2, v2) {
      const j = points3.length / 3;
      points3.push(...a, ...b, ...c, ...d);
      uv.push(u1, v1, u2, v1, u2, v2, u1, v2);
      indices.push(j, j + 1, j + 2, j, j + 2, j + 3);
    }
    ctx.fillStyle = "#d5c7a6";
    ctx.fillRect(0, 2020, 2048, 28);
    const id = [],
      ribbon = [],
      sections = [];
    let left =
      2.975 + (widths.reduce((a, b) => a + b, 0) * 0.001 + 0.0012 * 17) / 2;
    for (const [rank, i] of order.entries()) {
      const book = catalog[i],
        slot = bindings.indexOf(i),
        first = points3.length / 3;
      const x0 = 12 + 224 * (i % 9),
        y0 = 12 + 1000 * Math.floor(i / 9);
      const width = widths[i] * 0.001;
      const right = left - width;
      const front = (slot !== -1 ? 3.578 : 3.61) + 0.006 * Math.sin(i * 1.73),
        back = front + 0.135 + 0.013 * (i % 3);
      const base = 1.318,
        height = base + 0.001 * heights[i];
      const u = (x0 + 1) / 2048,
        v = 1 - (y0 + 969) / 2048;
      const row = (s, z) => [
        front + 0.007 * (2 * s - 1) ** 2,
        left - s * width,
        z,
      ];
      for (let step = 0; step < 9; step++) {
        const a = step / 9,
          b = (step + 1) / 9;
        quad(
          row(a, base),
          row(b, base),
          row(b, height),
          row(a, height),
          u + (212 * a) / 2048,
          v,
          u + (212 * b) / 2048,
          v + 968 / 2048,
        );
      }
      for (const edge of [left, right]) {
        quad(
          [front + 0.006, edge, base],
          [back, edge, base],
          [back, edge, height],
          [front + 0.006, edge, height],
          u + 0.025,
          v,
          u + 0.03,
          v + 0.026,
        );
      }
      for (let j = 0; j < 3; j++) {
        const s = [0, 0.074, 0.926, 1],
          a = left - s[j] * width,
          b = left - s[j + 1] * width;
        const t = j === 1 ? 0.007 : v + 0.029;
        quad(
          [front + 0.006, a, height],
          [front + 0.006, b, height],
          [back, b, height],
          [back, a, height],
          u + 0.042,
          t,
          u + 0.044,
          t + 0.001,
        );
      }
      while (ribbon.length < points3.length / 3) ribbon.push(0);
      if (slot !== -1) {
        const t = 0.0016 * Math.sin(i),
          y = left - width * 0.23 - t;
        const A = [front - 0.003, y, height + 0.0007],
          B = [front - 0.003, y - 0.006, height + 0.0007],
          C = [front + 0.037, y - 0.006, height + 0.0007],
          D = [front + 0.037, y, height + 0.0007];
        const a = [front - 0.005, y - 0.002, height - 0.013],
          b = [front - 0.005, y - 0.008, height - 0.011];
        quad(A, B, C, D, u, v, u, v);
        quad(A, B, b, a, u, v, u, v);
      }
      while (id.length < points3.length / 3) id.push(slot);
      while (ribbon.length < points3.length / 3) ribbon.push(1);
      if (slot >= 0) sections.push({ first, last: id.length, slot, pull: 0 });
      left = right - 0.0012;
    }
    // Folded steel end supports, including base and rubber feet. The outer
    // volumes lean on the supports instead of filling a metre-wide bay.
    for (const [center, sign] of [
      [3.305, 1],
      [2.645, -1],
    ]) {
      const x0 = 3.613,
        x1 = 3.746,
        top = 1.482,
        bottom = 1.317;
      function plate(x, y, z, dx, dy, dz) {
        for (let axis = 0; axis < 3; axis++)
          for (const end of [-0.5, 0.5]) {
            const corner = (a, b) => {
              const pt = [0, 0, 0];
              pt[axis] = end;
              pt[(axis + 1) % 3] = a;
              pt[(axis + 2) % 3] = b;
              return [x + dx * pt[0], y + dy * pt[1], z + dz * pt[2]];
            };
            quad(
              corner(-0.5, -0.5),
              corner(0.5, -0.5),
              corner(0.5, 0.5),
              corner(-0.5, 0.5),
              0,
              0,
              0,
              0,
            );
          }
      }
      plate(
        (x0 + x1) / 2,
        center,
        (top + bottom) * 0.5,
        x1 - x0,
        0.0025,
        top - bottom,
      );
      plate(
        (x0 + x1) / 2,
        center + sign * 0.032,
        bottom + 0.002,
        x1 - x0,
        0.066,
        0.003,
      );
      plate(x0 + 0.003, center, top, 0.012, 0.006, 0.003);
    }
    while (id.length < points3.length / 3) {
      id.push(-1);
      ribbon.push(2);
    }
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        map: { value: texture },
        pulse: U.pulse,
        opening: U.opening,
        hot: { value: -1 },
        beams: U.beams,
        directions: U.directions,
        light04: U.light04,
      },
      vertexShader: `attribute float bookId,thread;
    varying vec2 st;varying vec3 loc;varying float tag,tab;void main(){
      st=uv;loc=position;tag=bookId;tab=thread;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `uniform sampler2D map;uniform float pulse,opening,hot,light04;
    uniform vec3 beams[2],directions[2];
    ${torchFalloff}
    varying vec2 st;varying vec3 loc;varying float tag,tab;
    void main(){
      vec3 tex=texture2D(map,st).rgb;
      vec3 col=tex*tex;
      vec3 n=normalize(cross(dFdx(loc),dFdy(loc))),v=normalize(cameraPosition-loc);
      float foil=smoothstep(.38,.83,tex.r);
      // Woven fibres and the fine striations on the cut edges fade
      // smoothly with the pixel footprint instead of glittering at range.
      float detail=1.-smoothstep(.00030,.00195,length(fwidth(loc)));
      float warp=.5+.5*sin(3960.*loc.y+.75*sin(2628.*loc.z));
      float weft=.5+.5*sin(2808.*loc.z+.71*cos(4091.*loc.y));
      col*=1.+detail*(warp*weft-.25)*.24;
      if(st.y<.012&&tab<.5){
        col=vec3(.534,.462,.315)*(1.+detail*.16*sin(13817.*loc.y));
        foil=0.;
      }
      if(tab>.5)col=vec3(.84,.37,.064)*(.84+.18*sin(1761.*loc.y));
      if(tab>1.5){col=vec3(.091,.085,.078)*(.74+.26*dFdx(loc.x)+abs(n.z)*.4);foil=.23;}
      float marked=step(-.5,tag);
      float selected=marked*(1.-step(.5,abs(hot-tag)));
      float glint=pow(max(0.,dot(n,normalize(v+vec3(-1.,.56,.18)))),16.);
      col*=mix(.50,1.24,marked);
      col+=marked*vec3(.42,.32,.17)*glint*foil*.6;
      col+=selected*(vec3(.048,.036,.018)+foil*vec3(.27,.24,.18));
      col*=.65+.35*smoothstep(0.,.09,abs(n.x));
      float falloff=.42+.58*smoothstep(1.318,1.392,loc.z);
      vec3 light=vec3(.43,.485,.518)+vec3(.039,.19,.177)*opening+vec3(.37,.4,.39)*pulse;
      light*=.83+.17*smoothstep(2.507,3.261,loc.y);
      vec3 paper=col*light*falloff;
      if(light04>0.){
         vec3 l=beams[0]-loc;
         if(dot(n,v)<0.)n=-n;
         float incident=lamp(loc,n,beams[0],directions[0])*light04;
         // The inlaid type picks up a narrow highlight. Cloth stays diffuse.
         float polish=foil*pow(max(0.,dot(n,normalize(v+normalize(l)))),24.);
         vec3 albedo=clamp(sqrt(max(col,vec3(0.)))*.81,vec3(.041),vec3(.64));
         paper+=vec3(1.04,.996,.906)*incident*(albedo+.127*polish)*(.81+.19*falloff);
      }
      gl_FragColor=vec4(paper,1.);
    }`,
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points3, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute("bookId", new T.Float32BufferAttribute(id, 1));
    geo.setAttribute("thread", new T.Float32BufferAttribute(ribbon, 1));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    geo.boundingSphere.radius += 0.022;
    const mesh = new T.Mesh(geo, material);
    mesh.layers.enable(1);
    scene.add(mesh);
    const ray = new T.Raycaster(),
      ndc = new T.Vector2(),
      hits = [];
    ray.far = 1.9;
    let eye;
    mesh.onBeforeRender = (renderer, scene, camera) => {
      if (camera.layers.mask & 1) eye = camera;
    };
    const target = document.createElement("div");
    target.setAttribute("aria-hidden", "true");
    target.style.cssText =
      "position:absolute;left:50%;top:50%;width:4px;height:4px;transform:translate(-50%,-50%);border-radius:50%;background:#f1efdc;box-shadow:0 0 1px 1px #111b,0 0 7px #000;transition:opacity 90ms;opacity:0;pointer-events:none";
    document.getElementById("hud")?.append(target);
    const canvas3d = document.getElementById("world");
    let pointer,
      track = null;
    const cleanupShelf = () => {
      if (canvas3d && track) {
        canvas3d.removeEventListener("pointermove", track);
        track = null;
      }
      target.remove();
    };
    if (canvas3d) {
      track = (e) => {
        pointer = { clientX: e.clientX, clientY: e.clientY };
      };
      canvas3d.addEventListener("pointermove", track);
      geo.addEventListener("dispose", cleanupShelf);
    }
    let disposed = false;
    mesh.releaseAtlas = (renderer) => {
      if (disposed) return;
      if (renderer) renderer.initTexture(texture);
      atlas.width = atlas.height = 0;
    };
    mesh.dispose = () => {
      if (disposed) return;
      disposed = true;
      shelf = null;
      cleanupShelf();
      atlas.width = atlas.height = 0;
      geo.dispose();
      material.dispose();
      texture.dispose();
    };
    const position = geo.getAttribute("position");
    shelf = {
      target,
      canvas: canvas3d,
      get pointer() {
        return pointer;
      },
      update(slot, clock, reduce) {
        // Recess loose books and let the selected ribbon come a finger-width
        // forward. Move the actual triangles, including their picking surface.
        const delta = Math.min(
          0.064,
          Math.max(0, clock - (this.last ?? clock)),
        );
        this.last = clock;
        material.uniforms.hot.value = slot;
        for (const s of sections) {
          const goal = s.slot === slot && !reduce ? 0.009 : 0;
          if (goal === s.pull) continue;
          s.pull += (goal - s.pull) * (1 - Math.exp(-15 * delta));
          if (Math.abs(s.pull - goal) < 0.00015) s.pull = goal;
          for (let j = s.first; j < s.last; j++)
            position.setX(j, points3[3 * j] - s.pull);
          position.needsUpdate = true;
        }
      },
      cast(x, y) {
        if (!eye || !mesh.visible) return -1;
        ray.setFromCamera(ndc.set(x, y), eye);
        if (ray.ray.direction.x < 0.2) return -1;
        hits.length = 0;
        ray.intersectObject(mesh, false, hits);
        return hits.length ? id[hits[0].face.a] : -1;
      },
    };
    return mesh;
  }
  let shelf;
  function near(w) {
    if (
      !shelf ||
      !w ||
      w.reach ||
      w.fall ||
      w.ending ||
      w.gesture ||
      w.intro < 8.6
    )
      return false;
    const p = w.player;
    return (
      !p.seated &&
      p.x > 1.84 &&
      p.x < 3.54 &&
      p.y > 2.06 &&
      p.y < 4.2 &&
      Math.sin(p.yaw) > 0.15
    );
  }
  function hit(w, e, canvas) {
    if (!near(w)) return -1;
    if (!e || document.pointerLockElement === canvas) return shelf.cast(0, 0);
    const box = canvas.getBoundingClientRect();
    return shelf.cast(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      1 - ((e.clientY - box.top) / box.height) * 2,
    );
  }
  function hover(w, locked) {
    if (!shelf) return;
    const close = near(w),
      slot = close ? hit(w, locked ? null : shelf.pointer, shelf.canvas) : -1;
    shelf.update(slot, w.time, w.reduced);
    const opacity = locked && close ? (slot === -1 ? ".43" : "1") : "0";
    const cursor = close && !locked ? (slot < 0 ? "default" : "pointer") : "";
    if (shelf.canvas && shelf.canvas.style.cursor !== cursor)
      shelf.canvas.style.cursor = cursor;
    if (shelf.target.style.opacity !== opacity)
      shelf.target.style.opacity = opacity;
  }
  function click(w, e, canvas) {
    const slot = hit(w, e, canvas);
    if (slot < 0) return false;
    w.reading04 = slot;
    w.panel("book");
    return true;
  }
  const paper = `
#folio04{margin:auto;box-sizing:border-box;color:#eee4cf;width:min(94vw,118vh,1200px);background:none;border:none;padding:10px 14px 16px;overflow:auto;cursor:default;max-width:98vw;max-height:98vh;text-align:left;font:15px/1.35 Georgia,serif;color-scheme:dark}
#folio04::backdrop{background:rgba(4,10,14,.83);backdrop-filter:blur(6px)}
#folio04 *{box-sizing:border-box}
#folio04 nav{display:flex;align-items:center;justify-content:end;padding-bottom:10px}
#folio04 button{display:inline-flex;gap:.72em;align-items:center;background:none;border:0;border-bottom:1px solid #81745e77;color:#cec6b7;padding:.6em .37em;font:inherit;font-size:clamp(13px,1.74vh,21px);height:auto;border-radius:0;cursor:pointer}
#folio04 button[aria-pressed=true],#folio04 button:hover{color:#fff3d9;border-color:#ffd29a;background:transparent}
#folio04 button:focus-visible{outline:2px solid #ffd29a;outline-offset:2px}
#folio04 small{font:12px/1.4 ui-monospace,monospace;letter-spacing:.08em;color:#b6a27d}
#folio04 .spread{display:grid;grid-template-columns:1fr 1fr;background:#ede1c2;color:#2e241b;position:relative;border-radius:1.5% 1% .5% 1%;box-shadow:0 2px #94866d,0 4px #cab894,0 5px #685036,0 7px #ab9a74,0 0 0 7px #351d19,0 3px 0 8px #23130f,0 7px 17px #000a}
#folio04 .spread::after{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,#462b121f,transparent 4%,transparent 40%,#533c1f17 45%,#24130073 49.8%,#2715008f 50%,#5c442b14 54%,transparent 59%,transparent 97%,#7b63442b),radial-gradient(ellipse,#fff2bc09 42%,#9e713f24 96%)}
#folio04 .engraving{margin:7% 9% 7% 7%;position:relative;overflow:hidden;aspect-ratio:3/4;align-self:center;mix-blend-mode:multiply}
#folio04 .engraving div{position:absolute;inset:-.65%;background-size:200% 200%}
#folio04 article{display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:12% 12% 9% 15%;text-align:center;user-select:text;cursor:text;letter-spacing:normal}
#folio04 h2{font:italic clamp(19px,min(3.1vw,4.2vh),46px)/1.1 Georgia,serif;margin:0}
#folio04 h2::after,#folio04 cite::before{content:'';width:2.7em;border-bottom:.7px solid #775534a3;display:block;margin:.85em auto}
#folio04 blockquote{font:clamp(17px,min(2.25vw,2.92vh),32px)/1.42 Georgia,serif;margin:0;text-wrap:balance}
#folio04 cite{font:small-caps clamp(15px,min(1.95vw,2.4vh),24px)/1.1 Georgia,serif;letter-spacing:.06em}
#folio04 .folio{position:absolute;right:3.2%;bottom:3%;font:italic clamp(14px,1.8vh,20px) Georgia,serif;opacity:.7}
@media(prefers-reduced-motion:no-preference){#folio04 .spread{animation:tqnOpen .39s cubic-bezier(.18,.8,.31,1)}@keyframes tqnOpen{from{transform:perspective(1000px) translateY(11%) rotateX(8deg) rotateZ(-2deg) scale(.84);opacity:0}}}
`;
  function open(w, lang, onClose) {
    const loc = w.copy.library.labels;
    const modal = document.createElement("dialog");
    modal.id = "folio04";
    modal.lang = lang;
    const index = w.reading04;
    const title = catalog[bindings[index]];
    modal.setAttribute("aria-label", w.copy.library.titles[bindings[index]]);
    modal.innerHTML = `<style>${paper}</style><nav><button type="button"><small>Esc</small>${loc[0]}</button></nav><div class="spread"></div>`;
    const button = modal.querySelector("button");
    if (w.reduced) modal.querySelector(".spread").style.animation = "none";
    {
      const b = books[index],
        page = modal.querySelector(".spread");
      page.innerHTML = `<div class="engraving" role="img" aria-label="${loc[index + 1]}"><div></div></div><article lang="${b.lang}"><h2>${b.title}</h2><blockquote>${b.quote}</blockquote><cite title="${b.edition}">${b.author}</cite><span class="folio">${["I", "II", "III", "IV"][index]}</span></article>`;
      const art = page.querySelector(".engraving div");
      art.style.backgroundImage = 'url("' + bookPlate + '")';
      art.style.backgroundPosition =
        (b.rectPxTopLeft[0] ? "100%" : "0%") +
        " " +
        (b.rectPxTopLeft[1] ? "100%" : "0%");
      page.style.backgroundImage =
        'linear-gradient(#f1e7ccc9,#ebdfc4cd),url("' + linenUrl() + '")';
      page.style.boxShadow =
        "0 2px #94866d,0 4px #cab894,0 5px #685036,0 7px #ab9a74,0 0 0 7px " +
        title.cloth +
        ",0 3px 0 8px #23130f,0 7px 17px #000a";
    }
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      window.removeEventListener("keydown", key, true);
      if (modal.open) modal.close();
      modal.remove();
      onClose?.();
    }
    function key(e) {
      e.stopImmediatePropagation();
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["Escape", "KeyE"].includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) close();
        return;
      }
    }
    button.onclick = close;
    modal.addEventListener("click", (e) => {
      if (e.target === modal) close();
    });
    modal.oncancel = (e) => {
      e.preventDefault();
      close();
    };
    document.body.append(modal);
    modal.showModal();
    button.focus();
    window.addEventListener("keydown", key, true);
    return close;
  }
  return { install, hover, click, open };
})();

export { NorthLibrary };
