import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { releaseObjects } from "./session.js";
import { assetUrl } from "./assetUrl.js";
import {
  normalizeRockGeometry,
  RockField,
  createRockGeometry,
} from "./rocks.js";
import { seededRandom } from "./noise.js";
import {
  MeshStandardMaterial,
  Matrix4,
  Quaternion,
  Euler,
  Vector3,
  InstancedMesh,
} from "three";

const ROCK_MODEL_NAMES = [
  "moon_rock_01",
  "rock_09",
  "namaqualand_boulder_02",
  "boulder_01",
];

export async function fetchRockModels(signal, own, light = false) {
  const loader = new GLTFLoader();
  return Promise.all(
    ROCK_MODEL_NAMES.map(async (name) => {
      signal?.throwIfAborted();
      // GPUs with limited texture size reuse the lower-detail lunar rock for granite outcrops.
      if (light && name === "namaqualand_boulder_02") return null;
      const suffix = name === "moon_rock_01" ? "" : "_lite";
      const url = assetUrl(`/monolith/ph/${name}/${name}${suffix}.gltf`);
      const gltf = await loader.loadAsync(url);
      if (signal?.aborted) {
        releaseObjects(gltf.scene);
        signal.throwIfAborted();
      }
      own?.(() => releaseObjects(gltf.scene));
      const meshes = [];
      gltf.scene.traverse((obj) => {
        if (obj.isMesh) meshes.push(obj);
      });
      meshes.sort((a, b) => b.geometry.index.count - a.geometry.index.count);
      return meshes;
    }),
  );
}

