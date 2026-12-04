import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  parseOptions,
  summarizeFrames,
  compareScene,
  planRuns,
  csvCell,
} from "./metrics.mjs";
import { installProbe } from "./probe.mjs";

const help = `Quasar Alpha · benchmark local A/B
npm run benchmark -- --repeats 1 --mode immediate --seconds 3
--a / --b       URLs de loopback (por defecto :4173/en/ y :4174/en/)
--a-ref / --b-ref    Etiquetas de los commits servidos (opcionales)
--mode          immediate | prefetch | both (por defecto)
--repeats       Pares por modo (5)   --cycles  Aperturas en la misma página (1)
--seconds       Segundos de escena por apertura (5)
--prefetch-ms   Espera tras hover en modo prefetch (1500)
--timeout-ms    Límite por acción de navegador (45000)
--width / --height / --dpr   Ventana lógica y densidad (1440 / 900 / 1)
--output        Directorio padre de resultados (results)
--screenshots   Captura después de medir la primera escena de cada ensayo
--executable    Ruta a Chrome/Chromium, si no quieres usar Chrome estable
--headless      Verificación de integración, no evidencia de FPS
--smoke-swiftshader  Permite WebGL por software, solo con --headless
`;

const triggerSelector = '[data-quasar-trigger="hero"]';
const dialogSelector = "#monolith-dialog[open]";

const rounded = (value) =>
  value === null || value === undefined ? null : Math.round(value * 100) / 100;
const elapsed = (a, b) =>
  Number.isFinite(a) && Number.isFinite(b) && b >= a ? b - a : null;

async function hardware(browser) {
  try {
    const session = await browser.newBrowserCDPSession();
    try {
      const { gpu } = await session.send("SystemInfo.getInfo");
      return {
        devices: gpu.devices,
        renderer: gpu.auxAttributes?.glRenderer ?? null,
        featureStatus: gpu.featureStatus ?? null,
      };
    } finally {
      await session.detach();
    }
  } catch (error) {
    return { renderer: null, unavailable: error.message };
  }
}

async function memory(session) {
  try {
    const [{ usage, total }, dom] = await Promise.all([
      session
        .send("Runtime.getHeapUsage")
        .then(({ usedSize, totalSize }) => ({
          usage: usedSize,
          total: totalSize,
        })),
      session.send("Memory.getDOMCounters"),
    ]);
    return { jsHeapUsedBytes: usage, jsHeapTotalBytes: total, ...dom };
  } catch (error) {
    return { unavailable: error.message };
  }
}

async function sample(page, doWork) {
  await page.evaluate(() => window.quasarBenchmark.startSegment());
  try {
    await doWork();
  } catch (error) {
    await page
      .evaluate(() => window.quasarBenchmark.stopSegment())
      .catch(() => {});
    throw error;
  }
  return page.evaluate(() => window.quasarBenchmark.stopSegment());
}

function summarizeSegment(segment) {
  return {
    ...summarizeFrames(segment.rows),
    longTaskCount: segment.longTasks?.length ?? null,
    longTaskMs:
      segment.longTasks?.reduce((total, { duration }) => total + duration, 0) ??
      null,
  };
}

