// From vendor/glisse/test/context-menu.test.tsx: opens at the right-click, as a popover on the page; chooses; Escape;
// leaves with its area; disabled leaves the browser's menu alone.
const AREA = (extra = "") => `<div class="lg-context-menu" id="c" aria-label="Photo" ${extra}><span id="inner">Area</span>
  <template><button data-value="open">Open</button><button disabled>Share</button><hr><button data-destructive>Move to Trash</button></template></div>`;
export default async (w, h) => {
  const root = await h.mount(AREA());
  const area = root.querySelector("#c");
  const events = [];
  area.addEventListener("lg:open-change", (e) => events.push(["open", e.detail]));
  area.addEventListener("lg:select", (e) => events.push(["select", e.detail]));
  const cards = () => [...w.document.body.querySelectorAll(":scope > .lg-context-menu-card")];
  const gone = async () => { for (let i = 0; i < 60 && cards().length; i++) await h.wait(50); return !cards().length; };
  h.assert(area.hasAttribute("data-lg-ready") && !area.hasAttribute("aria-label"), "not set up");
  h.assert(!cards().length, "card before the click");

  const ev = h.fire(w.document.querySelector("#inner"), "contextmenu", { button: 2, clientX: 120, clientY: 80 });
  h.assert(ev.defaultPrevented, "the browser's own menu wasn't prevented");
  h.assert(cards().length === 1, "no card in body");
  const card = cards()[0];
  h.assert(card.hasAttribute("popover") && card.getAttribute("popover") === "manual" && card.hasAttribute("data-popover-open"), "popover manual, shown");
  h.assert(card.getAttribute("role") === "menu" && card.getAttribute("aria-label") === "Photo" && card.tabIndex === -1, "card attrs");
  h.assert(card.className === "lg-menu-card lg-context-menu-card" && card.dataset.phase === "open", "card class " + card.className);
  h.assert(JSON.stringify([...card.children].map((x) => x.className)) === JSON.stringify(["lg-glass lg-menu-surface", "lg-menu-content"]), "children " + [...card.children].map((x) => x.className));
  h.assert(card.style.left === "120px" && card.style.top === "80px", `position ${card.style.left} ${card.style.top}`);
  h.assert(w.document.activeElement === card, "the card has the focus, no row lit");
  h.assert(JSON.stringify(events) === '[["open",true]]', "events " + JSON.stringify(events));
  h.assert(card.querySelector('[role="separator"]') && card.querySelectorAll(".lg-menu-item").length === 3, "rows");
  h.assert(card.querySelector(".lg-menu-surface").classList.contains("lg-glass"), "glass surface");
  h.assert(!w.document.querySelector("#c .lg-menu-card"), "nothing in the area");

  // a second right click moves it to the new point
  h.fire(w.document.querySelector("#inner"), "contextmenu", { button: 2, clientX: 60, clientY: 40 });
  h.assert(cards().length === 1 && cards()[0].style.left === "60px" && cards()[0].style.top === "40px", "second click moves it");

  // chooses and closes
  const open = cards()[0].querySelector(".lg-menu-item");
  h.fire(open, "click", { detail: 0 });
  h.assert(events.some((e) => e[0] === "select" && e[1] === "open"), "select 'open': " + JSON.stringify(events));
  h.assert(events.at(-1)[0] === "open" || events.at(-2)[1] === false, "open-change false");
  h.assert(await gone(), "card left after choosing");
  h.assert(JSON.stringify(events.filter((e) => e[0] === "open").map((e) => e[1])) === "[true,false]", "open events " + JSON.stringify(events));
  events.length = 0;
  // text of a row without data-value
  h.fire(w.document.querySelector("#inner"), "contextmenu", { button: 2, clientX: 10, clientY: 10 });
  h.fire(cards()[0].querySelector('.lg-menu-item[data-destructive]'), "click", { detail: 0 });
  h.assert(events.some((e) => e[0] === "select" && e[1] === "Move to Trash"), "text as the value: " + JSON.stringify(events));
  h.assert(await gone(), "closed");

  // Escape removes the card; focus goes back to what had it
  const before = w.document.createElement("button");
  root.append(before);
  before.focus();
  h.fire(w.document.querySelector("#inner"), "contextmenu", { button: 2, clientX: 10, clientY: 10 });
  h.assert(w.document.activeElement !== before, "focus moved to the card");
  h.fire(cards()[0], "keydown", { key: "Escape" });
  h.assert(w.document.activeElement === before, "focus back after Escape");
  h.assert(await gone(), "card left after Escape");

  // from the keyboard: opens on what has the focus with the first action lit
  before.focus();
  h.fire(before, "contextmenu", { button: 0, clientX: 0, clientY: 0 });
  h.assert(cards().length === 0, "a button outside the area doesn't open it");
  const inner = w.document.createElement("button");
  area.prepend(inner);
  inner.focus();
  h.fire(inner, "contextmenu", { button: 0, clientX: 0, clientY: 0 });
  h.assert(cards().length === 1 && w.document.activeElement.dataset.value === "open", "keyboard: first action lit");
  h.fire(w.document.activeElement, "keydown", { key: "ArrowDown" });
  h.assert(w.document.activeElement.hasAttribute("data-destructive"), "ArrowDown skips the disabled row");
  h.fire(w.document.activeElement, "keydown", { key: "Escape" });
  h.assert(w.document.activeElement === inner, "focus back on the focused element");
  h.assert(await gone(), "closed");
  inner.remove();

  // a finger resting on it opens it there
  h.fire(w.document.querySelector("#inner"), "pointerdown", { pointerType: "touch", isPrimary: true, clientX: 30, clientY: 50 });
  await h.wait(300);
  h.assert(!cards().length, "too early");
  await h.wait(350);
  h.assert(cards().length === 1 && cards()[0].style.left === "30px" && cards()[0].style.top === "50px", "long press opens at the finger");
  h.fire(w.document.body, "pointerdown");
  h.assert(await gone(), "outside press closes it");

  // removing the area while the menu is open removes the card (a right click within a second of a long press is that press's own)
  await h.wait(1100);
  h.fire(w.document.querySelector("#inner"), "contextmenu", { button: 2, clientX: 10, clientY: 10 });
  h.assert(cards().length === 1, "open for removal");
  area.remove();
  await h.wait(20);
  h.assert(!cards().length, "card outlived its area");

  // data-disabled: no card, and the browser's menu isn't prevented
  const off = await h.mount(AREA('data-disabled').replace('id="c"', 'id="off"').replace('id="inner"', 'id="offinner"'));
  const e2 = h.fire(off.querySelector("#offinner"), "contextmenu", { button: 2, clientX: 10, clientY: 10 });
  h.assert(!e2.defaultPrevented && !cards().length, "disabled still opened");
  // already handled: leaves it alone
  const on = await h.mount(AREA().replace('id="c"', 'id="on"').replace('id="inner"', 'id="oninner"'));
  const target = on.querySelector("#oninner");
  target.addEventListener("contextmenu", (e) => e.preventDefault());
  h.fire(target, "contextmenu", { button: 2, clientX: 10, clientY: 10 });
  h.assert(!cards().length, "opened for an event already handled");
};
