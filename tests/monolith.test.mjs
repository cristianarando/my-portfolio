import assert from "node:assert/strict";
import { access, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { JSDOM } from "jsdom";
import { withDomGlobals } from "./scroll-dom.mjs";
import { initMonolithPortal } from "../src/scripts/monolith/portal-loader.ts";
import { mountMonolith } from "../src/scripts/monolith/mount-monolith.ts";
import sharp from "sharp";
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderLib,
  Vector3,
} from "three";
import { RockField } from "../src/scripts/monolith/scene/rocks.js";
import {
  ContactDust,
  FLASH,
} from "../src/scripts/monolith/scene/contactDust.js";
import {
  CameraRig,
  fractureViewingDistance,
} from "../src/scripts/monolith/scene/CameraRig.js";
import { ScrollTravel } from "../src/scripts/monolith/scene/ScrollTravel.js";
import {
  createSceneSession,
  prepareScenePrograms,
} from "../src/scripts/monolith/scene/session.js";
import { createStrata } from "../src/scripts/monolith/scene/strata.js";
import {
  createLightHistory,
  createSurfaceSignals,
} from "../src/scripts/monolith/scene/surfaceSignals.js";
import {
  echoBeats,
  recordSignalChange,
  SAND_CHORDS,
} from "../src/scripts/monolith/signal-rhythm.ts";
import { monolith as enMonolith } from "../src/i18n/locales/en/monolith.ts";
import { monolith as esMonolith } from "../src/i18n/locales/es/monolith.ts";
import { monolith as deMonolith } from "../src/i18n/locales/de/monolith.ts";
import { monolith as ruMonolith } from "../src/i18n/locales/ru/monolith.ts";
import { monolith as jaMonolith } from "../src/i18n/locales/ja/monolith.ts";

async function collectFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? collectFiles(full) : full;
    }),
  );
  return nested.flat();
}

test("Astro swaps release the Quasar shortcut until the home portal returns", async (t) => {
  const home = '<template id="quasar-desktop-template"></template>';
  const dom = new JSDOM(`<body>${home}</body>`, {
    url: "https://example.test/es/#projects",
  });
  const desktop = Object.assign(new dom.window.EventTarget(), {
    matches: true,
  });
  const media = t.mock.fn(() => desktop);
  await withDomGlobals(dom, media, () => {
    t.mock.property(globalThis, "AbortController", window.AbortController);
    t.mock.property(globalThis, "Event", window.Event);
    const enabled = () =>
      document.documentElement.hasAttribute("data-quasar-desktop");
    const navigate = (path, content) => {
      document.dispatchEvent(new Event("astro:before-swap"));
      window.history.pushState(null, "", path);
      document.body.innerHTML = content;
      document.dispatchEvent(new Event("astro:page-load"));
    };

    initMonolithPortal();
    document.dispatchEvent(new Event("astro:page-load"));
    assert.equal(enabled(), true);
    navigate("/es/projects/", '<span data-quasar-id="alpha"></span>');
    desktop.dispatchEvent(new Event("change"));
    assert.equal(enabled(), false);
    const queries = media.mock.callCount();
    window.dispatchEvent(new Event("launch-quasar-monolith"));
    assert.equal(media.mock.callCount(), queries);
    navigate("/es/#projects", home);
    assert.equal(enabled(), true);
  });
});

test("closing during shader compilation stops polling before renderer disposal", async () => {
  const controller = new AbortController();
  let markPolled;
  const firstPoll = new Promise((resolve) => {
    markPolled = resolve;
  });
  let checks = 0;
  const renderer = {
    compile() {},
    info: {
      programs: [
        {
          isReady() {
            checks++;
            markPolled();
            return false;
          },
        },
      ],
    },
  };
  const pending = prepareScenePrograms(renderer, {}, {}, controller.signal);
  await firstPoll;
  controller.abort();
  renderer.info = null;
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(checks, 1);

  let remaining = 2;
  renderer.info = { programs: [{ isReady: () => --remaining === 0 }] };
  await prepareScenePrograms(renderer, {}, {}, new AbortController().signal);
  assert.equal(remaining, 0);
});

