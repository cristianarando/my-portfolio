import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  DoubleSide,
  ShaderMaterial,
} from "three";

function ribbon(bottom, top, uvAt) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const samples = 192;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    for (const [edge, point] of [bottom(u), top(u)].entries()) {
      positions.push(...point);
      uvs.push(...(uvAt ? uvAt(point) : [u, edge]));
    }
    if (i < samples) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createCutFaces(
  monolith,
  face,
  width,
  height,
  depth,
  cut,
  rockDetail,
) {
  const root = new Group();
  root.name = "Strata";
  root.position.copy(face.position);
  root.visible = false;
  monolith.add(root);

  const halfWidth = face.geometry.parameters.width / 2;
  const halfHeight = face.geometry.parameters.height / 2;
  const xAt = (u) => (2 * u - 1) * halfWidth;
  const bed = (x) =>
    cut.y +
    (x - cut.x) * 0.09 +
    0.013 * Math.sin((x - cut.x) * 12) +
    0.006 * Math.sin((x - cut.x) * 34) +
    0.0018 * Math.sin((x - cut.x) * 91) +
    0.0006 * Math.sin((x - cut.x) * 157);
  const uv = ([x, y]) => [x / width + 0.5, y / height + 0.5];
  const inset = Math.min(depth * 0.44, 0.13);

  const rim = new MeshStandardMaterial({
    color: 0x363944,
    roughness: 0.94,
    map: rockDetail ?? null,
    bumpMap: rockDetail ?? null,
    bumpScale: 0.0009,
    side: DoubleSide,
  });
  const mineral = rim.clone();
  mineral.roughness = 0.7;
  mineral.emissiveIntensity = 0.12;
  if (rockDetail) {
    // The packed texture stores mineral tone in green and height in red.
    rim.onBeforeCompile = mineral.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        "diffuseColor.rgb *= 0.34 + 1.32 * texture2D(map, vMapUv).g;",
      );
    };
  }
  const cavity = new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      uScan: { value: -2 },
      uEcho: { value: 0 },
      uRock: { value: rockDetail ?? null },
    },
    vertexShader: `varying vec2 vUv, vStone;
      void main(){vUv=uv;vStone=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv, vStone; uniform float uScan, uEcho; uniform sampler2D uRock;
      void main() {
        vec2 coarse = texture2D(uRock, vStone * 19.).rg;
        float grains = texture2D(uRock, mat2(.8,.6,-.6,.8)*vStone*91.).g;
        float bedding = vStone.y*410. + vStone.x*35. + 3.*sin(vStone.x*16.) + coarse.r*2.;
        float strata=.5+.5*sin(bedding);
        float ridge = smoothstep(.68,.96,strata) * (.35+.65*grains);
        vec3 wall = mix(vec3(.009,.012,.019),vec3(.076,.071,.065),
                        coarse.g*.38 + strata*.29 + grains*.15 + ridge*.18);
        float taper=smoothstep(0.,.1,vUv.y)*(1.-smoothstep(.9,1.,vUv.y));
        float scan=exp(-pow(abs(vUv.x-uScan)*7.8,2.));
        vec3 light=scan*vec3(.38,.88,1.35)+uEcho*vec3(1.15,.82,.48);
        gl_FragColor=vec4(wall+light*(.45+.55*strata)*taper,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

  root.add(
    new Mesh(
      ribbon(
        (u) => [xAt(u), bed(xAt(u)) - 0.19, -inset],
        (u) => [xAt(u), bed(xAt(u)) + 0.19, -inset],
      ),
      cavity,
    ),
  );

  const leaves = [false, true].map((upper) => {
    const leaf = new Group();
    const geometry = ribbon(
      (u) => [xAt(u), upper ? bed(xAt(u)) : -halfHeight, 0],
      (u) => [xAt(u), upper ? halfHeight : bed(xAt(u)), 0],
      uv,
    );
    const slab = new Mesh(geometry, face.material);
    slab.receiveShadow = slab.castShadow = true;
    const edge = new Mesh(
      ribbon(
        (u) => [xAt(u), bed(xAt(u)), 0],
        (u) => [xAt(u), bed(xAt(u)) + (upper ? 0.009 : -0.009), -inset],
        ([x, y, z]) => [x * 24, (y + z) * 24],
      ),
      rim,
    );
    const thread = (u, side) => {
      const y = cut.y + (upper ? u : -u) * height * 0.24;
      const dy = y - cut.y;
      const x =
        cut.x +
        dy * 0.41 +
        0.018 * Math.sin(dy * 24) +
        0.0012 * Math.sin(dy * 135);
      const thickness = (1 - u) * (0.0011 + 0.0005 * Math.sin(dy * 97));
      return [x + side * thickness, y, 0.00065];
    };
    leaf.add(
      slab,
      edge,
      new Mesh(
        ribbon(
          (u) => thread(u, -1),
          (u) => thread(u, 1),
          ([x, y]) => [x * 50, y * 50],
        ),
        mineral,
      ),
    );
    root.add(leaf);
    return leaf;
  });

  let opening = 0;
  const spread = [0.027, 0.082, 0.105];
  const threadColors = [0xd4b690, 0x80d4f8, 0xf0bf8a];

  return {
    update(amount, frequency, scan, echo, blend) {
      root.visible = amount > 0.00035;
      face.visible = !root.visible;
      if (!root.visible) {
        opening = 0;
        return;
      }
      opening += (amount * spread[frequency] - opening) * blend;
      leaves[0].position.set(-opening * 0.12, -opening * 0.72, opening * 0.24);
      leaves[1].position.set(opening * 0.12, opening, opening * 0.42);
      mineral.color
        .setHex(threadColors[frequency])
        .multiplyScalar(0.8 + echo * 1.4);
      mineral.emissive.copy(mineral.color);
      cavity.uniforms.uScan.value = scan;
      cavity.uniforms.uEcho.value = echo;
    },
    dispose() {
      root.removeFromParent();
      root.traverse((object) => object.geometry?.dispose());
      rim.dispose();
      mineral.dispose();
      cavity.dispose();
      face.visible = true;
    },
  };
}
