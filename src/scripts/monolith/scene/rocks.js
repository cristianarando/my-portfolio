import {
  createNoise3D,
  seededRandom,
  fractalNoise,
  smoothstep,
} from "./noise.js";
import {
  IcosahedronGeometry,
  Vector3,
  BufferAttribute,
  Group,
  Quaternion,
  Euler,
  InstancedMesh,
  DynamicDrawUsage,
  Matrix4,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

function createRockGeometry(seed, detail = 3) {
  const noise = createNoise3D(seed);
  const rand = seededRandom(seed * 7 + 1);
  let geo = new IcosahedronGeometry(1, detail);
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");
  geo = mergeVertices(geo);
  const pos = geo.attributes.position;
  const stretch = new Vector3(
    0.8 + rand() * 0.5,
    0.45 + rand() * 0.35,
    0.7 + rand() * 0.5,
  );
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const scale =
      1 +
      fractalNoise(noise, v.x * 1.2, v.y * 1.2, v.z * 1.2, 3) * 0.45 +
      Math.abs(noise(v.x * 3.1, v.y * 3.1, v.z * 3.1)) * -0.12 +
      noise(v.x * 9, v.y * 9, v.z * 9) * 0.03;
    v.multiplyScalar(scale).multiply(stretch);
    if (v.y < -0.15) v.y = -0.15 + (v.y + 0.15) * 0.35;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo = geo.toNonIndexed();
  geo.computeVertexNormals();
  const r = geo.attributes.position;
  const uvs = new Float32Array(r.count * 2);
  for (let i = 0; i < r.count; i++) {
    uvs[i * 2] = r.getX(i) * 0.7 + r.getZ(i) * 0.4;
    uvs[i * 2 + 1] = r.getY(i) * 0.7 + r.getZ(i) * 0.3;
  }
  geo.setAttribute("uv", new BufferAttribute(uvs, 2));
  return geo;
}

function normalizeRockGeometry(geometry) {
  const geo = geometry.clone();
  geo.computeBoundingBox();
  const box = geo.boundingBox;
  const center = box.getCenter(new Vector3());
  geo.translate(-center.x, -box.min.y, -center.z);
  const extent = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
  geo.scale(1 / extent, 1 / extent, 1 / extent);
  geo.translate(0, -0.12, 0);
  geo.computeBoundingSphere();
  return geo;
}

class RockField extends Group {
  constructor({
    count = 140,
    variants = 6,
    material,
    heightFn,
    placement,
    liftRange = [0.6, 3],
    seed = 3,
    detail = 3,
    castShadow = true,
    origin = new Vector3(),
    shapes = null,
  }) {
    super();
    this.rand = seededRandom(seed);
    this.heightFn = heightFn;
    this.origin = origin;
    this.gravity = 9.8 * 0.55;
    this.rocks = [];
    const geos = shapes
      ? shapes.map((s) => s.geometry)
      : Array.from({ length: variants }, (_, idx) =>
          createRockGeometry(seed * 31 + idx * 13, detail),
        );
    const mats = shapes
      ? shapes.map((s) => s.material || material)
      : geos.map(() => material);
    variants = geos.length;
    const buckets = Array.from({ length: variants }, () => []);
    let attempts = 0;
    for (; this.rocks.length < count && attempts++ < count * 20; ) {
      const p = placement(this.rand);
      if (!p) continue;
      const variant = (this.rand() * variants) | 0;
      const dist = Math.hypot(p.x - origin.x, p.z - origin.z);
      const rock = {
        variant,
        index: buckets[variant].length,
        home: new Vector3(p.x, heightFn(p.x, p.z) - p.scale * 0.12, p.z),
        scale: new Vector3(
          p.scale,
          p.scale * (0.8 + this.rand() * 0.4),
          p.scale,
        ),
        homeQuat: new Quaternion().setFromEuler(
          new Euler(
            this.rand() * 0.4 - 0.2,
            this.rand() * Math.PI * 2,
            this.rand() * 0.4 - 0.2,
          ),
        ),
        dist,
        lift:
          ((liftRange[0] + this.rand() * (liftRange[1] - liftRange[0])) /
            (0.6 + p.scale * 0.8)) *
          smoothstep(26, 5, dist),
        axis: new Vector3(
          this.rand() - 0.5,
          this.rand() - 0.5,
          this.rand() - 0.5,
        ).normalize(),
        spin: (0.15 + this.rand() * 0.5) / (0.5 + p.scale),
        phase: this.rand() * Math.PI * 2,
        y: 0,
        vy: 0,
        angle: 0,
        off: new Vector3(),
        vel: new Vector3(),
        delay: 0,
        timer: 0,
        fallSpin: 0,
      };
      buckets[variant].push(rock);
      this.rocks.push(rock);
    }
    this.meshes = geos.map((geo, idx) => {
      const im = new InstancedMesh(
        geo,
        mats[idx],
        Math.max(1, buckets[idx].length),
      );
      im.count = buckets[idx].length;
      im.castShadow = castShadow;
      im.receiveShadow = true;
      im.instanceMatrix.setUsage(DynamicDrawUsage);
      im.frustumCulled = false;
      this.add(im);
      return im;
    });
    this._q = new Quaternion();
    this._m = new Matrix4();
    this._p = new Vector3();
    this._rayPoint = new Vector3();
    this.gravityOn = true;
    this.impacts = Array.from({ length: 8 }, () => ({
      position: new Vector3(),
      speed: 0,
      size: 0,
      energy: 0,
    }));
    this.impactCount = 0;
    this.waveAge = Infinity;
    this.waveDuration = this.rocks.reduce(
      (end, rock) => Math.max(end, rock.dist / 8 + 0.7),
      0,
    );
    this.resting = true;
    this.moving = false;
    this._write(0);
  }

  setGravity(enabled) {
    if (enabled === this.gravityOn) return;
    this.gravityOn = enabled;
    this.resting = false;
    for (const rock of this.rocks) {
      rock.timer = 0;
      rock.delay = enabled
        ? this.rand() * 0.12
        : 0.32 + rock.dist / 11 + this.rand() * 0.12;
      if (!enabled) continue;
      rock.homeQuat.multiply(this._q.setFromAxisAngle(rock.axis, rock.angle));
      rock.angle = 0;
      const worldY = rock.home.y + rock.off.y + rock.y;
      rock.home.x += rock.off.x;
      rock.home.z += rock.off.z;
      rock.home.y =
        this.heightFn(rock.home.x, rock.home.z) - rock.scale.x * 0.12;
      rock.y = Math.max(0, worldY - rock.home.y);
      rock.off.set(0, 0, 0);
      rock.vel.set(0, 0, 0);
      rock.fallSpin =
        rock.spin * (0.15 + 0.25 * Math.min(1, rock.y / (rock.lift + 0.001)));
    }
  }

  strikeWave() {
    this.waveAge = 0;
    this.resting = false;
  }

  recordImpact(rock, speed) {
    const size = rock.scale.x;
    const energy = size ** 3 * speed ** 2;
    if (energy < 0.0035) return;
    let slot = this.impactCount;
    if (slot === this.impacts.length) {
      slot = 0;
      for (let i = 1; i < this.impacts.length; i++) {
        if (this.impacts[i].energy < this.impacts[slot].energy) slot = i;
      }
      if (energy <= this.impacts[slot].energy) return;
    } else {
      this.impactCount++;
    }
    const contact = this.impacts[slot];
    contact.position.copy(rock.home).add(rock.off);
    contact.position.y = this.heightFn(contact.position.x, contact.position.z);
    this.localToWorld(contact.position);
    contact.size = size;
    contact.speed = speed;
    contact.energy = energy;
  }

  tremble(impulse, dt) {
    if (!this.gravityOn || impulse <= 0.01) return;
    for (const rock of this.rocks) {
      if (rock.y > 0 || rock.vy > 0) continue;
      const small = rock.scale.x < 0.2;
      if (Math.random() < impulse * dt * (small ? 2.5 : 0.6)) {
        this.resting = false;
        rock.vy = (0.2 + Math.random() * 0.3) * impulse * (small ? 1 : 0.35);
        rock.fallSpin =
          (rock.fallSpin || 0) + (Math.random() - 0.5) * 1.6 * impulse;
      }
    }
  }

  get levitation() {
    if (this.resting) return 0;
    let sum = 0;
    let count = 0;
    for (const rock of this.rocks) {
      if (rock.lift > 0.05) {
        sum += Math.min(1, rock.y / rock.lift);
        count++;
      }
    }
    return count ? sum / count : 0;
  }

  update(dt, time, ray = null, pointerFactor = 1) {
    const step = Math.min(dt, 0.05);
    this.impactCount = 0;
    if (this.resting) {
      this.moving = false;
      return;
    }
    this.waveAge += step;
    let still = this.gravityOn && this.waveAge > this.waveDuration;
    const p = this._p;
    for (const rock of this.rocks) {
      if (ray && rock.y > 0.05) {
        p.copy(rock.home).add(rock.off);
        p.y += rock.y;
        const proj = this._rayPoint
          .subVectors(p, ray.origin)
          .dot(ray.direction);
        if (proj > 0) {
          const closest = this._rayPoint
            .copy(ray.origin)
            .addScaledVector(ray.direction, proj);
          const diff = p.sub(closest);
          const dist = diff.length();
          const radius = 0.7 + rock.scale.x * 1.2;
          if (dist < radius) {
            const push =
              (Math.pow(1 - dist / radius, 2) * 9 * pointerFactor) /
              (0.4 + rock.scale.x);
            rock.vel.addScaledVector(diff.normalize(), push * step);
            rock.angle += push * step * 0.6;
          }
        }
      }
      rock.vel
        .addScaledVector(rock.off, -1.6 * step)
        .multiplyScalar(Math.exp(-step * 1.4));
      rock.off.addScaledVector(rock.vel, step);
      rock.timer += step;
      const ready = rock.timer >= rock.delay;
      if (!this.gravityOn && ready && rock.lift > 0.02) {
        const damp = 2 * Math.sqrt(2.2) * 0.85;
        rock.vy += (2.2 * (rock.lift - rock.y) - damp * rock.vy) * step;
        rock.y += rock.vy * step;
        rock.angle +=
          rock.spin * step * Math.min(1, rock.y / (rock.lift + 0.001) + 0.2);
      } else if (this.gravityOn && ready) {
        rock.fallSpin = rock.fallSpin || 0;
        rock.angle += rock.fallSpin * step;
        if (rock.y > 0 || rock.vy > 0) {
          rock.vy -= this.gravity * step;
          rock.y += rock.vy * step;
          rock.fallSpin *= Math.exp(-step * 0.8);
          if (rock.y <= 0) {
            const speed = -rock.vy;
            rock.y = 0;
            if (speed > 0.55) this.recordImpact(rock, speed);
            const restitution = 0.13 + 0.32 * Math.exp(-rock.scale.x * 3);
            rock.vy = speed > 0.65 ? speed * restitution : 0;
            rock.fallSpin *= restitution;
          }
        } else {
          rock.fallSpin *= Math.exp(-step * 8);
        }
      }
      if (
        rock.y > 0 ||
        Math.abs(rock.vy) > 0.0001 ||
        Math.abs(rock.fallSpin || 0) > 0.0001
      ) {
        still = false;
      }
    }
    this._write(time);
    this.resting = still;
  }

  _write(time) {
    let checksum = 0;
    for (const rock of this.rocks) {
      const aloft = Math.min(1, rock.y / (rock.lift + 0.001));
      const bob = Math.sin(time * 0.9 + rock.phase) * 0.07 * aloft;
      this._p.copy(rock.home).add(rock.off);
      this._p.y += rock.y + bob;
      const arrival = this.waveAge - rock.dist / 8;
      if (arrival >= 0 && arrival < 0.7) {
        const ring = Math.sin(arrival * 27) * Math.exp(-arrival * 7);
        this._p.y +=
          (Math.abs(ring) * 0.055) / (1 + rock.scale.x + rock.dist * 0.07);
      }
      this._q.setFromAxisAngle(rock.axis, rock.angle);
      this._q.premultiply(rock.homeQuat);
      this._m.compose(this._p, this._q, rock.scale);
      this.meshes[rock.variant].setMatrixAt(rock.index, this._m);
      checksum +=
        this._p.x * 1.31 +
        this._p.y * 1.73 +
        this._p.z * 1.17 +
        rock.angle * 0.71 +
        rock.homeQuat.x * 0.37;
    }
    this.moving =
      this._sig === undefined || Math.abs(checksum - this._sig) > 1e-7;
    this._sig = checksum;
    if (this.moving) {
      for (const im of this.meshes) im.instanceMatrix.needsUpdate = true;
    }
  }
}

export { createRockGeometry, normalizeRockGeometry, RockField };