test("WebGL2 without a renderable HDR color target takes the static path", async (t) => {
  const { window } = new JSDOM(`<main data-monolith-expedition>
    <canvas data-monolith-gl></canvas><svg class="hidden" data-monolith-static></svg>
    <button data-monolith-travel></button>
    <button data-monolith-reorbit></button>
  </main>`);
  const { document } = window;
  t.after(() => window.close());
  for (const name of ["AbortController", "document"]) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: window[name],
    });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  const queried = [];
  const context = {
    getExtension(name) {
      queried.push(name);
      return null;
    },
    isContextLost: () => false,
  };
  t.mock.method(document.querySelector("canvas"), "getContext", () => context);
  const ready = t.mock.fn();
  const cleanup = mountMonolith({
    container: document.body,
    audio: { dispose() {} },
    whenCrossed: Promise.resolve(),
    onSceneReady: ready,
    onProgress() {},
  });
  assert.deepEqual(queried, [
    "EXT_color_buffer_float",
    "EXT_color_buffer_half_float",
  ]);
  await Promise.resolve();
  assert.equal(ready.mock.callCount(), 1);
  const expedition = document.querySelector("main");
  const travel = document.querySelector("[data-monolith-travel]");
  assert.equal(expedition.dataset.alphaStage, "fallback");
  assert.equal(travel.textContent, "Cross the Rift");
  travel.click();
  assert.equal(expedition.dataset.alphaStage, "outro");
  document.querySelector("[data-monolith-reorbit]").click();
  assert.equal(travel.textContent, "Approach");
  travel.click();
  assert.equal(travel.textContent, "Cross the Rift");
  assert.equal(expedition.dataset.atRift, "false");
  assert.equal(
    document.querySelector("svg").classList.contains("hidden"),
    false,
  );
  cleanup();
  assert.equal(expedition.dataset.atRift, undefined);
  travel.click();
  assert.equal(expedition.dataset.alphaStage, "loading");
});

test("arrival keeps the monolith's front in frame from the first shot", () => {
  const faceAzimuth = -0.34;
  const faceNormal = new Vector3(
    Math.sin(faceAzimuth),
    0,
    Math.cos(faceAzimuth),
  );
  for (const aspect of [16 / 9, 9 / 16]) {
    const camera = new PerspectiveCamera(34, aspect, 0.1, 400);
    const rig = new CameraRig(camera, {
      target: new Vector3(0, 1.9, 0),
      distance: 13,
      elevation: 0.035,
      drift: 0,
    });
    for (const remaining of [1, 0.5, 0]) {
      rig.frameArrival(faceAzimuth, remaining);
      rig.update(0);
      camera.updateMatrixWorld();
      const sightline = camera.position.clone().sub(rig.target).normalize();
      assert.ok(sightline.dot(faceNormal) > 0.7, "face remains broadside");
      for (const x of [-0.8, 0.8]) {
        for (const y of [0, 3.6]) {
          const corner = new Vector3(x, y, 0.2)
            .applyAxisAngle(new Vector3(0, 1, 0), faceAzimuth)
            .project(camera);
          assert.ok(Math.abs(corner.x) < 1 && Math.abs(corner.y) < 1);
          assert.ok(corner.z > -1 && corner.z < 1);
        }
      }
    }
  }
});

test("the final approach preserves native fracture detail and clears the raised lips", () => {
  const camera = new PerspectiveCamera(34, 1, 0.1, 400);
  const faceHeight = 3.6;
  const mapHeight = 4608;
  const maxLipOffset = 0.105 * 0.42;
  let previousDistance = Infinity;
  for (const dive of [0, 0.4, 0.8, 0.95, 1]) {
    const distance = fractureViewingDistance(dive);
    const viewHeight = 2 * distance * Math.tan((camera.fov * Math.PI) / 360);
    const nearPlane = Math.min(camera.near, distance * 0.25);
    assert.ok(
      distance < previousDistance,
      "scroll steadily advances the camera",
    );
    assert.ok(
      distance - nearPlane > maxLipOffset,
      "cut faces stay in front of the camera",
    );
    assert.ok(
      (viewHeight / faceHeight) * mapHeight >= 128,
      "enough native texels remain visible at full magnification",
    );
    previousDistance = distance;
  }
});

