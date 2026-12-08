// From vendor/glisse/test/dialog.test.tsx: showModal locks scroll; [data-close] closes after the spring and unlocks.
export default async (w, h) => {
  const root = await h.mount(`<dialog class="lg-dialog"><h2 class="lg-dialog-title">Delete?</h2>
    <p class="lg-dialog-description">You can't undo this.</p>
    <div class="lg-dialog-actions"><button class="lg-glass lg-button" data-close>Cancel</button></div></dialog>`);
  const dialog = root.querySelector("dialog");
  h.assert(dialog.hasAttribute("data-lg-ready"), "dialog not set up");
  h.assert(!dialog.open, "open before showModal");
  const html = w.document.documentElement;
  const before = html.style.overflow;

  const seen = [];
  dialog.addEventListener("lg:open-change", (e) => seen.push(e.detail));
  h.assert(dialog.children.length === 0, "closed, it holds nothing in the page");
  dialog.showModal();
  await h.frames(2);
  h.assert(JSON.stringify(seen) === "[true]", "open-change after showModal: " + JSON.stringify(seen));
  h.assert(dialog.querySelector(":scope > .lg-dialog-card > .lg-dialog-actions [data-close]") && dialog.querySelector(":scope > .lg-dialog-scrim"), "card markup");
  h.assert(dialog.getAttribute("aria-labelledby") === dialog.querySelector(".lg-dialog-title").id, "named by its title");
  h.assert(dialog.open, "not open after showModal");
  h.assert(html.style.overflow === "hidden", "overflow while open: " + html.style.overflow);

  let closed = 0;
  dialog.addEventListener("close", () => closed++);
  h.fire(dialog.querySelector("[data-close]"), "click");
  await h.wait(2000);
  h.assert(closed === 1, `close fired ${closed} times`);
  h.assert(!dialog.open, "still open");
  h.assert(JSON.stringify(seen) === "[true,false]", "open-change after close: " + JSON.stringify(seen));
  h.assert(dialog.children.length === 0 && dialog.querySelector("[data-close]") === null, "closed again, nothing in the page");
  h.assert(html.style.overflow === before, `overflow not restored: "${html.style.overflow}"`);
};