export async function populateRocks({
  signal,
  models,
  own,
  applyContactShade,
  groundHeight,
  applyGlowFog,
  cameraOrigin,
  scene,
}) {
  const [moonRock, darkRock, granite, boulder] =
    models ?? (await fetchRockModels(signal, own));
  signal.throwIfAborted();

  const rockMaterial = (mat, scale = 0.5) => {
    const cloned = mat.clone();
    cloned.color.multiplyScalar(scale * 0.75);
    cloned.envMapIntensity = 0.35;
    applyContactShade(cloned, 1.08);
    return cloned;
  };
  const moonMaterial = rockMaterial(moonRock[0].material, 0.45);
  const rockGeometry = (list, idx) =>
    normalizeRockGeometry(list[Math.min(idx, list.length - 1)].geometry);
  const outcrop = granite ?? moonRock;
  const outcropMaterial = granite
    ? rockMaterial(granite[0].material, 0.45)
    : moonMaterial;
  const darkShape = {
    geometry: rockGeometry(darkRock, 0),
    material: rockMaterial(darkRock[0].material, 0.4),
  };
  const inCameraPath = (x, z) => Math.abs(x) < 1.6 && z > 0.6 && z < 12;

  const rocks = new RockField({
    count: 110,
    material: moonMaterial,
    heightFn: groundHeight,
    seed: 3,
    liftRange: [0.35, 1.9],
    shapes: [
      { geometry: rockGeometry(moonRock, 2) },
      darkShape,
      { geometry: createRockGeometry(41, 3) },
      { geometry: createRockGeometry(52, 3) },
    ],
    placement: (rand) => {
      const r = 2 + Math.pow(rand(), 1.5) * 24;
      const theta = rand() * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      return inCameraPath(x, z)
        ? null
        : { x, z, scale: 0.08 + Math.pow(rand(), 3.2) * 0.85 };
    },
  });

  const boulderPositions = [
    [-6.4, 7.6, 1.5],
    [6.9, 6.9, 1.25],
    [-9.2, 2.6, 1.15],
    [8.8, 1.8, 0.95],
    [-4.2, -6.2, 1.3],
    [5.2, -7.4, 1.05],
    [-2.6, 4.2, 0.45],
    [3.1, 3.4, 0.38],
  ];
  let boulderIndex = 0;
  const boulders = new RockField({
    count: boulderPositions.length,
    material: moonMaterial,
    heightFn: groundHeight,
    seed: 11,
    liftRange: [0.5, 1.2],
    shapes: [
      {
        geometry: rockGeometry(outcrop, granite ? 0 : 1),
        material: outcropMaterial,
      },
      {
        geometry: rockGeometry(boulder, 0),
        material: rockMaterial(boulder[0].material, 0.45),
      },
    ],
    placement: () => {
      const entry = boulderPositions[boulderIndex++ % boulderPositions.length];
      return { x: entry[0], z: entry[1], scale: entry[2] };
    },
  });

  const pebbles = new RockField({
    count: 240,
    variants: 4,
    material: moonMaterial,
    heightFn: groundHeight,
    seed: 21,
    detail: 1,
    castShadow: false,
    liftRange: [0.15, 1.6],
    placement: (rand) => {
      const r = 1 + Math.pow(rand(), 1.3) * 15;
      const theta = rand() * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      return inCameraPath(x, z) && rand() < 0.7
        ? null
        : { x, z, scale: 0.02 + Math.pow(rand(), 2) * 0.06 };
    },
  });

  const foregroundPositions = [
    [-2.3, 4.3, 0.3],
    [2.05, 5.1, 0.24],
    [-0.85, 6.5, 0.16],
    [0.42, 4.1, 0.19],
    [2.9, 3, 0.34],
    [-3.3, 2.7, 0.27],
    [0.28, 8.1, 0.1],
    [-1.55, 8.7, 0.09],
    [1.25, 9.3, 0.08],
    [-0.35, 3.1, 0.12],
    [1.1, 6.9, 0.13],
    [-1.2, 5.4, 0.07],
  ];
  let foregroundIndex = 0;
  const foregroundRocks = new RockField({
    count: foregroundPositions.length,
    material: moonMaterial,
    heightFn: groundHeight,
    seed: 31,
    liftRange: [1, 2.5],
    shapes: [
      { geometry: rockGeometry(moonRock, 0) },
      darkShape,
      {
        geometry: rockGeometry(outcrop, granite ? 1 : 2),
        material: outcropMaterial,
      },
    ],
    placement: () => {
      const entry =
        foregroundPositions[foregroundIndex++ % foregroundPositions.length];
      return { x: entry[0], z: entry[1], scale: entry[2] };
    },
  });

  {
    const rand = seededRandom(57);
    const farGeos = [
      createRockGeometry(91, 1),
      createRockGeometry(77, 1),
      createRockGeometry(63, 2),
    ];
    const farMat = new MeshStandardMaterial({
      color: 0x181b24,
      roughness: 0.95,
      envMapIntensity: 0.3,
    });
    applyGlowFog(farMat);
    const mtx = new Matrix4();
    const quat = new Quaternion();
    const euler = new Euler();
    const scl = new Vector3();
    const pos = new Vector3();
    farGeos.forEach((geo, idx) => {
      const count = idx === 2 ? 120 : 200;
      const im = new InstancedMesh(geo, farMat, count);
      for (let i = 0; i < count; i++) {
        const angle = (rand() - 0.5) * 1.6;
        const dist = 13 + Math.pow(rand(), 0.8) * 58;
        pos.set(
          cameraOrigin.x + Math.sin(angle) * dist,
          0,
          cameraOrigin.z - Math.cos(angle) * dist,
        );
        const s = 0.04 + Math.pow(rand(), 3) * 0.3;
        pos.y = groundHeight(pos.x, pos.z) - s * 0.35;
        quat.setFromEuler(
          euler.set(
            rand() * 0.6 - 0.3,
            rand() * Math.PI * 2,
            rand() * 0.6 - 0.3,
          ),
        );
        im.setMatrixAt(
          i,
          mtx.compose(pos, quat, scl.set(s, s * (0.6 + rand() * 0.5), s)),
        );
      }
      im.receiveShadow = true;
      scene.add(im);
    });
  }

  const rockFields = [rocks, boulders, pebbles, foregroundRocks];
  rockFields.forEach((f) => scene.add(f));
  const rockCount = rockFields.reduce((sum, f) => sum + f.rocks.length, 0);
  return {
    rocks,
    boulders,
    pebbles,
    rockFields,
    rockCount,
  };
}
