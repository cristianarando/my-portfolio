// Keep the title and preferences independent of Three and of any
// media decoder. Build the world only in response to Start walking.
const $ = (id) => document.getElementById(id);
const desktop =
  !/Android|Mobi|iPad/i.test(navigator.userAgent) &&
  !(/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1) &&
  matchMedia("(hover: hover) and (pointer: fine)").matches;
const menuStatus = $("status");
const start = $("enter");
const options = $("options");
const cover = $("splash");
const canvas = $("world");

if (!desktop) {
  menuStatus.textContent = menuStatus.dataset.desktop;
  start.hidden = options.hidden = true;
} else {
  start.disabled = options.disabled = false;
  const settings = $("settings");
  const badge = $("preset-badge");
  const validQualities = new Set(["low", "balanced", "high"]);
  const validCaps = new Set(["30", "60", "0"]);
  const setCheck = (name, checked) => {
    settings.querySelector('input[name="' + name + '"]').checked = checked;
  };
  const setRadio = (name, value) => {
    const el = settings.querySelector(
      'input[name="' + name + '"][value="' + value + '"]',
    );
    if (el) el.checked = true;
  };
  const getRadio = (name, fallback) =>
    settings.querySelector('input[name="' + name + '"]:checked')?.value ??
    fallback;
  const readPref = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const writePref = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage may be blocked in restricted browsing contexts.
    }
  };
  // Keep gain and sensitivity local, including a deliberately muted slider.
  for (const input of settings.querySelectorAll('input[type="range"]')) {
    const key = "qn:" + input.name;
    const saved = readPref(key);
    if (
      saved &&
      Number(saved) >= Number(input.min) &&
      Number(saved) <= Number(input.max)
    )
      input.value = saved;
    const readout = input.nextElementSibling;
    const display = () => {
      readout.textContent =
        input.name === "sensitivity"
          ? input.valueAsNumber.toFixed(2)
          : Math.round(input.valueAsNumber * 100) + "%";
      input.setAttribute("aria-valuetext", readout.textContent);
    };
    display();
    input.addEventListener("input", display);
    input.addEventListener("change", () => writePref(key, input.value));
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  setCheck("reduced", reduced);
  setCheck("flashes", reduced);
  const savedQuality = readPref("qn:quality");
  const savedCap = readPref("qn:fpsCap");
  if (validQualities.has(savedQuality)) {
    setRadio("quality", savedQuality);
    settings.dataset.qualityManual = "true";
  } else {
    setRadio("quality", "low");
  }
  if (navigator.connection?.saveData) setCheck("cinema", false);
  if (validCaps.has(savedCap)) setRadio("fpsCap", savedCap);
  else setRadio("fpsCap", "30");

  // Films contain camera shake and lighting changes. The live version
  // implements these preferences, even when changed halfway through play.
  const cinema = settings.querySelector('[name="cinema"]');
  function syncBadge() {
    if (!badge) return;
    const q = getRadio("quality", "low");
    const c = getRadio("fpsCap", "30");
    const qLabel =
      settings
        .querySelector('input[name="quality"][value="' + q + '"]')
        ?.parentElement?.textContent?.trim() || q;
    const cLabel =
      settings
        .querySelector('input[name="fpsCap"][value="' + c + '"]')
        ?.parentElement?.textContent?.trim() || c;
    badge.textContent = qLabel + " · " + cLabel + (c === "0" ? "" : " FPS");
  }
  function syncCinema(event) {
    const target = event?.target;
    if (target?.name === "quality" && validQualities.has(target.value)) {
      settings.dataset.qualityManual = "true";
      writePref("qn:quality", target.value);
    }
    if (target?.name === "fpsCap" && validCaps.has(target.value)) {
      writePref("qn:fpsCap", target.value);
    }
    const red = settings.querySelector('[name="reduced"]').checked;
    document.documentElement.dataset.reduced = String(red);
    $("assist-note").hidden = !settings.querySelector('input[name="assist"]')
      .checked;
    const locked = red || settings.querySelector('[name="flashes"]').checked;
    cinema.disabled = locked;
    $("live-note").hidden = !locked;
    if (locked) cinema.setAttribute("aria-describedby", "live-note");
    else cinema.removeAttribute("aria-describedby");
    syncBadge();
  }
  settings.addEventListener("input", syncCinema);
  syncCinema();

  const menu = new AbortController();
  const listen = (el, event, fn) =>
    el.addEventListener(event, fn, { signal: menu.signal });
  function preferences(open) {
    $("pause").hidden = !open;
    canvas.inert = cover.inert = open;
    if (open) $("pause").scrollTop = 0;
    (open ? $("resume") : options).focus();
  }
  listen(options, "click", () => preferences(true));
  listen($("resume"), "click", () => preferences(false));
  listen($("exit"), "click", () => location.replace($("home").href));
  listen(window, "keydown", (event) => {
    if (!$("pause").hidden) {
      if (event.key === "Escape") preferences(false);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const selected = document.activeElement;
      const first =
        selected === options ||
        (selected !== start && event.key === "ArrowDown");
      (first ? start : options).focus();
    }
  });
  listen(start, "click", async () => {
    menu.abort();
    start.disabled = options.disabled = true;
    menuStatus.textContent = menuStatus.dataset.loading;
    cover.setAttribute("aria-busy", "true");

    // Both calls need the initial user gesture, before the module fetch.
    // If the browser declines either one the world still supports edge
    // turning and silent play. Escape during loading should pause on entry.
    let context;
    let interrupted = false;
    const rememberUnlock = () => {
      if (!document.pointerLockElement) interrupted = true;
    };
    document.addEventListener("pointerlockchange", rememberUnlock);
    canvas.focus({ preventScroll: true });
    try {
      canvas.requestPointerLock?.()?.catch(() => {});
    } catch {
      // Some browsers only accept pointer lock on the canvas itself.
    }
    try {
      context = new AudioContext({ latencyHint: "interactive" });
      context.resume().catch(() => {});
    } catch {
      // Audio may be disabled.
    }
    window.addEventListener("pageshow", (event) => {
      // A history restore must never reuse a disposed renderer or old input.
      if (event.persisted) location.reload();
    });
    try {
      const { boot } = await import("./player.js");
      await boot(
        context,
        () => interrupted || document.hidden || !document.hasFocus(),
      );
    } catch (error) {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      context?.close().catch(() => {});
      cover.hidden = false;
      menuStatus.textContent = menuStatus.dataset.error;
      start.disabled = false;
      start.textContent = menuStatus.dataset.retry;
      start.addEventListener("click", () => location.reload(), { once: true });
      start.focus();
      console.error("The Quiet North could not start", error);
    } finally {
      document.removeEventListener("pointerlockchange", rememberUnlock);
      cover.removeAttribute("aria-busy");
    }
  });
}
