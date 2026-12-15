import { onPageLoad, scrollBehavior } from "./page-lifecycle";

export function initFooterActions(): void {
  onPageLoad((signal) => {
    let resetTimer: number | undefined;

    // 1. Back to top button
    document.getElementById("back-to-top")?.addEventListener(
      "click",
      () => {
        window.scrollTo({ top: 0, behavior: scrollBehavior() });
        const main = document.getElementById("main-content");
        main?.setAttribute("tabindex", "-1");
        main?.focus({ preventScroll: true });
      },
      { signal },
    );

    // 2. Magnetic Copy Email Button with Visual Feedback
    const copyBtn = document.getElementById("copy-email-btn");
    const copyText = document.getElementById("copy-email-text");
    const copyIcon = document.getElementById("copy-email-icon");

    if (copyBtn && copyText && copyIcon) {
      const email = copyBtn.getAttribute("data-email") || "";
      const originalText = copyText.textContent || "";
      const copiedText = copyBtn.getAttribute("data-copied") || "¡Copiado!";

      copyBtn.addEventListener(
        "click",
        async () => {
          try {
            await navigator.clipboard.writeText(email);
            copyText.textContent = copiedText;
            copyBtn.classList.add("border-primary/60", "text-primary");

            // Change icon to Checkmark
            copyIcon.innerHTML = `
              <svg class="w-4 h-4 text-primary animate-scale-in" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            `;

            window.clearTimeout(resetTimer);
            resetTimer = window.setTimeout(() => {
              copyText.textContent = originalText;
              copyBtn.classList.remove("border-primary/60", "text-primary");
              copyIcon.innerHTML = `
                <svg class="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
              `;
            }, 2200);
          } catch {
            // Fallback for browsers with strict clipboard permissions
            window.location.href = `mailto:${email}`;
          }
        },
        { signal },
      );
    }

    // 3. Share the sunrise observer with the decorative SVG texture.
    const sunriseStage = document.querySelector<HTMLElement>(
      ".orbital-sunrise-stage",
    );
    if (sunriseStage) {
      const grain =
        sunriseStage.querySelector<SVGImageElement>("image[data-grain]");
      const loadGrain = () => {
        if (!grain?.dataset.grain) return;
        grain.setAttribute("href", grain.dataset.grain);
        delete grain.dataset.grain;
      };
      if (!("IntersectionObserver" in window)) {
        loadGrain();
        sunriseStage.classList.add("horizon-illuminated");
      } else {
        const horizonObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) loadGrain();
              sunriseStage.classList.toggle(
                "horizon-illuminated",
                entry.isIntersecting,
              );
            });
          },
          { threshold: 0.12 },
        );
        horizonObserver.observe(sunriseStage);
        signal.addEventListener("abort", () => horizonObserver.disconnect(), {
          once: true,
        });
      }
    }

    return () => {
      window.clearTimeout(resetTimer);
    };
  });
}
