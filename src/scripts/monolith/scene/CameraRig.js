import { Vector3, Vector2, MathUtils } from "three";

export function fractureViewingDistance(dive) {
  // With a 34° vertical FOV, 20 cm keeps ~156 full-resolution fracture texels in frame.
  return 5 * Math.pow(0.2 / 5, dive);
}

export class CameraRig {
  constructor(
    camera,
    {
      element,
      target = new Vector3(),
      distance = 10,
      azimuth = 0,
      elevation = 0.2,
      range = { x: 0.18, y: 0.08 },
      shift = { x: 0.4, y: 0.25 },
      damping = 3.2,
      drift = 1,
      roll = 0.015,
    } = {},
  ) {
    this.camera = camera;
    this.target = target.clone();
    this.base = { distance, azimuth, elevation };
    this.range = range;
    this.shift = shift;
    this.damping = damping;
    this.drift = drift;
    this.roll = roll;
    this.pointer = new Vector2();
    this.smooth = new Vector2();
    this.offset = { distance: 0, elevation: 0, azimuth: 0, y: 0 };
    this._lookAt = new Vector3();
    this.time = 0;
    if (element) this.connect(element);
  }

  connect(element) {
    this.element = element;
    this._onMove = (event) => {
      const point = event.touches ? event.touches[0] : event;
      const rect = element.getBoundingClientRect();
      this.pointer.set(
        ((point.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((point.clientY - rect.top) / rect.height) * 2,
      );
    };
    this._onOrient = (event) => {
      if (event.gamma != null) {
        this.pointer.set(
          MathUtils.clamp(event.gamma / 25, -1, 1),
          MathUtils.clamp((event.beta - 50) / -25, -1, 1),
        );
      }
    };
    element.addEventListener("pointermove", this._onMove, { passive: true });
    element.addEventListener("touchmove", this._onMove, { passive: true });
    window.addEventListener("deviceorientation", this._onOrient);
  }

  frameArrival(faceAzimuth, remaining, lift = 0, pushIn = 0) {
    // Keep the fractured face and a narrow strip of the side in view on arrival.
    this.offset.azimuth = remaining * (faceAzimuth + MathUtils.degToRad(38));
    this.offset.distance = remaining * 2.5 - lift * 0.6 - pushIn;
    this.offset.elevation = remaining * 0.03;
    this.offset.y = lift * 0.12;
  }

  update(dt) {
    this.time += dt;
    const s = 1 - Math.exp(-this.damping * dt);
    this.smooth.lerp(this.pointer, s);
    const t = this.time;
    const dAz =
      (Math.sin(t * 0.31) * 0.6 + Math.sin(t * 0.17 + 1.3) * 0.4) *
      0.012 *
      this.drift;
    const dEl =
      (Math.sin(t * 0.23 + 0.7) * 0.6 + Math.sin(t * 0.13) * 0.4) *
      0.008 *
      this.drift;
    const az =
      this.base.azimuth +
      this.offset.azimuth +
      this.smooth.x * this.range.x +
      dAz;
    const el =
      this.base.elevation +
      this.offset.elevation +
      this.smooth.y * this.range.y +
      dEl;
    const dist = this.base.distance + this.offset.distance;
    const cam = this.camera;

    cam.position.set(
      this.target.x + Math.sin(az) * Math.cos(el) * dist,
      this.target.y + Math.sin(el) * dist + this.offset.y,
      this.target.z + Math.cos(az) * Math.cos(el) * dist,
    );
    const lateralShift = this.smooth.x * this.shift.x;
    this._lookAt.set(
      this.target.x + Math.cos(az) * lateralShift,
      this.target.y + this.smooth.y * this.shift.y + this.offset.y * 0.8,
      this.target.z - Math.sin(az) * lateralShift,
    );
    cam.lookAt(this._lookAt);
    cam.rotateZ(-this.smooth.x * this.roll);
  }

  dispose() {
    if (!this.element) return;
    this.element.removeEventListener("pointermove", this._onMove);
    this.element.removeEventListener("touchmove", this._onMove);
    window.removeEventListener("deviceorientation", this._onOrient);
    this.element = null;
  }
}
