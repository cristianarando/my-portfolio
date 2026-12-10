/**
 * Interactive physical micro-interactions:
 * - Spotlight cursor illumination ([data-spotlight])
 * - Balanced 3D tilt ([data-tilt])
 * - Magnetic attraction for CTA elements ([data-magnetic])
 * - Dynamic Island header scrolling & reading progress
 * - Editorial blur-to-focus reveals ([data-reveal])
 */

export function initInteractions(signal: AbortSignal): () => void {
  if (typeof window === "undefined") return () => {};

  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const isFinePointer = window.matchMedia("(pointer: fine)").matches;

  // ── 1. Spotlight border & global cosmic cursor aura ──
  const spotlightElements =
    document.querySelectorAll<HTMLElement>("[data-spotlight]");
  const cleanups: Array<() => void> = [];

  if (isFinePointer && !prefersReduced) {
    let cursorTicking = false;
    const handleGlobalCursor = (e: MouseEvent) => {
      if (!cursorTicking) {
        window.requestAnimationFrame(() => {
          document.documentElement.style.setProperty(
            "--cursor-x",
            `${e.clientX}px`,
          );
          document.documentElement.style.setProperty(
            "--cursor-y",
            `${e.clientY}px`,
          );
          cursorTicking = false;
        });
        cursorTicking = true;
      }
    };
    window.addEventListener("mousemove", handleGlobalCursor, {
      passive: true,
      signal,
    });
  }

  spotlightElements.forEach((el) => {
    const handleMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      el.style.setProperty("--mouse-x", `${x.toFixed(1)}px`);
      el.style.setProperty("--mouse-y", `${y.toFixed(1)}px`);
    };

    el.addEventListener("mousemove", handleMove, { passive: true, signal });
  });

  // ── 2. Subtle 3D Card Tilt (Balanced: ~2-3.5 deg) ──
  if (isFinePointer && !prefersReduced) {
    const tiltElements = document.querySelectorAll<HTMLElement>("[data-tilt]");

    tiltElements.forEach((el) => {
      let isHovered = false;

      const handleMove = (e: MouseEvent) => {
        if (!isHovered) {
          isHovered = true;
          el.style.transition = "transform 0.1s ease-out";
        }
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // Relative coordinates from -1 to 1
        const normX = (x / rect.width - 0.5) * 2;
        const normY = (y / rect.height - 0.5) * 2;

        const maxAngle = 3.2; // degrees
        const rotX = -normY * maxAngle;
        const rotY = normX * maxAngle;

        el.style.transform = `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(1.015, 1.015, 1.015)`;
      };

      const handleLeave = () => {
        isHovered = false;
        el.style.transition =
          "transform 0.5s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.3s ease";
        el.style.transform =
          "perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)";
      };

      el.addEventListener("mousemove", handleMove, { passive: true, signal });
      el.addEventListener("mouseleave", handleLeave, { signal });
    });
  }

  // ── 3. Magnetic CTA & Icon Elements ──
  if (isFinePointer && !prefersReduced) {
    const magneticElements =
      document.querySelectorAll<HTMLElement>("[data-magnetic]");

    magneticElements.forEach((el) => {
      const handleMove = (e: MouseEvent) => {
        const rect = el.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        const maxDistance = 35;
        const dist = Math.hypot(e.clientX - centerX, e.clientY - centerY);
        if (dist > maxDistance) return;

        const strength = 0.2;
        const dx = (e.clientX - centerX) * strength;
        const dy = (e.clientY - centerY) * strength;

        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      };

      const handleLeave = () => {
        el.style.transition = "transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)";
        el.style.transform = "translate3d(0, 0, 0)";
        setTimeout(() => {
          if (!signal.aborted) el.style.transition = "";
        }, 400);
      };

      el.addEventListener("mousemove", handleMove, { passive: true, signal });
      el.addEventListener("mouseleave", handleLeave, { signal });
    });
  }

  // ── 4. Celestial Horizon Header & Reading Progress ──
  const header = document.getElementById("main-header");
  const progressBar = document.getElementById("header-progress-bar");
  const progressContainer = document.getElementById("header-progress");

  let scrollTicking = false;
  let lastScrolledState: boolean | null = null;

  const updateScrollState = () => {
    const scrollY = window.scrollY;
    const isScrolled = scrollY > 24;

    if (isScrolled !== lastScrolledState) {
      lastScrolledState = isScrolled;
      if (header) {
        header.classList.toggle("header-scrolled", isScrolled);
      }
      if (progressContainer) {
        progressContainer.classList.toggle("opacity-100", isScrolled);
        progressContainer.classList.toggle("opacity-0", !isScrolled);
      }
    }

    if (progressBar) {
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const pct =
        docHeight > 0
          ? Math.min(100, Math.max(0, (scrollY / docHeight) * 100))
          : 0;
      progressBar.style.width = `${pct.toFixed(1)}%`;
    }
    scrollTicking = false;
  };

  const onScroll = () => {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateScrollState);
    }
  };

  window.addEventListener("scroll", onScroll, {
    passive: true,
    signal,
  });
  updateScrollState();

  // ── 5. Home Section Scrollspy (lightweight IntersectionObserver) ──
  const spyIds = [
    "about",
    "education",
    "experience",
    "projects",
    "skills",
    "blog",
  ] as const;
  const homeSection = document.getElementById("home");
  const aboutSection = document.getElementById("about");
  if (homeSection && aboutSection && "IntersectionObserver" in window) {
    const spySections = spyIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    const navLinks = [
      ...document.querySelectorAll<HTMLElement>("[data-nav-section]"),
    ];
    const visible = new Set<string>();
    let currentSpy: string | null = null;

    const setActiveNav = (activeId: string | null) => {
      if (currentSpy === activeId) return;
      currentSpy = activeId;
      for (const link of navLinks) {
        link.classList.toggle(
          "nav-link-active",
          activeId !== null && link.dataset.navSection === activeId,
        );
      }
    };

    const pickActiveSection = () => {
      if (window.scrollY < 48) {
        setActiveNav(null);
        return;
      }
      if (visible.size === 0) return;
      const anchor = window.innerHeight * 0.35;
      let bestId = currentSpy;
      let bestDist = Infinity;
      for (const id of visible) {
        const section = document.getElementById(id);
        if (!section) continue;
        const dist = Math.abs(section.getBoundingClientRect().top - anchor);
        if (dist < bestDist) {
          bestDist = dist;
          bestId = id;
        }
      }
      setActiveNav(bestId);
    };

    const spyObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        pickActiveSection();
      },
      { rootMargin: "-28% 0px -55% 0px", threshold: [0, 0.15] },
    );

    spySections.forEach((sec) => spyObserver.observe(sec));
    window.addEventListener(
      "scroll",
      () => {
        if (window.scrollY < 48) setActiveNav(null);
      },
      { passive: true, signal },
    );
    cleanups.push(() => spyObserver.disconnect());
  }

  return () => {
    cleanups.forEach((c) => c());
  };
}