async function runVariant(browser, config, tag, plan, outDir) {
  const result = {
    variant: tag,
    url: config.urls[tag],
    mode: plan.mode,
    pair: plan.pair,
    cycles: [],
    pageErrors: [],
    diagnostics: [],
  };
  const context = await browser.newContext({
    viewport: config.viewport,
    deviceScaleFactor: config.dpr,
    reducedMotion: "no-preference",
    colorScheme: "dark",
    serviceWorkers: "block",
  });

  try {
    await context.addInitScript(installProbe);
    const page = await context.newPage();
    page.setDefaultTimeout(config.timeoutMs);
    page.on("pageerror", (error) => {
      if (result.pageErrors.length < 30) result.pageErrors.push(error.message);
    });
    page.on("console", (message) => {
      if (
        ["error", "warning"].includes(message.type()) &&
        result.diagnostics.length < 30
      ) {
        result.diagnostics.push({ source: "console", message: message.text() });
      }
    });
    page.on("requestfailed", (request) => {
      if (result.diagnostics.length < 30)
        result.diagnostics.push({
          source: "request",
          url: request.url(),
          message: request.failure()?.errorText ?? "",
        });
    });

    const response = await page.goto(result.url, { waitUntil: "load" });
    if (!response?.ok() || page.url() !== result.url) {
      throw new Error(
        `La página no cargó exactamente como se pidió: ${response?.status() ?? "sin respuesta"} ${page.url()}`,
      );
    }
    await page.bringToFront();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const trigger = page.locator(triggerSelector);
    await trigger.waitFor({ state: "visible" });
    const cdp = await context.newCDPSession(page);
    result.before = await memory(cdp);

    for (let i = 0; i < config.cycles; i++) {
      // Move away first; a fresh context was created for each variant.
      // Subsequent cycles intentionally keep the page and its module cache.
      await page.mouse.move(
        config.viewport.width - 1,
        config.viewport.height - 1,
      );
      if (plan.mode === "prefetch") {
        await trigger.hover();
        await delay(config.prefetchMs);
      }
      await page.evaluate(() => window.quasarBenchmark.beginCycle());
      const entrance = await sample(page, async () => {
        await trigger.click();
        await page.waitForFunction(
          (dialogSelector) => {
            const dialog = document.querySelector(dialogSelector);
            const ready =
              dialog?.querySelector("[data-monolith-stage]")?.dataset
                .warpPhase === "active";
            const scene = dialog?.querySelector("[data-monolith-expedition]")
              ?.dataset.alphaStage;
            return (
              ready &&
              (scene === "active" || scene === "fallback") &&
              window.quasarBenchmark.getData().revealAt !== null
            );
          },
          dialogSelector,
          { timeout: config.timeoutMs },
        );
      });
      // Exclude the portal reveal animation and do not take screenshots while sampling.
      await delay(900);
      const scene = await sample(page, () => delay(config.seconds * 1000));
      const probe = await page.evaluate(() => window.quasarBenchmark.getData());
      if (config.screenshots && i === 0) {
        await page.screenshot({
          path: path.join(outDir, `${plan.mode}-${plan.pair}-${tag}.png`),
        });
      }
      const activeMemory = await memory(cdp);
      await page.keyboard.press("Escape");
      await page.locator(dialogSelector).waitFor({ state: "hidden" });
      await delay(500);
      const afterClose = await memory(cdp);
      const afterProbe = await page.evaluate(() =>
        window.quasarBenchmark.getData(),
      );
      result.cycles.push({
        cycle: i + 1,
        state: probe.state,
        clickToOpenMs: elapsed(probe.clickAt, probe.openAt),
        clickToRevealMs: elapsed(probe.clickAt, probe.revealAt),
        entrance: summarizeSegment(entrance),
        scene: summarizeSegment(scene),
        activeMemory,
        afterClose,
        measurementLostContexts: probe.contextLosses.filter(
          ({ which }) => which === "scene",
        ).length,
        contextLosses: afterProbe.contextLosses,
        visibilityChanges: afterProbe.visibilityChanges,
        trace: { entrance, scene },
      });
    }
  } catch (error) {
    result.error = error.message;
  } finally {
    await context.close();
  }
  return result;
}

