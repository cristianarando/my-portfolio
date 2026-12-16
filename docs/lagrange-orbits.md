# Lagrange orbits

The home card connects five engineering principles to five launch presets.
The bright dot represents a test particle. The Jacobi readout tracks a
conserved quantity along its trajectory. Selecting a point or its label
starts that preset. Reset restores the default L4 view.

## Geometry and dynamics

The [physics module](../src/scripts/lagrange-physics.ts) integrates a softened,
planar circular restricted three-body problem in a rotating frame. The two
primary bodies are one unit apart, with mass fraction $\mu = 0.01215$ and
angular speed 1. The illustration uses Sun and Earth imagery for a mass
ratio closer to the Earth–Moon system.

The chart maps the primaries to $(100,100)$ and $(150,100)$ in SVG units.
Its contours and labeled crosshairs are schematic. In particular, the
collinear controls are spaced apart for touch input. The integrator uses
the actual primary positions and the preset phase-space coordinates.

With softening length $\epsilon = 0.04$, the distances and effective potential are

$$
\begin{aligned}
r_1^2 &= (x + \mu)^2 + y^2 + \epsilon^2 \\
r_2^2 &= (x - 1 + \mu)^2 + y^2 + \epsilon^2 \\
\Omega &= \frac{x^2+y^2}{2}+\frac{1-\mu}{r_1}+\frac{\mu}{r_2}.
\end{aligned}
$$

The equations of motion and the Jacobi constant use the same softened potential.

$$
\begin{aligned}
\ddot x &= 2\dot y + \partial_x\Omega \\
\ddot y &= -2\dot x + \partial_y\Omega \\
C_J &= 2\Omega - (\dot x^2 + \dot y^2).
\end{aligned}
$$

An orbit can move substantially while its displayed $C_J$ stays constant to
three decimals. Reversing both velocity components also preserves their
squared sum. Tests must therefore check forward positions as well as drift.

| Region    | Expected motion                                                          |
| --------- | ------------------------------------------------------------------------ |
| L1        | A compact inner orbit around the primary                                 |
| L2        | A wider orbit beyond the secondary                                       |
| L3        | An eccentric outer orbit starting on the opposite side                   |
| L4 and L5 | Libration near each triangular region, with natural changes in direction |

The L5 launch reflects the L4 initial state by negating $y$ and $\dot x$.
Both evolve forward. Neither periodically replays a reversed trail.

## Time, rendering and interaction

The [controller](../src/scripts/lagrange-simulation.ts) accumulates 180
fixed steps per second of active time. Each advances 0.01 simulation units
with fourth-order Runge–Kutta. Near a primary, shorter internal steps limit
the estimated angular advance to 0.025 radians. The total time stays the same.

- Each preset starts with 240 steps of history, including the static L4
  frame rendered by [Astro](../src/components/ui/LagrangeSimulation.astro).
- Compact layouts draw in batches of six steps, up to 30 times per second.
  The trail includes every third point counting back from the current
  position. The complete history survives rotation and resizing.
- Pausing drops the frame timestamp. Returning to the page resumes from the
  same state. A single delayed frame contributes at most 250 ms of work.
- On wide layouts, a click in the field launches a free probe. Each SVG
  coordinate is clamped to the range 12–188. The launch speed is relative to
  the secondary within 0.16 units of it, and to the primary elsewhere.
  A probe reaching the chart boundary pauses at its last visible position.
  Reset, a preset selection or a new launch resumes the simulation.
- Compact views accept preset selections and reset. They preserve a free
  probe launched before resizing. Reduced motion keeps the controls active
  and shows a still frame.

## Regression checks

Run `node --test tests/lagrange-physics.test.mjs` to check forward motion at
30, 60 and 120 Hz, pause and resume, keyboard activation, and crossing the
compact breakpoint. The physics tests check peak Jacobi drift below
$10^{-4}$ over 120 seconds and keep every preset inside the outer ring at
two integration resolutions.

For a browser check, exercise both the label and crosshair for each point
on a phone-sized viewport and a desktop viewport. Follow each trajectory
for at least five seconds. Check the probe against forward integration at
matching times, including the trail tip. Verify that tapping the empty
area beside Insight leaves the selection intact in compact mode. Rotate the
viewport, scroll away and back, toggle reduced motion and try reset with
the sticky header visible.
