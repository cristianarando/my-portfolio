import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  PlaneGeometry,
  MeshStandardMaterial,
  DoubleSide,
  ShaderMaterial,
} from "three";
import { riftSky } from "./riftSky.js";
import { createNoise3D } from "./noise.js";

function ribbon(bottom, top, uvAt, samples = 192) {
  const positions = [];
  const uvs = [];
  const indices = [];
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
  riftMap,
) {
  const root = new Group();
  root.name = "Strata";
  root.position.copy(face.position);
  root.visible = false;
  monolith.add(root);

  const halfWidth = face.geometry.parameters.width / 2;
  const halfHeight = face.geometry.parameters.height / 2;
  const xAt = (u) => (2 * u - 1) * halfWidth;
  // Both lips must meet along the same chipped edge when the gap closes.
  const chip = createNoise3D(149);
  const edgeSamples = 512;
  const bed = (x, z = 0) =>
    cut.y +
    (x - cut.x) * 0.09 +
    0.013 * Math.sin((x - cut.x) * 12) +
    0.006 * Math.sin((x - cut.x) * 34) +
    0.0038 * chip(x * 23, 2, 1 + z * 25) +
    0.0018 * chip(x * 71, 7, 2 + z * 58) +
    0.0009 * chip(x * 180, 5, 9 + z * 109);
  const uv = ([x, y]) => [x / width + 0.5, y / height + 0.5];
  const inset = Math.min(depth * 0.44, 0.13);

  // Sample the fracture through the depth of the slab. Extruding only the
  // silhouette would stretch each chip into a straight groove at close range.
  function brokenEdge(upper) {
    const geometry = new PlaneGeometry(width, inset, edgeSamples, 16);
    const { position, uv } = geometry.attributes;
    const slope = (upper ? 0.009 : -0.009) / inset;
    for (let i = 0; i < position.count; i++) {
      const x = xAt(uv.getX(i));
      const z = inset * (1 - uv.getY(i));
      const y = bed(x, z) + z * slope;
      position.setXYZ(i, x, y, -z);
      uv.setXY(i, x * 7, (y - z) * 9);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  const rim = new MeshStandardMaterial({
    color: 0x141722,
    roughness: 0.94,
    map: rockDetail ?? null,
    bumpMap: rockDetail ?? null,
    bumpScale: 0.002,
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
      uGalaxy: { value: riftMap ?? null },
      uLook: { value: [0, 0] },
      uRift: { value: 0 },
    },
    vertexShader: `varying vec2 vUv, vStone;
      varying vec3 vRay;
      varying float vAspect;
      void main(){
        vUv=uv;
        vStone=position.xy;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        vRay=vec3(eye.xy, -eye.z);
        vAspect=projectionMatrix[1][1]/projectionMatrix[0][0];
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `varying vec2 vUv, vStone; uniform float uScan, uEcho; uniform sampler2D uRock;
      ${riftSky}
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
        vec3 interior=wall+light*(.45+.55*strata)*taper;
        if(uRift>0.) interior=mix(interior,throughRift(),uRift);
        gl_FragColor=vec4(interior,1.);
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
      edgeSamples,
    );
    const slab = new Mesh(geometry, face.material);
    slab.receiveShadow = slab.castShadow = true;
    const edge = new Mesh(brokenEdge(upper), rim);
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
    update(amount, frequency, scan, echo, blend, rift, look) {
      root.visible = amount > 0.00035;
      face.visible = !root.visible;
      if (!root.visible) {
        opening = 0;
        return;
      }
      const aperture =
        spread[frequency] + rift * (frequency === 0 ? 0.042 : 0.012);
      opening += (amount * aperture - opening) * blend;
      leaves[0].position.set(-opening * 0.12, -opening * 0.72, opening * 0.24);
      leaves[1].position.set(opening * 0.12, opening, opening * 0.42);
      mineral.color
        .setHex(threadColors[frequency])
        .multiplyScalar(0.8 + echo * 1.4);
      mineral.emissive.copy(mineral.color);
      cavity.uniforms.uScan.value = scan;
      cavity.uniforms.uEcho.value = echo;
      cavity.uniforms.uRift.value = rift;
      if (look) cavity.uniforms.uLook.value = look;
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
