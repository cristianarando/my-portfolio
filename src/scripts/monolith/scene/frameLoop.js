// draw returns false once the chamber is fully dark; input requests the next frame.
export function createSceneFrameLoop(draw, updateAmbience, signal) {
  let visible = false;
  let frame = null;
  let ambience = null;
  let previous = null;

  function stopAmbience() {
    if (ambience !== null) clearInterval(ambience);
    ambience = null;
  }

  function wake() {
    if (!visible || signal.aborted || frame !== null) return;
    stopAmbience();
    frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = null;
    const delta = previous === null ? 0 : (now - previous) / 1000;
    previous = now;
    const keepDrawing = draw(delta);
    if (!visible || signal.aborted) return;
    if (keepDrawing) {
      wake();
    } else if (frame === null) {
      previous = null;
      ambience = setInterval(updateAmbience, 1000);
    }
  }

  function setVisible(next) {
    if (visible === next) return;
    visible = next;
    if (next) {
      wake();
    } else {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = previous = null;
      stopAmbience();
    }
  }

  signal.addEventListener("abort", () => setVisible(false), { once: true });
  return { wake, setVisible };
}
