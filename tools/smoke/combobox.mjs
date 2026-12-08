// From glisse's test/combobox.test.tsx: typing lists what matches, arrows/Enter/Escape, a press on an option, the toggle,
// the value read from outside, composition, a form's reset, the lit plate; and the card as a popover in the body or the open dialog,
// the empty text, one lg:change per choice, the modal's size by CSS inheritance.
const ITEMS = `<template><option value="apple">Apple</option><option value="apricot">Apricot</option><option value="banana" disabled>Banana</option><option value="cherry">Cherry</option></template>`;
const BOX = (extra = "", inner = "") => `<div class="lg-combobox" id="c" ${extra}><input aria-label="Fruit" placeholder="Fruit" ${inner}>${ITEMS}</div>`;
export default async (w, h) => {
  const doc = w.document;
  const root = await h.mount(`<form id="f">${BOX('data-value="apple" data-empty="Nothing here"', 'name="fruit"')}<button type="reset" id="rs">Reset</button></form>
    <div class="lg-combobox" id="d">${"<input aria-label='Other'>"}${ITEMS}</div>`);
  const el = root.querySelector("#c");
  const field = () => el.querySelector("input[role=combobox]");
  const cards = () => [...doc.querySelectorAll(".lg-combobox-card")];
  const options = () => [...doc.querySelectorAll(".lg-combobox-card [role=option]")].map((o) => o.textContent);
  const active = () => doc.getElementById(field().getAttribute("aria-activedescendant") ?? "")?.textContent ?? null;
  const key = (k, init = {}) => h.fire(field(), "keydown", { key: k, ...init });
  const type = (text) => ((field().value = text), h.fire(field(), "input"));
  const gone = async () => { for (let i = 0; i < 80 && cards().length; i++) await h.wait(50); return !cards().length; };
  const events = [], opens = [];
  el.addEventListener("lg:change", (e) => events.push(e.detail));
  el.addEventListener("lg:open-change", (e) => opens.push(e.detail));

  // enhanced DOM
  h.assert(el.hasAttribute("data-lg-ready"), "not set up");
  h.assert(JSON.stringify([...el.children].map((c) => c.className || c.localName)) === JSON.stringify(["lg-glass lg-input lg-combobox-field", "lg-combobox-toggle", "input", "template"]), "children " + [...el.children].map((c) => c.className || c.localName));
  const fieldBox = el.querySelector(".lg-combobox-field");
  h.assert(fieldBox.hasAttribute("data-lg-ready") && fieldBox.querySelector("input") === field(), "field is an enhanced Input");
  const f = field();
  h.assert(f.getAttribute("aria-haspopup") === "listbox" && f.getAttribute("aria-autocomplete") === "list" && f.autocomplete === "off" && f.getAttribute("aria-expanded") === "false", "combobox aria");
  h.assert(!f.hasAttribute("name") && el.querySelector('input[type="hidden"]').name === "fruit" && el.querySelector('input[type="hidden"]').value === "apple", "name is on the hidden input");
  h.assert(f.value === "Apple", "field reads as the choice: " + f.value);
  const toggle = el.querySelector(".lg-combobox-toggle");
  h.assert(toggle.tabIndex === -1 && toggle.getAttribute("aria-label") === "Show options" && toggle.getAttribute("aria-expanded") === "false", "toggle");
  h.assert(!cards().length, "card before opening");

  // the toggle opens and closes; the field keeps the focus; the card is a popover in the body
  toggle.click();
  h.assert(doc.activeElement === f && f.getAttribute("aria-expanded") === "true" && toggle.getAttribute("aria-expanded") === "true", "toggle opens");
  h.assert(cards().length === 1 && cards()[0].parentElement === doc.body, "card in body");
  const card = cards()[0];
  h.assert(card.getAttribute("popover") === "manual" && card.hasAttribute("data-popover-open") && card.dataset.phase === "open", "popover shown");
  h.assert(JSON.stringify([...card.children].map((c) => c.className)) === JSON.stringify(["lg-glass lg-menu-surface", "lg-combobox-list"]), "card children " + [...card.children].map((c) => c.className));
  const list = card.querySelector("[role=listbox]");
  h.assert(list.getAttribute("aria-label") === "Fruit" && list.id === f.getAttribute("aria-controls"), "listbox label and id");
  h.assert(list.firstElementChild.className === "lg-menu-plate" && list.firstElementChild.getAttribute("aria-hidden") === "true", "plate first");
  h.assert(JSON.stringify(options()) === '["Apple","Apricot","Banana","Cherry"]', "all listed " + options());
  h.assert(active() === "Apple" && card.querySelector('[aria-selected="true"]').textContent === "Apple" && card.querySelector('[aria-selected="true"] svg'), "opened on the choice, marked");
  h.assert(card.querySelector('[role=option][aria-disabled="true"]').textContent === "Banana", "disabled option");
  h.assert(JSON.stringify(opens) === "[true]", "open-change " + opens);
  h.assert(doc.querySelector("#f .lg-combobox-card") === null, "nothing of the card in the form");
  toggle.click();
  h.assert(f.getAttribute("aria-expanded") === "false" && !f.hasAttribute("aria-controls"), "toggle closes");
  h.assert(await gone(), "card left after closing");
  h.assert(JSON.stringify(opens) === "[true,false]" && events.length === 0, "events " + opens + " / " + events);

  // typing filters, the first active; no match shows the empty text
  type("ap");
  h.assert(f.getAttribute("aria-expanded") === "true" && JSON.stringify(options()) === '["Apple","Apricot"]' && active() === "Apple", "typing filters: " + options());
  type("zz");
  h.assert(options().length === 0 && doc.querySelector(".lg-combobox-empty").textContent === "Nothing here" && active() === null, "empty text");
  const plate = doc.querySelector(".lg-menu-plate");
  h.assert(plate.style.opacity === "0", "plate unlit with nothing active");

  // Escape closes the list, keeps to itself, and the field goes back
  let outer = 0;
  root.addEventListener("keydown", () => outer++);
  type("ch");
  const esc = key("Escape");
  h.assert(esc.defaultPrevented && outer === 0 && f.getAttribute("aria-expanded") === "false" && f.value === "Apple", "Escape closes, field back " + f.value);
  key("Escape");
  h.assert(outer === 1, "closed, Escape is the surroundings'");
  h.assert(await gone(), "card left after Escape");
  h.assert(events.length === 0, "no lg:change from Escape");

  // arrows: open on the choice, round the ends skipping the disabled; Enter chooses once
  el.removeAttribute("data-value");
  await h.wait(0);
  h.assert(f.value === "" , "removing data-value empties the field: " + f.value);
  events.length = 0;
  key("ArrowDown");
  h.assert(JSON.stringify(options()) === '["Apple","Apricot","Banana","Cherry"]' && active() === "Apple", "ArrowDown opens on the first");
  key("ArrowDown"); key("ArrowDown");
  h.assert(active() === "Cherry", "skips the disabled: " + active());
  key("ArrowDown");
  h.assert(active() === "Apple", "wraps");
  key("ArrowUp");
  h.assert(active() === "Cherry", "wraps up");
  key("Enter");
  h.assert(JSON.stringify(events) === '["cherry"]', "lg:change once: " + JSON.stringify(events));
  h.assert(el.getAttribute("data-value") === "cherry" && f.value === "Cherry" && f.getAttribute("aria-expanded") === "false", "chosen");
  h.assert(el.querySelector('input[type="hidden"]').value === "cherry", "hidden value");
  h.assert(await gone(), "card left after Enter");
  key("ArrowUp");
  h.assert(active() === "Cherry" && card.isConnected === false, "opens on the choice");
  h.assert(doc.querySelector('[aria-selected="true"]').textContent === "Cherry", "choice marked");
  key("Escape");
  h.assert(await gone(), "closed");

  // a press on an option: no focus taken, a disabled one can't be chosen
  events.length = 0;
  f.focus();
  h.fire(f, "click");
  const banana = [...doc.querySelectorAll("[role=option]")].find((o) => o.textContent === "Banana");
  h.assert(h.fire(banana, "mousedown").defaultPrevented, "mousedown on an option doesn't take the focus");
  h.fire(banana, "click");
  h.assert(events.length === 0 && f.getAttribute("aria-expanded") === "true", "disabled can't be chosen");
  const apricot = [...doc.querySelectorAll("[role=option]")].find((o) => o.textContent === "Apricot");
  h.fire(apricot, "pointermove");
  h.assert(active() === "Apricot", "pointer lights it");
  h.fire(apricot, "click");
  h.assert(JSON.stringify(events) === '["apricot"]' && f.value === "Apricot", "click chooses");
  h.assert(await gone(), "closed after a click");

  // blur: left without a choice goes back; emptied has none
  events.length = 0;
  type("ch");
  h.fire(f, "blur");
  h.assert(f.value === "Apricot" && events.length === 0, "blur goes back: " + f.value);
  type("");
  h.fire(f, "blur");
  h.assert(events.length === 1 && events[0] === null && f.value === "" && !el.hasAttribute("data-value") && el.querySelector('input[type="hidden"]').value === "", "emptied has none");
  await gone();

  // set from outside, the field reads as the choice
  el.setAttribute("data-value", "cherry");
  await h.wait(0);
  h.assert(f.value === "Cherry" && events.length === 1, "data-value from script: " + f.value + " events " + events.length);

  // composition belongs to the input method
  type("ap");
  events.length = 0;
  h.assert(!key("ArrowDown", { isComposing: true }).defaultPrevented && active() === "Apple", "ArrowDown while composing");
  h.assert(!key("Enter", { isComposing: true }).defaultPrevented && !key("Enter", { keyCode: 229 }).defaultPrevented && events.length === 0 && f.value === "ap", "Enter while composing");
  key("Enter");
  h.assert(JSON.stringify(events) === '["apple"]', "Enter once done: " + JSON.stringify(events));
  await gone();

  // the plate: lit in place on the first, slides to the next (layout is stubbed: 32px rows)
  const top = Object.getOwnPropertyDescriptor(w.HTMLElement.prototype, "offsetTop");
  const tall = Object.getOwnPropertyDescriptor(w.HTMLElement.prototype, "offsetHeight");
  Object.defineProperty(w.HTMLElement.prototype, "offsetTop", { configurable: true, get() { return this.getAttribute("role") === "option" ? 6 + 32 * [...this.parentElement.querySelectorAll("[role=option]")].indexOf(this) : 0; } });
  Object.defineProperty(w.HTMLElement.prototype, "offsetHeight", { configurable: true, get() { return this.getAttribute("role") === "option" ? 32 : 0; } });
  type("a");
  const p = doc.querySelector(".lg-menu-plate");
  h.assert(active() === "Apple" && [p.style.opacity, p.style.transform, p.style.height].join() === "1,translateY(6px),32px", "plate lit " + [p.style.opacity, p.style.transform, p.style.height]);
  key("ArrowDown");
  h.assert(active() === "Apricot" && p.style.transform === "translateY(38px)", "plate moved " + p.style.transform);
  if (top) Object.defineProperty(w.HTMLElement.prototype, "offsetTop", top); else delete w.HTMLElement.prototype.offsetTop;
  if (tall) Object.defineProperty(w.HTMLElement.prototype, "offsetHeight", tall); else delete w.HTMLElement.prototype.offsetHeight;
  key("Escape");
  await gone();

  // a form's reset puts it back, and says so
  el.setAttribute("data-value", "cherry");
  await h.wait(0);
  events.length = 0;
  doc.querySelector("#f").reset();
  await h.wait(30);
  h.assert(f.value === "Apple" && el.querySelector('input[type="hidden"]').value === "apple" && el.getAttribute("data-value") === "apple" && events.at(-1) === "apple", "reset: " + f.value + " " + events);

  // size: its own data-size reaches the field
  el.setAttribute("data-size", "lg");
  await h.wait(0);
  h.assert(fieldBox.dataset.size === "lg", "data-size on the field");
  el.removeAttribute("data-size");
  await h.wait(0);
  h.assert(!fieldBox.hasAttribute("data-size"), "data-size removed");

  // disabled
  f.disabled = true;
  await h.wait(0);
  h.assert(el.hasAttribute("data-disabled") && toggle.disabled, "disabled");
  f.disabled = false;
  await h.wait(0);

  // destroyed while open: the card goes with it
  const other = doc.querySelector("#d input[role=combobox]");
  h.fire(other, "click");
  h.assert(cards().length === 1, "second opens");
  w.Liquidglass.destroy(root.querySelector("#d"));
  h.assert(!cards().length, "card gone after destroy");
  other.parentElement.parentElement.remove();

  // in a modal: the card goes into the dialog, above it; the size comes by CSS, nothing copied
  const modal = await h.mount(`<dialog class="lg-modal" data-size="sm" data-title="New event"><div id="m" class="lg-combobox"><input aria-label="Zone" data-x>${ITEMS}</div></dialog>`);
  const dlg = modal.querySelector("dialog");
  dlg.showModal();
  await h.frames(2);
  await h.wait(50);
  const inner = dlg.querySelector(".lg-combobox");
  h.assert(inner && inner.hasAttribute("data-lg-ready"), "combobox in the modal is set up once it opens");
  h.assert(!inner.hasAttribute("data-size") && !inner.querySelector(".lg-combobox-field").hasAttribute("data-size") && dlg.dataset.size === "sm", "size isn't copied: it's inherited by CSS (the modal's data-size)");
  const zone = inner.querySelector("input[role=combobox]");
  zone.focus();
  h.fire(zone, "click");
  const mcards = [...dlg.querySelectorAll(".lg-combobox-card")];
  h.assert(mcards.length === 1 && mcards[0].parentElement === dlg && !doc.body.querySelector(":scope > .lg-combobox-card"), "card inside the dialog");
  h.assert(mcards[0].hasAttribute("popover") && mcards[0].hasAttribute("data-popover-open"), "and a popover");
  h.assert(mcards[0].querySelectorAll("[role=option]").length === 4, "options");
  h.fire(mcards[0].querySelector("[role=option]"), "click");
  h.assert(inner.getAttribute("data-value") === "apple" && zone.value === "Apple", "an option in the modal is clickable");
  for (let i = 0; i < 80 && dlg.querySelector(".lg-combobox-card"); i++) await h.wait(50);
  h.assert(!dlg.querySelector(".lg-combobox-card"), "card left");
  // closing the modal while the list is open takes the card with it
  h.fire(zone, "click");
  h.assert(dlg.querySelectorAll(".lg-combobox-card").length === 1, "reopened");
  dlg.close();
  await h.wait(300);
  h.assert(!doc.querySelector(".lg-combobox-card"), "card gone with the modal");
};
