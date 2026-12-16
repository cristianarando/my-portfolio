export type LagrangePointId = "L1" | "L2" | "L3" | "L4" | "L5";

export interface OrbitalState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface SvgPoint {
  x: number;
  y: number;
}

/** Sub-Routh stable mass ratio mu < 0.03852 (Earth-Moon analog in geometric units). */
export const DEFAULT_MU = 0.01215;

/** Core gravitational softening parameter to guard against numerical blow-up near M1/M2. */
const SOFTENING_SQ = 0.04 * 0.04;

/** SVG geometry anchors in the 200 × 200 orbital plane, centered in the wider label viewBox. */
const SVG_SUN_X = 100;
const SVG_SUN_Y = 100;
const SVG_ORBIT_RADIUS = 50;

const DEFAULT_DT = 0.01;
export const TRAIL_STEPS = 240;
export const LIVE_SUBSTEPS = 3;
const REFERENCE_HZ = 60;

/**
 * Convert rotating synodic CR3BP coordinates into orbital SVG coordinates.
 * Maps M1(-mu, 0) -> (100, 100) and M2(1 - mu, 0) -> (150, 100).
 */
export function synodicToSvg(x: number, y: number, mu = DEFAULT_MU): SvgPoint {
  return {
    x: SVG_SUN_X + (x + mu) * SVG_ORBIT_RADIUS,
    y: SVG_SUN_Y - y * SVG_ORBIT_RADIUS,
  };
}

/**
 * Convert SVG orbital coordinates (0..200) back into rotating synodic coordinates.
 */
export function svgToSynodic(
  svgX: number,
  svgY: number,
  mu = DEFAULT_MU,
): SvgPoint {
  return {
    x: (svgX - SVG_SUN_X) / SVG_ORBIT_RADIUS - mu,
    y: (SVG_SUN_Y - svgY) / SVG_ORBIT_RADIUS,
  };
}

function softenedDistances(x: number, y: number, mu: number) {
  const dx1 = x + mu;
  const dx2 = x - (1 - mu);
  const ySq = y * y;
  const r1Sq = dx1 * dx1 + ySq + SOFTENING_SQ;
  const r2Sq = dx2 * dx2 + ySq + SOFTENING_SQ;
  return {
    dx1,
    dx2,
    r1: Math.sqrt(r1Sq),
    r2: Math.sqrt(r2Sq),
    r1Cu: r1Sq * Math.sqrt(r1Sq),
    r2Cu: r2Sq * Math.sqrt(r2Sq),
  };
}

/**
 * Compute rotating-frame CR3BP potential Omega(x, y) consistent with softened dynamics.
 */
export function computeEffectivePotential(
  x: number,
  y: number,
  mu = DEFAULT_MU,
): number {
  const { r1, r2 } = softenedDistances(x, y, mu);
  return 0.5 * (x * x + y * y) + (1 - mu) / r1 + mu / r2;
}

/**
 * Compute the conserved Jacobi integral C_J = 2 * Omega(x, y) - (vx^2 + vy^2).
 */
export function computeJacobiConstant(
  state: OrbitalState,
  mu = DEFAULT_MU,
): number {
  const omega = computeEffectivePotential(state.x, state.y, mu);
  return 2 * omega - (state.vx * state.vx + state.vy * state.vy);
}

function derivatives(state: OrbitalState, mu: number): OrbitalState {
  const { x, y, vx, vy } = state;
  const { dx1, dx2, r1Cu, r2Cu } = softenedDistances(x, y, mu);
  const dOmegaDx = x - ((1 - mu) * dx1) / r1Cu - (mu * dx2) / r2Cu;
  const dOmegaDy = y - ((1 - mu) * y) / r1Cu - (mu * y) / r2Cu;
  return {
    x: vx,
    y: vy,
    vx: 2 * vy + dOmegaDx,
    vy: -2 * vx + dOmegaDy,
  };
}

function addScaled(
  base: OrbitalState,
  delta: OrbitalState,
  scale: number,
): OrbitalState {
  return {
    x: base.x + delta.x * scale,
    y: base.y + delta.y * scale,
    vx: base.vx + delta.vx * scale,
    vy: base.vy + delta.vy * scale,
  };
}

function rk4Step(state: OrbitalState, dt: number, mu: number): OrbitalState {
  const k1 = derivatives(state, mu);
  const k2 = derivatives(addScaled(state, k1, dt * 0.5), mu);
  const k3 = derivatives(addScaled(state, k2, dt * 0.5), mu);
  const k4 = derivatives(addScaled(state, k3, dt), mu);
  const sixth = dt / 6;
  return {
    x: state.x + sixth * (k1.x + 2 * k2.x + 2 * k3.x + k4.x),
    y: state.y + sixth * (k1.y + 2 * k2.y + 2 * k3.y + k4.y),
    vx: state.vx + sixth * (k1.vx + 2 * k2.vx + 2 * k3.vx + k4.vx),
    vy: state.vy + sixth * (k1.vy + 2 * k2.vy + 2 * k3.vy + k4.vy),
  };
}

