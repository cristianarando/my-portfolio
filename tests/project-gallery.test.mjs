import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { setupProjectGallery } from "../src/scripts/project-gallery.ts";
import { withDomGlobals } from "./scroll-dom.mjs";

function gallery(options, run) {
  const dom = new JSDOM(`
    <div data-project-gallery>
      <a data-project-name href="#first">First</a>
      <div data-project-actions inert><a href="#first-code">Source</a></div>
      <a data-project-name href="#second">Second</a>
      <div data-project-actions inert><a href="#second-code">Source</a></div>
      <div data-project-stage>
        <div data-project-scene>
          <button type="button" data-project-shot aria-expanded="false"><img></button>
          <button type="button" data-project-shot aria-expanded="false"><img></button>
        </div>
      </div>
      <a href="#archive">Archive</a>
    </div>
    <p>Outside</p>`);
  const { window } = dom;
  const media = (matches = false) =>
    Object.assign(new window.EventTarget(), { matches });
  const compact = media(options.compact);
  const reduced = media(options.reduced);
  return withDomGlobals(
    dom,
    (query) => (query.includes("reduced-motion") ? reduced : compact),
    async () => {
      const controller = new window.AbortController();
      const root = document.querySelector("[data-project-gallery]");
      const names = [...root.querySelectorAll("[data-project-name]")];
      const shots = [...root.querySelectorAll("[data-project-shot]")];
      const actions = [...root.querySelectorAll("[data-project-actions]")];
      const scene = root.querySelector("[data-project-scene]");
      let top = 150;
      const box = () => ({
        left: 0,
        width: 900,
        top,
        height: 400,
        bottom: top + 400,
      });
      root.getBoundingClientRect = box;
      scene.parentElement.getBoundingClientRect = box;
      const scroll = (offset) => {
        top = offset;
        window.dispatchEvent(new window.Event("scroll"));
      };
      const point = (target, type, pointerType = "mouse", clientX = 900) =>
        target.dispatchEvent(
          new window.PointerEvent(type, {
            bubbles: !["pointerenter", "pointerleave"].includes(type),
            cancelable: true,
            detail: type === "click" ? 1 : 0,
            pointerType,
            clientX,
            clientY: 150,
          }),
        );
      setupProjectGallery(root, controller.signal);
      await run({
        root,
        names,
        shots,
        actions,
        point,
        scene,
        controller,
        scroll,
        compact,
        reduced,
      });
      controller.abort();
    },
  );
}

test("names enlarge, direct hover only highlights, and moving onto an enlarged shot preserves it", () =>
  gallery({}, async ({ root, names, shots, point }) => {
    point(shots[0], "pointerenter");
    assert.ok(names[0].hasAttribute("data-current"));
    assert.ok(!root.hasAttribute("data-preview"));
    point(shots[0], "pointerleave");
    assert.ok(!root.hasAttribute("data-active"));

    point(names[0], "pointerenter");
    point(names[1], "pointerenter");
    await new Promise((resolve) => window.setTimeout(resolve, 100));
    point(shots[1], "pointerenter");
    assert.ok(root.hasAttribute("data-preview"));
    assert.ok(shots[1].hasAttribute("data-current"));
    assert.ok(!shots[0].hasAttribute("data-current"));
    assert.equal(point(names[1], "click"), true);
    point(root, "pointerleave");
    assert.ok(!root.hasAttribute("data-active"));
  }));

test("crossing a row diagonally towards the links keeps the original project active", () =>
  gallery({}, async ({ names, actions, point }) => {
    point(names[0], "pointerenter", "mouse", 100);
    point(names[0], "pointerleave", "mouse", 140);
    point(names[1], "pointerenter", "mouse", 170);
    point(names[1], "pointermove", "mouse", 210);
    point(names[1], "pointerleave", "mouse", 320);
    await new Promise((resolve) => window.setTimeout(resolve, 220));
    assert.ok(!actions[0].hasAttribute("inert"));
    assert.ok(actions[1].hasAttribute("inert"));
  }));

test("preview links stay available when moving from the name and are hidden on Escape", () =>
  gallery({}, ({ root, names, actions, point }) => {
    names[0].focus();
    assert.equal(actions[0].hasAttribute("inert"), false);
    assert.equal(actions[1].hasAttribute("inert"), true);
    const source = actions[0].querySelector("a");
    point(source, "pointerdown");
    source.focus();
    source.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
    );
    point(root, "pointerleave");
    point(names[1], "pointerenter");
    assert.ok(root.hasAttribute("data-preview"));
    assert.equal(point(source, "click"), true);
    source.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    assert.equal(document.activeElement, names[0]);
    assert.ok(actions.every((group) => group.hasAttribute("inert")));
  }));

