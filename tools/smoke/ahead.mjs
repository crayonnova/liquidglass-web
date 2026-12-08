// From vendor/glisse/test/{dialog,sheet}.test.tsx: the first opening is drawn ahead on an empty copy that can't be seen or reached, never
// what it holds; opened meanwhile, the real one takes its place; and an inert copy is never set up.
export default async (w, h) => {
  const html = w.document.documentElement;
  for (const [kind, markup] of [
    ["dialog", `<dialog class="lg-dialog" id="d"><h2 class="lg-dialog-title">Delete?</h2><div class="lg-dialog-actions"><button class="lg-glass lg-button">Delete</button></div></dialog>`],
    ["modal", `<dialog class="lg-modal" id="d" data-title="Held"><button class="lg-glass lg-button">Held button</button></dialog>`],
    ["sheet", `<dialog class="lg-sheet" id="d" aria-label="S"><button class="lg-glass lg-button">Held button</button></dialog>`],
  ]) {
    const root = await h.mount(markup);
    const d = root.querySelector("#d");
    let drawn = 0;
    let wasEnhanced = 0;
    for (let t = 0; t < 8000; t += 10) {
      await h.wait(10);
      h.assert(!d.open && html.style.overflow === "", `${kind}: open or locked while drawn ahead`);
      h.assert(!d.querySelector("button"), `${kind}: what it holds is in the page while drawn ahead`);
      wasEnhanced += d.querySelectorAll("[inert] [data-lg-ready]").length + [...root.querySelectorAll("[inert]")].filter((e) => e !== d && e.hasAttribute("data-lg-ready")).length;
      if (d.hasAttribute("data-ahead")) {
        drawn++;
        h.assert(d.inert && d.getAttribute("aria-hidden") === "true", `${kind}: drawn ahead but not hidden`);
        h.assert(d.querySelector(".lg-dialog-card, .lg-sheet-panel"), `${kind}: the copy is empty glass`);
      } else if (drawn) break;
    }
    h.assert(drawn > 0, `${kind}: never drawn ahead`);
    h.assert(!d.hasAttribute("data-ahead") && !d.inert && !d.hasAttribute("aria-hidden") && !d.querySelector(".lg-dialog-card, .lg-sheet-panel"), `${kind}: the copy is left behind once drawn`);
    h.assert(wasEnhanced === 0, `${kind}: an inert copy was set up`);
    d.showModal();
    await h.frames(2);
    h.assert(d.open && d.querySelector("button")?.hasAttribute("data-lg-ready"), `${kind}: first open after the draw-ahead`);
    d.close();
    for (let i = 0; i < 80 && d.open; i++) await h.wait(50);

    // opened while it's drawn ahead (a class of its own: a kind that has been drawn once is left out): the real one takes its place at once
    const again = await h.mount(markup.replace('id="d"', 'id="e"').replace('class="', 'class="again '));
    const e = again.querySelector("#e");
    for (let t = 0; t < 8000 && !e.hasAttribute("data-ahead"); t += 10) await h.wait(10);
    h.assert(e.hasAttribute("data-ahead"), `${kind}: second copy not drawn ahead`);
    e.showModal();
    h.assert(e.open && !e.hasAttribute("data-ahead") && !e.inert && !e.hasAttribute("aria-hidden"), `${kind}: opened while drawn ahead`);
    h.assert(e.querySelectorAll(".lg-dialog-card, .lg-sheet-panel").length === 1 && e.querySelector("button"), `${kind}: one card, with what it holds`);
    e.close();
    for (let i = 0; i < 80 && e.open; i++) await h.wait(50);
  }
};