/**
 * Resolve close approaches without changing the duration of a simulation step.
 * The softened local orbital frequency rises sharply near either primary.
 */
export function stepCr3bpRk4(
  state: OrbitalState,
  dt = DEFAULT_DT,
  mu = DEFAULT_MU,
): OrbitalState {
  const { r1Cu, r2Cu } = softenedDistances(state.x, state.y, mu);
  const frequency = Math.sqrt((1 - mu) / r1Cu + mu / r2Cu);
  const maxAngle = 0.025;
  const count = Math.max(1, Math.ceil((Math.abs(dt) * frequency) / maxAngle));
  for (let i = 0; i < count; i++) state = rk4Step(state, dt / count, mu);
  return state;
}

/**
 * Launch conditions for the five illustrated regions, in the rotating frame.
 * Keep the outer orbits clear of close encounters with the secondary.
 */
export function createPresetOrbit(
  pointId: LagrangePointId,
  mu = DEFAULT_MU,
): OrbitalState {
  switch (pointId) {
    case "L4":
    case "L5": {
      // Reflection across the x axis with time reversal negates y and vx.
      const side = pointId === "L4" ? 1 : -1;
      return {
        x: 0.5 - mu + 0.09,
        y: side * (Math.sqrt(3) / 2 - 0.06),
        vx: side * -0.04,
        vy: -0.08,
      };
    }
    case "L1":
      return {
        x: 0.72 - mu,
        y: 0.04,
        vx: -0.02,
        vy: 0.24,
      };
    case "L2":
      return {
        x: 1.42 - mu,
        y: 0.0,
        vx: 0.0,
        vy: -0.58,
      };
    case "L3":
      return {
        x: -1.46 - mu,
        y: 0.0,
        vx: 0.0,
        vy: 0.72,
      };
  }
}

/**
 * Start at the click with the local softened circular speed relative to the
 * nearest dominant body. Subtract the rotating frame's unit angular speed.
 */
export function createInjectedProbe(
  svgX: number,
  svgY: number,
  mu = DEFAULT_MU,
): OrbitalState {
  const clampedX = Math.max(12, Math.min(188, svgX));
  const clampedY = Math.max(12, Math.min(188, svgY));
  const { x, y } = svgToSynodic(clampedX, clampedY, mu);

  const { dx1, dx2, r1Cu, r2Cu } = softenedDistances(x, y, mu);
  const satellite = Math.hypot(dx2, y) < 0.16;
  const dx = satellite ? dx2 : dx1;
  const rate = Math.sqrt(satellite ? mu / r2Cu : (1 - mu) / r1Cu) - 1;
  return { x, y, vx: -y * rate, vy: dx * rate };
}

/**
 * Integrate a trajectory history array for immediate visualization and reduced-motion views.
 */
export function precomputeOrbitTrail(
  initial: OrbitalState,
  steps = TRAIL_STEPS,
  dt = DEFAULT_DT,
  mu = DEFAULT_MU,
): { finalState: OrbitalState; svgTrail: SvgPoint[] } {
  let state = { ...initial };
  const svgTrail: SvgPoint[] = [synodicToSvg(state.x, state.y, mu)];
  for (let i = 0; i < steps; i++) {
    state = stepCr3bpRk4(state, dt, mu);
    svgTrail.push(synodicToSvg(state.x, state.y, mu));
  }
  return { finalState: state, svgTrail };
}

// Pick a short, visible arc for each preset, with equally spaced time samples.
// The Astro component runs this at build time. Mobile only replays the SVG points.
const SAMPLE_WINDOWS: Record<LagrangePointId, [start: number, stride: number]> =
  {
    L1: [0, 16],
    L2: [0, 15],
    L3: [0, 10],
    L4: [280, 28],
    L5: [0, 36],
  };

const SAMPLE_SEGMENTS = 12;

export function sampleDurationMs(id: LagrangePointId) {
  const [, stride] = SAMPLE_WINDOWS[id];
  return (1000 * SAMPLE_SEGMENTS * stride) / (LIVE_SUBSTEPS * REFERENCE_HZ);
}

export function samplePresetOrbit(id: LagrangePointId) {
  const [start, stride] = SAMPLE_WINDOWS[id];
  const segments = SAMPLE_SEGMENTS;
  const initial = createPresetOrbit(id);
  const { svgTrail } = precomputeOrbitTrail(initial, start + segments * stride);
  const points = Array.from({ length: segments + 1 }, (_, index) => {
    const { x, y } = svgTrail[start + index * stride];
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  return {
    points: points.join(" "),
    jacobi: computeJacobiConstant(initial).toFixed(3),
  };
}
