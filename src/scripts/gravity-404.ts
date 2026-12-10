import { playUiTick } from "./ui-effects.ts";

interface Probe {
  x: number;
  y: number;
  vx: number;
  vy: number;
  trail: Array<{ x: number; y: number }>;
  radius: number;
}

const MAX_PROBES = 12;
const MAX_TRAIL = 68;

/**
 * Interactive 2D central-force gravity well sandbox for the 404 page.
 * Uses Velocity Verlet integration for stable Keplerian orbits around the 404 singularity.
 */
export function initGravity404(signal: AbortSignal): void {
  const main = document.getElementById("main-content");
  const canvas =
    document.querySelector<HTMLCanvasElement>("[data-gravity-404]");
  if (!main || !canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const countEl = document.querySelector<HTMLElement>("[data-gravity-count]");
  const resetBtn = document.querySelector<HTMLButtonElement>(
    "[data-gravity-reset]",
  );
  const reducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let width = Math.max(1, main.clientWidth);
  let height = Math.max(1, main.clientHeight);
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let cx = width * 0.5;
  let cy = height * 0.44;
  let gm = 0;
  let horizonRadius = 56;
  let escapeRadius = 900;
  let probes: Probe[] = [];
  let rafId = 0;
  let lastTime = 0;

  let dragStart: { x: number; y: number } | null = null;
  let dragCurrent: { x: number; y: number } | null = null;
  let activePointerId: number | null = null;

  const syncMetrics = () => {
    width = Math.max(1, main.clientWidth);
    height = Math.max(1, main.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    cx = width * 0.5;
    const minDim = Math.min(width, height);
    cy = height < 680 ? height * 0.4 : height * 0.43;
    horizonRadius = Math.max(46, Math.min(72, minDim * 0.088));
    escapeRadius = Math.hypot(width, height) * 0.85;
    // Scale gravitational parameter to viewport size so circular orbit velocity is smooth.
    const refOrbit = Math.max(115, minDim * 0.24);
    gm = refOrbit * 165 * 165;
  };

  const updateCountBadge = () => {
    if (countEl) {
      countEl.textContent = String(probes.length).padStart(2, "0");
    }
  };

  const seedInitialProbes = () => {
    const minDim = Math.min(width, height);
    const specs = [
      { rFactor: 0.23, angle: -0.35, ecc: 0.94, radius: 2.3 },
      { rFactor: 0.31, angle: 2.05, ecc: 1.04, radius: 2.0 },
      { rFactor: 0.39, angle: 4.15, ecc: 0.88, radius: 1.8 },
    ];
    probes = specs.map(({ rFactor, angle, ecc, radius }) => {
      const r = Math.max(horizonRadius * 1.9, minDim * rFactor);
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      const vCirc = Math.sqrt(gm / r) * ecc;
      // Tangential velocity (counter-clockwise)
      const vx = -Math.sin(angle) * vCirc;
      const vy = Math.cos(angle) * vCirc;
      return { x, y, vx, vy, trail: [], radius };
    });

    // Pre-warm brief orbital arcs so the page opens with elegant curves immediately.
    for (let step = 0; step < 34; step++) {
      stepPhysics(1 / 60, false);
    }
    updateCountBadge();
  };

  const acceleration = (x: number, y: number) => {
    const r2 = Math.max(horizonRadius * horizonRadius * 0.4, x * x + y * y);
    const invR3 = -gm / (r2 * Math.sqrt(r2));
    return { ax: x * invR3, ay: y * invR3 };
  };

  const stepPhysics = (dt: number, pruneCaptured = true) => {
    const subSteps = 2;
    const h = dt / subSteps;
    let changed = false;

    for (let s = 0; s < subSteps; s++) {
      for (let i = probes.length - 1; i >= 0; i--) {
        const p = probes[i];
        const a0 = acceleration(p.x, p.y);
        const nextX = p.x + p.vx * h + 0.5 * a0.ax * h * h;
        const nextY = p.y + p.vy * h + 0.5 * a0.ay * h * h;
        const a1 = acceleration(nextX, nextY);
        p.vx += 0.5 * (a0.ax + a1.ax) * h;
        p.vy += 0.5 * (a0.ay + a1.ay) * h;
        p.x = nextX;
        p.y = nextY;

        const dist = Math.hypot(p.x, p.y);
        if (
          pruneCaptured &&
          (dist < horizonRadius * 0.78 || dist > escapeRadius)
        ) {
          probes.splice(i, 1);
          changed = true;
        }
      }
    }

    for (const p of probes) {
      const last = p.trail[p.trail.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= 3) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > MAX_TRAIL) p.trail.shift();
      }
    }

    if (changed) updateCountBadge();
  };

  const getThemeColors = () => {
    const isLight = document.documentElement.dataset.theme === "light";
    return isLight
      ? {
          ring: "rgba(30, 41, 59, 0.14)",
          ringStrong: "rgba(30, 41, 59, 0.25)",
          trail: "rgba(30, 41, 59, 0.42)",
          probe: "#1e293b",
          glow: "rgba(30, 41, 59, 0.18)",
          slingshot: "#d97706",
          hudBg: "rgba(248, 250, 252, 0.9)",
        }
      : {
          ring: "rgba(226, 232, 240, 0.11)",
          ringStrong: "rgba(226, 232, 240, 0.22)",
          trail: "rgba(226, 232, 240, 0.48)",
          probe: "#f8fafc",
          glow: "rgba(255, 255, 255, 0.22)",
          slingshot: "#f59e0b",
          hudBg: "rgba(15, 17, 24, 0.85)",
        };
  };

  const render = () => {
    const colors = getThemeColors();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    ctx.translate(cx, cy);

    // Subtle potential contour rings around the 404 singularity
    const ringRadii = [
      horizonRadius * 1.15,
      horizonRadius * 1.95,
      horizonRadius * 2.95,
      horizonRadius * 4.1,
    ];
    ringRadii.forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.setLineDash(idx % 2 === 0 ? [3, 5] : []);
      ctx.strokeStyle = idx === 0 ? colors.ringStrong : colors.ring;
      ctx.lineWidth = idx === 0 ? 1.1 : 0.85;
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // Probe orbital trails & points
    for (const p of probes) {
      if (p.trail.length > 1) {
        for (let i = 1; i < p.trail.length; i++) {
          const alpha = (i / p.trail.length) * 0.48;
          ctx.beginPath();
          ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
          ctx.lineTo(p.trail[i].x, p.trail[i].y);
          ctx.strokeStyle = colors.trail.replace(
            /[\d.]+\)$/,
            `${alpha.toFixed(2)})`,
          );
          ctx.lineWidth = 1.15;
          ctx.stroke();
        }
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 2.5, 0, Math.PI * 2);
      ctx.fillStyle = colors.glow;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = colors.probe;
      ctx.fill();
    }

    // Interactive slingshot preview vector
    if (dragStart && dragCurrent) {
      const sx = dragStart.x - cx;
      const sy = dragStart.y - cy;
      const dx = dragStart.x - dragCurrent.x;
      const dy = dragStart.y - dragCurrent.y;
      const pullLen = Math.hypot(dx, dy);

      if (pullLen > 4) {
        const capped = Math.min(180, pullLen);
        const vxDraw = (dx / pullLen) * capped;
        const vyDraw = (dy / pullLen) * capped;
        const ex = sx + vxDraw;
        const ey = sy + vyDraw;

        ctx.beginPath();
        ctx.setLineDash([4, 4]);
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = colors.slingshot;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);

        const angle = Math.atan2(vyDraw, vxDraw);
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(
          ex - 8 * Math.cos(angle - Math.PI / 6),
          ey - 8 * Math.sin(angle - Math.PI / 6),
        );
        ctx.moveTo(ex, ey);
        ctx.lineTo(
          ex - 8 * Math.cos(angle + Math.PI / 6),
          ey - 8 * Math.sin(angle + Math.PI / 6),
        );
        ctx.strokeStyle = colors.slingshot;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Crosshair at launch anchor
        ctx.beginPath();
        ctx.arc(sx, sy, 5, 0, Math.PI * 2);
        ctx.strokeStyle = colors.probe;
        ctx.lineWidth = 1;
        ctx.stroke();

        const velNorm = (capped / 110).toFixed(2);
        const prefix = main.dataset.launchLabel || "LAUNCH · v =";
        const badgeText = `${prefix} ${velNorm}`;
        ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
        const textW = ctx.measureText(badgeText).width;
        const bx = sx + 12;
        const by = sy + 18;
        ctx.fillStyle = colors.hudBg;
        ctx.fillRect(bx - 5, by - 11, textW + 10, 16);
        ctx.fillStyle = colors.slingshot;
        ctx.fillText(badgeText, bx, by);
      }
    }

    ctx.restore();
  };

  const loop = (now: number) => {
    if (signal.aborted) return;
    if (document.hidden) {
      lastTime = 0;
      rafId = requestAnimationFrame(loop);
      return;
    }
    const dt = lastTime ? Math.min(0.032, (now - lastTime) / 1000) : 1 / 60;
    lastTime = now;
    stepPhysics(dt, true);
    render();
    rafId = requestAnimationFrame(loop);
  };

  const toLocalCoords = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  main.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || activePointerId !== null) return;
      const target = e.target;
      if (target instanceof Element && target.closest("a, button, input")) {
        return;
      }
      activePointerId = e.pointerId;
      dragStart = toLocalCoords(e.clientX, e.clientY);
      dragCurrent = dragStart;
      if (reducedMotion) render();
    },
    { signal },
  );

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== activePointerId || !dragStart) return;
      dragCurrent = toLocalCoords(e.clientX, e.clientY);
      if (reducedMotion) render();
    },
    { signal },
  );

  const finishDrag = (e: PointerEvent) => {
    if (e.pointerId !== activePointerId || !dragStart) return;
    const end = toLocalCoords(e.clientX, e.clientY);
    const dx = dragStart.x - end.x;
    const dy = dragStart.y - end.y;
    const pullLen = Math.hypot(dx, dy);

    const sx = dragStart.x - cx;
    const sy = dragStart.y - cy;
    const r = Math.max(horizonRadius * 1.15, Math.hypot(sx, sy));

    let vx: number;
    let vy: number;
    if (pullLen > 6) {
      const capped = Math.min(180, pullLen);
      const vScale = Math.sqrt(gm / Math.max(horizonRadius * 1.8, r)) * 1.05;
      vx = (dx / pullLen) * (capped / 105) * vScale;
      vy = (dy / pullLen) * (capped / 105) * vScale;
    } else {
      // Quick click injects a near-circular probe automatically
      const vCirc = Math.sqrt(gm / r) * 0.96;
      vx = (-sy / r) * vCirc;
      vy = (sx / r) * vCirc;
    }

    if (probes.length >= MAX_PROBES) {
      probes.shift();
    }
    probes.push({ x: sx, y: sy, vx, vy, trail: [], radius: 2.2 });
    updateCountBadge();
    playUiTick("tick");

    activePointerId = null;
    dragStart = null;
    dragCurrent = null;
    if (reducedMotion) render();
  };

  window.addEventListener("pointerup", finishDrag, { signal });
  window.addEventListener(
    "pointercancel",
    () => {
      activePointerId = null;
      dragStart = null;
      dragCurrent = null;
      if (reducedMotion) render();
    },
    { signal },
  );

  resetBtn?.addEventListener(
    "click",
    () => {
      seedInitialProbes();
      playUiTick("confirm");
      if (reducedMotion) render();
    },
    { signal },
  );

  const resizeObserver = new ResizeObserver(() => {
    syncMetrics();
    if (reducedMotion) render();
  });
  resizeObserver.observe(main);

  syncMetrics();
  seedInitialProbes();
  render();

  if (!reducedMotion) {
    rafId = requestAnimationFrame(loop);
  }

  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    },
    { once: true },
  );
}
