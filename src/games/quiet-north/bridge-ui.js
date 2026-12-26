import * as PlatesLogic from "./plate-logic.js";
import Plates04 from "./data/plates.json" with { type: "json" };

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
export function openWinch(w, lang, onClose, edit, release) {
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
  function close(event) {
    if (closed) return;
    closed = true;
    window.removeEventListener("keydown", key, true);
    if (panel.open) panel.close();
    panel.remove();
    onClose?.(event);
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
    if (e.repeat) return;
    if (action === "close") close(e);
    else command(action || "place", Number(e.code.slice(-1)) - 1);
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
    close(e);
  };
  document.body.append(panel);
  report();
  display();
  panel.showModal();
  op("flip").focus();
  window.addEventListener("keydown", key, true);
  return close;
}
