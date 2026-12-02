import { Vector2, PlaneGeometry, Vector3, BufferAttribute, Mesh } from "three";
import { fractalNoise, ridgedNoise, smoothstep } from "./noise.js";

export function createBasaltHeight(noise) {
  return (x, z) => {
    const broad = fractalNoise(noise, x * 0.06, 0.3, z * 0.06, 4) * 0.9;
    const ridges = ridgedNoise(noise, x * 0.22, 1.7, z * 0.22, 4) * 0.22;
    const detail = fractalNoise(noise, x * 0.9, 4.1, z * 0.9, 3) * 0.05;
    const distance =
      smoothstep(-20, -80, z) *
      fractalNoise(noise, x * 0.02 + 3, 5.5, z * 0.02, 3) *
      1.4;
    return (
      broad +
      ridges +
      detail +
      distance +
      0.25 * Math.exp(-(x * x + z * z) / 18)
    );
  };
}

export function createTerrain({
  width = 60,
  depth = 60,
  segX = 256,
  segZ = 256,
  center = new Vector2(0, 0),
  warp = 1,
  height,
  colorFn,
  material,
}) {
  const geo = new PlaneGeometry(2, 2, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const warpCoord = (v) => Math.sign(v) * Math.pow(Math.abs(v), warp);
  for (let i = 0; i < pos.count; i++) {
    const x = warpCoord(pos.getX(i)) * width * 0.5 + center.x;
    const z = warpCoord(pos.getZ(i)) * depth * 0.5 + center.y;
    pos.setXYZ(i, x, height(x, z), z);
  }
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(
      i,
      (pos.getX(i) - center.x) / width + 0.5,
      (pos.getZ(i) - center.y) / depth + 0.5,
    );
  }
  geo.computeVertexNormals();
  if (colorFn) {
    const nrm = geo.attributes.normal;
    const colors = new Float32Array(pos.count * 3);
    const n = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      n.fromBufferAttribute(nrm, i);
      const col = colorFn({
        x: pos.getX(i),
        y: pos.getY(i),
        z: pos.getZ(i),
        slope: 1 - n.y,
        normal: n,
      });
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute("color", new BufferAttribute(colors, 3));
  }
  geo.computeBoundingSphere();
  const mesh = new Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.heightAt = height;
  return mesh;
}
