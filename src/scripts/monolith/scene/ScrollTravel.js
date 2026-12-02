export class ScrollTravel {
  constructor({
    element,
    signal,
    reducedMotion,
    length = 3000,
    damping = 4,
    onTargetChange,
  } = {}) {
    this.length = length;
    this.damping = damping;
    this.target = 0;
    this.current = 0;
    this.velocity = 0;
    this.reducedMotion = reducedMotion;
    this.onTargetChange = onTargetChange;
    if (element) this.connect(element, signal);
  }

  connect(element, signal) {
    let lineHeight;
    element.addEventListener(
      "wheel",
      (event) => {
        if (event.ctrlKey) return;
        event.preventDefault();
        const mode = event.deltaMode;
        let unit = 1;
        if (mode === 1) {
          if (lineHeight === undefined) {
            const style =
              element.ownerDocument.defaultView.getComputedStyle(element);
            lineHeight =
              parseFloat(style.lineHeight) ||
              parseFloat(style.fontSize) * 1.2 ||
              16;
          }
          unit = lineHeight;
        } else if (mode === 2) {
          unit = element.clientHeight;
        }
        this.setTarget(this.target + event.deltaY * unit);
      },
      { passive: false, signal },
    );

    let lastY = null;
    element.addEventListener(
      "touchstart",
      (event) => {
        lastY =
          event.touches.length === 1 &&
          !event.target.closest("button, input, a, [role=radio]")
            ? event.touches[0].clientY
            : null;
      },
      { passive: true, signal },
    );
    element.addEventListener(
      "touchmove",
      (event) => {
        if (lastY == null) return;
        const y = event.touches[0].clientY;
        this.setTarget(this.target + (lastY - y) * 2.2);
        lastY = y;
      },
      { passive: true, signal },
    );
    element.addEventListener(
      "keydown",
      (event) => {
        if (
          event.defaultPrevented ||
          (event.target.closest("button, input, [role=radio]") &&
            !["Home", "End"].includes(event.key))
        ) {
          return;
        }
        const step = {
          ArrowDown: 120,
          ArrowUp: -120,
          PageDown: 600,
          PageUp: -600,
          " ": 600,
        }[event.key];
        if (step) {
          this.setTarget(this.target + step);
        }
        if (event.key === "Home") this.setTarget(0);
        if (event.key === "End") this.setTarget(this.length);
        if (step || event.key === "Home" || event.key === "End") {
          event.preventDefault();
        }
      },
      { signal },
    );
  }

  seek(progress) {
    this.setTarget(progress * this.length);
  }

  setTarget(value) {
    const next = Math.min(this.length, Math.max(0, value));
    if (next === this.target) return;
    this.target = next;
    this.onTargetChange?.();
  }

  get progress() {
    return this.current / this.length;
  }

  restBeyond(progress) {
    if (this.progress < progress || this.target / this.length < progress)
      return false;
    // The entire remaining journey is dark. Resume from the user's actual target.
    this.current = this.target;
    this.velocity = 0;
    return true;
  }

  update(dt) {
    const prev = this.current;
    this.current +=
      (this.target - this.current) *
      (this.reducedMotion ? 1 : 1 - Math.exp(-this.damping * dt));
    if (Math.abs(this.target - this.current) < 0.01) this.current = this.target;
    this.velocity = dt > 0 ? (this.current - prev) / dt / this.length : 0;
  }
}
