// From vendor/glisse/test/toolbar.test.tsx: the arrows move between buttons, past disabled ones, and leave a field alone.
export default async (w, h) => {
  const root = await h.mount(`<div class="lg-toolbar" id="t" aria-label="Library">
    <div class="lg-glass lg-toolbar-group"><button class="lg-toolbar-item" aria-label="Back"><svg viewBox="0 0 18 18"><path d="M11 4 6 9l5 5"/></svg></button><button class="lg-toolbar-item" aria-label="Forward" disabled><svg viewBox="0 0 18 18"></svg></button></div>
    <div class="lg-toolbar-title"><span class="lg-toolbar-title-text">Library</span><span class="lg-toolbar-subtitle">24 albums</span></div>
    <span class="lg-toolbar-spacer"></span>
    <div class="lg-glass lg-toolbar-group"><button class="lg-toolbar-item" aria-label="Share"><svg viewBox="0 0 18 18"></svg></button><a class="lg-toolbar-item" href="https://example.com" target="_blank">Docs</a><button class="lg-toolbar-item">Done</button></div>
    <input aria-label="Search"></div>`);
  const bar = root.querySelector("#t");
  h.assert(bar.hasAttribute("data-lg-ready") && bar.getAttribute("role") === "toolbar", "toolbar not set up");
  const groups = [...bar.querySelectorAll(".lg-toolbar-group")];
  h.assert(groups.length === 2 && groups.every((g) => g.getAttribute("role") === "group" && g.hasAttribute("data-lg-ready")), "groups");
  const slots = [...bar.querySelectorAll(":scope > .lg-toolbar-slot")];
  h.assert(slots.length === 2, "slots " + slots.length);
  h.assert(slots[0].querySelector(":scope > .lg-toolbar-title > .lg-toolbar-title-text"), "title in a slot");
  h.assert(slots[1].querySelector("input"), "field in a slot");
  h.assert(bar.querySelector(".lg-toolbar-spacer"), "spacer");
  const item = (name) => [...bar.querySelectorAll(".lg-toolbar-item")].find((i) => (i.getAttribute("aria-label") ?? i.textContent.trim()) === name);
  h.assert(item("Back").title === "Back" && item("Share").title === "Share", "icon items get a title");
  h.assert(!item("Docs").title && !item("Done").title, "labelled items don't");
  h.assert(item("Docs").getAttribute("rel") === "noopener" && item("Docs").draggable === false, "link rel/draggable");
  h.assert(item("Done").type === "button", "button type");

  item("Back").focus();
  h.fire(item("Back"), "keydown", { key: "ArrowRight" });
  h.assert(w.document.activeElement === item("Share"), "ArrowRight skips the disabled Forward");
  h.fire(item("Share"), "keydown", { key: "ArrowRight" });
  h.assert(w.document.activeElement === item("Docs"), "ArrowRight reaches the link");
  h.fire(item("Docs"), "keydown", { key: "End" });
  h.assert(w.document.activeElement === item("Done"), "End");
  const stop = h.fire(item("Done"), "keydown", { key: "ArrowRight" });
  h.assert(w.document.activeElement === item("Done") && !stop.defaultPrevented, "nothing past the end");
  h.fire(item("Done"), "keydown", { key: "Home" });
  h.assert(w.document.activeElement === item("Back"), "Home");
  h.fire(item("Back"), "keydown", { key: "ArrowLeft" });
  h.assert(w.document.activeElement === item("Back"), "nothing before the start");
  // right-to-left: the arrows swap
  bar.style.direction = "rtl";
  h.fire(item("Back"), "keydown", { key: "ArrowLeft" });
  h.assert(w.document.activeElement === item("Share"), "RTL ArrowLeft goes on");
  h.fire(item("Share"), "keydown", { key: "ArrowRight" });
  h.assert(w.document.activeElement === item("Back"), "RTL ArrowRight goes back");
  // a field keeps its arrows
  const field = bar.querySelector("input");
  field.focus();
  const ev = h.fire(field, "keydown", { key: "ArrowLeft" });
  h.assert(!ev.defaultPrevented && w.document.activeElement === field, "field's arrows");
};
