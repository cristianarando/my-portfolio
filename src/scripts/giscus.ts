import { onPageLoad } from "./page-lifecycle";

function syncGiscusTheme(): void {
  const widget = document.getElementById("comments-widget");
  if (!widget) return;

  const currentTheme = document.documentElement.getAttribute("data-theme");
  const isDark = currentTheme !== "light";
  widget.setAttribute("theme", isDark ? "dark" : "light");
}

function createGiscusWidget(container: Element): void {
  const existingWidget = document.getElementById("comments-widget");
  if (existingWidget) {
    existingWidget.remove();
  }
  container.innerHTML = "";

  const widget = document.createElement("giscus-widget");
  widget.setAttribute("id", "comments-widget");
  widget.setAttribute("repo", container.getAttribute("data-repo") || "");
  widget.setAttribute("repoid", container.getAttribute("data-repoid") || "");
  widget.setAttribute(
    "category",
    container.getAttribute("data-category") || "",
  );
  widget.setAttribute(
    "categoryid",
    container.getAttribute("data-categoryid") || "",
  );
  widget.setAttribute("mapping", "specific");

  // Strip locale prefix so all translations share a canonical discussion thread.
  const term = window.location.pathname.replace(/^\/[^/]+/, "");
  widget.setAttribute("term", term);

  widget.setAttribute("strict", "0");
  widget.setAttribute("reactionsenabled", "1");
  widget.setAttribute("emitmetadata", "0");
  widget.setAttribute("inputposition", "bottom");
  widget.setAttribute("lang", container.getAttribute("data-lang") || "en");
  widget.setAttribute("loading", "lazy");

  const currentTheme = document.documentElement.getAttribute("data-theme");
  const isDark = currentTheme !== "light";
  widget.setAttribute("theme", isDark ? "dark" : "light");

  container.appendChild(widget);
}

export function initGiscus(): void {
  onPageLoad((signal) => {
    const wrapper = document.querySelector(".giscus-wrapper");
    const container = wrapper?.querySelector("#giscus-container");
    if (!wrapper || !container) return;

    const themeObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.attributeName === "data-theme") {
          syncGiscusTheme();
          break;
        }
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const giscusObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          // Bundled, lockfile-pinned component loaded only near the comments.
          void import("giscus")
            .then(() => {
              if (
                !signal.aborted &&
                container.isConnected &&
                document.getElementById("giscus-container") === container
              ) {
                createGiscusWidget(container);
              }
            })
            .catch(() => {
              // Preserve an accessible link to discussions when the widget fails.
            });

          giscusObserver.disconnect();
          break;
        }
      },
      { rootMargin: "200px" },
    );

    giscusObserver.observe(wrapper);

    return () => {
      giscusObserver.disconnect();
      themeObserver.disconnect();
      document.getElementById("comments-widget")?.remove();
    };
  });
}
