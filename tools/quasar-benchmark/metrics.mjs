import { parseArgs } from "node:util";

export function parseOptions(args) {
  const { values } = parseArgs({
    args,
    options: {
      a: { type: "string", default: "http://127.0.0.1:4173/en/" },
      b: { type: "string", default: "http://127.0.0.1:4174/en/" },
      "a-ref": { type: "string" },
      "b-ref": { type: "string" },
      repeats: { type: "string", default: "5" },
      cycles: { type: "string", default: "1" },
      seconds: { type: "string", default: "5" },
      "prefetch-ms": { type: "string", default: "1500" },
      "timeout-ms": { type: "string", default: "45000" },
      width: { type: "string", default: "1440" },
      height: { type: "string", default: "900" },
      dpr: { type: "string", default: "1" },
      mode: { type: "string", default: "both" },
      output: { type: "string", default: "results" },
      executable: { type: "string" },
      screenshots: { type: "boolean" },
      headless: { type: "boolean" },
      "smoke-swiftshader": { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) return { help: true };

  const integer = (name, min, max) => {
    const n = Number(values[name]);
    if (
      !/^\d+$/.test(values[name]) ||
      !Number.isSafeInteger(n) ||
      n < min ||
      n > max
    ) {
      throw new Error(`--${name} debe ser un entero entre ${min} y ${max}.`);
    }
    return n;
  };

  const local = (value) => {
    const url = new URL(value);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.hash
    ) {
      throw new Error(
        "El benchmark requiere una URL HTTP(S) de loopback, sin credenciales ni fragmentos.",
      );
    }
    return url;
  };

  const a = local(values.a);
  const b = local(values.b);
  if (a.origin === b.origin)
    throw new Error("A y B deben usar servidores/puertos distintos.");
  if (a.pathname !== b.pathname || a.search !== b.search) {
    throw new Error(
      "A y B deben usar la misma ruta e idioma, con la misma consulta.",
    );
  }
  const dpr = Number(values.dpr);
  if (!Number.isFinite(dpr) || dpr < 0.5 || dpr > 3) {
    throw new Error("--dpr debe estar entre 0.5 y 3.");
  }
  if (!["immediate", "prefetch", "both"].includes(values.mode)) {
    throw new Error("Usa --mode immediate, prefetch o both.");
  }
  if (values["smoke-swiftshader"] && !values.headless) {
    throw new Error(
      "--smoke-swiftshader requiere --headless y nunca mide la GPU de destino.",
    );
  }
  return {
    urls: { A: a.href, B: b.href },
    refs: { A: values["a-ref"] ?? null, B: values["b-ref"] ?? null },
    modes: values.mode === "both" ? ["immediate", "prefetch"] : [values.mode],
    repeats: integer("repeats", 1, 30),
    cycles: integer("cycles", 1, 20),
    seconds: integer("seconds", 1, 60),
    prefetchMs: integer("prefetch-ms", 0, 10000),
    timeoutMs: integer("timeout-ms", 3000, 120000),
    viewport: {
      width: integer("width", 1024, 3840),
      height: integer("height", 600, 2160),
    },
    dpr,
    output: values.output,
    executable: values.executable,
    screenshots: Boolean(values.screenshots),
    headless: Boolean(values.headless),
    swiftshader: Boolean(values["smoke-swiftshader"]),
  };
}

export function percentile(sorted, fraction) {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * fraction;
  const lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
}

export function summarizeFrames(rows) {
  const intervals = rows
    .slice(1)
    .map(({ t }, i) => t - rows[i].t)
    .filter((ms) => Number.isFinite(ms) && ms > 0);
  const sorted = intervals.slice().sort((a, b) => a - b);
  const buffers = [
    ...new Set(
      rows
        .filter(({ width, height }) => width > 0 && height > 0)
        .map(({ width, height }) => `${width}×${height}`),
    ),
  ];
  const sum = intervals.reduce((acc, x) => acc + x, 0);
  return {
    intervals: intervals.length,
    callbackHz: sum > 0 ? (1000 * intervals.length) / sum : null,
    p50Ms: percentile(sorted, 0.5),
    p95Ms: percentile(sorted, 0.95),
    p99Ms: percentile(sorted, 0.99),
    over50Pct: intervals.length
      ? (100 * intervals.filter((x) => x > 50).length) / intervals.length
      : null,
    buffers,
    missingBufferFrames: rows.filter(
      ({ width, height }) => !(width > 0 && height > 0),
    ).length,
    hiddenFrames: rows.filter(({ visibility }) => visibility !== "visible")
      .length,
  };
}

export function planRuns(modes, repeats) {
  return modes.flatMap((mode, modeIndex) =>
    Array.from({ length: repeats }, (_, index) => ({
      mode,
      pair: index + 1,
      order: (index + modeIndex) % 2 === 0 ? ["A", "B"] : ["B", "A"],
    })),
  );
}

export function compareScene(a, b, { headless, softwareGpu }) {
  const A = a?.cycles[0];
  const B = b?.cycles[0];
  const reasons = [];
  if (headless || softwareGpu)
    reasons.push("smoke_or_software_not_hardware_evidence");
  if (
    !A ||
    !B ||
    a.error ||
    b.error ||
    a.pageErrors.length ||
    b.pageErrors.length ||
    A.state !== "active" ||
    B.state !== "active"
  ) {
    reasons.push("missing_active_webgl_or_page_error");
  }
  if (A && B) {
    if (A.measurementLostContexts || B.measurementLostContexts)
      reasons.push("unexpected_context_loss");
    if (
      A.scene.hiddenFrames ||
      B.scene.hiddenFrames ||
      [...A.visibilityChanges, ...B.visibilityChanges].some(
        ({ state }) => state !== "visible",
      )
    )
      reasons.push("page_hidden");
    if (A.scene.intervals < 10 || B.scene.intervals < 10)
      reasons.push("too_few_samples");
    if (
      A.scene.missingBufferFrames ||
      B.scene.missingBufferFrames ||
      A.scene.buffers.length !== 1 ||
      B.scene.buffers.length !== 1 ||
      A.scene.buffers[0] !== B.scene.buffers[0]
    ) {
      reasons.push("drawing_buffers_differ_or_adapted");
    }
  }
  return {
    supported: reasons.length === 0,
    reasons,
    deltaRafP95Ms: reasons.length ? null : B.scene.p95Ms - A.scene.p95Ms,
  };
}

export const csvCell = (value) => {
  if (value === null || value === undefined) return "";
  const s = String(value);
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