test("rock levitation records floor impacts and returns cleanly to rest", () => {
  const field = new RockField({
    count: 2,
    material: new MeshBasicMaterial(),
    shapes: [{ geometry: new BoxGeometry() }],
    heightFn: () => 2,
    liftRange: [1, 1],
    seed: 31,
    placement: () => ({ x: 3, z: -2, scale: 0.35 }),
  });
  field.position.set(10, 1, 5);
  field.setGravity(false);
  const dt = 1 / 60;
  for (let tick = 0; tick < 240; tick++) {
    field.update(dt, tick * dt);
    assert.equal(field.impactCount, 0);
  }
  assert.ok(field.levitation > 0.8);

  field.setGravity(true);
  const speeds = [];
  for (let tick = 240; tick < 900; tick++) {
    field.update(dt, tick * dt);
    for (const hit of field.impacts.slice(0, field.impactCount)) {
      assert.deepEqual(hit.position.toArray(), [13, 3, 3]);
      assert.equal(hit.size, 0.35);
      assert.equal(hit.energy, hit.size ** 3 * hit.speed ** 2);
      speeds.push(hit.speed);
    }
  }
  assert.ok(speeds.length >= 2);
  assert.ok(speeds.at(-1) < speeds[0], "rebound loses velocity");
  assert.equal(field.levitation, 0);
  assert.equal(field.moving, false);
  assert.equal(field.impactCount, 0);
});

test("occluded dust stays hidden on return until a new impact", () => {
  const dust = new ContactDust(new Scene(), () => 0);
  const flash = () =>
    dust.emit(FLASH, 0, 1, 0, 0, 0, 0, 0.01, 1, new Vector3(1, 1, 1));
  flash();
  dust.update(0.1);
  assert.ok(dust.cloud.visible && dust.opacity[0] > 0);
  dust.update(0.1, 0);
  dust.update(0.1);
  assert.equal(dust.cloud.visible, false);
  flash();
  dust.update(0.1);
  assert.equal(dust.opacity[0], 0);
  assert.ok(dust.cloud.visible && dust.opacity[1] > 0);
  dust.dispose();
});

test("the projected shadow follows the previous light position only once", () => {
  const delayed = createLightHistory(0.5);
  assert.equal(delayed(0, -1), -1);
  assert.equal(delayed(0.25, 0), -1);
  assert.equal(delayed(0.625, 1), -0.5);
  assert.equal(delayed(1.25, 1), 1);

  const scene = new Scene();
  const light = new Vector3();
  const update = createSurfaceSignals(
    scene,
    { uAnomaly: { value: light } },
    null,
  );
  const [star] = scene.children;
  update(1, false, 0, 1);
  assert.equal(star.visible, false);
  update(2, true, 0, -1);
  update(2.4, true, 0, 1);
  assert.ok(star.visible && star.position.x > 0);
  assert.deepEqual(light.toArray(), [1, 1, -1]);
  update(3, false, 0, 1);
  assert.equal(light.z, 1);
  update(9, false, 0, -1);
  update(10, true, 0, 1);
  assert.equal(light.x, 0);
  assert.equal(star.visible, false);
});

test("Doppler Echo replays signal intervals and abort cleans up strata", () => {
  const phrase = [];
  recordSignalChange(phrase, 10);
  recordSignalChange(phrase, 10.5);
  recordSignalChange(phrase, 10.75);
  assert.deepEqual(echoBeats(phrase), [0.55, 1.05, 1.3]);

  const scene = new Scene();
  const monolith = new Group();
  const faceMesh = new Mesh(
    new PlaneGeometry(1.6, 3.6),
    new MeshBasicMaterial(),
  );
  scene.add(monolith);
  monolith.add(faceMesh);
  const camera = new PerspectiveCamera();
  camera.position.z = 9;
  camera.updateMatrixWorld();

  const pulses = [];
  const chords = [];
  const resonanceUniform = new Vector3();
  const field = {
    impactCount: 0,
    waves: 0,
    strikeWave() {
      this.waves++;
    },
  };
  let now = 0;
  const strata = createStrata({
    scene,
    monolith,
    faceMesh,
    width: 1.6,
    height: 3.6,
    depth: 0.4,
    fracturePoint: new Vector3(),
    groundHeight: () => 0,
    resonanceUniform,
    audio: {
      resonate(mode) {
        chords.push(SAND_CHORDS[mode]);
      },
      signalPulse(mode) {
        pulses.push([mode, now]);
      },
    },
    rockFields: [field],
    reducedMotion: true,
  });

  const controller = new AbortController();
  const session = createSceneSession(controller.signal);
  session.own(strata.dispose);
  const frame = (stamp) => {
    now = stamp;
    return strata.update(
      1 / 60,
      { progress: 0.3, suspended: false, camera },
      now,
    );
  };

  strata.selectFrequency(1, 10);
  strata.selectFrequency(0, 10.5);
  strata.selectFrequency(2, 10.75);
  for (const stamp of [11.29, 11.31, 11.79, 11.81, 12.04, 12.06]) frame(stamp);
  assert.deepEqual(pulses, [
    [2, 11.31],
    [2, 11.81],
    [2, 12.06],
  ]);
  assert.equal(field.waves, 3);
  assert.equal(faceMesh.visible, false);
  assert.deepEqual(chords, [[408, 612]]);
  assert.equal(resonanceUniform.x, 6);
  assert.equal(resonanceUniform.y, 9);
  assert.ok(resonanceUniform.z > 0);

  strata.selectFrequency(0, 13);
  frame(13.1);
  assert.deepEqual(chords[1], [136, 204]);
  strata.selectFrequency(0, 13.15);
  frame(13.2);
  assert.deepEqual(chords[2], [136, 204]);
  strata.selectFrequency(2, 13.25);
  controller.abort();
  assert.deepEqual(frame(13.81), { shake: 0, pulse: 0 });
  assert.equal(field.waves, 3);
  assert.equal(pulses.length, 3);
  assert.equal(chords.length, 3);
  assert.equal(faceMesh.visible, true);
  assert.deepEqual(monolith.children, [faceMesh]);
  assert.throws(() => session.check(), { name: "AbortError" });
});

