import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { QN } from "../src/games/quiet-north/world.js";
import { mixDefaults } from "../src/games/quiet-north/mix.js";
import copy from "../src/games/quiet-north/locales/en.json" with { type: "json" };

test("Data saving disables movies and preserves the saved preset and muted voice", async (t) => {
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
       <input type="range" min="0" max="1" step="0.01" value="${mixDefaults.voice}" name="voice" /><span></span>
       <div id="live-note"></div><div id="assist-note"></div>
     </div>`,
    { url: "https://example.org/es/quiet-north/" },
  );
  const { window } = dom;
  const { document, localStorage, AbortController } = window;
  localStorage.setItem("qn:quality", "high");
  localStorage.setItem("qn:voice", "0");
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
  const voice = document.querySelector('[name="voice"]');
  assert.equal(voice.valueAsNumber, 0);
  assert.equal(voice.getAttribute("aria-valuetext"), "0%");
  voice.value = "0.74";
  voice.dispatchEvent(new window.Event("input"));
  voice.dispatchEvent(new window.Event("change"));
  assert.equal(voice.nextElementSibling.textContent, "74%");
  assert.equal(localStorage.getItem("qn:voice"), "0.74");
});

test("The player handles dialogue transitions and closes a panel before Escape releases pointer lock", async (t) => {
  const dom = new JSDOM(
    `<html lang="en"><body>
    <template id="game-copy"></template>
    <div id="settings"></div><div id="splash"></div>
    <canvas id="world"></canvas><video id="reel"></video>
    <div id="hud"><div id="sub"></div><div id="cap"></div></div><div id="pause" hidden>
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
            "export const Audio04={async create(spy){return {pause(){},fx(){},dispose(){},...spy}}}",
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
  const speech = [];
  await boot(
    {
      say: (id) => speech.push(id),
      clearVoice: () => speech.push("cut"),
    },
    () => false,
  );
  world.redraw = () => {};
  await t.test(
    "Dialogue works without captions and the last words at the gate survive the transition",
    () => {
      speech.length = 0;
      const sub = document.getElementById("sub");
      world.subtitles = false;
      world.play("whoThere");
      assert.deepEqual(speech, ["whoThere"]);
      assert.equal(sub.textContent, "");
      world.subtitles = true;
      world.play("disarmed");
      assert.equal(sub.textContent, copy.lines.disarmed);
      world.changing("depart");
      assert.deepEqual(speech, ["whoThere", "disarmed"]);
      world.changing("phone");
      assert.deepEqual(speech, ["whoThere", "disarmed", "cut"]);
    },
  );
  await t.test(
    "Sprinting up to the hotel keeps the observation about the lit window",
    () => {
      for (const line of ["shoreWet", "shoreDry", "shoreClock"]) {
        speech.length = 0;
        world.clean();
        world.play(line);
        world.changing("hotel");
        assert.deepEqual(speech, [line]);
        world.changing("guest");
        assert.deepEqual(speech, [line, "cut"]);
      }
    },
  );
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
