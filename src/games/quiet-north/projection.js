import { BorealCut } from "./cuts.js";
import { smooth as ease } from "./math.js";

// Keep rendering independent of the 60 Hz simulation and the film clock.
// Carry fractional refresh intervals across frames, including at 75 Hz. A
// missed deadline costs a frame, never a burst of catch-up renders.
function displayClock() {
  let next = null;
  return {
    reset() {
      next = null;
    },
    due(now, cap) {
      if (!cap) {
        next = null;
        return true;
      }
      // RAF timestamps can vary slightly even on a fixed refresh display.
      if (next !== null && now + 0.5 < next) return false;
      const gap = 1000 / cap;
      next = (next === null || now - next >= gap ? now : next) + gap;
      return true;
    },
  };
}

// At 30 FPS, wait for several seconds of live frames near 33 ms before
// restoring detail on a slower GPU. A pause or a film can hide missed frames.
function economyScale() {
  let steadyMs = 0;
  return {
    reset() {
      steadyMs = 0;
    },
    next(scale, interval, average, sinceResize) {
      steadyMs = average <= 35.6 ? steadyMs + interval : 0;
      const limit = scale > 0.87 ? 39.6 : 43;
      if (sinceResize > 1500 && average > limit)
        return Math.max(0.66, scale - 0.075);
      if (sinceResize > 9000 && steadyMs > 3650 && average < 34.2)
        return Math.min(1, scale + 0.075);
      return scale;
    },
  };
}