test("reduced-motion scroll normalizes wheel units and detaches on abort", () => {
  const element = Object.assign(new EventTarget(), {
    clientHeight: 600,
    ownerDocument: {
      defaultView: { getComputedStyle: () => ({ lineHeight: "20px" }) },
    },
  });
  const controller = new AbortController();
  const travel = new ScrollTravel({
    element,
    signal: controller.signal,
    length: 1000,
    reducedMotion: true,
  });
  function wheel(deltaY, deltaMode = 0, ctrlKey = false) {
    const event = Object.assign(new Event("wheel", { cancelable: true }), {
      deltaY,
      deltaMode,
      ctrlKey,
    });
    element.dispatchEvent(event);
    travel.update(1 / 60);
    return event;
  }
  assert.equal(wheel(200).defaultPrevented, true);
  assert.equal(travel.progress, 0.2);
  assert.equal(wheel(900, 0, true).defaultPrevented, false);
  assert.equal(travel.progress, 0.2);
  wheel(3, 1);
  assert.equal(travel.progress, 0.26);
  wheel(1, 2);
  assert.equal(travel.progress, 0.86);
  element.clientHeight = 400;
  wheel(-1, 2);
  assert.equal(travel.progress, 0.46);
  travel.seek(3);
  travel.update(1 / 60);
  assert.equal(travel.progress, 1);
  controller.abort();
  assert.equal(wheel(-900).defaultPrevented, false);
  assert.equal(travel.progress, 1);
});

test("monolith i18n dictionaries match English keys across all 5 languages", () => {
  const expectedKeys = Object.keys(enMonolith).sort();
  for (const [locale, dict] of Object.entries({
    es: esMonolith,
    de: deMonolith,
    ru: ruMonolith,
    ja: jaMonolith,
  })) {
    assert.deepEqual(
      Object.keys(dict).sort(),
      expectedKeys,
      `${locale}: monolith keys match English`,
    );
    for (const key of expectedKeys) {
      assert.ok(
        dict[key].trim().length > 0,
        `${locale}: monolith.${key} must be non-empty`,
      );
    }
  }
});

