import { clamp, trackViewport } from "./scroll-tracking.ts";

function tiltScene(scene: HTMLElement, bounds: DOMRect, pointer: PointerEvent) {
  const x = clamp(
    (2 * (pointer.clientX - bounds.left)) / bounds.width - 1,
    -1,
    1,
  );
  const y = clamp(
    (2 * (pointer.clientY - bounds.top)) / bounds.height - 1,
    -1,
    1,
  );
  scene.style.transform = `rotateY(${x * 5}deg) rotateX(${-y * 3.5}deg)`;
}

function revealPreview(
  stage: HTMLElement,
  actions: HTMLElement,
  reduced: boolean,
) {
  // Keep the preview and its actions in reach below the sticky header.
  if (
    stage.getBoundingClientRect().top < 80 ||
    actions.getBoundingClientRect().bottom > window.innerHeight
  ) {
    stage.scrollIntoView({
      block: "start",
      behavior: reduced ? "instant" : "smooth",
    });
  }
}

export function setupProjectGallery(root: HTMLElement, signal: AbortSignal) {
  const names = [
    ...root.querySelectorAll<HTMLAnchorElement>("[data-project-name]"),
  ];
  const shots = [
    ...root.querySelectorAll<HTMLButtonElement>("[data-project-shot]"),
  ];
  const actions = [
    ...root.querySelectorAll<HTMLElement>("[data-project-actions]"),
  ];
  const stage = root.querySelector<HTMLElement>("[data-project-stage]");
  const scene = root.querySelector<HTMLElement>("[data-project-scene]");
  if (
    !stage ||
    !scene ||
    !shots.length ||
    shots.length !== names.length ||
    actions.length !== names.length
  )
    return;

  const compact = window.matchMedia(
    "(width < 52.5rem), (hover: none), (pointer: coarse)",
  );
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let active = -1;
  let previewOpener: HTMLElement | undefined;
  let pointer: PointerEvent | undefined;
  let touch = compact.matches;
  let keyboard = false;
  let lastX = 0;
  let hoverTimer: number | undefined;
  const cancelHover = () => {
    window.clearTimeout(hoverTimer);
    hoverTimer = undefined;
  };
  signal.addEventListener("abort", cancelHover, { once: true });

  const resetTilt = () => {
    pointer = undefined;
    scene.style.removeProperty("transform");
  };

  function setItem(index: number, current: boolean) {
    const expanded = current && !!previewOpener;
    names[index].toggleAttribute("data-current", current);
    shots[index].toggleAttribute("data-current", current);
    shots[index].setAttribute("aria-expanded", String(expanded));
    actions[index].toggleAttribute("inert", !expanded);
    if (touch) names[index].setAttribute("aria-pressed", String(expanded));
  }

  // An opener means the image is enlarged. A direct hover only highlights it.
  function select(index = -1, opener?: HTMLElement) {
    cancelHover();
    if (active === index && previewOpener === opener) return;
    if (active >= 0 && active !== index) setItem(active, false);
    active = index;
    previewOpener = opener;
    root.toggleAttribute("data-active", active >= 0);
    root.toggleAttribute("data-preview", !!opener);
    if (active >= 0) setItem(active, true);
  }

  // The titles remain direct links on desktop and without JavaScript.
  const setMode = (useTouch: boolean) => {
    touch = useTouch;
    select();
    root.toggleAttribute("data-touch", touch);
    names.forEach((name) => {
      if (touch) {
        name.setAttribute("role", "button");
        name.setAttribute("aria-pressed", "false");
      } else {
        name.removeAttribute("role");
        name.removeAttribute("aria-pressed");
      }
    });
    resetTilt();
  };
  setMode(compact.matches);
  compact.addEventListener("change", () => setMode(compact.matches), {
    signal,
  });

  names.forEach((name, i) => {
    const shot = shots[i];
    // Crossing another row on the way to the preview links shouldn't switch projects.
    const waitForPointer = (delay: number) => {
      cancelHover();
      hoverTimer = window.setTimeout(() => select(i, name), delay);
    };
    const hover = (event: PointerEvent) => {
      if (event.pointerType === "touch" || keyboard) return;
      if (touch && !compact.matches) setMode(false);
      if (touch) return;
      if (previewOpener && active !== i)
        waitForPointer(event.clientX > lastX ? 200 : 80);
      else select(i, name);
      lastX = event.clientX;
    };
    name.addEventListener("pointerenter", hover, { signal });
    name.addEventListener(
      "pointermove",
      (event) => {
        if (keyboard) {
          keyboard = false;
          hover(event);
        }
        if (hoverTimer !== undefined && event.clientX > lastX)
          waitForPointer(200);
        lastX = event.clientX;
      },
      { signal, passive: true },
    );
    name.addEventListener("pointerleave", cancelHover, { signal });
    name.addEventListener(
      "pointerdown",
      (event) => {
        // Some hybrid browsers report a MouseEvent for clicks made by touch.
        if (!touch && event.pointerType === "touch") setMode(true);
      },
      { signal },
    );
    name.addEventListener(
      "focus",
      () => {
        keyboard = name.matches(":focus-visible");
        if (!touch) select(i, name);
      },
      { signal },
    );
    const togglePreview = (event: MouseEvent) => {
      if (active === i && previewOpener) {
        select();
        return;
      }
      const fromShot = event.currentTarget === shot;
      select(i, fromShot ? shot : name);
      // The action links precede the pictures in the tab order.
      if (fromShot && event.detail === 0) {
        actions[i].querySelector("a")?.focus({ preventScroll: touch });
      }
      if (touch) revealPreview(stage, actions[i], reduced.matches);
    };
    name.addEventListener(
      "click",
      (event) => {
        if (!touch && event.pointerType === "touch") setMode(true);
        if (!touch) return;
        event.preventDefault();
        togglePreview(event);
      },
      { signal },
    );
    name.addEventListener(
      "keydown",
      (event) => {
        if (touch && event.key === " ") {
          event.preventDefault();
          if (!event.repeat) name.click();
        }
      },
      { signal },
    );

    shot.addEventListener("click", togglePreview, { signal });
    shot.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType !== "touch" && !previewOpener && !keyboard)
          select(i);
      },
      { signal },
    );
    shot.addEventListener(
      "pointerleave",
      () => {
        if (active === i && !previewOpener && !keyboard) select();
      },
      { signal },
    );
    shot.addEventListener(
      "focus",
      () => {
        keyboard = shot.matches(":focus-visible");
        if (active !== i) select(i);
      },
      { signal },
    );
  });

  root.addEventListener(
    "keydown",
    (event) => {
      // Focus scrolling can move a different row under a stationary cursor.
      keyboard = true;
      cancelHover();
      if (event.key !== "Escape") return;
      if (active >= 0 && actions[active].contains(document.activeElement)) {
        previewOpener?.focus({ preventScroll: true });
      }
      select();
    },
    { signal },
  );
  const isProjectControl = (target: Element | null) =>
    root.contains(target) &&
    target?.closest(
      "[data-project-name], [data-project-shot], [data-project-actions]",
    );
  root.addEventListener(
    "focusout",
    (event) => {
      if (!isProjectControl(event.relatedTarget as Element | null)) {
        keyboard = false;
        select();
      }
    },
    { signal },
  );
  document.addEventListener(
    "pointerdown",
    (event) => {
      keyboard = false;
      if (previewOpener && !isProjectControl(event.target as Element)) select();
    },
    { signal },
  );
  root.addEventListener(
    "pointerleave",
    (event) => {
      if (event.pointerType === "touch" || touch) return;
      resetTilt();
      if (!keyboard) select();
    },
    { signal },
  );
  // The scene tilts, its entries scrub on scroll, and each picture moves independently.
  let previous = 1;
  const update = () => {
    if (reduced.matches) return;
    const { top, height } = stage.getBoundingClientRect();
    if (!height) return;
    const bounds = pointer || active >= 0 ? root.getBoundingClientRect() : null;
    if (pointer && !touch && bounds) {
      tiltScene(scene, bounds, pointer);
      pointer = undefined;
    }
    const distance = Math.min(height, window.innerHeight * 0.45);
    const progress = clamp((window.innerHeight - top) / distance, 0, 1);
    if (!keyboard && bounds && (!progress || bounds.bottom < 0)) select();
    if (progress !== previous) {
      scene.style.setProperty("--progress", String(progress));
      previous = progress;
    }
  };
  const { schedule } = trackViewport(signal, update);
  root.addEventListener(
    "pointermove",
    (event) => {
      if (touch || event.pointerType !== "mouse") return;
      keyboard = false;
      if (reduced.matches) return;
      pointer = event;
      schedule();
    },
    { signal, passive: true },
  );
  reduced.addEventListener(
    "change",
    () => {
      resetTilt();
      scene.style.removeProperty("--progress");
      previous = 1;
      update();
    },
    { signal },
  );
  update();
}
