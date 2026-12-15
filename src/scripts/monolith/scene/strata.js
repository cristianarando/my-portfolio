import { Color, Vector3 } from "three";
import { ContactDust, FALL, ROLL, FLASH } from "./contactDust.js";
import { createCutFaces } from "./cutFaces.js";
import { smoothstep } from "./noise.js";
import { recordSignalChange, echoBeats, SAND_MODES } from "../signal-rhythm.ts";

const sand = new Color("#c8bea8");
const mineral = new Color("#e8c8a0");
const resonance = new Color("#8ad8ff");
const afterglow = new Color("#f0be88");

export function createStrata({
  scene,
  monolith,
  faceMesh,
  fracturePoint,
  rockDetail,
  riftMap,
  width,
  height,
  depth,
  groundHeight,
  audio,
  rockFields,
  resonanceUniform,
  reducedMotion = false,
}) {
  const cut = faceMesh.worldToLocal(fracturePoint.clone());
  const faces = createCutFaces(
    monolith,
    faceMesh,
    width,
    height,
    depth,
    cut,
    rockDetail,
    riftMap,
  );
  const dust = new ContactDust(scene, groundHeight);
  const sample = new Vector3();

  let frequency = 0;
  let sounding = -1;
  let opening = 0;
  let energy = 0;
  let suspendedLastFrame = false;
  let time = 0;
  let resonantBeat = 0;
  let scanAge = Infinity;
  let dustCarry = 0;
  let lastGap = 0;
  let echoTimes = [];
  const gestures = [];
  let emissionNumber = 0;
  let disposed = false;

  const strongest = Array(4).fill(null);
  const strengths = new Float32Array(4);
  const result = { shake: 0, pulse: 0 };

  function selectFrequency(index, stamp = performance.now() / 1000) {
    if (
      disposed ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= SAND_MODES.length
    ) {
      return;
    }
    // Replaying a chord after unmuting must not add a Doppler gesture.
    if (index === frequency) {
      sounding = -1;
      return;
    }
    frequency = index;
    recordSignalChange(gestures, stamp);
    echoTimes = [];
    scanAge = Infinity;
    energy = 0;
    if (index === 1) resonantBeat = time;
    if (index === 2) {
      echoTimes = echoBeats(gestures).map((delay) => stamp + delay);
    }
  }

  function emitSignal() {
    energy = 1;
    scanAge = 0;
    audio.signalPulse(frequency);
    for (const field of rockFields) field.strikeWave();
    for (let i = 0; i < (reducedMotion ? 6 : 19); i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = 0.07 + Math.random() * 0.25;
      dust.emit(
        FLASH,
        fracturePoint.x,
        fracturePoint.y,
        fracturePoint.z,
        Math.cos(angle) * velocity,
        Math.sin(angle) * velocity,
        0.06 + Math.random() * 0.09,
        0.006 + Math.random() * 0.009,
        0.45 + Math.random() * 0.4,
        frequency === 1 ? resonance : afterglow,
      );
    }
  }

  function processContacts(camera) {
    strongest.fill(null);
    strengths.fill(0);
    let shake = 0;
    for (const field of rockFields) {
      for (let i = 0; i < field.impactCount; i++) {
        const hit = field.impacts[i];
        const distance = hit.position.distanceTo(camera.position);
        const strength = 1 - Math.exp(-Math.cbrt(hit.energy) * 0.6);
        const score = strength / (1 + distance * 0.12);
        let slot = 0;
        for (let j = 1; j < strongest.length; j++) {
          if (strengths[j] < strengths[slot]) slot = j;
        }
        if (score > strengths[slot]) {
          strongest[slot] = hit;
          strengths[slot] = score;
        }
      }
      field.impactCount = 0;
    }

    for (let slot = 0; slot < strongest.length; slot++) {
      const hit = strongest[slot];
      if (!hit) continue;
      const { x, y, z } = hit.position;
      const distance = hit.position.distanceTo(camera.position);
      const pan = sample.copy(hit.position).project(camera).x;
      const strength = 1 - Math.exp(-Math.cbrt(hit.energy) * 0.6);
      if (!Number.isFinite(pan)) continue;
      audio.thud(strength, pan, distance, hit.size);
      const count = Math.min(
        reducedMotion ? 3 : 14,
        3 + Math.ceil(hit.speed * hit.size * 2),
      );
      for (let j = 0; j < count; j++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.08 + Math.random() * Math.min(0.9, hit.speed * 0.22);
        dust.emit(
          FALL,
          x,
          y + 0.012,
          z,
          Math.cos(angle) * speed,
          0.08 + Math.random() * 0.38,
          Math.sin(angle) * speed,
          0.02 + hit.size * 0.025,
          0.32 + Math.random() * 0.42,
          sand,
        );
      }
      shake = Math.max(shake, strengths[slot] * 0.85);
    }
    return reducedMotion ? 0 : shake;
  }

  function attractGrains() {
    for (let i = 0; i < (reducedMotion ? 8 : 30); i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 0.35 + Math.random() * 2.45;
      const x = monolith.position.x + Math.cos(angle) * r;
      const z = monolith.position.z + Math.sin(angle) * r;
      dust.emit(
        ROLL,
        x,
        groundHeight(x, z) + 0.018,
        z,
        -Math.cos(angle) * 0.48,
        0,
        -Math.sin(angle) * 0.48,
        0.009 + Math.random() * 0.012,
        0.28 + Math.random() * 0.52,
        sand,
      );
    }
  }

  function update(
    dt,
    { camera, progress, suspended, rift = 0, look },
    now = performance.now() / 1000,
  ) {
    if (disposed) return result;
    time += dt;
    const onGround =
      smoothstep(0.085, 0.18, progress) *
      (1 - smoothstep(0.265, 0.38, progress));
    const [m, n] = SAND_MODES[frequency];
    resonanceUniform.set(m, n, onGround);
    if (onGround > 0.3 && sounding !== frequency) {
      audio.resonate(frequency);
      sounding = frequency;
    }
    if (!onGround) sounding = -1;
    scanAge += dt;
    energy *= Math.exp(-dt * 3.8);
    const view = smoothstep(0.07, 0.2, progress);
    opening += (view - opening) * (reducedMotion ? 1 : -Math.expm1(-dt * 5));

    if (frequency === 1 && opening > 0.08 && time >= resonantBeat) {
      emitSignal();
      resonantBeat = time + 2.9;
    }
    while (echoTimes.length && now >= echoTimes[0]) {
      const scheduled = echoTimes.shift();
      if (opening > 0.02 && now - scheduled < 0.3) emitSignal();
    }
    if (suspended && !suspendedLastFrame) attractGrains();
    suspendedLastFrame = suspended;

    if (frequency === 0 && rift < 1 && opening > 0.025 && !reducedMotion) {
      dustCarry +=
        dt * (20 * opening + Math.min(24, Math.abs(opening - lastGap) * 320));
      while (dustCarry >= 1) {
        dustCarry--;
        const offset = Math.sin(++emissionNumber * 2.39996) * 0.37;
        sample.set(cut.x + offset, cut.y + offset * 0.09, 0.009);
        faceMesh.localToWorld(sample);
        dust.emit(
          FALL,
          sample.x,
          sample.y,
          sample.z,
          0.015,
          -0.045,
          0.045,
          0.0028 + Math.random() * 0.003,
          0.6 + Math.random() * 0.7,
          mineral,
        );
      }
    }
    lastGap = opening;
    const scan = frequency === 1 && scanAge < 1.2 ? -0.15 + scanAge * 1.22 : -2;
    faces.update(
      opening,
      frequency,
      scan,
      frequency === 2 ? energy : 0,
      reducedMotion ? 1 : -Math.expm1(-dt * 9),
      rift,
      look,
    );
    result.shake = processContacts(camera);
    result.pulse = opening * energy;
    // Contact flares would fill the aperture when viewed from centimeters away.
    dust.update(dt, 1 - rift);
    return result;
  }

  return {
    selectFrequency,
    update,
    dispose() {
      if (disposed) return;
      disposed = true;
      echoTimes.length = 0;
      faces.dispose();
      dust.dispose();
      result.shake = result.pulse = 0;
    },
  };
}