test("public/monolith assets are self-consistent, zero-JPEG-in-glTF, and within budget", async () => {
  const root = path.resolve("public/monolith");
  const files = await collectFiles(root);
  assert.ok(files.length > 0, "public/monolith has assets");

  let totalBytes = 0;
  for (const file of files) {
    totalBytes += (await stat(file)).size;
  }

  const deferred = [
    path.join(root, "landscape/light.bin"),
    path.join(root, "monolith/front_a.webp"),
    path.join(root, "monolith/front_b.webp"),
    path.join(root, "monolith/front_a_light.webp"),
    path.join(root, "monolith/front_b_light.webp"),
  ];
  let deferredBytes = 0;
  for (const file of deferred) {
    await access(file);
    deferredBytes += (await stat(file)).size;
  }

  const initialBytes = totalBytes - deferredBytes;
  for (const name of ["front_a", "front_b"]) {
    for (const [suffix, width, height] of [
      ["_preview", 512, 1152],
      ["_light", 1024, 2304],
      ["", 2048, 4608],
    ]) {
      const info = await sharp(
        path.join(root, "monolith", name + suffix + ".webp"),
      ).metadata();
      assert.deepEqual(
        [info.width, info.height],
        [width, height],
        name + suffix,
      );
    }
  }
  assert.ok(
    initialBytes < 3.1 * 1024 * 1024,
    `Initial balanced asset payload (${(initialBytes / (1024 * 1024)).toFixed(2)} MiB) must be < 3.1 MiB`,
  );
  assert.ok(
    totalBytes < 4.3 * 1024 * 1024,
    `Total monolith assets (${(totalBytes / (1024 * 1024)).toFixed(2)} MiB) must be < 4.3 MiB`,
  );

  // Verify required maps & rock glTF references
  for (const rel of [
    "landscape/balanced.bin",
    "landscape/light.bin",
    "monolith/front_a_preview.webp",
    "monolith/front_b_preview.webp",
    "monolith/rock_detail.webp",
    "monolith/m104.webp",
    "ph/moon_dusted_01/diff.webp",
    "ph/moon_dusted_01/nor.webp",
    "ph/moon_dusted_01/rough.webp",
    "ph/rock_08/diff.webp",
    "ph/rock_08/rough.webp",
  ]) {
    await access(path.join(root, rel));
  }

  const gltfs = files.filter((f) => f.endsWith(".gltf"));
  assert.equal(gltfs.length, 4, "4 rock glTF models present");
  for (const gltfPath of gltfs) {
    const dir = path.dirname(gltfPath);
    const gltf = JSON.parse(await readFile(gltfPath, "utf8"));
    for (const buf of gltf.buffers ?? []) {
      await access(path.join(dir, buf.uri));
    }
    for (const img of gltf.images ?? []) {
      assert.ok(
        !img.uri.endsWith(".jpg") && !img.uri.endsWith(".jpeg"),
        `${path.basename(gltfPath)} must reference WebP, got ${img.uri}`,
      );
      await access(path.join(dir, img.uri));
    }
  }
});

