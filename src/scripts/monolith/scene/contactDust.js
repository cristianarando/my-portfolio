import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Points,
  ShaderMaterial,
} from "three";

export const FALL = 0;
export const ROLL = 1;
export const FLASH = 2;

export class ContactDust {
  constructor(scene, groundHeight) {
    this.groundHeight = groundHeight;
    this.capacity = 240;
    this.head = 0;
    this.positions = new Float32Array(this.capacity * 3);
    this.motion = new Float32Array(this.capacity * 3);
    this.life = new Float32Array(this.capacity);
    this.duration = new Float32Array(this.capacity);
    this.kind = new Uint8Array(this.capacity);
    this.floor = new Float32Array(this.capacity);
    this.radii = new Float32Array(this.capacity);
    this.opacity = new Float32Array(this.capacity);
    this.color = new Float32Array(this.capacity * 3);

    const geometry = new BufferGeometry();
    for (const [key, array, size] of [
      ["position", this.positions, 3],
      ["aColor", this.color, 3],
      ["aRadius", this.radii, 1],
      ["aOpacity", this.opacity, 1],
    ]) {
      geometry.setAttribute(
        key,
        new BufferAttribute(array, size).setUsage(DynamicDrawUsage),
      );
    }

    this.material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uHeight: { value: 700 } },
      vertexShader: `attribute float aRadius,aOpacity;attribute vec3 aColor;
        varying vec4 vDust;uniform float uHeight;
        void main(){vec4 eye=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*eye;
          gl_PointSize=clamp(uHeight*projectionMatrix[1][1]*aRadius/max(.05,-eye.z),1.,42.);
          vDust=vec4(aColor,aOpacity);}`,
      fragmentShader: `varying vec4 vDust;
        void main(){float r=length(gl_PointCoord-.5)*2.; if(r>=1.||vDust.a<.003) discard;
          gl_FragColor=vec4(vDust.rgb,vDust.a*exp(-3.7*r*r)*(1.-r));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });

    this.cloud = new Points(geometry, this.material);
    this.cloud.frustumCulled = false;
    this.cloud.visible = false;
    this.cloud.onBeforeRender = (renderer) => {
      this.material.uniforms.uHeight.value = renderer.domElement.height;
    };
    scene.add(this.cloud);
    this.changed = false;
  }

  emit(kind, x, y, z, vx, vy, vz, radius, duration, color) {
    const slot = this.head++ % this.capacity;
    const i = slot * 3;
    this.kind[slot] = kind;
    this.life[slot] = this.duration[slot] = duration;
    this.positions[i] = x;
    this.positions[i + 1] = y;
    this.positions[i + 2] = z;
    this.motion[i] = vx;
    this.motion[i + 1] = vy;
    this.motion[i + 2] = vz;
    this.radii[slot] = radius;
    this.floor[slot] = kind === FLASH ? y - 2 : this.groundHeight(x, z) + 0.012;
    color.toArray(this.color, i);
    this.changed = true;
  }

  update(dt, visibility = 1) {
    let alive = 0;
    const wasVisible = this.cloud.visible;
    if (!this.changed && !wasVisible) return;
    // Discard occluded particles so they cannot flash on the return trip.
    if (visibility <= 0) {
      this.cloud.visible = false;
      this.life.fill(0);
      this.opacity.fill(0);
      this.changed = false;
      return;
    }
    for (let s = 0; s < this.capacity; s++) {
      if (this.life[s] <= 0) continue;
      const i = s * 3;
      const kind = this.kind[s];
      this.life[s] = Math.max(0, this.life[s] - dt);
      const remaining = this.life[s] / this.duration[s];
      this.opacity[s] =
        Math.min(1, (1 - remaining) * 15) * remaining * visibility;
      this.positions[i] += this.motion[i] * dt;
      this.positions[i + 1] += this.motion[i + 1] * dt;
      this.positions[i + 2] += this.motion[i + 2] * dt;
      if (kind === FALL) this.motion[i + 1] -= dt * 1.2;
      if (kind === ROLL) {
        this.floor[s] =
          this.groundHeight(this.positions[i], this.positions[i + 2]) + 0.014;
      }
      if (kind !== FLASH && this.positions[i + 1] < this.floor[s]) {
        this.positions[i + 1] = this.floor[s];
        this.motion[i + 1] = 0;
      }
      if (this.life[s] > 0) alive++;
    }
    this.cloud.visible = alive > 0;
    const attributes = this.cloud.geometry.attributes;
    attributes.position.needsUpdate = true;
    attributes.aOpacity.needsUpdate = true;
    if (this.changed) {
      attributes.aColor.needsUpdate = true;
      attributes.aRadius.needsUpdate = true;
      this.changed = false;
    }
  }

  dispose() {
    this.cloud.removeFromParent();
    this.cloud.geometry.dispose();
    this.material.dispose();
  }
}
