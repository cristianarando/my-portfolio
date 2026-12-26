import {
  clamp,
  mix,
  smooth,
  smoothRange as range,
  wrapAngle as short,
} from "./math.js";
import {
  SUMMIT,
  hallX,
  hallY,
  hallZ,
  trail,
  trailHalfWidth,
  platform,
  lake,
} from "./geography.js";

const { sin, cos, hypot, atan2, abs, PI, min, max } = Math;
const ease = (v, t, dt, k) => mix(v, t, 1 - Math.exp(-dt * k));

export function createWalker(deps) {
  const { walkable, ground, telephone } = deps;
  class Walker {
    constructor() {
      this.x = 2.037;
      this.y = 1.03;
      this.yaw = 0;
      this.pitch = -0.193;
      this.aim = 0;
      this.elevation = this.pitch;
      this.running = false;
      this.runBlend = 0;
      this.gait = 0;
      this.pace = 0;
      this.vx = this.vy = 0;
      this.seated = "";
      this.sit = 0;
      this.destination = "";
      this.distance = 0;
      this.moving = false;
      this.contacts = [];
      this.nextStep = 0.36;
      this.foot = 1;
    }
    look(dx, dy) {
      this.aim += dx * 0.00264;
      this.elevation = clamp(this.elevation - dy * 0.00265, -1.355, 1.31);
    }
    faces(x, y, minCos) {
      const dx = x - this.x,
        dy = y - this.y;
      return sin(this.yaw) * dx + cos(this.yaw) * dy > minCos * hypot(dx, dy);
    }
    action(scene) {
      if (this.seated) return this.destination ? "stand" : "";
      if (
        !scene.doorStarted &&
        this.y > 3.4 &&
        this.x < 1.38 &&
        hypot(this.x, this.y - 4.54) < 1.41 &&
        this.faces(0.02, 4.54, 0.64)
      )
        return "door";
      if (
        !scene.drapeStarted &&
        abs(this.x - 2) < 1.09 &&
        this.y >= 2.78 &&
        this.y < 4.25 &&
        this.faces(2, 4.83, 0.65)
      )
        return "curtain";
      if (
        this.y < 1.53 &&
        this.x > 1.96 &&
        this.x < 2.78 &&
        this.faces(3.01, 0.968, 0.55)
      )
        return "desk";
      // Aim down at the mattress. The picture and wardrobe above are scenery.
      if (this.pitch > -0.14) return "";
      if (
        this.x >= 1.8 &&
        this.x < 2.29 &&
        this.y < 1.99 &&
        this.faces(1.43, this.y, 0.66)
      )
        return "bed";
      if (
        this.y > 2.02 &&
        this.y < 2.59 &&
        this.x > 0.76 &&
        this.x < 1.94 &&
        this.faces(this.x, 1.5, 0.55)
      )
        return "bed";
      return "";
    }
    settle(action) {
      if (action === "stand") {
        this.destination = "";
        this.aim = this.yaw + short(this.savedYaw - this.yaw);
        this.elevation = this.savedPitch;
      } else if (action === "desk" || action === "bed") {
        this.seated = this.destination = action;
        this.savedYaw = this.yaw;
        this.savedPitch = this.pitch;
        this.aim =
          this.yaw + short(-this.yaw + (action === "desk" ? 0.044 : 0.175));
        this.elevation = action === "desk" ? -0.179 : 0.064;
        this.vx = this.vy = 0;
      }
    }
    update(dt, keys, door, h, guideToRoof = false) {
      const forward = +keys.has("KeyW") - keys.has("KeyS");
      const side = +keys.has("KeyD") - keys.has("KeyA");
      const strength = hypot(side, forward);
      if (this.seated && this.destination && strength && this.sit > 0.89)
        this.settle("stand");
      this.aim += (+keys.has("ArrowRight") - keys.has("ArrowLeft")) * dt * 1.73;
      this.elevation = clamp(
        this.elevation +
          (+keys.has("ArrowUp") - keys.has("ArrowDown")) * dt * 1.29,
        -1.355,
        1.31,
      );
      this.yaw = ease(
        this.yaw,
        this.aim,
        dt,
        this.seated && this.sit < 0.98 ? 5.2 : 23,
      );
      this.pitch = ease(
        this.pitch,
        this.elevation,
        dt,
        this.seated && this.sit < 0.98 ? 5.2 : 21,
      );
      this.sit = clamp(this.sit + dt * (this.destination ? 1.12 : -1.52), 0, 1);
      if (this.seated && this.sit <= 0 && !this.destination) this.seated = "";
      let step = 0;
      if (!this.seated) {
        const sprint =
          !this.slow &&
          this.y > 5.34 &&
          strength > 0 &&
          (keys.has("ShiftLeft") || keys.has("ShiftRight"));
        const walk =
          this.y > 5.4
            ? 1.56 -
              0.08 * range(22, 60, this.y) -
              0.35 * lake(this.y) -
              0.19 * range(192, 310, this.y)
            : 1.22;
        const speed =
          ((this.rate ?? 1) *
            (sprint
              ? 3.85 - 0.63 * lake(this.y) - 0.36 * range(190, 340, this.y)
              : walk)) /
          max(1, strength);
        const vx = (sin(this.yaw) * forward + cos(this.yaw) * side) * speed;
        const vy = (cos(this.yaw) * forward - sin(this.yaw) * side) * speed;
        this.vx = ease(this.vx, vx, dt, strength ? 13 : 19);
        this.vy = ease(this.vy, vy, dt, strength ? 13 : 19);
        const count = Math.ceil(dt / 0.012);
        for (let j = 0; j < count; j++) {
          const px = this.x,
            py = this.y;
          let dx = (this.vx * dt) / count,
            dy = (this.vy * dt) / count;
          // Ease past a near miss at the corners of the three narrow passages.
          // Only steer during a step into a passage, and still test every displacement.
          if (abs(dy) > 1.6 * abs(dx)) {
            const sofa =
              (dy > 0 && py > 3.65 && py < 4.18) ||
              (dy < 0 && py > 3.76 && py < 4.29);
            const desk = dy < 0 && py > 1.92 && py < 2.56;
            const centre = sofa ? 0.956 : desk ? 2.03 : 0;
            if (
              centre &&
              abs(px - centre) < (sofa ? 0.316 : 0.264) &&
              abs(px - centre) > (sofa ? 0.088 : 0.038)
            )
              dx = clamp(centre - px, -abs(dy) * 0.74, abs(dy) * 0.74);
          } else if (
            door >= 0.97 &&
            abs(dx) > 1.65 * abs(dy) &&
            abs(py - 4.494) < 0.392 &&
            abs(py - 4.494) > 0.157 &&
            abs(px) < 0.63 &&
            px * dx < 0
          ) {
            dy = clamp(4.494 - py, -abs(dx) * 0.77, abs(dx) * 0.77);
          }
          if (
            (py < 190.3 || py > 211.88) &&
            py > 18 &&
            (py < 86 || py > 110) &&
            (py < 115 || py > 182) &&
            Math.abs(dy) > Math.abs(dx) * 1.33
          ) {
            // The compacted line underfoot curves. Looking and strafing remain independent.
            // Keep a walker in the covered track once they have stepped into it.
            // A+D / a deliberate turn can always cross between the lanes.
            if (
              guideToRoof &&
              py >= 332.57 &&
              py < 349.61 &&
              forward > 0 &&
              side === 0 &&
              dy > 0
            ) {
              // Assist follows the bend under the roof. Steering still wins.
              dx =
                trail(py + dy) -
                trail(py) +
                clamp(trail(py) - 1.337 - px, -dy * 0.39, dy * 0.39);
            } else if (
              py > 335.45 &&
              py < 349.62 &&
              px - trail(py) < -0.689 &&
              abs(dx) < 0.31 * abs(dy)
            ) {
              const offset = px - trail(py);
              dx +=
                trail(py + dy) -
                trail(py) +
                clamp(-1.337 - offset, -abs(dy) * 0.39, abs(dy) * 0.39);
            } else {
              const edge = trail(py + dy) - px;
              dx +=
                clamp(edge, -abs(dy) * 0.52, abs(dy) * 0.52) *
                smooth((abs(edge) - 0.64) / 0.85);
            }
          }
          const fits = (x, y) =>
            y > 188.8 && y < 212.8
              ? deps.NightShift.crossing(this, h, x - hallX, y - hallY)
              : walkable(x, y, door);
          if (fits(px + dx, py)) this.x += dx;
          if (fits(this.x, py + dy)) this.y += dy;
          else if (py > 18 && (py < 188 || py > 213) && py + dy < SUMMIT) {
            const shift = trail(py + dy) - trail(py);
            const half = trailHalfWidth(py + dy);
            const target =
              trail(py + dy) +
              clamp(
                this.x + shift - trail(py + dy),
                -half + 0.001,
                half - 0.001,
              );
            if (
              abs(target - this.x) < 0.048 &&
              walkable(target, py + dy, door)
            ) {
              this.x = target;
              this.y += dy;
            }
          }
          step += hypot(this.x - px, this.y - py);
        }
      }
      this.running = step > dt * 2.12;
      this.runBlend = ease(this.runBlend, this.running ? 1 : 0, dt, 7.4);
      this.gait += (step * PI) / (0.675 + 0.41 * this.runBlend);
      // A new walk uses a half stride, even when the previous sprint ended mid-stride.
      if (!this.moving && step > dt * 0.09)
        this.nextStep = min(this.nextStep, this.distance + 0.34);
      this.distance += step;
      if (this.distance >= this.nextStep) {
        this.nextStep = this.distance + 0.646 + 0.39 * this.runBlend;
        this.foot *= -1;
        if (this.y > 5.29) {
          const side = 0.101 * this.foot;
          this.contacts.push({
            x: this.x + cos(this.yaw) * side,
            y: this.y - sin(this.yaw) * side,
            left: this.foot < 0,
            angle: PI / 2 - this.yaw,
          });
          if (this.contacts.length > 80) this.contacts.shift();
        }
      }
      this.moving = step > dt * 0.09;
      this.pace = ease(this.pace, this.moving ? 1 : 0, dt, 9);
    }
    eye(clock, reduced = false) {
      const phase = this.gait;
      const r = smooth(this.sit),
        chair = this.seated === "desk";
      const x = mix(this.x, chair ? 3.018 : 1.161, r);
      const y = mix(this.y, chair ? 0.967 : 0.481, r);
      const bob = reduced
        ? 0
        : this.pace * (0.015 + 0.017 * this.runBlend) * sin(phase * 2) +
          0.0036 * sin(clock * 2.061);
      const z =
        1.621 +
        ground(this.x, this.y) +
        (this.loft ? deps.NightShift.elevation(this.x - hallX) : 0) +
        bob;
      return {
        x,
        y,
        z: mix(z, chair ? 1.213 : 0.904, r),
        yaw: this.yaw,
        pitch: this.pitch,
        lens: mix(
          19 - (reduced ? 0 : 1.15 * this.runBlend),
          chair ? 21.8 : 20.25,
          r,
        ),
      };
    }
  }
  return Walker;
}
