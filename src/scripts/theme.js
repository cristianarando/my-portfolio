(function () {
  if (window.__themeListenerAttached) return;
  const themes = document.currentScript.dataset.themes.split(" ");
  const dark = window.matchMedia?.("(prefers-color-scheme: dark)");
  const normalize = (value) => (themes.includes(value) ? value : "system");
  let preference = "system";
  try {
    preference = normalize(localStorage.getItem("theme"));
  } catch {}

  // The preference survives Astro swaps even when storage is unavailable.
  function apply() {
    const root = document.documentElement;
    root.dataset.themePreference = preference;
    root.dataset.theme =
      preference === "system"
        ? dark?.matches
          ? "business"
          : "light"
        : preference;
    const scheme = root.dataset.theme === "light" ? "light" : "dark";
    for (const tag of document.querySelectorAll(
      'meta[name="theme-color"][data-scheme]',
    )) {
      tag.media = tag.dataset.scheme === scheme ? "all" : "not all";
    }
    document.dispatchEvent(new Event("portfolio:theme-applied"));
  }
  apply();
  dark?.addEventListener?.("change", () => {
    if (preference === "system") apply();
  });
  document.addEventListener("astro:after-swap", apply);
  document.addEventListener("portfolio:set-theme", ({ detail }) => {
    if (detail !== "system" && !themes.includes(detail)) return;
    preference = detail;
    try {
      if (preference === "system") localStorage.removeItem("theme");
      else localStorage.setItem("theme", preference);
    } catch {}
    apply();
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== "theme") return;
    if (event.storageArea && event.storageArea !== window.localStorage) return;
    preference = normalize(event.newValue);
    apply();
  });
  window.__themeListenerAttached = true;
})();
