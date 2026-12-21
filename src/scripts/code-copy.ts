import { playUiTick } from "./ui-effects.ts";

export function setupCodeCopy(signal: AbortSignal) {
  const label = (key: string, fallback: string) =>
    document.body.dataset[key] || fallback;
  const announce = document.getElementById("site-status");
  document.querySelectorAll("pre").forEach((pre) => {
    const code = pre.querySelector("code");
    if (!code || pre.querySelector(".copy-code-btn")) return;
    pre.classList.add("relative", "group");
    const button = document.createElement("button");
    let reset: ReturnType<typeof setTimeout> | undefined;
    button.type = "button";
    button.className =
      "copy-code-btn absolute top-2 right-2 btn btn-xs btn-neutral opacity-0 group-hover:opacity-100 focus:opacity-100";
    button.textContent = label("copyCode", "Copy code");
    button.addEventListener(
      "click",
      async () => {
        try {
          await navigator.clipboard.writeText(code.textContent || "");
          if (signal.aborted) return;
          button.textContent = label("copied", "Copied!");
          playUiTick("confirm");
          if (announce) announce.textContent = button.textContent;
          clearTimeout(reset);
          reset = setTimeout(() => {
            button.textContent = label("copyCode", "Copy code");
          }, 1500);
        } catch {
          if (!signal.aborted && announce)
            announce.textContent = label(
              "copyFailed",
              "Copy failed. Select and copy the text manually.",
            );
        }
      },
      { signal },
    );
    pre.append(button);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(reset);
        button.remove();
      },
      { once: true },
    );
  });
}
