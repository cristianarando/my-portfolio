import { BorealCut } from "./cuts.js";
import { QN } from "./world.js";
import * as THREE from "three";
import * as PlatesLogic from "./plate-logic.js";
import { clamp, smooth as ease } from "./math.js";
import { openWinch } from "./bridge-ui.js";
import { createBridge } from "./bridge-mesh.js";

// The Quiet North — a two-sided mechanism on a physical suspension bridge.
// All clues face the lake. The reverse is a diagram, never a second instruction set.
const Bridge04 = (() => {
  const centre = -1.2,
    entry = 90,
    exit = 108;
  const gap = 102.15,
    edge = 1.35,
    liftSeconds = 2.4;
  // Nine different failure times. Each board first pivots on its last bolt.
  const gives = [2.098, 1.906, 1.737, 1.245, 0.797, 0.379, 0.103, 0.41, 0.679];
  // The visible rope is a chain of 0.5 m cylinders, not a spline.
  const railPoint = (y) =>
    height(y) + 1.24 - 0.019 * Math.sin(((y - entry) * Math.PI) / 1.5) ** 2;
  function railHeight(y) {
    const a = 0.5 * Math.floor(y * 2);
    return railPoint(a) + (railPoint(a + 0.5) - railPoint(a)) * 2 * (y - a);
  }
  function height(y) {
    const u = clamp((y - entry) / (exit - entry), 0, 1);
    return 1.41 + 0.02 * u - 1.76 * u * (1 - u);
  }
  function initialState() {
    return {
      slots: Array(5).fill(null),
      target: -1,
      history: [],
      hints: 0,
      back: false,
      inspected: false,
      sawCoat: false,
      lifting: 0,
      repaired: false,
      broken: false,
      splinter: 0,
      grip: false,
      grace: 0,
      settle: 0,
      snatch: 0,
      recover: 0,
      safeLip: false,
      foot: 0,
      prompt: "",
    };
  }
  function active(w) {
    const b = w.bridge,
      p = w.player;
    return !!(
      b &&
      !b.repaired &&
      !b.lifting &&
      p.y >= 87.35 &&
      p.y < 90.5 &&
      Math.abs(p.x - centre) < 1.88
    );
  }
  function edit(w, action, index, drop = -1) {
    const b = w.bridge;
    if (b.repaired || b.lifting) return;
    if (action === "focus" && index >= 0 && index < 5 && !b.slots[index]) {
      b.target = index === b.target ? -1 : index;
      return;
    }
    if (action === "flip") {
      b.back = !b.back;
      w.fx?.("paper");
      return;
    }
    if (action === "hint") {
      b.hints = Math.min(5, b.hints + 1);
      return;
    }
    if (action === "try") {
      const result = PlatesLogic.inspectWinch(b.slots);
      if (result === "open") {
        b.lifting = 0.0001;
        b.history.length = 0;
        b.prompt = "";
        w.fx?.("winch");
      } else if (result !== "incomplete") {
        w.fx?.(result === "brake" ? "brake" : "cable");
      }
      return result;
    }
    if (action === "undo") {
      if (!b.history.length) return;
      b.slots = b.history.pop();
      b.target = -1;
    } else {
      const next = [...b.slots];
      if (action === "clear") next.fill(null);
      else if (action === "remove" && next[index]) next[index] = null;
      else if (
        action === "swap" &&
        next[index] &&
        Number.isInteger(drop) &&
        drop >= 0 &&
        drop < 5
      ) {
        const old = next[drop];
        next[drop] = next[index];
        next[index] = old;
      } else if (action === "place" && PlatesLogic.plates[index]) {
        const id = PlatesLogic.plates[index],
          dest =
            drop >= 0 ? drop : b.target >= 0 ? b.target : next.indexOf(null);
        if (
          !Number.isInteger(dest) ||
          dest < 0 ||
          dest > 4 ||
          next.includes(id)
        )
          return;
        next[dest] = id;
      } else return;
      b.target = action === "remove" ? index : -1;
      if (next.every((id, i) => b.slots[i] === id)) return;
      b.history.push(b.slots);
      b.slots = next;
    }
    w.fx?.("plate");
  }

  function release(w) {
    if (w.gesture === "cable") {
      w.gesture = "";
      w.gestureT = 0;
      w.target = null;
    }
    w.bridge.grip = false;
    w.bridge.recover = 0;
  }
  function step(w, dt, keys, prevX, prevY) {
    const b = w.bridge,
      p = w.player,
      t = w.copy.bridge.ui;
    b.prompt = "";
    if (b.lifting) {
      b.lifting += dt;
      if (b.lifting >= liftSeconds) {
        b.lifting = 0;
        b.repaired = true;
        b.secured = w.time;
        w.fx?.("brake");
      }
    }
    if (b.broken) b.splinter = Math.min(5, b.splinter + dt);
    b.settle = Math.max(0, (b.settle || 0) - dt);
    b.slip = Math.max(0, (b.slip || 0) - dt * 2.7);
    if (p.y < 86 || p.y > 111 || w.fall) {
      release(w);
      b.grace = 0;
      return;
    }
    if (!b.repaired && p.y < entry + 1) {
      if (p.y > 89.23) {
        p.y = 89.23;
        p.vy = Math.min(0, p.vy);
      }
      if (active(w)) b.prompt = "E   ·   " + t[14];
    }
    if (p.y > 89.3 && p.y < 108.66) {
      const side = 0.57 + Math.max(0, entry - p.y, p.y - exit) * 1.5;
      p.x = clamp(p.x, centre - side, centre + side);
    }
    if (!b.repaired) return;
    if (w.time - b.secured < 2.15) b.prompt = t[17];
    if (!b.broken && p.y > 96.97 && p.y < 107.9) {
      if (w.directed && p.y < 99.4 && p.y > prevY) {
        BorealCut.begin(w, "span");
        return;
      }
      b.broken = true;
      w.fx?.("plank");
    }
    const distance = Math.abs(p.y - gap);
    if (distance > 2.55) {
      b.grace = 0;
      release(w);
      b.safeLip = false;
      return;
    }
    const near = distance < 2.014;
    if ((near || b.grip) && (keys.has("KeyE") || w.assist)) {
      if (!b.grip) {
        w.hand?.("cable");
        w.gestureT = 0;
        b.safeLip = false;
        b.foot = p.y;
        w.fx?.("cable");
      }
      b.grip = true;
      b.grace = 0;
      b.recover = 0;
      b.prompt = t[16];
      w.gesture = "cable";
      if (!w.hand) w.gestureT += dt;
      // World north is left while looking straight at the east handline.
      const facing = Math.cos(p.yaw) < -0.32 ? -1 : 1;
      const sideSign = Math.sin(p.yaw) < -0.32 ? -1 : 1;
      const along =
        (Number(keys.has("KeyA")) - Number(keys.has("KeyD"))) * sideSign;
      const walk = Number(keys.has("KeyW")) - Number(keys.has("KeyS"));
      const motion = along || walk * facing;
      p.x = prevX + (centre + 0.503 - prevX) * (1 - Math.exp(-dt * 9.5));
      p.vx = 0;
      p.vy = motion * 1.04 * ease(clamp(w.gestureT / 0.43, 0, 1));
      // At sprint speed prevY may still be outside the hold zone. Keep the
      // entry step, or the reach would reset to time zero on every frame.
      const origin =
        w.gestureT <= dt ? clamp(prevY, gap - 2.01, gap + 2.01) : prevY;
      p.y = origin + p.vy * dt;
      p.running = false;
      // Keep a palm planted on the rope through the weight-bearing half
      // of each stride. Side steps translate along the same world-space line.
      const stride = (2 * Math.PI * (p.y - 100.19)) / 0.568,
        reach = p.y + facing * 0.319 - 0.079 * Math.sin(stride);
      const xyz = [centre + 0.777, reach, railHeight(reach)];
      if (Math.abs(p.y - b.foot) > 0.51) {
        b.foot = p.y;
        w.fx?.("railStep", xyz);
      }
      p.pace = 0;
      if (w.target?.set) w.target.set(...xyz);
      else if (typeof THREE !== "undefined")
        w.target = new THREE.Vector3(...xyz);
      else w.target = { x: xyz[0], y: xyz[1], z: xyz[2] };
      if (Math.abs(p.y - gap) > 2.044) {
        release(w);
        b.settle = 0.448;
      }
      return;
    }
    // No deck under our boots. Give a slipped hand a moment to close
    // again, without letting the next movement step snap to either bank.
    if (b.grip && Math.abs(prevY - gap) < edge - 0.008) {
      if (!b.recover) w.fx?.("cable");
      b.recover += dt;
      b.slip = ease(clamp(b.recover / 0.86, 0, 1));
      b.prompt = t[15];
      w.gesture = "cable";
      p.x = prevX;
      p.y = prevY;
      p.vx = p.vy = p.pace = 0;
      p.running = false;
      if (b.recover >= 0.92) {
        release(w);
        b.prompt = "";
        w.fail("bridge");
      }
      return;
    }
    release(w);
    b.prompt = t[15];
    if (b.safeLip) {
      if (distance > 2.029 || p.y < prevY - 0.003) b.safeLip = false;
      else if (distance < edge + 0.21) {
        p.y = gap - edge - 0.21;
        p.vy = 0;
        // A key held down across the film cannot throw the player off.
        if (
          !keys.has("KeyW") &&
          !keys.has("KeyA") &&
          !keys.has("KeyS") &&
          !keys.has("KeyD")
        )
          b.safeLip = false;
        return;
      }
    }
    if (distance < edge + 0.032 && distance < Math.abs(prevY - gap) - 1e-6) {
      // Keep one foot on the lip during a short recovery window. A deliberate
      // retreat always works. Walking through without taking hold causes a fall.
      b.grace += dt;
      p.y = gap + (prevY > gap ? 1 : -1) * (edge + 0.028);
      p.vy = 0;
      if (b.grace > 1.18) {
        b.grace = 0;
        b.slip = 1;
        b.prompt = "";
        w.fail("bridge");
      }
    } else b.grace = 0;
  }

  const open = (w, lang, onClose) => openWinch(w, lang, onClose, edit, release);
  const create = (T, scene, U = {}) =>
    createBridge(T, scene, U, {
      centre,
      entry,
      exit,
      gap,
      edge,
      liftSeconds,
      gives,
      height,
      railHeight,
    });
  return { create, initialState, height, railHeight, active, step, open, edit };
})();
export { Bridge04 };