test("clicking a screenshot expands it in place and clicking again restores the composition", () =>
  gallery({}, ({ root, names, shots, actions, point }) => {
    point(shots[0], "pointerenter");
    point(shots[0].querySelector("img"), "click");
    point(shots[0], "pointerleave");
    assert.ok(root.hasAttribute("data-preview"));
    assert.equal(shots[0].getAttribute("aria-expanded"), "true");
    assert.ok(names[0].hasAttribute("data-current"));
    assert.ok(!actions[0].hasAttribute("inert"));
    assert.ok(actions[1].hasAttribute("inert"));
    assert.equal(location.hash, "");
    point(shots[0], "click");
    assert.ok(!root.hasAttribute("data-active"));
    assert.equal(shots[0].getAttribute("aria-expanded"), "false");
    assert.ok(actions[0].hasAttribute("inert"));
  }));

test("keyboard activation goes to the preview links and Escape restores the screenshot focus", () =>
  gallery({}, ({ root, shots, actions }) => {
    shots[1].focus();
    shots[1].click();
    assert.equal(document.activeElement, actions[1].querySelector("a"));
    document.activeElement.dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    assert.equal(document.activeElement, shots[1]);
    assert.ok(!root.hasAttribute("data-preview"));
    assert.ok(actions[1].hasAttribute("inert"));
  }));

test("touch previews can be opened or closed from either the name or the screenshot", () =>
  gallery({ compact: true }, ({ root, names, shots, actions, point }) => {
    assert.equal(names[0].getAttribute("role"), "button");
    assert.equal(point(names[0], "click", "touch"), false);
    point(root, "pointerleave", "touch");
    assert.equal(names[0].getAttribute("aria-pressed"), "true");
    point(names[1], "click", "touch");
    assert.equal(names[0].getAttribute("aria-pressed"), "false");
    assert.ok(shots[1].hasAttribute("data-current"));
    point(shots[1], "click", "touch");
    assert.ok(!root.hasAttribute("data-preview"));
    point(shots[1], "click", "touch");
    point(root, "pointerleave", "touch");
    assert.equal(names[1].getAttribute("aria-pressed"), "true");
    assert.equal(shots[1].getAttribute("aria-expanded"), "true");
    assert.ok(!actions[1].hasAttribute("inert"));
    point(names[1], "click", "touch");
    assert.ok(!root.hasAttribute("data-preview"));
    names[0].dispatchEvent(new window.KeyboardEvent("keydown", { key: " " }));
    assert.ok(root.hasAttribute("data-preview"));
    point(document.querySelector("p"), "pointerdown", "touch");
    assert.ok(!root.hasAttribute("data-preview"));
  }));

test("touch input on a hybrid screen can switch back to mouse and keyboard navigation", () =>
  gallery({}, ({ root, names, shots, point }) => {
    point(names[1], "pointerdown", "touch");
    assert.equal(point(names[1], "click", "touch"), false);
    point(names[0], "pointerenter");
    assert.equal(names[0].getAttribute("role"), null);
    point(root, "pointerleave");
    names[1].focus();
    assert.ok(root.hasAttribute("data-preview"));
    assert.ok(shots[1].hasAttribute("data-current"));
    names[1].dispatchEvent(
      new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    assert.ok(!root.hasAttribute("data-active"));
    names[0].focus();
    assert.ok(root.hasAttribute("data-preview"));
    root.querySelector('a[href="#archive"]').focus();
    assert.ok(!root.hasAttribute("data-active"));
  }));

test("movement is bounded, reacts to reduced motion and stops on an Astro page swap", () =>
  gallery(
    {},
    ({ scene, root, names, point, compact, reduced, scroll, controller }) => {
      point(root, "pointermove");
      assert.equal(scene.style.transform, "rotateY(5deg) rotateX(3.5deg)");
      point(root, "pointerleave");
      assert.equal(scene.style.transform, "");
      point(root, "pointermove");
      point(names[0], "pointerenter");
      compact.matches = true;
      compact.dispatchEvent(new window.Event("change"));
      assert.equal(scene.style.transform, "");
      assert.ok(!root.hasAttribute("data-preview"));
      assert.equal(names[0].getAttribute("role"), "button");
      compact.matches = false;
      compact.dispatchEvent(new window.Event("change"));
      assert.equal(names[0].getAttribute("role"), null);
      scroll(window.innerHeight - 100);
      const progress = Number(scene.style.getPropertyValue("--progress"));
      assert.ok(progress > 0 && progress < 1);
      reduced.matches = true;
      reduced.dispatchEvent(new window.Event("change"));
      point(root, "pointermove");
      scroll(window.innerHeight);
      assert.equal(scene.style.transform, "");
      assert.equal(scene.style.getPropertyValue("--progress"), "");
      controller.abort();
      point(names[0], "pointerenter");
      assert.ok(!root.hasAttribute("data-active"));
    },
  ));