function toCsv(experiments) {
  const keys = [
    "scenario",
    "pair",
    "variant",
    "cycle",
    "state",
    "click_to_open_ms",
    "click_to_reveal_ms",
    "scene_raf_hz",
    "scene_raf_p95_ms",
    "scene_raf_p99_ms",
    "scene_over_50_ms_pct",
    "scene_long_tasks",
    "drawing_buffers",
    "active_js_heap_bytes",
    "closed_js_heap_bytes",
    "unexpected_scene_context_losses",
    "error",
  ];
  const rows = experiments.flatMap((group) =>
    group.variants.flatMap((v) =>
      v.cycles.length
        ? v.cycles.map((c) => [
            group.mode,
            group.pair,
            v.variant,
            c.cycle,
            c.state,
            rounded(c.clickToOpenMs),
            rounded(c.clickToRevealMs),
            rounded(c.scene.callbackHz),
            rounded(c.scene.p95Ms),
            rounded(c.scene.p99Ms),
            rounded(c.scene.over50Pct),
            c.scene.longTaskCount,
            c.scene.buffers.join("|"),
            c.activeMemory.jsHeapUsedBytes,
            c.afterClose.jsHeapUsedBytes,
            c.measurementLostContexts,
            v.error,
          ])
        : [
            [
              group.mode,
              group.pair,
              v.variant,
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              v.error,
            ],
          ],
    ),
  );
  return (
    [keys, ...rows].map((row) => row.map(csvCell).join(",")).join("\n") + "\n"
  );
}

async function main() {
  const config = parseOptions(process.argv.slice(2));
  if (config.help) {
    console.log(help);
    return;
  }
  const { chromium } = await import("playwright-core");
  const stamp = new Date().toISOString().replaceAll(":", "-").replace(".", "-");
  const outDir = path.resolve(config.output, stamp);
  await mkdir(path.dirname(outDir), { recursive: true });
  await mkdir(outDir);
  const browser = await chromium.launch({
    ...(config.executable
      ? { executablePath: config.executable }
      : { channel: "chrome" }),
    headless: config.headless,
    args: config.swiftshader
      ? [
          "--enable-unsafe-swiftshader",
          "--use-gl=angle",
          "--use-angle=swiftshader",
        ]
      : [],
  });

  const report = {
    schema: 1,
    startedAt: new Date().toISOString(),
    node: process.version,
    os: `${os.platform()} ${os.release()} ${os.arch()}`,
    browser: browser.version(),
    config,
    hardware: await hardware(browser),
    experiments: [],
  };
  const softwareGpu = Boolean(
    report.hardware.renderer &&
    /swiftshader|llvmpipe|software|warp renderer/i.test(
      report.hardware.renderer,
    ),
  );
  try {
    for (const plan of planRuns(config.modes, config.repeats)) {
      const variants = [];
      for (const tag of plan.order) {
        console.log(`${plan.mode} · par ${plan.pair} · ${tag}`);
        const variant = await runVariant(browser, config, tag, plan, outDir);
        variants.push(variant);
        if (variant.error) console.error(variant.error);
        if (variant.pageErrors.length)
          console.error(variant.pageErrors.join("\n"));
      }
      const comparison = compareScene(
        variants.find((v) => v.variant === "A"),
        variants.find((v) => v.variant === "B"),
        { headless: config.headless, softwareGpu },
      );
      report.experiments.push({ ...plan, variants, comparison });
      await writeFile(
        path.join(outDir, "report.json"),
        JSON.stringify(report, null, 2) + "\n",
      );
      await writeFile(
        path.join(outDir, "samples.csv"),
        toCsv(report.experiments),
      );
    }
  } finally {
    await browser.close();
  }
  console.log(`Resultados: ${outDir}`);
  if (config.headless || softwareGpu)
    console.log(
      "Solo smoke test: no usar estos números como evidencia de rendimiento de la GPU.",
    );
  if (
    report.experiments.some((e) =>
      e.variants.some(
        (v) =>
          v.error ||
          v.pageErrors.length ||
          v.cycles.some(
            (c) => c.state !== "active" || c.measurementLostContexts,
          ),
      ),
    )
  ) {
    console.error(
      "Hubo errores, fallback o pérdida de contexto de escena. Revisa report.json.",
    );
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
