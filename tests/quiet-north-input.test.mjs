import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { QN } from "../src/games/quiet-north/world.js";
import copy from "../src/games/quiet-north/locales/en.json" with { type: "json" };

test("Data saving disables movie downloads even when a manual graphics preset was saved", async (t) => {
  const dom = new JSDOM(
    `<div id="splash"><button id="enter"></button><button id="options"></button></div>
     <button id="resume"></button><button id="exit"></button>
     <div id="settings">
       <input type="radio" name="quality" value="low" checked />
       <input type="radio" name="quality" value="high" />
       <input type="checkbox" name="cinema" checked />
       <input type="checkbox" name="reduced" />
       <input type="checkbox" name="flashes" />
       <input type="checkbox" name="assist" />
       <div id="live-note"></div><div id="assist-note"></div>
     </div>`,
    { url: "https://example.org/es/quiet-north/" },
  );
  const { window } = dom;
  const { document, localStorage, AbortController } = window;
  localStorage.setItem("qn:quality", "high");
  for (const [key, value] of Object.entries({
    window,
    document,
    localStorage,
    AbortController,
    navigator: { userAgent: "Desktop", connection: { saveData: true } },
    matchMedia: (q) => ({ matches: q.includes("pointer: fine") }),
  })) {
    const prev = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (prev) Object.defineProperty(globalThis, key, prev);
      else delete globalThis[key];
    });
  }
  t.after(() => window.close());
  await import("../src/games/quiet-north/menu.js");
  assert.equal(
    document.querySelector('[name="quality"]:checked').value,
    "high",
  );
  const cinema = document.querySelector('[name="cinema"]');
  assert.equal(cinema.checked, false);
  assert.equal(cinema.disabled, false);
  cinema.click();
  assert.equal(cinema.checked, true);
});

test("Escape closes the book or winch before the browser releases pointer lock", async (t) => {
  const dom = new JSDOM(
    `<html lang="en"><body>
    <template id="game-copy"></template>
    <div id="settings"></div><div id="splash"></div>
    <canvas id="world"></canvas><video id="reel"></video>
    <div id="hud"></div><div id="pause" hidden>
    <button id="resume"></button><button id="exit"></button></div></body></html>`,
    { pretendToBeVisual: true },
  );
  const { window } = dom,
    { document } = window;
  document.querySelector("#game-copy").content.textContent =
    JSON.stringify(copy);
  const swap = {
    window,
    document,
    HTMLElement: window.HTMLElement,
    AbortController: window.AbortController,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  };
  for (const [key, value] of Object.entries(swap)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    globalThis[key] = value;
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
    });
  }
  t.after(() => window.close());
  const world = new QN.World("en", copy);
  t.mock.method(QN, "World", function () {
    return world;
  });
  // Supply the Vite glob and omit rendering and sound. Boot the actual
  // keyboard and pointer handlers against the two actual HTML dialogs.
  const game = new URL("../src/games/quiet-north/", import.meta.url);
  const player = new URL("player.js", game).href;
  const hook = registerHooks({
    load(url, ctx, next) {
      if (url === player) {
        const src = next(url, ctx);
        return { ...src, source: "import.meta.glob=()=>({});\n" + src.source };
      }
      if (url === new URL("stage.js", game).href)
        return {
          format: "module",
          shortCircuit: true,
          source:
            "export async function loadNorth(){return {display(){},dispose(){}}}",
        };
      if (url === new URL("audio.js", game).href)
        return {
          format: "module",
          shortCircuit: true,
          source:
            "export const Audio04={async create(){return {pause(){},fx(){},dispose(){}}}}",
        };
      return next(url, ctx);
    },
  });
  t.after(() => hook.deregister());
  const canvas = document.getElementById("world");
  const pause = document.getElementById("pause");
  window.HTMLMediaElement.prototype.pause = () => {};
  window.HTMLCanvasElement.prototype.getContext = () => ({
    createImageData: () => ({ data: new Uint8ClampedArray(4) }),
    putImageData() {},
  });
  window.HTMLCanvasElement.prototype.toDataURL = () => "data:,";
  window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  document.hasFocus = () => true;
  const lock = (target) => {
    document.pointerLockElement = target;
    document.dispatchEvent(new window.Event("pointerlockchange"));
  };
  canvas.requestPointerLock = () => lock(canvas);
  document.exitPointerLock = () => lock(null);
  const key = (type, code = "Escape", repeat = false) =>
    window.dispatchEvent(
      new window.KeyboardEvent(type, { code, repeat, cancelable: true }),
    );
  const { boot } = await import(player);
  await boot(null, () => false);
  world.redraw = () => {};
  lock(canvas);
  world.reading04 = 0;
  for (const [kind, id] of [
    ["book", "folio04"],
    ["winch", "winch04"],
  ]) {
    world.panel(kind);
    assert.equal(document.querySelector("dialog")?.id, id);
    assert.equal(key("keydown"), false);
    assert.equal(document.querySelector("dialog"), null);
    assert.equal(document.pointerLockElement, null);
    // The browser can issue this after the dialog has been removed. A
    // premature lock request would then toggle pause on this same press.
    document.exitPointerLock();
    key("keydown", "Escape", true);
    assert.equal(pause.hidden, true);
    key("keyup");
    assert.equal(document.pointerLockElement, canvas);
    assert.equal(pause.hidden, true);
    key("keydown");
    key("keyup");
    assert.equal(pause.hidden, false);
    key("keydown");
    key("keyup");
    assert.equal(pause.hidden, true);
    assert.equal(document.pointerLockElement, canvas);
  }
  world.panel("book");
  key("keydown", "KeyE");
  assert.equal(document.pointerLockElement, canvas);
  world.panel("book");
  document.querySelector("dialog button").click();
  assert.equal(document.pointerLockElement, canvas);
  assert.equal(pause.hidden, true);
  window.dispatchEvent(new window.Event("pagehide"));
});
