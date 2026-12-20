import { BorealCut } from "./cuts.js";
import { QN } from "./world.js";
import * as THREE from "three";
import * as PlatesLogic from "./plate-logic.js";
import Plates04 from "./data/plates.json" with { type: "json" };

// The Quiet North — a two-sided mechanism on a physical suspension bridge.
// All clues face the lake. The reverse is a diagram, never a second instruction set.
const Bridge04 = (() => {
  const centre = -1.2,
    entry = 90,
    exit = 108;
  const gap = 102.15,
    edge = 1.35,
    liftSeconds = 2.4;
  // Nine different failure times. Each board first pivots on its last bolt.
  const gives = [2.098, 1.906, 1.737, 1.245, 0.797, 0.379, 0.103, 0.41, 0.679];
  // The visible rope is a chain of 0.5 m cylinders, not a spline.
  const railPoint = (y) =>
    height(y) + 1.24 - 0.019 * Math.sin(((y - entry) * Math.PI) / 1.5) ** 2;
  function railHeight(y) {
    const a = 0.5 * Math.floor(y * 2);
    return railPoint(a) + (railPoint(a + 0.5) - railPoint(a)) * 2 * (y - a);
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = (t) => t * t * (3 - 2 * t);
  function height(y) {
    const u = clamp((y - entry) / (exit - entry), 0, 1);
    return 1.41 + 0.02 * u - 1.76 * u * (1 - u);
  }
  function initialState() {
    return {
      slots: Array(5).fill(null),
      target: -1,
      history: [],
      hints: 0,
      back: false,
      inspected: false,
      lifting: 0,
      repaired: false,
      broken: false,
      splinter: 0,
      grip: false,
      grace: 0,
      settle: 0,
      snatch: 0,
      recover: 0,
      safeLip: false,
      foot: 0,
      prompt: "",
    };
  }
  function active(w) {
    const b = w.bridge,
      p = w.player;
    return !!(
      b &&
      !b.repaired &&
      !b.lifting &&
      p.y >= 87.35 &&
      p.y < 90.5 &&
      Math.abs(p.x - centre) < 1.88
    );
  }
  function edit(w, action, index, drop = -1) {
    const b = w.bridge;
    if (b.repaired || b.lifting) return;
    if (action === "focus" && index >= 0 && index < 5 && !b.slots[index]) {
      b.target = index === b.target ? -1 : index;
      return;
    }
    if (action === "flip") {
      b.back = !b.back;
      w.fx?.("paper");
      return;
    }
    if (action === "hint") {
      b.hints = Math.min(5, b.hints + 1);
      return;
    }
    if (action === "try") {
      const result = PlatesLogic.inspectWinch(b.slots);
      if (result === "open") {
        b.lifting = 0.0001;
        b.history.length = 0;
        b.prompt = "";
        w.fx?.("winch");
      } else if (result !== "incomplete") {
        w.fx?.(result === "brake" ? "brake" : "cable");
      }
      return result;
    }
    if (action === "undo") {
      if (!b.history.length) return;
      b.slots = b.history.pop();
      b.target = -1;
    } else {
      const next = [...b.slots];
      if (action === "clear") next.fill(null);
      else if (action === "remove" && next[index]) next[index] = null;
      else if (
        action === "swap" &&
        next[index] &&
        Number.isInteger(drop) &&
        drop >= 0 &&
        drop < 5
      ) {
        const old = next[drop];
        next[drop] = next[index];
        next[index] = old;
      } else if (action === "place" && PlatesLogic.plates[index]) {
        const id = PlatesLogic.plates[index],
          dest =
            drop >= 0 ? drop : b.target >= 0 ? b.target : next.indexOf(null);
        if (
          !Number.isInteger(dest) ||
          dest < 0 ||
          dest > 4 ||
          next.includes(id)
        )
          return;
        next[dest] = id;
      } else return;
      b.target = action === "remove" ? index : -1;
      if (next.every((id, i) => b.slots[i] === id)) return;
      b.history.push(b.slots);
      b.slots = next;
    }
    w.fx?.("plate");
  }

  function release(w) {
    if (w.gesture === "cable") {
      w.gesture = "";
      w.gestureT = 0;
      w.target = null;
    }
    w.bridge.grip = false;
    w.bridge.recover = 0;
  }
  function step(w, dt, keys, prevX, prevY) {
    const b = w.bridge,
      p = w.player,
      t = w.copy.bridge.ui;
    b.prompt = "";
    if (b.lifting) {
      b.lifting += dt;
      if (b.lifting >= liftSeconds) {
        b.lifting = 0;
        b.repaired = true;
        b.secured = w.time;
        w.fx?.("brake");
      }
    }
    if (b.broken) b.splinter = Math.min(5, b.splinter + dt);
    b.settle = Math.max(0, (b.settle || 0) - dt);
    b.slip = Math.max(0, (b.slip || 0) - dt * 2.7);
    if (p.y < 86 || p.y > 111 || w.fall) {
      release(w);
      b.grace = 0;
      return;
    }
    if (!b.repaired && p.y < entry + 1) {
      if (p.y > 89.23) {
        p.y = 89.23;
        p.vy = Math.min(0, p.vy);
      }
      if (active(w)) b.prompt = "E   ·   " + t[14];
    }
    if (p.y > 89.3 && p.y < 108.66) {
      const side = 0.57 + Math.max(0, entry - p.y, p.y - exit) * 1.5;
      p.x = clamp(p.x, centre - side, centre + side);
    }
    if (!b.repaired) return;
    if (w.time - b.secured < 2.15) b.prompt = t[17];
    if (!b.broken && p.y > 96.97 && p.y < 107.9) {
      if (w.directed && p.y < 99.4 && p.y > prevY) {
        BorealCut.begin(w, "span");
        return;
      }
      b.broken = true;
      w.fx?.("plank");
    }
    const distance = Math.abs(p.y - gap);
    if (distance > 2.55) {
      b.grace = 0;
      release(w);
      b.safeLip = false;
      return;
    }
    const near = distance < 2.014;
    if ((near || b.grip) && (keys.has("KeyE") || w.assist)) {
      if (!b.grip) {
        w.hand?.("cable");
        w.gestureT = 0;
        b.safeLip = false;
        b.foot = p.y;
        w.fx?.("cable");
      }
      b.grip = true;
      b.grace = 0;
      b.recover = 0;
      b.prompt = t[16];
      w.gesture = "cable";
      if (!w.hand) w.gestureT += dt;
      // World north is left while looking straight at the east handline.
      const facing = Math.cos(p.yaw) < -0.32 ? -1 : 1;
      const sideSign = Math.sin(p.yaw) < -0.32 ? -1 : 1;
      const along =
        (Number(keys.has("KeyA")) - Number(keys.has("KeyD"))) * sideSign;
      const walk = Number(keys.has("KeyW")) - Number(keys.has("KeyS"));
      const motion = along || walk * facing;
      p.x = prevX + (centre + 0.503 - prevX) * (1 - Math.exp(-dt * 9.5));
      p.vx = 0;
      p.vy = motion * 1.04 * ease(clamp(w.gestureT / 0.43, 0, 1));
      // At sprint speed prevY may still be outside the hold zone. Keep the
      // entry step, or the reach would reset to time zero on every frame.
      const origin =
        w.gestureT <= dt ? clamp(prevY, gap - 2.01, gap + 2.01) : prevY;
      p.y = origin + p.vy * dt;
      p.running = false;
      // Keep a palm planted on the rope through the weight-bearing half
      // of each stride. Side steps translate along the same world-space line.
      const stride = (2 * Math.PI * (p.y - 100.19)) / 0.568,
        reach = p.y + facing * 0.319 - 0.079 * Math.sin(stride);
      const xyz = [centre + 0.777, reach, railHeight(reach)];
      if (Math.abs(p.y - b.foot) > 0.51) {
        b.foot = p.y;
        w.fx?.("railStep", xyz);
      }
      p.pace = 0;
      if (w.target?.set) w.target.set(...xyz);
      else if (typeof THREE !== "undefined")
        w.target = new THREE.Vector3(...xyz);
      else w.target = { x: xyz[0], y: xyz[1], z: xyz[2] };
      if (Math.abs(p.y - gap) > 2.044) {
        release(w);
        b.settle = 0.448;
      }
      return;
    }
    // No deck under our boots. Give a slipped hand a moment to close
    // again, without letting the next movement step snap to either bank.
    if (b.grip && Math.abs(prevY - gap) < edge - 0.008) {
      if (!b.recover) w.fx?.("cable");
      b.recover += dt;
      b.slip = ease(clamp(b.recover / 0.86, 0, 1));
      b.prompt = t[15];
      w.gesture = "cable";
      p.x = prevX;
      p.y = prevY;
      p.vx = p.vy = p.pace = 0;
      p.running = false;
      if (b.recover >= 0.92) {
        release(w);
        b.prompt = "";
        w.fail("bridge");
      }
      return;
    }
    release(w);
    b.prompt = t[15];
    if (b.safeLip) {
      if (distance > 2.029 || p.y < prevY - 0.003) b.safeLip = false;
      else if (distance < edge + 0.21) {
        p.y = gap - edge - 0.21;
        p.vy = 0;
        // A key held down across the film cannot throw the player off.
        if (
          !keys.has("KeyW") &&
          !keys.has("KeyA") &&
          !keys.has("KeyS") &&
          !keys.has("KeyD")
        )
          b.safeLip = false;
        return;
      }
    }
    if (distance < edge + 0.032 && distance < Math.abs(prevY - gap) - 1e-6) {
      // Keep one foot on the lip during a short recovery window. A deliberate
      // retreat always works. Walking through without taking hold causes a fall.
      b.grace += dt;
      p.y = gap + (prevY > gap ? 1 : -1) * (edge + 0.028);
      p.vy = 0;
      if (b.grace > 1.18) {
        b.grace = 0;
        b.slip = 1;
        b.prompt = "";
        w.fail("bridge");
      }
    } else b.grace = 0;
  }

  const style = `
#winch04{color-scheme:dark;--brass:#d8bd8e;--cold:#a9bfca;--ink:#201e1a;margin:auto;padding:clamp(14px,2.7vh,36px);max-width:98vw;max-height:96vh;width:min(93vw,151vh,1280px);border:1px solid #586b70;background:radial-gradient(ellipse at top,#233439,#0b1419 86%);color:#e0e8e9;font:clamp(14px,1.86vh,18px)/1.42 system-ui,sans-serif;text-align:left;cursor:default;overflow:auto;box-shadow:0 18px 90px #000c}
#winch04::backdrop{background:#010611b3;backdrop-filter:blur(3px)}
#winch04 *{box-sizing:border-box}
#winch04 button{display:inline-flex;justify-content:center;align-items:center;gap:.6em;font:inherit;font-size:.92em;color:inherit;white-space:normal;cursor:pointer;padding:.48em .69em;border:1px solid #9aacb147;border-radius:2px;min-height:2.6em;background:#0913194d}
#winch04 button:not([disabled]):hover{background-color:#83979633;border-color:#d8bd8e}
#winch04 button:focus-visible{outline:2px solid #ecc687;outline-offset:3px}
#winch04 button:disabled{opacity:.42;cursor:default}
#winch04 kbd{color:var(--brass);font:.9em ui-monospace,monospace}
#winch04 small{display:block;color:var(--cold);font:600 .78em/1.4 ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase}
#winch04 .banks{display:grid;grid-template-columns:36fr 64fr;gap:clamp(22px,3vw,54px);align-items:stretch}
#winch04 .sheet{display:flex;flex-direction:column;justify-content:space-between;padding:8% 9%;gap:.8em;color:var(--ink);background:linear-gradient(106deg,#040d131c,transparent 16%,#fff6dc38 49%,#78613e0e 50%,#f9ddb300 64%),radial-gradient(ellipse at 55% 37%,#f1e7cd,#d5c9aa 92%);box-shadow:2px 3px #a19982,5px 6px #554e3d,0 8px 13px #0008;transform:rotate(-.65deg);user-select:text}
#winch04 .sheet small{color:#70523a;border-bottom:1px solid #6d543755;padding-bottom:.8em}
#winch04 .sheet h2{font:normal clamp(24px,3.5vh,36px)/1.12 Georgia,serif;letter-spacing:normal;color:inherit;margin:.56em 0}
#winch04 .sheet p{font:italic clamp(16px,2.36vh,24px)/1.36 Georgia,serif;text-wrap:pretty;margin:.63em 0}
#winch04 .mapping{display:grid;grid-template-columns:repeat(4,1fr);gap:.3em;text-align:center;font:italic .95em Georgia}
#winch04 .mapping i{display:grid;place-items:center;border:1px solid #816d4f99;border-radius:50%;aspect-ratio:1}
#winch04 .mapping svg{width:73%;height:73%}
#winch04 .mapping small{grid-column:1/-1;padding:0;margin-top:.75em;border:0;text-align:left;letter-spacing:.035em}
#winch04 .entry{font:italic clamp(15px,1.84vh,20px)/1.24 Georgia,serif;color:#713423;margin-top:.95em;border-top:1px solid #71342355;padding-top:.74em}#winch04 .entry time{font:normal .74em/1.7 monospace;display:block;letter-spacing:.045em}
#winch04 .sheet button{border-color:#66482966;background:none;align-self:flex-end;padding:.4em .8em}
#winch04 .sheet button:focus-visible{outline-color:#664829}
#winch04 .sheet kbd{color:#654323}
#winch04 .mechanism{display:flex;flex-direction:column;justify-content:space-between;gap:1.05em}
#winch04 .sockets,#winch04 .tray{display:grid;grid-template-columns:repeat(5,1fr);gap:2%;text-align:center;margin:.8em 0}
#winch04 .sockets{grid-template-columns:repeat(4,1fr) .14fr 1.08fr;padding-top:.12em;background:linear-gradient(180deg,transparent 41%,#040c0f 42%,#4f5f63 47%,#1b2425 61%,transparent 62%) 0 0/75% 71% no-repeat}
#winch04 .sockets button:last-child,#winch04 .legend span:last-child{grid-column:6;color:var(--brass)}
#winch04 .legend{display:grid;grid-template-columns:repeat(4,1fr) .14fr 1.08fr;gap:2%;text-align:center}
#winch04 .legend span:first-child{grid-column:1/5}
#winch04 .coin{display:flex;flex-direction:column;align-items:center;background:none;border:none;font-size:.91em;padding:.22em;gap:.4em;line-height:1.13}
#winch04 .coin[disabled]{opacity:.27}
#winch04 .sockets .coin[disabled]{opacity:.86}
#winch04 .coin b{display:grid;place-items:center;width:min(100%,10.7vh);aspect-ratio:1;border-radius:50%;box-shadow:0 3px 0 #242c30,0 6px 7px #000b,inset 0 0 0 .19em #e4eaec36,inset 0 0 0 .32em #3742417a,inset .16em .26em .43em #ffffe343,inset -.16em -.28em .6em #0e1c2199;color:#1b2328;background:repeating-linear-gradient(162deg,#fff1 0,transparent 2px),linear-gradient(123deg,#8b9ea2,#c0cbcb 35%,#62767d 92%)}
#winch04 .coin b:empty{background:#0d171a;box-shadow:0 0 0 3px #626f71,0 0 0 6px #2c373a,inset 0 4px 13px #000}
#winch04 .sockets .coin:last-child b{outline:2px solid #ac8954;outline-offset:3px}
#winch04 .sockets .coin.next b:empty{box-shadow:0 0 0 2px #f1ce8d,0 0 14px #ffce7261,inset 0 0 1.2em #e1984a26}
#winch04 .coin[draggable=true]{cursor:grab;user-select:none}
#winch04 .coin[draggable=true]:active{cursor:grabbing}
#winch04 .sockets .coin.over b{transform:translateY(-3px);outline:2px solid #fff8cb;outline-offset:5px}
#winch04 .coin svg{width:69%;height:69%;filter:drop-shadow(0 1px 0 #fff7)}
#winch04 .commands{display:flex;align-items:center;gap:.55em;flex-wrap:wrap;justify-content:flex-end}
#winch04 .commands button:last-child{margin-left:auto;border-color:var(--brass);color:#ffedcb}
#winch04 footer{display:flex;align-items:center;gap:1.15em;margin-top:1.55em;padding-top:1em;border-top:1px solid #a1b2b433}
#winch04 footer button{flex-shrink:0}
#winch04 output{display:block;flex:1;color:#ead9b6;font:1.14em/1.32 Georgia,serif;text-wrap:pretty;min-height:2.64em}
@media(max-width:820px){#winch04{width:96vw}#winch04 .banks{grid-template-columns:1fr}#winch04 .sheet{padding:4% 6%}#winch04 footer{flex-wrap:wrap}}
@media(prefers-reduced-motion:no-preference){#winch04 .sheet.flip{animation:tqnTurn .34s ease-out}@keyframes tqnTurn{from{transform:perspective(710px) rotateY(82deg)}}}
`;
  function open(w, lang, onClose) {
    const b = w.bridge,
      l = w.copy.bridge,
      u = l.ui;
    const entry = l.entry;
    if (b.lifting || b.repaired) return;
    b.inspected = true;
    const panel = document.createElement("dialog");
    panel.id = "winch04";
    panel.lang = lang;
    panel.setAttribute("aria-label", l.title);
    const button = (action, text, shortcut = "") =>
      `<button type="button" data-op="${action}">${shortcut ? "<kbd>" + shortcut + "</kbd>" : ""}${text}</button>`;
    const coins = (action) =>
      Plates04.plates
        .map(
          (p, i) =>
            `<button type="button" class="coin" data-op="${action}" data-index="${i}"></button>`,
        )
        .join("");
    panel.innerHTML = `<style>${style}</style>
    <div class="banks">
      <article class="sheet"><div><small>${l.header}</small><h2>${l.title}</h2><div class="report" aria-live="polite"></div><div class="entry"><time>17 XII 1936　·　01:00　/　C. ARANDO</time>${entry}</div></div>${button("flip", u[2], "V")}</article>
      <section class="mechanism">
        <div><small class="legend"><span>${u[3]}</span><span>${u[4]}</span></small><div class="sockets">${coins("remove")}</div></div>
        <div><small>${u[13]}</small><div class="tray">${coins("place")}</div></div>
        <div class="commands">${button("undo", u[6], "⌫")}${button("clear", u[7])}${button("try", u[8], "E")}</div>
      </section>
    </div>
    <footer>${button("hint", u[10], "H")}<output aria-live="polite"></output>${button("close", u[9], "Esc")}</footer>`;
    const get = (s) => panel.querySelector(s),
      op = (s) => get('[data-op="' + s + '"]');
    const sockets = panel.querySelectorAll(".sockets button"),
      tray = panel.querySelectorAll(".tray button");
    const icon = (i) =>
      `<b><svg aria-hidden="true" viewBox="${Plates04.viewBox}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="${Plates04.plates[i].path}"/></svg></b>`;
    tray.forEach((button, i) => {
      button.innerHTML =
        icon(i) + `<span><kbd>${i + 1}</kbd> ${l.names[i]}</span>`;
      button.setAttribute("aria-keyshortcuts", String(i + 1));
      button.setAttribute(
        "aria-label",
        u[13] + " · " + (i + 1) + " · " + l.names[i],
      );
    });
    function report() {
      get(".report").innerHTML = b.back
        ? `<p>${l.back}</p><div class="mapping"></div>`
        : l.front.map((line) => "<p>" + line + "</p>").join("");
      op("flip").setAttribute("aria-pressed", String(b.back));
    }
    function display(message = "") {
      const focus = b.target >= 0 ? b.target : b.slots.indexOf(null);
      b.slots.forEach((id, i) => {
        const j = PlatesLogic.plates.indexOf(id),
          slot = sockets[i],
          name = j < 0 ? "—" : l.names[j];
        slot.dataset.op = j < 0 ? "focus" : "remove";
        slot.classList.toggle("next", focus === i);
        slot.draggable = j >= 0;
        if (j < 0) slot.setAttribute("aria-pressed", String(i === b.target));
        else slot.removeAttribute("aria-pressed");
        slot.innerHTML =
          (j < 0 ? "<b></b>" : icon(j)) +
          "<span>" +
          (j < 0 ? (i < 4 ? "· " + (i + 1) + " ·" : u[4]) : name) +
          "</span>";
        slot.setAttribute(
          "aria-label",
          (i < 4 ? u[3] + " " + (i + 1) : u[4]) +
            " · " +
            (id ? u[5] + " " : l.target + " ") +
            name,
        );
        tray[i].disabled = b.slots.includes(PlatesLogic.plates[i]);
        tray[i].draggable = !tray[i].disabled;
      });
      op("undo").disabled = !b.history.length;
      op("clear").disabled = !b.slots.some(Boolean);
      op("try").disabled = b.slots.includes(null);
      op("hint").disabled = b.hints >= 5;
      if (b.back) {
        const map = (row) =>
          row
            .slice(0, 4)
            .map(
              (id) =>
                "<i>" +
                (id ? icon(PlatesLogic.plates.indexOf(id)).slice(3, -4) : "·") +
                "</i>",
            )
            .join("");
        get(".mapping").innerHTML =
          "<small>" +
          u[1] +
          "</small>" +
          map(PlatesLogic.fromOtherBank(b.slots)) +
          "<small>" +
          u[0] +
          "</small>" +
          map(b.slots);
      }
      op("hint").innerHTML =
        "<kbd>H</kbd>" +
        (b.hints === 3
          ? u[11]
          : b.hints >= 4
            ? u[12]
            : u[10] + " " + (b.hints + 1) + "/5");
      get("output").textContent = message || l.hints[b.hints - 1] || l.help;
      if (
        document.activeElement instanceof HTMLElement &&
        document.activeElement.disabled &&
        panel.contains(document.activeElement)
      ) {
        (
          (!op("try").disabled && op("try")) ||
          [...tray].find((btn) => !btn.disabled) ||
          op("flip")
        )?.focus();
      }
      w.redraw?.();
    }
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      window.removeEventListener("keydown", key, true);
      if (panel.open) panel.close();
      panel.remove();
      onClose?.();
    }
    function command(action, index, drop = -1) {
      if (action === "close") return close();
      let result = edit(w, action, index, drop);
      if (result === "order") {
        const [ends, separation] = PlatesLogic.guardClues(
          PlatesLogic.fromOtherBank(b.slots),
        );
        if (!ends) result = "animals";
        else if (separation) result = "pine";
      }
      if (action === "flip") {
        if (!w.reduced) {
          const sheet = get(".sheet");
          sheet.classList.remove("flip");
          void sheet.offsetWidth;
          sheet.classList.add("flip");
        }
        report();
      }
      display(l[result]);
      if (result === "open") close();
    }
    function key(e) {
      e.stopImmediatePropagation();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const action = {
        Escape: "close",
        KeyE: "try",
        KeyH: "hint",
        KeyV: "flip",
        Backspace: "undo",
        Delete: "clear",
      }[e.code];
      if (!action && !/^(Digit|Numpad)[1-5]$/.test(e.code)) return;
      e.preventDefault();
      if (!e.repeat) command(action || "place", Number(e.code.slice(-1)) - 1);
    }
    let held;
    const releasePlate = () => {
      held = undefined;
      sockets.forEach((s) => s.classList.remove("over"));
    };
    panel.ondragstart = (e) => {
      const btn = e.target.closest(".coin[draggable=true]");
      if (!btn) {
        e.preventDefault();
        return;
      }
      held = [
        btn.dataset.op === "place" ? "place" : "swap",
        Number(btn.dataset.index),
      ];
      e.dataTransfer.setData("text/plain", btn.textContent);
      e.dataTransfer.effectAllowed = "move";
    };
    panel.ondragover = (e) => {
      if (!held) return;
      const dest = e.target.closest(".sockets .coin");
      sockets.forEach((s) => s.classList.toggle("over", dest === s));
      if (dest) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }
    };
    panel.ondragend = releasePlate;
    panel.ondrop = (e) => {
      if (!held) return;
      const dest = e.target.closest(".sockets .coin");
      if (dest) {
        e.preventDefault();
        command(...held, Number(dest.dataset.index));
      }
      releasePlate();
    };
    panel.onclick = (e) => {
      const btn = e.target.closest("button");
      if (btn && !btn.disabled)
        command(btn.dataset.op, Number(btn.dataset.index));
    };
    panel.oncancel = (e) => {
      e.preventDefault();
      close();
    };
    document.body.append(panel);
    report();
    display();
    panel.showModal();
    op("flip").focus();
    window.addEventListener("keydown", key, true);
    return close;
  }

  function create(T, scene, U = {}) {
    const stage = new T.Group();
    stage.name = "North · suspension bridge";
    scene.add(stage);
    const vec = (x, y, z) => new T.Vector3(x, y, z);
    const metal = "#607983",
      iron = "#253c45",
      wood = "#74564c",
      oak = "#957468",
      brass = "#b0864b",
      snow = "#aecedc";
    let seed = 9131;
    const rnd = () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    // Batch repeated details by shape and pivot, including the moving deck.
    const batches = new Map(),
      boxGeo = new T.BoxGeometry(),
      roundGeo = new T.CylinderGeometry(1, 1, 1, 16);
    const stamp = new T.Object3D();
    const clock = { value: 0 };
    const grade = (x, y) =>
      typeof QN !== "undefined" ? QN.ground(x, y) : height(y);
    // Material IDs are per instance. Keep one batch for all the mixed boards,
    // tie plates, ropes and frozen timber using the same geometry.
    const yarn = "#bca277",
      rope = "#776952",
      wire = "#576571",
      basalt = "#435969",
      rime = "#89adbf",
      paper = "#eee1bd",
      ember = "#ffa85d",
      pine = "#403528",
      lichen = "#6e6748",
      char = "#352c27";
    const surface = (c) =>
      c === wood || c === oak || c === pine || c === char
        ? 0
        : c === iron || c === metal
          ? 1
          : c === brass
            ? 2
            : c === wire || c === yarn || c === rope
              ? 3
              : c === basalt
                ? 4
                : c === snow
                  ? 5
                  : c === rime
                    ? 6
                    : c === paper
                      ? 7
                      : c === ember
                        ? 8
                        : 9;
    const lamp = vec(centre + 0.957, 89.595, 3.129);
    const frostLight = { value: 1 };
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        railPalm: { value: vec(0, 0, -66) },
        windTime: clock,
        lantern: { value: lamp },
        heat: frostLight,
        slate: U.slate || { value: null },
        hasSlate: { value: U.slate ? 1 : 0 },
        windMap: U.windMap,
        beams: U.beams,
        directions: U.directions,
        light04: U.light04,
        ...(!U.windMap
          ? {
              windMap: { value: null },
              beams: { value: [vec(), vec()] },
              directions: { value: [vec(), vec()] },
              light04: { value: 0 },
            }
          : {}),
      },
      vertexShader: `
    varying vec3 point,axis,base,cut;
    varying vec2 st;
    varying float kind;
    attribute float materialIndex;
    void main(){
      mat4 turn=modelMatrix*instanceMatrix;
      point=(turn*vec4(position,1.)).xyz;
      axis=normalize(transpose(inverse(mat3(turn)))*normal);
      st=uv;kind=materialIndex;base=instanceColor;
      vec3 span=vec3(length(turn[0].xyz),length(turn[1].xyz),length(turn[2].xyz));
      vec3 o=position*span;
      // The longitudinal grain follows the longest side of each plank.
      cut=span.z>max(span.x,span.y)?o.zxy:span.y>span.x?o.yxz:o.xyz;
      cut.x+=fract(6.773*base.r)*7.5;
      gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }`,
      fragmentShader: `varying vec3 point,axis,base,cut;
    varying float kind;varying vec2 st;
    uniform vec3 railPalm,lantern,beams[2],directions[2];uniform float light04,windTime,heat;
    uniform sampler2D windMap,slate;
    uniform float hasSlate;
    float noise(vec2 p){return textureLod(windMap,(p+.5)/256.,0.).x;}
    float fb(vec2 p){return noise(p)*.56+noise(p*2.23)*.29+noise(p*4.07)*.15;}
    float sq(float x){return x*x;}
    void main(){
      vec3 e=cameraPosition-point,n=normalize(axis);
      float d=length(e);
      e/=max(.003,d);
      if(kind<3.5||kind>4.5){if(dot(n,e)<0.)n=-n;}
      vec2 p=point.xy+vec2(.39,.72)*point.z;
      float fleck=fb(p*4.3);
      float grit=noise(p*166.);
      float coarse=noise(p*.96);
      float top=max(0.,n.z);
      vec2 edge=abs(st-.5);
      float bevel=smoothstep(.46,.5,max(edge.x,edge.y));
      float patina=fb(p*17.+fleck);
      float frost=smoothstep(.58,.82,coarse*.52+fleck*.27+grit*.12+.19*top)*top;
      vec3 tint=base;
      float gloss=.053,shine=23.;
      float occlusion=1.;
      if(kind<.5){
        // Split cedar, radial growth lines, knots and silvery worn ridges.
        vec2 g=vec2(cut.x,cut.y+cut.z);
        float whorl=fb(g*vec2(3.4,9.7));
        vec2 knot=vec2(fract(g.x*1.33+.23)-.5,g.y*10.+.043);
        float circle=exp(-sq(length(knot*vec2(8.,2.7))));
        g.y+=.027*whorl+.018*circle;
        float bark=fb(g*vec2(3.3,182.));
        float fibre=fb(g*vec2(11.,524.));
        float ring=.5+.5*sin(g.y*423.+whorl*12.+fibre*3.2+circle*19.);
        float split=1.-smoothstep(.15,.32,bark*.64+fibre*.36);
        tint*=vec3(1.,1.09,1.17)*(.15+.74*bark+.44*fibre+.22*ring+.1*grit)*(1.-.78*split)*(1.-.38*circle);
        tint+=vec3(.066,.061,.063)*(.9*bevel+.52*whorl);
        tint*=.81+.26*fibre;
        frost*=.75;
        if(point.z<1.52&&point.z>.6&&abs(point.x+1.2)<.86){
          float side=abs(point.x+1.2);
          float worn=side+.52*coarse+.28*patina+.095*grit;
          frost=max(frost,smoothstep(.854,1.012,worn)*top);
          occlusion*=1.-.47*smoothstep(.38,.81,side);
          occlusion*=1.-.52*smoothstep(.47,.5,edge.y);
        }
      }else if(kind<2.5){
        float rust=smoothstep(.52,.76,.39*patina+.32*fleck+.23*coarse+.13*grit);
        float flake=noise(p*76.);
        tint=mix(tint*(.46+.46*patina+.28*flake),vec3(.17,.055,.021)*(.38+grit),rust);
        tint+=vec3(.126,.134,.15)*bevel*(.67+.52*flake);
        gloss=.46*(1.-.84*rust);shine=48.;frost*=.59;
      }else if(kind<3.5){
        float braid=.5+.5*cos(6.283*(st.x*7.+cut.x*31.));
        float fibre=.5+.5*cos(6.283*(st.x*21.+cut.x*114.));
        tint*=.42+.51*braid+.24*fibre+.18*grit;
        if(d<2.25&&point.z>1.97&&point.y>90.1&&point.y<107.8){
          // Laid rope follows world Y so the twists meet across the ferrules.
          float helical=st.x*37.699+point.y*204.;
          float seam=smoothstep(.15,.82,cos(helical));
          vec3 sideDir=normalize(vec3(n.z,.001,-n.x));
          float pitch=sin(helical)+.13*sin(helical*6.+grit*.91);
          float face=1.-smoothstep(.72,2.25,d);
          n=normalize(n+(sideDir*.21+vec3(0.,-.155,0.))*pitch*face);
          tint*=1.-face*(.41*seam+.087*(.5+.5*sin(helical*6.)));
        }
        gloss=.16;frost+=.24*top*braid*fleck;
      }else if(kind<4.5){
        vec2 stratum=vec2(point.x+.391*point.y,point.z+.14*point.x+.22*point.y);
        float shale=fb(stratum*vec2(3.,19.)+fleck*.81);
        float cracks=smoothstep(.27,.43,fb(stratum*vec2(6.,28.)+shale));
        tint=mix(vec3(.015,.029,.042),vec3(.104,.149,.19),shale)*(.38+.81*patina+.21*grit)*(.46+.54*cracks);
        if(hasSlate>.5){
          // Triplanar projection prevents the basalt from stretching around
          // overhangs. Reorient tangent detail into the three world planes.
          vec3 q=point*.371;
          vec3 w=pow(abs(n),vec3(3.7));w/=max(.0001,w.x+w.y+w.z);
          vec3 x=texture2D(slate,q.yz).rgb,y=texture2D(slate,q.xz).rgb,z=texture2D(slate,q.xy).rgb;
          vec3 sampleRock=w.x*x+w.y*y+w.z*z;
          float grain=sampleRock.b;
          vec3 perturb=w.x*vec3(0.,x.rg*2.-1.)+w.y*vec3(y.r*2.-1.,0.,y.g*2.-1.)+w.z*vec3(z.rg*2.-1.,0.);
          n=normalize(n+.68*(perturb-n*dot(n,perturb)));
          tint*=.14+1.86*grain;
          shale*=.53+grain;
        }
        n=normalize(n+vec3(fleck-.5,shale-.5,patina-.5)*.388);
        float topFace=smoothstep(.17,.88,n.z);
        frost=smoothstep(.48,.825,topFace+.37*fleck+.56*shale+.14*grit-.418);
        frost*=.63+.23*grit;gloss=.039;
        bevel=0.;
      }else if(kind<5.5)frost=1.;
      else if(kind<6.5){tint*=.51+.34*fleck+.26*grit;gloss=.47;shine=26.;}
      else if(kind<7.5){
        vec2 page=st;
        float line=abs(fract(page.y*24.)-.5);
        float script=(1.-smoothstep(.025,.115,line))*step(.14,page.x)*step(page.x,.9)*step(.14,page.y)*step(page.y,.92)*noise(page*vec2(39.,21.));
        tint*=.6+.23*grit-.74*script;frost=0.;
      }
      vec3 moon=normalize(vec3(-.46,-.48,.723));
      float facing=max(0.,dot(n,moon));
      vec3 reflectance=mix(tint,vec3(.59,.76,.87)*(.67+.39*fleck+.16*grit),frost);
      float h=point.z-1.41;
      float x=point.x+1.2,y=point.y-90.;
      // Ambient contact at post footings, along bindings and under headers.
      if(abs(y)<.48&&abs(x)<1.44){
        occlusion*=.53+.47*smoothstep(-.034,.311,h);
        occlusion*=1.-.4*exp(-sq((h-1.09)*15.))*step(x,-.52);
        occlusion*=1.-.36*exp(-sq((h-.928)*14.))*step(.52,x);
        if(h>2.11)occlusion*=1.-.46*exp(-sq((h-2.32)*13.));
      }
      if(y>0.&&y<18.){
        float line=smoothstep(.0,.124,abs(abs(x)-.776));
        occlusion*=.74+line*.26;
        // Projected moon shadows of the sagging cable and vertical drops.
        if(h<.07&&abs(x)<.86&&h>-.75){
          float shadowX=x+.776;
          for(int i=0;i<2;i++){
            float dz=i==0?.62:1.24;
            float u=clamp((y-dz*.72)/18.,0.,1.);
            float sag=1.76*u*(1.-u);
            float beam=abs(shadowX-.63*(dz-sag-h));
            occlusion*=.56+.44*smoothstep(.007,.094,beam);
          }
          float stripes=abs(fract((y-shadowX*1.04)/1.5+.5)-.5);
          occlusion*=.68+.32*smoothstep(.009,.062,stripes);
          occlusion*=.61+.39*smoothstep(.092,.233,abs(abs(x)-.776));
        }
      }
      vec3 c=reflectance*vec3(.235,.361,.53)*(.285+.25*top+.62*facing);
      c+=vec3(.016,.033,.048)*gloss*(1.+6.*pow(max(.0,dot(n,normalize(e+moon))),shine));
      c+=vec3(.012,.021,.029)*(1.-.7*frost)*pow(1.-max(0.,dot(n,e)),4.);
      vec3 L=lantern-point;
      float falloff=heat/(.097+dot(L,L)*1.6);
      L=normalize(L);
      float lam=max(0.,dot(n,L));
      c+=vec3(1.,.47,.135)*falloff*(reflectance*(.073+.46*lam)+gloss*.37*pow(max(0.,dot(n,normalize(L+e))),23.));
      c*=occlusion*.63;
      if(kind>7.5&&kind<8.5)c=heat*vec3(2.7,1.09,.24)*(1.+.31*grit);
      if(light04>0.){
        vec3 away=point-beams[0];float l=length(away);away/=max(.01,l);
        float t=dot(away,directions[0]);
        float ray=(.19*smoothstep(.86,.98,t)+.86*smoothstep(.946,.995,t))*(.154+.846*max(0.,dot(n,-away)))/(.97+.089*l*l);
        c+=vec3(1.04,.996,.906)*ray*light04*(.27+1.8*reflectance)*(1.-.49*(1.-smoothstep(.38,.96,l)));
      }
      vec3 shade=point-railPalm;
      c*=.28+.72*smoothstep(.043,.095,length(shade*vec3(.85,1.,.9)));
      c*=1.-.83*smoothstep(.72,7.,-point.z);
      float roll=noise(point.xy*.37+vec2(.13*windTime,.023*windTime));
      float mist=max(smoothstep(8.,33.,d),smoothstep(-.12,6.2,1.13*roll-point.z));
      gl_FragColor=vec4(mix(c,vec3(.058,.092,.126)*(.79+.37*roll),mist),1.);
    }`,
    });
    function instance(parent, shape, color) {
      if (!batches.has(parent)) batches.set(parent, new Map());
      const batch = batches.get(parent);
      if (!batch.has(shape)) batch.set(shape, []);
      stamp.updateMatrix();
      batch
        .get(shape)
        .push([
          stamp.matrix.clone(),
          new T.Color(color).multiplyScalar(0.86 + rnd() * 0.24),
          surface(color),
        ]);
    }
    function box(
      parent,
      x,
      y,
      z,
      width,
      depth,
      h,
      color,
      rx = 0,
      ry = 0,
      rz = 0,
    ) {
      stamp.position.set(x, y, z);
      stamp.scale.set(width, depth, h);
      stamp.rotation.set(rx, ry, rz);
      instance(parent, boxGeo, color);
    }
    function rod(parent, from, to, r, color) {
      const a = vec(...from),
        b = vec(...to);
      stamp.position.copy(a).lerp(b, 0.5);
      stamp.scale.set(r, a.distanceTo(b), r);
      stamp.quaternion.setFromUnitVectors(vec(0, 1, 0), b.sub(a).normalize());
      instance(parent, roundGeo, color);
    }
    function pivot(x, y, z) {
      const g = new T.Group();
      stage.add(g);
      g.position.set(x, y, z);
      return g;
    }
    const hinge = pivot(centre, 93.6, height(93.6));
    const fragments = gives.map((delay, i) => {
      const y = gap + (i - 4) * 0.3,
        side = i % 3 === 1 ? -1 : 1,
        x = centre + side * 0.55;
      return {
        delay,
        y,
        side,
        x,
        wood: pivot(x, y, height(y)),
        speed: 1.62 + ((i * 0.37) % 1.3),
      };
    });
    for (let i = 0; i < 60; i++) {
      const y = 90.15 + 0.3 * i;
      const g =
        i >= 12 && i < 25
          ? hinge
          : i >= 36 && i <= 44
            ? fragments[i - 36].wood
            : stage;
      const x = centre - g.position.x + (0.5 - rnd()) * 0.038,
        local = y - g.position.y,
        z = height(y) - g.position.z;
      const pitch = (height(y + 0.15) - height(y - 0.15)) / 0.3;
      box(
        g,
        x,
        local,
        z - 0.052,
        1.61 + rnd() * 0.078,
        0.281 + rnd() * 0.01,
        0.103,
        i % 4 ? wood : oak,
        pitch,
        0.004 * (rnd() - 0.5),
        0.005 * (rnd() - 0.5),
      );
      if (i % 4 === 0)
        box(g, x, local - 0.113, z - 0.003, 1.451, 0.013, 0.005, iron, pitch);
      for (const sign of [-1, 1]) {
        const side = x + sign * 0.559;
        rod(
          g,
          [side, local, z - 0.005],
          [side, local, z + 0.012],
          0.027,
          metal,
        );
        rod(g, [side, local, z + 0.012], [side, local, z + 0.023], 0.014, iron);
        box(g, side, local, z - 0.137, 0.084, 0.307, 0.082, iron, pitch);
      }
    }
    // Torn fibres travel with the individual boards. There is a
    // continuous load-bearing cable at boot height below each handrail.
    for (const [i, f] of fragments.entries()) {
      for (let k = 0; k < 7; k++) {
        const x = centre - f.x + (0.12 + rnd() * 0.63) * (k % 2 ? 1 : -1);
        box(
          f.wood,
          x,
          k % 2 ? 0.139 : -0.138,
          -0.045,
          0.013 + 0.027 * rnd(),
          0.026,
          0.072 + 0.098 * rnd(),
          k % 3 ? oak : wood,
          rnd() * 0.41 - 0.15,
          f.side * 0.67,
          0.18,
        );
      }
    }
    for (const s of [-1, 1]) {
      const x = centre + s * 0.638;
      for (let i = 0; i < 24; i++) {
        const y = 96.32 + i * 0.37,
          z = y + 0.37;
        rod(
          stage,
          [x, y, height(y) - 0.086],
          [x, z, height(z) - 0.086],
          0.037,
          wire,
        );
        rod(
          stage,
          [x - 0.008, y, height(y) - 0.126],
          [x - 0.008, z, height(z) - 0.126],
          0.018,
          iron,
        );
        if (i % 4 === 0)
          rod(
            stage,
            [x, y, height(y) - 0.133],
            [centre + s * 0.777, y, height(y) - 0.132],
            0.033,
            metal,
          );
      }
    }
    // Two different curves: overhead suspension and a continuous handline.
    function carrier(y) {
      const t = (y - entry) / 18;
      return 1.42 + 2.84 - 6.52 * t * (1 - t);
    }
    for (const sign of [-1, 1]) {
      const x = centre + sign * 0.777;
      for (let i = 0; i < 36; i++) {
        const a = entry + 0.5 * i,
          b = a + 0.5;
        rod(stage, [x, a, carrier(a)], [x, b, carrier(b)], 0.039, wire);
        for (const h of [0.62, 1.24]) {
          const line = (q) =>
            height(q) +
            h -
            (h > 1 ? 0.019 : 0.08) *
              Math.sin(((q - entry) * Math.PI) / 1.5) ** 2;
          rod(
            stage,
            [x, a, line(a)],
            [x, b, line(b)],
            h > 1 ? 0.028 : 0.013,
            h > 1 ? yarn : wire,
          );
        }
        if (i % 3 === 0) {
          rod(
            stage,
            [x, a, height(a) - 0.14],
            [x, a, carrier(a) + 0.026],
            0.017,
            metal,
          );
          for (const h of [1.24, 0])
            box(stage, x, a, height(a) + h, 0.075, 0.082, 0.067, iron);
          box(stage, x, a, carrier(a), 0.1, 0.06, 0.085, brass);
          for (const v of [-1, 1]) {
            rod(
              stage,
              [x, a + 0.044 * v, height(a) + 1.24],
              [x, a + 0.124 * v, height(a) + 1.24],
              0.032,
              rope,
            );
            rod(
              stage,
              [x, a + 0.046 * v, carrier(a)],
              [x, a + 0.108 * v, carrier(a + 0.108 * v)],
              0.043,
              iron,
            );
          }
          if (a !== entry) {
            const droop = 0.037 * Math.cos(a * 7.2);
            rod(
              stage,
              [x, a, height(a) + 0.31],
              [x + 0.08 * sign, a - 0.69, height(a - 0.69) + 0.09 + droop],
              0.008,
              wire,
            );
            rod(
              stage,
              [x + 0.08 * sign, a - 0.69, height(a - 0.69) + 0.09 + droop],
              [x, a - 1.5, height(a - 1.5) + 0.31],
              0.008,
              wire,
            );
          }
        }
      }
      for (const y of [entry, exit]) {
        const z = height(y);
        box(stage, x, y, z + 0.98, 0.195, 0.25, 4.12, wood);
        box(stage, x, y, z + 3.06, 0.229, 0.281, 0.075, snow);
        for (const h of [0.28, 1.29, 2.41, 2.93]) {
          box(stage, x, y, z + h, 0.222, 0.275, 0.095, iron);
          rod(stage, [x, y - 0.15, z + h], [x, y + 0.15, z + h], 0.035, metal);
        }
      }
    }
    // Angular granite abutments, windblown slivers of snow and tapered ice.
    const taper = new T.CylinderGeometry(0.99, 0.039, 1, 7);
    const stoneGeo = new T.IcosahedronGeometry(1, 2);
    const vertices = stoneGeo.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i),
        y = vertices.getY(i),
        z = vertices.getZ(i);
      const q =
        0.944 +
        0.121 * Math.cos(x * 9.1 + y * 2.3 - z * 7.6) +
        0.061 * Math.sin(z * 4.42 + x * 4.3);
      vertices.setXYZ(
        i,
        x * q + 0.099 * z,
        y * q,
        Math.min(0.762 + 0.057 * x, z * q),
      );
    }
    const oldNormals = stoneGeo.attributes.normal.clone();
    stoneGeo.computeVertexNormals();
    const normal = stoneGeo.attributes.normal,
      normalVec = vec(0, 0, 0);
    for (let i = 0; i < normal.count; i++) {
      normalVec
        .fromBufferAttribute(normal, i)
        .lerp(vec().fromBufferAttribute(oldNormals, i), 0.65)
        .normalize();
      normal.setXYZ(i, normalVec.x, normalVec.y, normalVec.z);
    }
    function outcrop(x, y, z, w, d, h, color, rot = 0) {
      stamp.position.set(x, y, z);
      stamp.scale.set(w, d, h);
      stamp.rotation.set(0.21 * (rnd() - 0.5), 0.34 * (rnd() - 0.5), rot);
      instance(stage, stoneGeo, color);
    }
    function icicle(x, y, z, r, h) {
      stamp.position.set(x, y, z - h * 0.5);
      stamp.scale.set(r, h, r);
      stamp.rotation.set(
        Math.PI * 0.5 + (rnd() - 0.5) * 0.08,
        0,
        (rnd() - 0.5) * 0.107,
      );
      instance(stage, taper, rime);
    }
    const ringGeo = new T.TorusGeometry(1, 0.12, 6, 28);
    function ring(parent, x, y, z, r, angle = 0, yaw = 0) {
      stamp.position.set(x, y, z);
      stamp.scale.setScalar(r);
      stamp.rotation.set(Math.PI * 0.5, angle, yaw);
      instance(parent, ringGeo, metal);
    }
    const shadows = [];
    for (const dir of [-1, 1])
      for (const side of [-1, 1]) {
        const bank = dir < 0 ? entry : exit;
        const cliff = (offset, travel, s, h) => {
          const x = centre + side * offset,
            y = bank + dir * travel;
          const z = grade(x, bank + dir * Math.max(0.11, travel)) - 0.12 * h;
          outcrop(x, y, z, s, 0.72 * s, h, basalt, rnd() * 3.1);
          shadows.push([x, y, s, 0.88 * s]);
        };
        for (let i = 0; i < 23; i++) {
          const s = 0.33 + 1.15 * rnd();
          cliff(
            1.27 + s + rnd() * 6.91,
            rnd() * 1.51 - 0.81,
            s,
            s * (0.51 + 0.53 * rnd()),
          );
        }
        for (let j = 0; j < 14; j++) {
          const r = 0.082 + 0.31 * rnd(),
            a = 1.52 + r + 0.17 * rnd();
          cliff(a, 0.91 + rnd() * 3.42, r, r * (0.29 + 0.46 * rnd()));
        }
        // The iron pins emerge from real stone sockets. The collars sit above
        // the snow for visibility, with a second pair of retaining stays.
        const ax = centre + side * 2.34,
          ay = bank + dir * 2.9,
          az = grade(ax, ay);
        outcrop(ax, ay, az - 0.088, 0.68, 0.72, 0.62, basalt, 0.61 * side);
        shadows.push(
          [ax, ay, 0.81, 0.79],
          [centre + side * 0.82, bank + dir * 0.272, 0.54, 0.63],
        );
        const px = centre + side * 0.777;
        const a = [ax, ay, az + 0.482],
          b = [px, bank, carrier(bank)];
        rod(stage, [ax, ay, az - 0.08], a, 0.084, iron);
        box(stage, ax, ay, az + 0.327, 0.298, 0.293, 0.065, metal, 0.01);
        for (let i = 0; i < 4; i++) {
          const angle = i * Math.PI * 0.5 + 0.785;
          rod(
            stage,
            [
              ax + 0.139 * Math.cos(angle),
              ay + 0.139 * Math.sin(angle),
              az + 0.34,
            ],
            [
              ax + 0.139 * Math.cos(angle),
              ay + 0.139 * Math.sin(angle),
              az + 0.399,
            ],
            0.021,
            iron,
          );
        }
        const stay = (t) => [
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t,
          a[2] + (b[2] - a[2]) * t - 0.28 * t * (1 - t),
        ];
        for (let j = 0; j < 12; j++)
          rod(stage, stay(j / 12), stay((j + 1) / 12), 0.033, wire);
        for (const k of [0.085, 0.126, 0.71, 0.807, 0.879])
          rod(stage, stay(k), stay(k + 0.019), 0.049, k > 0.8 ? iron : brass);
        ring(stage, ...a, 0.09, Math.PI / 2, 0.46 * side);
        // Brace behind the housing, away from the brake and the logbook.
        box(
          stage,
          px + side * 0.32,
          bank,
          height(bank) + 0.631,
          0.123,
          0.126,
          1.61,
          pine,
          0,
          -side * 0.473,
        );
        for (let j = 0; j < 7; j++)
          icicle(
            px + 0.099 * side,
            bank + dir * (0.017 + j * 0.018),
            height(bank) + 3.034,
            0.017,
            0.051 + 0.156 * rnd(),
          );
        for (let k = 0; k < 10; k++) {
          const x = ax + 0.13 * side + rnd() * 0.47 * side,
            y = ay - 0.52 * dir;
          const z = grade(x, y),
            h = 0.19 + rnd() * 0.47;
          rod(
            stage,
            [x, y, z - 0.086],
            [x + side * (rnd() - 0.2) * 0.31, y + 0.08, z + h],
            0.007,
            lichen,
          );
        }
        // Remains of a low log retaining wall stacked beside the narrow approach.
        const x = centre + side * 1.7;
        for (let j = 0; j < 3; j++) {
          const dz = 0.144 * j,
            q = x + side * 0.025 * j;
          rod(
            stage,
            [q, bank - 0.22 * dir, height(bank) + 0.066 + dz],
            [
              q + 0.24 * side,
              bank + dir * (1.54 + rnd() * 0.081),
              height(bank) + 0.22 + dz,
            ],
            0.113,
            j === 1 ? char : wood,
          );
        }
      }
    // Fit the edge to the irregular height field just outside the terrain cut.
    // These two scarps continue down to the mist floor, closing even steep slopes.
    for (const y of [entry, exit]) {
      const z = height(y),
        dir = y === entry ? 1 : -1;
      box(stage, centre, y, z - 0.23, 1.83, 0.42, 0.33, wood);
      const xyz = [],
        uv = [],
        triangles = [];
      const section = [
        -0.46, 0, 0.04, 0.13, 0.29, 0.55, 0.91, 1.13, 1.53, 2.08, 2.53, 3.31,
        4.36, 5.48, 7.58, 14.4,
      ];
      const cols = 284,
        rows = section.length;
      for (let i = 0; i <= cols; i++) {
        const k = (i - cols / 2) * 0.205;
        const x = centre + k * (1 + 0.68 * (k / 26) ** 2);
        const delta = Math.abs(x - centre);
        const top = grade(x, y - dir * 0.06);
        const f = ease(clamp((delta - 1.22) / 3.1, 0, 1));
        const cap = z - 0.07 + f * (top - z + 0.06);
        const band =
          0.91 +
          0.29 * Math.sin(x * 1.29 + y) +
          0.19 * Math.sin(x * 3.73) +
          0.064 * Math.sin(x * 8.62);
        const bulge =
          f *
          (0.61 + Math.abs(Math.sin(x * 0.34 + dir)) ** 2 * 0.87 + 0.47 * band);
        const cove =
          clamp((delta - 7) / 22, 0, 1) *
          (0.86 + Math.sin(x * 0.36 + y) * 0.21);
        const shelf = Math.max(0.1, bulge + 8.76 * cove);
        for (let j = 0; j < rows; j++) {
          const depth = section[j];
          const strata =
            0.153 * Math.cos(x * 2.3 + depth * 3.14) +
            0.054 * Math.sin(x * 5.67 + depth * 6.2) +
            0.035 * rnd();
          // Deep rock beds converge gradually. Extrapolating the surface relief
          // down the entire wall made spikes in the mist when viewed edge-on.
          const ridge =
            depth * (0.97 + (0.79 * (band - 0.97)) / (1 + depth * 0.79));
          const offset =
            j < 2
              ? depth
              : shelf +
                0.179 * (f + 0.12) * Math.sin(ridge * 3.12) +
                depth * 0.061 +
                strata * (0.17 + f);
          const pz =
            j === 0
              ? grade(x, y - dir * 0.46) - 0.019
              : j === 1
                ? cap
                : j === 2
                  ? cap + 0.035 * f
                  : cap - ridge + 0.034 * rnd();
          xyz.push(
            x + (j < 3 ? 0 : 0.098 * (rnd() - 0.5)),
            y + dir * offset,
            pz,
          );
          uv.push((x * 0.3) % 1, (depth * 0.51) % 1);
          if (i && j) {
            const a = i * rows + j,
              b = a - rows;
            if (dir === 1) triangles.push(b - 1, a - 1, a, b - 1, a, b);
            else triangles.push(b - 1, b, a, b - 1, a, a - 1);
          }
          if (j === 2 && delta > 1.52 && delta < 22 && rnd() < 0.32) {
            for (let n = 0; n < 5; n++) {
              const xx = x + n * 0.054,
                yy = y + dir * (offset + 0.006);
              icicle(
                xx,
                yy,
                pz,
                0.015 + rnd() * 0.025,
                0.16 + rnd() ** 2 * 0.74,
              );
            }
          }
        }
      }
      const wall = new T.BufferGeometry();
      wall.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      wall.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      wall.setIndex(triangles);
      wall.computeVertexNormals();
      stamp.scale.setScalar(1);
      stamp.rotation.set(0, 0, 0);
      stamp.position.setScalar(0);
      instance(stage, wall, basalt);
      if (y === entry) {
        box(stage, centre, y, z + 2.59, 1.838, 0.14, 0.437, wood);
        box(stage, centre, y, z + 2.83, 1.88, 0.19, 0.06, snow);
      }
    }
    // The cut-outs have an alpha-tested face visible in reverse from the lake.
    // Physical pieces move from the notebook / box to individual sockets.
    const diskTextures = [];
    function disk(path) {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const pen = c.getContext("2d");
      pen.scale(4, 4);
      pen.lineJoin = pen.lineCap = "round";
      const patina = pen.createLinearGradient(0, 7, 50, 57);
      patina.addColorStop(0, "#647683");
      patina.addColorStop(0.37, "#d1c6a0");
      patina.addColorStop(1, "#887e64");
      pen.fillStyle = patina;
      pen.beginPath();
      pen.arc(32, 32, 31.5, 0, Math.PI * 2);
      pen.fill();
      for (let i = 0; i < 721; i++) {
        const x = rnd() * 64,
          y = rnd() * 64;
        if ((x - 32) ** 2 + (y - 32) ** 2 < 925) {
          pen.fillStyle = "#30201736";
          pen.fillRect(x, y, 0.69, 0.23);
        }
      }
      pen.strokeStyle = "#463d35";
      pen.lineWidth = 0.75;
      pen.beginPath();
      pen.arc(32, 32, 28.8, 0, Math.PI * 2);
      pen.stroke();
      pen.translate(3.5, 3.5);
      pen.scale(0.89, 0.89);
      pen.lineWidth = 3.6;
      pen.globalCompositeOperation = "destination-out";
      pen.stroke(new Path2D(path));
      const texture = new T.CanvasTexture(c);
      texture.anisotropy = 4;
      diskTextures.push(texture);
      return new T.MeshBasicMaterial({
        map: texture,
        color: "#a8c7da",
        side: T.DoubleSide,
        alphaTest: 0.46,
      });
    }
    const plateGeo = new T.PlaneGeometry(0.314, 0.314);
    const plates = Plates04.plates.map(({ id, path }) => {
      const m = new T.Mesh(plateGeo, disk(path));
      stage.add(m);
      m.name = id;
      return m;
    });
    const front = height(entry) + 2.59;
    for (let i = 0; i < 4; i++) {
      const x = centre + (i - 1.5) * 0.35;
      rod(stage, [x, 89.918, front], [x, 90.082, front], 0.159, iron);
      for (const sign of [-1, 1])
        rod(
          stage,
          [x + 0.146 * sign, 89.911, front + 0.16],
          [x + 0.146 * sign, 90.089, front + 0.16],
          0.022,
          brass,
        );
    }
    // One face on each side of the beam, representing the same perforated disc.
    const rear = plates.map((m) => {
      const r = m.clone();
      stage.add(r);
      return r;
    });
    const wx = centre - 0.8,
      wy = 89.78,
      wz = 1.41;
    box(stage, wx, wy, wz + 0.48, 0.535, 0.421, 1.21, wood);
    box(stage, wx, wy, wz + 1.1, 0.581, 0.46, 0.051, metal);
    rod(
      stage,
      [wx, wy - 0.22, wz + 0.81],
      [wx, wy - 0.253, wz + 0.81],
      0.169,
      iron,
    );
    const spool = pivot(wx, wy, wz + 1.37);
    rod(spool, [-0.32, 0, 0], [0.32, 0, 0], 0.104, metal);
    for (let i = -4; i <= 4; i++)
      rod(
        spool,
        [i * 0.036 - 0.015, 0, 0],
        [i * 0.036 + 0.016, 0, 0],
        0.138,
        brass,
      );
    for (const side of [-1, 1]) {
      rod(spool, [side * 0.19, 0, 0], [side * 0.235, 0, 0], 0.217, iron);
      rod(spool, [side * 0.235, 0, 0], [side * 0.25, 0, 0], 0.176, brass);
      box(stage, wx + side * 0.218, wy, wz + 1.23, 0.074, 0.21, 0.254, metal);
    }
    box(spool, 0.331, 0, 0.145, 0.046, 0.055, 0.357, brass);
    rod(spool, [0.332, 0, 0.31], [0.509, 0, 0.31], 0.042, wood);
    // Open notebook and two spare discs under the box lid.
    const bx = centre + 0.898,
      by = 89.74,
      bz = wz + 0.97;
    box(stage, bx, by, wz + 0.39, 0.77, 0.56, 1.09, wood);
    box(stage, bx, by, bz - 0.036, 0.841, 0.581, 0.103, oak);
    box(
      stage,
      bx - 0.136,
      by,
      bz + 0.024,
      0.479,
      0.349,
      0.037,
      iron,
      0,
      0,
      -0.07,
    );
    for (const side of [-1, 1])
      box(
        stage,
        bx - 0.136 + side * 0.115,
        by,
        bz + 0.055,
        0.224,
        0.341,
        0.022,
        "#eee1bd",
        0,
        0.056 * side,
        -0.07,
      );
    box(stage, bx + 0.246, by, bz + 0.041, 0.231, 0.401, 0.071, iron);
    const lid = pivot(bx + 0.246, by + 0.2, bz + 0.108);
    box(lid, 0, -0.2, 0, 0.237, 0.405, 0.031, brass);
    // Hoop-bound housings built from weathered staves. Recessed fasteners,
    // guide cheeks, a pawl and the small cage around the keeper's lamp.
    for (const [x, y, a, b, z] of [
      [wx, wy, 0.535, 0.421, 1.062],
      [bx, by, 0.77, 0.56, 0.902],
    ]) {
      const count = x === wx ? 4 : 6;
      for (let i = 0; i < count; i++) {
        const cx = x + a * ((i + 0.5) / count - 0.5);
        box(
          stage,
          cx,
          y - b * 0.5 - 0.008,
          wz + z * 0.47,
          a / count - 0.004,
          0.017,
          z * 1.12,
          i % 2 ? pine : wood,
          0,
          0.004 * (rnd() - 0.5),
        );
        for (const side of [-1, 1])
          box(
            stage,
            x + side * (a * 0.5 + 0.006),
            y + b * ((i + 0.5) / count - 0.5),
            wz + z * 0.47,
            0.014,
            b / count - 0.004,
            z * 1.11,
            i % 2 ? wood : pine,
          );
      }
      for (const sign of [-1, 1]) {
        const side = x + sign * (a / 2 - 0.025);
        box(
          stage,
          side,
          y - b * 0.5 - 0.024,
          wz + 0.477,
          0.049,
          0.022,
          0.947,
          iron,
        );
        for (const elevation of [0.112, z * 0.39, z * 0.88]) {
          if (sign === -1)
            box(
              stage,
              x,
              y,
              wz + elevation,
              a + 0.047,
              b + 0.052,
              0.041,
              metal,
            );
          rod(
            stage,
            [side, y - b * 0.5 - 0.034, wz + elevation],
            [side, y - b * 0.5 - 0.054, wz + elevation],
            0.015,
            brass,
          );
        }
        outcrop(
          x + sign * 0.238,
          y - b * 0.53,
          grade(x, y) - 0.051,
          0.286,
          0.256,
          0.131,
          basalt,
        );
      }
      for (let j = 0; j < 10; j++) {
        const q = x + (rnd() - 0.5) * a;
        if (x === wx && Math.abs(q - x) < 0.18) continue;
        icicle(
          q,
          y - b / 2 - 0.035,
          wz + z + 0.052,
          0.009 + 0.014 * rnd(),
          0.066 + rnd() * 0.21,
        );
      }
      shadows.push([x, y, 0.59, 0.481]);
    }
    ring(stage, wx, wy - 0.252, wz + 0.81, 0.169);
    for (let i = 0; i < 19; i++) {
      const theta = (i * 2 * Math.PI) / 19;
      const y = Math.sin(theta),
        z = Math.cos(theta);
      box(
        spool,
        0.197,
        y * 0.222,
        z * 0.222,
        0.044,
        0.041,
        0.039,
        metal,
        -theta,
      );
      if (i % 3 === 0) {
        rod(
          spool,
          [0.23, y * 0.136, z * 0.136],
          [0.273, y * 0.136, z * 0.136],
          0.019,
          iron,
        );
        rod(
          stage,
          [wx + 0.196 * y, wy - 0.237, wz + 0.81 + 0.196 * z],
          [wx + 0.196 * y, wy - 0.279, wz + 0.81 + 0.196 * z],
          0.012,
          brass,
        );
      }
    }
    for (let i = 0; i < 25; i++) {
      const x = i * 0.013 - 0.157;
      rod(spool, [x, 0, 0], [x + 0.012, 0, 0], 0.141, rope);
    }
    // Overhead sheave redirects the lift line above the hinge.
    const pulley = vec(wx - 0.069, 90.148, 3.74);
    rod(stage, [wx - 0.068, 89.69, wz + 1.46], pulley.toArray(), 0.022, wire);
    rod(
      stage,
      [wx - 0.19, pulley.y, pulley.z],
      [wx + 0.083, pulley.y, pulley.z],
      0.053,
      iron,
    );
    ring(stage, ...pulley.toArray(), 0.128, 0, Math.PI / 2);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const x = centre + side * (0.211 + rnd() * 0.57);
        icicle(
          x,
          89.925,
          front - 0.207,
          0.011 + 0.009 * rnd(),
          0.031 + 0.14 * rnd(),
        );
      }
      for (const j of [0, 1]) {
        const x = centre + side * (0.175 + 0.35 * j);
        for (const v of [-1, 1]) ring(stage, x, 90 + v * 0.086, front, 0.157);
      }
    }
    // The lamp is a fixed, low-power light at the logbook.
    const { x: lx, y: ly, z: lz } = lamp;
    box(stage, lx - 0.1, ly + 0.138, lz + 0.25, 0.051, 0.393, 0.052, iron);
    rod(stage, [lx - 0.105, ly, lz + 0.249], [lx, ly, lz + 0.249], 0.019, iron);
    ring(stage, lx, ly, lz + 0.184, 0.063);
    for (const j of [-1, 1]) {
      rod(
        stage,
        [lx, ly, lz + j * 0.104],
        [lx, ly, lz + j * 0.143],
        0.106,
        iron,
      );
      rod(
        stage,
        [lx, ly, lz + j * 0.096],
        [lx, ly, lz + j * 0.107],
        0.109,
        brass,
      );
    }
    rod(stage, [lx, ly, lz - 0.095], [lx, ly, lz + 0.095], 0.076, ember);
    for (let i = 0; i < 7; i++) {
      const x = lx + 0.08 * Math.sin((i * 6.283) / 7),
        y = ly + 0.08 * Math.cos((i * 6.283) / 7);
      rod(stage, [x, y, lz - 0.105], [x, y, lz + 0.104], 0.006, iron);
    }
    // The spare painter has been put away in a loose coil by the approach.
    // Pick up the adjacent snow surface along the turns, taper at the flaked end.
    const cx = centre + 1.258,
      cy = 88.84;
    shadows.push([cx, cy, 0.412, 0.315]);
    const coil = (t) => {
      const a = 6.283 * t + 0.44,
        r = 0.238 + 0.022 * Math.sin(a * 0.53) + 0.009 * Math.sin(a * 1.43);
      const x = cx + r * Math.cos(a),
        y = cy + r * 0.867 * Math.sin(a);
      return [x, y, grade(x, y) + 0.017 + 0.034 * t + 0.006 * Math.cos(2 * a)];
    };
    let end = coil(0);
    for (let j = 1; j <= 103; j++) {
      const p = coil(j / 23);
      rod(stage, end, p, 0.021, rope);
      end = p;
    }
    for (let j = 1; j <= 14; j++) {
      const t = j / 14,
        x = cx - 0.246 - 0.27 * t,
        y = cy - 0.083 - 0.7 * t;
      const p = [x, y, grade(x, y) + 0.015 + 0.141 * (1 - t) ** 4];
      rod(stage, end, p, 0.021, t > 0.88 ? yarn : rope);
      end = p;
    }
    const halo = new T.Mesh(
      new T.PlaneGeometry(1.2, 1.2),
      new T.ShaderMaterial({
        uniforms: { heat: frostLight },
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        vertexShader: `varying vec2 offset;
      void main(){
        offset=position.xy;
        vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(c+vec4(position.xy,.099,0.));
      }`,
        fragmentShader: `varying vec2 offset;uniform float heat;
      void main(){
        float r=length(offset*vec2(1.07,.91));
        gl_FragColor=vec4(1.,.41,.102,heat*.11*exp(-r*10.)*(1.-smoothstep(.37,.56,r)));
      }`,
      }),
    );
    halo.position.copy(lamp);
    stage.add(halo);
    // Each contact patch is sampled on the same height field as the walking
    // surface. One batch handles both abutments, boulders, anchors and posts.
    const shadeXYZ = [],
      shadeUV = [],
      shadeIDX = [];
    for (const [x, y, w, d] of shadows) {
      const bank = y < 99 ? 1 : -1;
      for (let j = 0; j < 9; j++)
        for (let i = 0; i < 9; i++) {
          const u = i / 4 - 1,
            v = j / 4 - 1;
          const dx = x + 1.52 * w * u,
            dy =
              bank === 1
                ? Math.min(89.992, y + 1.47 * d * v)
                : Math.max(108.008, y + 1.47 * d * v);
          const k = shadeXYZ.length / 3;
          shadeXYZ.push(dx, dy, grade(dx, dy) + 0.018);
          shadeUV.push(u, v);
          if (i && j) shadeIDX.push(k - 10, k - 9, k - 1, k - 1, k - 9, k);
        }
    }
    const shadowGeometry = new T.BufferGeometry();
    shadowGeometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(shadeXYZ, 3),
    );
    shadowGeometry.setAttribute("uv", new T.Float32BufferAttribute(shadeUV, 2));
    shadowGeometry.setIndex(shadeIDX);
    stage.add(
      new T.Mesh(
        shadowGeometry,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          vertexShader: `varying vec2 off;varying float fade;
      void main(){off=uv;vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;fade=1.-smoothstep(8.,25.,-v.z);}
    `,
          fragmentShader: `varying vec2 off;varying float fade;void main(){
      gl_FragColor=vec4(.004,.008,.012,.66*fade*(1.-smoothstep(.22,.93,length(off))));
    }`,
        }),
      ),
    );
    const liftLine = roundGeo.clone();
    liftLine.setAttribute(
      "materialIndex",
      new T.InstancedBufferAttribute(new Float32Array([surface(wire)]), 1),
    );
    const hoist = new T.InstancedMesh(liftLine, material, 1);
    hoist.setMatrixAt(0, new T.Matrix4());
    hoist.setColorAt(0, new T.Color(wire));
    stage.add(hoist);
    for (const [parent, geometries] of batches) {
      for (const [geo, items] of geometries) {
        const g = geo.clone();
        g.setAttribute(
          "materialIndex",
          new T.InstancedBufferAttribute(
            new Float32Array(items.map((row) => row[2])),
            1,
          ),
        );
        const mesh = new T.InstancedMesh(g, material, items.length);
        items.forEach(([transform, color], i) => {
          mesh.setMatrixAt(i, transform);
          mesh.setColorAt(i, color);
        });
        parent.add(mesh);
      }
    }
    for (const geometries of batches.values())
      for (const geo of geometries.keys()) geo.dispose();
    boxGeo.dispose();
    roundGeo.dispose();
    taper.dispose();
    stoneGeo.dispose();
    ringGeo.dispose();
    // Horizontal banks of valley mist drift well below the deck. The top layer
    // thins near the planks so the falling section remains visible against it.
    const vapour = new T.ShaderMaterial({
      // Accumulate far to near. The last layer also seals the depth buffer
      // against ambient occlusion from submerged, invisible rock strata.
      uniforms: { windTime: clock },
      transparent: true,
      side: T.FrontSide,
      depthWrite: true,
      vertexShader: `varying vec3 point;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        point=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
      }`,
      fragmentShader: `varying vec3 point;uniform float windTime;
      float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){
        vec2 p=point.xy*vec2(.19,.38)+point.z*.85;
        float r=.64*n(p+vec2(.115,.02)*windTime)+.36*n(p*3.7+vec2(.36,.1)*windTime);
        float a=clamp(-point.z*.081+r*.29-.16,0.,.99);
        gl_FragColor=vec4(vec3(.062,.104,.151)*(.78+.44*r),a);
      }`,
    });
    const sheet = new T.PlaneGeometry(197, 18);
    for (const level of [-12.4, -5.41, -2.91, -1.43]) {
      const m = new T.Mesh(sheet, vapour);
      m.position.set(centre, 99, level);
      m.renderOrder = 20 + Math.round(level);
      stage.add(m);
    }
    let disposed = false;
    function update(w) {
      if (disposed) return;
      const b = w?.bridge;
      if (b) clock.value = w.time || 0;
      stage.visible = !!b && w.player.y > 45 && w.player.y < 182;
      if (!stage.visible) return;
      const palm = material.uniforms.railPalm.value;
      if (w.target && (w.gesture === "cable" || w.gesture === "brace")) {
        palm.copy(w.target);
        const a = w.gestureT || 0;
        palm.z +=
          w.gesture === "brace"
            ? 0.187 * clamp(Math.max(2.957 - a, a - 4.985) * 3.8, 0, 1)
            : 0.13 * clamp(1 - 2.75 * a, 0, 1);
      } else palm.set(0, 0, -66);
      const t = b.repaired ? 1 : ease(clamp(b.lifting / liftSeconds, 0, 1));
      hinge.rotation.x = -1.27 * (1 - t);
      spool.rotation.x = t * 14.6;
      lid.rotation.x = b.inspected ? -1.8 : 0;
      frostLight.value =
        0.109 +
        0.008 * Math.sin(w.time * 2.33) +
        0.013 * Math.cos(w.time * 3.71);
      const a = pulley,
        end = hinge.localToWorld(vec(-0.762, 3.85, -0.09));
      const distance = a.distanceTo(end);
      hoist.position.copy(a).lerp(end, 0.5);
      hoist.scale.set(0.023, distance, 0.023);
      hoist.quaternion.setFromUnitVectors(vec(0, 1, 0), end.sub(a).normalize());
      for (const [i, f] of fragments.entries()) {
        const p = f.wood,
          u = Math.max(0, b.splinter - f.delay);
        p.visible = u < 2.1;
        if (!p.visible) continue;
        const free = Math.max(0, u - 0.235);
        const angle = ease(Math.min(1, u / 0.288));
        p.rotation.y = -f.side * (1.193 * angle + free * f.speed);
        p.rotation.x =
          free * (i % 2 ? -0.86 : 1.31) +
          (u > 0 ? 0.058 * Math.sin(43 * u) * Math.max(0, 1 - u * 3) : 0);
        p.rotation.z = f.side * free * 0.293;
        p.position.z = height(f.y) - free * (4.905 * free + 0.72);
        p.position.x = f.x - f.side * free * 0.214;
        p.position.y = f.y + 0.108 * free * (i - 4);
      }
      plates.forEach((m, i) => {
        const j = b.slots.indexOf(m.name);
        rear[i].visible = j >= 0 && j < 4;
        if (j >= 0) {
          m.scale.setScalar(1);
          m.rotation.set(Math.PI / 2, 0, 0);
          if (j === 4) m.position.set(wx, wy - 0.257, wz + 0.81);
          else {
            const x = centre + (j - 1.5) * 0.35;
            m.position.set(x, 89.911, front);
            rear[i].position.set(x, 90.089, front);
            rear[i].rotation.set(Math.PI / 2, 0, 0);
          }
        } else {
          m.scale.setScalar(0.373);
          m.rotation.set(0, 0, -0.07);
          if (i < 3)
            m.position.set(
              bx - 0.289 + 0.152 * i,
              by + 0.03 * Math.cos(i * 3),
              bz + 0.082,
            );
          else
            m.position.set(
              bx + 0.246,
              by + 0.085 * (i === 3 ? -1 : 1),
              bz + 0.082,
            );
        }
      });
    }
    function release() {
      if (disposed) return;
      disposed = true;
      const geos = new Set(),
        mats = new Set();
      stage.traverse((obj) => {
        if (obj.geometry) geos.add(obj.geometry);
        if (obj.material) {
          const list = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];
          for (const m of list) mats.add(m);
        }
        if (obj.isInstancedMesh) obj.dispose();
      });
      scene.remove(stage);
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      material.dispose();
      vapour.dispose();
      for (const tex of diskTextures) tex.dispose();
      diskTextures.length = 0;
    }
    return { update, release, dispose: release };
  }
  return { create, initialState, height, railHeight, active, step, open, edit };
})();
export { Bridge04 };