// The films are picture only. No dialogue, interface or audio is baked in.
// One replaceable element keeps a single decoder, even after many visits.
function projection(w, video, films) {
  const stats = {
    started: 0,
    completed: 0,
    skipped: 0,
    fallbacks: 0,
    saved: 0,
    last: "",
  };
  let asset = "",
    shot = null,
    mode = "",
    shown = false,
    waited = 0,
    imprint = 0,
    stall = 0,
    paused = false,
    version = 0,
    join = 0,
    swapTimer = null,
    swapName = "";
  const missing = new Set();
  const supported = !!(
    video.canPlayType('video/mp4; codecs="avc1.640029"') ||
    video.canPlayType("video/mp4")
  );
  video.muted = true;
  video.defaultMuted = true;
  // The player's lens is wider on some screens than a 16:9 movie cropped
  // to fill them. Let the approach, not the dissolve, change the framing.
  const clear = () => {
    if (swapTimer !== null) {
      clearTimeout(swapTimer);
      swapTimer = null;
    }
    swapName = "";
    if (shot?.framing) {
      w.lensRelease = { at: w.time, weight: shot.framing };
      shot.framing = 0;
    }
    version++;
    video.pause();
    video.style.opacity = "0";
    shown = false;
    if (asset) {
      video.removeAttribute("src");
      video.load();
    }
    shot = null;
    asset = "";
    mode = "";
    waited = stall = imprint = 0;
  };
  function eligible() {
    return supported && w.cinema && !w.reduced && !w.flashes;
  }
  function file(id) {
    if (!id) return "";
    return (
      id +
      (id === "wake" ||
      id === "moon" ||
      id === "runout" ||
      id === "salon" ||
      id === "ward" ||
      w.light ||
      !w.torchOwned
        ? ""
        : "-night")
    );
  }
  function queue() {
    if (!eligible() || w.ending || w.fall) return "";
    if (w.reel) return file(w.reel.id);
    const p = w.player,
      h = w.hall,
      y = p.y;
    if (w.intro < 8.6) return "wake";
    if (!w.doorStarted && p.x < 1.83 && y > 2.48) return file("threshold");
    if (y > 16 && y < 33 && !w.trace) return file("prints");
    if (y > 44 && y < 55 && !w.pine) return file("tree");
    if (y > 82 && y < 99.4 && !w.bridge.broken) return file("span");
    if (y > 161 && y < 190.34 && !h.age) return file("hotel");
    if (y > 190 && y < 202 && (!h.picked || h.introPending) && !h.kills)
      return file("guest");
    if (y > 190 && y < 212 && h.kills === 1 && h.guards[0].death && !h.seenII)
      return "salon";
    if (y > 190 && y < 212 && h.kills === 2 && !h.power) return file("power");
    if (y > 190 && y < 212 && h.power && h.kills === 2 && !h.seenIII)
      return "ward";
    if (h.kills === 3 && !h.departed) {
      if (h.crushed && y > 211 && y < 216) return file("depart");
      if (!h.unlocked && y > 191 && y < 212) return file("unlock");
    }
    if (y > 232 && y < 250 && !w.line.answered) return file("phone");
    if (y > 271 && y < 286 && w.line.car < 0) return file("tram");
    if (y > 321 && w.line.hunt && !w.line.swept) return file("runout");
    if (y > 386 && w.collapse < 0) return "moon";
    return "";
  }
  function prepare() {
    const name = queue();
    if (shot) return;
    if (asset === name) {
      if (swapTimer !== null) {
        clearTimeout(swapTimer);
        swapTimer = null;
        swapName = "";
      }
      return;
    }
    const swap = () => {
      swapTimer = null;
      swapName = "";
      if (shot) return;
      const target = queue();
      if (asset === target) return;
      if (asset) clear();
      if (!target || missing.has(target)) return;
      const url = films["./films/" + target + ".mp4"];
      if (!url) return;
      asset = target;
      video.preload = "auto";
      video.src = url;
      video.load();
    };
    if (!asset || !name || w.reel) {
      if (swapTimer !== null) {
        clearTimeout(swapTimer);
        swapTimer = null;
        swapName = "";
      }
      swap();
      return;
    }
    if (swapName !== name) {
      if (swapTimer !== null) clearTimeout(swapTimer);
      swapName = name;
      swapTimer = setTimeout(swap, 350);
    }
  }
  function fallback(bad = false, why = "option") {
    if (mode === "live") return;
    if (bad && asset) missing.add(asset);
    stats.reason = why;
    const was = shot;
    clear();
    shot = was;
    if (shot) shot.frame = 0;
    mode = "live";
    stats.fallbacks++;
  }
  function play() {
    const generation = version;
    video.play()?.catch(() => {
      if (generation === version && !paused && shot) fallback(true, "play");
    });
  }
  function pause(state) {
    paused = state;
    if (state) video.pause();
    else {
      stall = 0;
      if (shot && mode === "playing") play();
    }
  }
  function advance(dt, bank = 0) {
    const r = w.reel;
    if (shot && shot !== r) clear();
    prepare();
    if (!r) return dt;
    if (!shot) {
      shot = r;
      stats.last = r.id;
      mode = "waiting";
      join = 0;
    }
    if (mode === "live") return dt;
    if (!eligible() || asset !== file(r.id) || video.error) {
      fallback(
        !!video.error,
        video.error
          ? "media " + video.error.code
          : !eligible()
            ? "settings"
            : "source",
      );
      return dt;
    }
    if (r.t < -0.001) return dt;
    if (mode === "waiting") {
      // The first 11 frames of wake are black. Keep the clock at the first
      // frame while acquiring the decoder instead of running a hidden draw.
      // Later shots always start at the current live camera position.
      if (video.readyState < 2) {
        waited += dt;
        if (waited > (r.id === "wake" ? 1.15 : 0.86))
          fallback(false, "deadline");
        else if (r.id === "wake") return 0;
        return dt;
      }
      if (Math.abs(video.duration - r.length) > 0.08) {
        fallback(true, "duration");
        return dt;
      }
      if (r.t > 0.045) {
        join = r.t;
        video.currentTime = r.t;
      }
      mode = "playing";
      stats.started++;
      play();
    }
    if (video.ended)
      return Math.min(0.34, Math.max(1 / 60, r.length - r.t - bank + 0.003));
    const now = video.currentTime;
    if (now > imprint + 0.001) {
      imprint = now;
      stall = 0;
    } else if ((stall += dt) > 0.65) {
      fallback(false, "stall");
      return dt;
    }
    // Let the media clock drive fixed steps. The sound cues and captions
    // then stay on their shot marks on a 60, 75, 120 or 144 Hz display.
    return Math.min(0.33, Math.max(0, now - r.t - bank));
  }
  function present() {
    if (shot && !w.reel) {
      if (mode === "playing") stats.completed++;
      clear();
    }
    if (!shot) return false;
    const { length, t, lead } = shot;
    if (mode === "waiting" && lead > 0 && video.readyState >= 2) {
      shot.framing = ease(1 + t / Math.min(0.53, lead));
    }
    if (mode !== "playing") return mode === "waiting" && shot.id === "wake";
    const entry = shot.id === "wake" && join < 0.06 ? 1 : (t - join) / 0.19;
    let a = ease(Math.min(entry, (length - t) / 0.19));
    shot.framing = join > 0 ? Math.max(shot.framing || 0, a) : 1;
    if (
      video.readyState < 2 ||
      video.seeking ||
      Math.abs(video.currentTime - t) > 0.106
    )
      a = 0;
    if (!shown || a !== 1) {
      video.style.opacity = String(a);
      shown = a === 1;
    }
    shot.frame = a;
    if (shown) {
      // Shift cosmetic time behind the opaque shot. Physics, narration and
      // character timers keep advancing monotonically in the player's game.
      if (!shot.synchronised) {
        w.pictureOffset = shot.epoch + t - w.time;
        shot.synchronised = true;
      }
      stats.saved++;
    }
    return shown;
  }
  return {
    prepare,
    advance,
    present,
    pause,
    clear,
    stats,
    skip() {
      stats.skipped++;
      clear();
      BorealCut.skip(w);
    },
  };
}

export { displayClock, economyScale, projection };