test("monolith frontMaterial and bodyMaterial inject valid GLSL hooks into ShaderLib.physical", async () => {
  const [monolithSource, basaltSource, portalCssSource, scriptFiles] =
    await Promise.all([
      readFile(
        path.resolve("src/scripts/monolith/scene/createMonolith.js"),
        "utf8",
      ),
      readFile(
        path.resolve("src/scripts/monolith/shaders/basalt.glsl"),
        "utf8",
      ),
      readFile(path.resolve("src/assets/monolith-portal.css"), "utf8"),
      collectFiles(path.resolve("src/scripts/monolith")),
    ]);

  // Guard every single-block vec2 GLSL helper against invalid .z/.w swizzles on its vec2 parameter
  for (const file of scriptFiles) {
    const src = await readFile(file, "utf8");
    for (const match of src.matchAll(
      /\bfloat\s+\w+\(\s*vec2\s+(\w+)\s*\)\s*\{([^{}]*)\}/g,
    )) {
      const [, param, body] = match;
      assert.equal(
        new RegExp(`\\b${param}\\.[zw]\\b`).test(body),
        false,
        `${path.basename(file)} must not access .z/.w on vec2 ${param}`,
      );
    }
  }

  assert.match(
    basaltSource,
    /float stH\(vec2 p\)\s*\{[^}]*\(p3\.x \+ p3\.y\) \* p3\.z/s,
  );
  assert.match(
    monolithSource,
    /float fh12\(vec2 p\)\s*\{[^}]*\(p3\.x \+ p3\.y\) \* p3\.z/s,
  );
  assert.ok(monolithSource.includes("float fracDD("));
  assert.ok(monolithSource.includes("if (uDetailK > 0.0) {"));
  assert.ok(monolithSource.includes("stoneTone(vStoneP"));
  assert.ok(monolithSource.includes("totalEmissiveRadiance ="));

  const combinedPhysicalShader =
    ShaderLib.physical.vertexShader + "\n" + ShaderLib.physical.fragmentShader;
  const hooks = new Set(monolithSource.match(/#include <[a-z0-9_]+>/g) ?? []);
  assert.ok(hooks.has("#include <emissivemap_fragment>"));
  assert.ok(hooks.has("#include <dithering_fragment>"));
  for (const hook of hooks) {
    assert.ok(
      combinedPhysicalShader.includes(hook),
      `ShaderLib.physical must expose ${hook}`,
    );
  }

  assert.match(
    portalCssSource,
    /\.monolith-readings dd\s*\{[^}]*text-transform:\s*none;/s,
  );
});

test("desktop portal defers runtime chunks and avoids hot-path reflows and shader work", async () => {
  const [
    portalSource,
    portalLoaderSource,
    desktopPortalSource,
    warpSource,
    lensSource,
    basaltSource,
    monolithSource,
    audioSource,
    heroSource,
    layoutSource,
    heroCosmicSource,
    rigSource,
  ] = await Promise.all([
    readFile(path.resolve("src/components/ui/MonolithPortal.astro"), "utf8"),
    readFile(path.resolve("src/scripts/monolith/portal-loader.ts"), "utf8"),
    readFile(path.resolve("src/scripts/monolith/desktop-portal.ts"), "utf8"),
    readFile(path.resolve("src/scripts/monolith/warp-flight.ts"), "utf8"),
    readFile(path.resolve("src/scripts/monolith/scene/lens.js"), "utf8"),
    readFile(path.resolve("src/scripts/monolith/shaders/basalt.glsl"), "utf8"),
    readFile(
      path.resolve("src/scripts/monolith/scene/createMonolith.js"),
      "utf8",
    ),
    readFile(path.resolve("src/scripts/monolith/monolith-audio.ts"), "utf8"),
    readFile(path.resolve("src/components/sections/Hero.astro"), "utf8"),
    readFile(path.resolve("src/layouts/Layout.astro"), "utf8"),
    readFile(path.resolve("src/scripts/hero-cosmic.ts"), "utf8"),
    readFile(path.resolve("src/scripts/monolith/scene/CameraRig.js"), "utf8"),
  ]);

  // Eager desktop activation must stay synchronous without importing or cloning dialog upfront.
  assert.ok(portalSource.includes("MonolithStaticPlate"));
  assert.ok(portalSource.includes("MonolithHud"));
  assert.ok(portalSource.includes("MonolithOutro"));
  assert.ok(portalSource.includes("initMonolithPortal"));
  assert.ok(portalLoaderSource.includes("const enable = () => {"));
  assert.ok(
    !portalLoaderSource.includes("const sync = async"),
    "desktop availability check must remain synchronous",
  );
  assert.ok(
    portalLoaderSource.includes("createGestureAudioContext"),
    "cold clicks unlock Web Audio synchronously within user gesture",
  );
  assert.ok(desktopPortalSource.includes("new MonolithAudio(audioContext)"));
  assert.ok(
    warpSource.includes('getExtension("WEBGL_lose_context")?.loseContext()'),
  );

  // Unused UnrealBloomPass is pruned and full-screen post-processing noise is edge-gated.
  assert.equal(lensSource.includes("UnrealBloomPass"), false);
  const lensNoiseMatch = lensSource.match(
    /if \(edge > 0\.002\)\s*\{[^}]*vnoise\(/s,
  );
  assert.ok(
    lensNoiseMatch,
    "LensShader vnoise distortion runs only when lens pull is active",
  );

  // Basalt fractal octaves bail out cleanly once subpixel or smooth.
  assert.ok(basaltSource.includes("if (vis <= 0.0) break;"));
  assert.ok(monolithSource.includes("if (fM > 0.001)"));
  assert.ok(monolithSource.includes("if (vis <= 0.0) break;"));

  // Web Audio caches noise buffer, trims reverb tail, and drops dead awaken().
  assert.ok(audioSource.includes("private getNoiseBuffer()"));
  assert.equal(audioSource.includes("awaken("), false);

  // Pointer handlers stay modular and avoid per-event layout reads and idle Hero updates.
  assert.ok(heroSource.includes("HeroCosmicSky"));
  assert.ok(layoutSource.includes("QuasarAlphaTrigger"));
  assert.equal(heroCosmicSource.includes("quasar.offsetWidth"), false);
  assert.equal(portalLoaderSource.includes("offsetWidth"), false);
  assert.ok(heroCosmicSource.includes('dataset.monolithOpen === "true"'));
  assert.ok(rigSource.includes("setRect(rect)"));
});
