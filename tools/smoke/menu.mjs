// From glisse's test/menu.test.tsx: opens, focuses, selects, closes on Escape, skips disabled rows, icons column, held edge.
const MENU = `<div class="lg-menu" id="m" aria-label="More">
  <template>
    <button data-value="copy">Copy</button>
    <button data-value="rename" disabled>Rename</button>
    <hr>
    <button data-value="delete" data-destructive>Delete</button>
  </template></div>`;
export default async (w, h) => {
  const root = await h.mount(MENU);
  const m = root.querySelector("#m");
  const trigger = m.querySelector(":scope > .lg-button");
  const events = [];
  m.addEventListener("lg:open-change", (e) => events.push(["open", e.detail]));
  m.addEventListener("lg:select", (e) => events.push(["select", e.detail]));
  const card = () => m.querySelector(":scope > .lg-menu-card");
  const gone = async () => { for (let i = 0; i < 60 && card(); i++) await h.wait(50); return !card(); };

  // reference: .lg-menu > button.lg-glass.lg-button[data-icon=only][aria-label][aria-haspopup=menu][aria-expanded=false] > svg
  h.assert(m.hasAttribute("data-lg-ready") && trigger && trigger.hasAttribute("data-lg-ready"), "trigger not made or not set up");
  h.assert(trigger.getAttribute("aria-label") === "More" && trigger.getAttribute("aria-haspopup") === "menu" && trigger.getAttribute("aria-expanded") === "false", "trigger attrs");
  h.assert(trigger.querySelectorAll("circle").length === 3, "ellipsis icon");
  h.assert(!card(), "card before opening");

  h.fire(trigger, "click");
  h.assert(card(), "no card after the click");
  h.assert(trigger.getAttribute("aria-expanded") === "true", "aria-expanded");
  h.assert(JSON.stringify(events) === '[["open",true]]', "events " + JSON.stringify(events));
  const c = card();
  h.assert(c.getAttribute("role") === "menu" && c.getAttribute("aria-label") === "More" && c.hasAttribute("data-lg-extent"), "card attrs");
  h.assert(c.dataset.align === "end" && c.dataset.phase === "open", "align/phase");
  // reference: card > span.lg-glass.lg-menu-surface, span.lg-menu-glyph, div.lg-menu-content[role=none] > span.lg-menu-plate, rows
  h.assert(JSON.stringify([...c.children].map((x) => x.className)) === JSON.stringify(["lg-glass lg-menu-surface", "lg-menu-glyph", "lg-menu-content"]), "card children " + [...c.children].map((x) => x.className));
  const surf = c.querySelector(".lg-menu-surface");
  h.assert(surf.hasAttribute("data-lg-ready") === false, "the surface is refracted by the menu, not set up as plain glass");
  const content = c.querySelector(".lg-menu-content");
  h.assert(content.firstElementChild.className === "lg-menu-plate", "plate first");
  h.assert(c.querySelectorAll('.lg-menu-item[role="menuitem"]').length === 3 && c.querySelector('[role="separator"].lg-menu-separator'), "rows");
  h.assert(c.querySelector(".lg-menu-icon") === null, "no icons column without icons");
  const row = (v) => c.querySelector(`.lg-menu-item[data-value="${v}"]`);
  h.assert(row("delete").hasAttribute("data-destructive") && row("rename").disabled, "destructive / disabled");
  h.assert(row("copy").textContent === "Copy", "label trimmed: " + JSON.stringify(row("copy").textContent));
  h.assert(w.document.activeElement === row("copy"), "first enabled row focused");

  // arrows skip the disabled row
  h.fire(row("copy"), "keydown", { key: "ArrowDown" });
  h.assert(w.document.activeElement === row("delete"), "ArrowDown skips the disabled row");
  h.fire(row("delete"), "keydown", { key: "ArrowDown" });
  h.assert(w.document.activeElement === row("copy"), "wraps round");
  h.fire(row("copy"), "keydown", { key: "End" });
  h.assert(w.document.activeElement === row("delete"), "End");

  // a typed name finds its row
  h.fire(row("delete"), "keydown", { key: "c" });
  h.assert(w.document.activeElement === row("copy"), "typed letter");

  // choosing
  h.fire(row("copy"), "click", { detail: 0 });
  h.assert(JSON.stringify(events.slice(1)) === '[["select","copy"],["open",false]]' || JSON.stringify(events.slice(1)) === '[["open",false],["select","copy"]]', "select/close events " + JSON.stringify(events));
  h.assert(trigger.getAttribute("aria-expanded") === "false", "aria-expanded false");
  h.assert(await gone(), "card not removed after closing");
  h.assert(w.document.activeElement === trigger, "focus back on the trigger after choosing");

  // Escape closes it and focus returns to the trigger
  events.length = 0;
  h.fire(trigger, "click");
  h.assert(card() && events[0][1] === true, "reopens");
  trigger.blur();
  h.fire(card().querySelector(".lg-menu-item"), "keydown", { key: "Escape" });
  h.assert(w.document.activeElement === trigger, "focus returns on Escape");
  h.assert(events.at(-1)[1] === false, "open-change false on Escape");
  h.assert(await gone(), "card removed after Escape");

  // a press outside closes it without taking the focus; the trigger toggles it
  h.fire(trigger, "click");
  h.fire(w.document.body, "pointerdown");
  h.assert(card().dataset.phase === "leaving", "outside press closes");
  h.fire(trigger, "click");
  h.assert(card().dataset.phase === "open", "the trigger opens it again while it leaves");
  h.fire(trigger, "click");
  h.assert(await gone(), "toggled shut");

  // destroy while open takes the card and the trigger away, and gives back the root's own DOM
  h.fire(trigger, "click");
  h.assert(card(), "open for destroy");
  w.Liquidglass.destroy(m);
  h.assert(!card() && !m.querySelector(".lg-button"), "card or trigger left behind");
  h.assert(m.getAttribute("aria-label") === "More" && m.querySelector(":scope > template"), "root restored");
  const again = await h.mount(MENU.replace('id="m"', 'id="m2"'));
  h.assert(again.querySelector("#m2 .lg-button"), "set up again");

  // one icon gives every row the icons' column, and a letter still finds a row by its label
  const icons = await h.mount(`<div class="lg-menu" id="i" aria-label="More" data-align="start"><svg viewBox="0 0 8 8" id="mine"><path d="M0 0"/></svg>
    <template><button data-value="pin"><svg data-t="pin"></svg>Pin</button><button>Copy <b>all</b></button><hr><button>Delete</button></template></div>`);
  const im = icons.querySelector("#i");
  const it = im.querySelector(".lg-button");
  h.assert(it.querySelector("#mine") === null && it.querySelector("svg path"), "the root's own svg is the trigger's icon");
  h.fire(it, "click");
  const ic = im.querySelector(".lg-menu-card");
  h.assert(ic.dataset.align === "start" && ic.dataset.held === "start", "align start");
  const irows = [...ic.querySelectorAll(".lg-menu-item")];
  h.assert(irows.every((r) => r.firstElementChild.className === "lg-menu-icon" && r.firstElementChild.getAttribute("aria-hidden") === "true"), "icon column on every row");
  h.assert(irows[0].querySelector(".lg-menu-icon > svg[data-t=pin]") && irows[2].querySelector(".lg-menu-icon").childNodes.length === 0, "icon moved / empty column");
  h.assert(irows[1].textContent === "Copy all", "mixed content kept: " + irows[1].textContent);
  h.fire(irows[0], "keydown", { key: "c" });
  h.assert(w.document.activeElement === irows[1], "a letter finds the row by its label, not its icon");
  im.addEventListener("lg:select", (e) => events.push(e.detail));
  events.length = 0;
  h.fire(irows[1], "click", { detail: 0 });
  h.fire(irows[0], "click", { detail: 0 });
  h.assert(events.includes("Copy all"), "without data-value the detail is the text: " + JSON.stringify(events));
  // right-to-left: held by the other edge
  w.Liquidglass.destroy(im);
  im.style.direction = "rtl";
  w.Liquidglass.enhance(icons);
  await h.wait(0);
  h.fire(im.querySelector(".lg-button"), "click");
  h.assert(im.querySelector(".lg-menu-card").dataset.held === "end", "rtl + start = end");
};
