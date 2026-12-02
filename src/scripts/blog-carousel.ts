import { onPageLoad, scrollBehavior } from "./page-lifecycle";

export function initBlogCarousel(): void {
  onPageLoad((signal) => {
    const carousel = document.getElementById("featured-carousel");
    if (!carousel) return;
    const slides = Array.from(
      carousel.querySelectorAll<HTMLElement>(".carousel-item"),
    );
    const parent =
      carousel.closest(".group\\/carousel") || carousel.parentElement!;
    const counter = parent.querySelector<HTMLElement>("#carousel-counter");
    const indicators = Array.from(
      parent.querySelectorAll<HTMLButtonElement>(".carousel-indicator"),
    );

    if (slides.length <= 1) return;

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let hovered = false;
    let focused = false;
    let interval: ReturnType<typeof setInterval> | undefined;
    let scrollTimeout: ReturnType<typeof setTimeout> | undefined;

    const updateUI = (index: number) => {
      if (counter) {
        counter.textContent = `${String(index + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
      }
      indicators.forEach((btn, idx) => {
        const isActive = idx === index;
        btn.setAttribute("aria-current", String(isActive));
        const bar = btn.querySelector<HTMLElement>(".carousel-indicator-bar");
        if (bar) {
          if (isActive) {
            bar.style.width = "1.5rem";
            bar.style.backgroundColor = "var(--color-primary)";
            bar.style.opacity = "1";
          } else {
            bar.style.width = "0.5rem";
            bar.style.backgroundColor = "var(--color-base-content)";
            bar.style.opacity = "0.4";
          }
        }
      });
    };

    const resetTimer = () => {
      clearInterval(interval);
      if (!motion.matches && !hovered && !focused && !document.hidden) {
        interval = setInterval(() => move(1), 5000);
      }
    };

    const goTo = (index: number) => {
      carousel.scrollTo({
        left: index * carousel.clientWidth,
        behavior: scrollBehavior(),
      });
      updateUI(index);
      resetTimer();
    };

    const move = (delta: number) => {
      const index = Math.round(carousel.scrollLeft / carousel.clientWidth);
      const next = (index + delta + slides.length) % slides.length;
      goTo(next);
    };

    parent.querySelector(".carousel-prev")?.addEventListener(
      "click",
      () => {
        move(-1);
      },
      { signal },
    );

    parent.querySelector(".carousel-next")?.addEventListener(
      "click",
      () => {
        move(1);
      },
      { signal },
    );

    indicators.forEach((btn, idx) => {
      btn.addEventListener(
        "click",
        () => {
          goTo(idx);
        },
        { signal },
      );
    });

    parent.addEventListener(
      "mouseenter",
      () => {
        hovered = true;
        resetTimer();
      },
      { signal },
    );
    parent.addEventListener(
      "mouseleave",
      () => {
        hovered = false;
        resetTimer();
      },
      { signal },
    );
    parent.addEventListener(
      "focusin",
      () => {
        focused = true;
        resetTimer();
      },
      { signal },
    );
    parent.addEventListener(
      "focusout",
      (event) => {
        focused = parent.contains((event as FocusEvent).relatedTarget as Node);
        resetTimer();
      },
      { signal },
    );

    carousel.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      },
      { signal },
    );

    carousel.addEventListener(
      "focusin",
      (event) => {
        (event.target as HTMLElement)
          .closest<HTMLElement>(".carousel-item")
          ?.scrollIntoView({
            block: "nearest",
            inline: "start",
            behavior: scrollBehavior(),
          });
      },
      { signal },
    );

    carousel.addEventListener(
      "scroll",
      () => {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
          const index = Math.round(carousel.scrollLeft / carousel.clientWidth);
          updateUI(index);
          resetTimer();
        }, 50);
      },
      { signal, passive: true },
    );

    motion.addEventListener(
      "change",
      () => {
        resetTimer();
      },
      { signal },
    );

    document.addEventListener("visibilitychange", resetTimer, { signal });
    resetTimer();

    return () => {
      clearInterval(interval);
      clearTimeout(scrollTimeout);
    };
  });
}
