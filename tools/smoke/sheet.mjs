// From vendor/glisse/test/sheet.test.tsx: rests at the first snap point; a flick up takes it to the next and says so; a drag down closes it;
// `data-snap` from script moves it; Escape and a press outside close it unless it isn't dismissible.
export default async (w, h) => {
  const html = w.document.documentElement;
  // A window 800 tall, the panel 600 of it and 8 off its bottom edge (as the React test).
  const mock = (proto, name, value) => {
    const old = Object.getOwnPropertyDescriptor(proto, name);
    Object.defineProperty(proto, name, { configurable: true, get: () => value });
    return () => (old ? Object.defineProperty(proto, name, old) : delete proto[name]);
  };
  const restore = [
    mock(w.HTMLElement.prototype, "offsetHeight", 600),
    mock(w.HTMLElement.prototype, "offsetTop", 192),
    mock(w.Element.prototype, "clientHeight", 800),
  ];
  try {
    await run(w, h, html);
  } finally {
    restore.forEach((r) => r());
  }
};

async function run(w, h, html) {
  const pointer = (target, type, init) => {
    const ev = new w.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...init });
    for (const [k, v] of Object.entries({ pointerId: 1, isPrimary: true, pointerType: "touch", ...init })) Object.defineProperty(ev, k, { value: v });
    target.dispatchEvent(ev);
  };
  const waitFor = async (cond, ms = 3000) => { for (let t = 0; t < ms && !cond(); t += 25) await h.wait(25); return cond(); };
  // a drag by the panel, a move every 16 ms
  async function drag(panel, step, moves) {
    let y = 100;
    pointer(panel, "pointerdown", { clientY: y });
    for (let i = 0; i < moves; i++) {
      await h.wait(16);
      pointer(w, "pointermove", { clientY: (y += step) });
    }
    pointer(w, "pointerup", { clientY: y });
  }

  // ---- snap points
  const root = await h.mount(`<dialog class="lg-sheet" id="s" data-snap-points="200px 400px 600px" data-title="Places" data-close-button><div class="lg-sheet-action"><button class="lg-glass lg-button">Done</button></div>Places</dialog>`);
  const s = root.querySelector("#s");
  const opens = [];
  const changes = [];
  s.addEventListener("lg:open-change", (e) => opens.push(e.detail));
  s.addEventListener("lg:change", (e) => changes.push(e.detail));
  h.assert(s.hasAttribute("data-lg-ready"), "not set up");
  h.assert(s.getAttribute("data-snap") === "200px", "initial data-snap is the first point: " + s.getAttribute("data-snap"));
  h.assert(!s.querySelector(".lg-sheet-panel") || s.hasAttribute("data-ahead"), "closed, no panel in the page but a copy drawn ahead");

  s.showModal();
  await h.frames(2);
  h.assert(JSON.stringify(opens) === "[true]" && s.open && html.style.overflow === "hidden", "open-change / lock");
  const panel = s.querySelector(".lg-sheet-panel");
  const names = (el) => JSON.stringify([...el.children].map((c) => c.className.replace(/ ?lg-glass lg-button ?/, "")));
  // reference sheet-open: dialog > scrim + glass.lg-sheet-panel > [scroll, grabber button (2+ heights), bar]
  h.assert(names(s) === '["lg-sheet-scrim","lg-glass lg-sheet-panel"]', "dialog children " + names(s));
  h.assert(names(panel) === '["lg-scroll lg-sheet-scroll","lg-sheet-handle","lg-sheet-bar"]', "panel children " + names(panel));
  h.assert(panel.querySelector("button.lg-sheet-handle").getAttribute("aria-label") === "Resize", "the grabber is a button with heights to move between");
  h.assert(names(panel.querySelector(".lg-sheet-scroll")) === '["lg-sheet-body","lg-scroll-edge","lg-scroller"]', "scroll children");
  const bar = panel.querySelector(".lg-sheet-bar");
  h.assert(names(bar) === '["lg-sheet-title","lg-sheet-close","lg-sheet-action"]' && bar.querySelector(".lg-sheet-close").dataset.side === "near", "bar " + names(bar));
  h.assert(s.getAttribute("aria-labelledby") === bar.querySelector(".lg-sheet-title").id, "named by its title");
  h.assert(panel.querySelector(".lg-sheet-body").textContent.trim() === "Places" && panel.querySelector(".lg-sheet-action .lg-button").hasAttribute("data-lg-ready"), "body / action");

  // rests at the first point: 400 down from the tallest, and not "top"
  await h.wait(1500);
  h.assert(panel.style.transform === "translateY(400px)" && !panel.hasAttribute("data-top"), "rests at the first: " + panel.style.transform);

  // a flick up takes it to the next and says so
  await drag(panel, -10, 6);
  h.assert(JSON.stringify(changes) === '["400px"]' && s.getAttribute("data-snap") === "400px", "lg:change " + JSON.stringify(changes) + " snap " + s.getAttribute("data-snap"));
  h.assert(await waitFor(() => panel.style.transform === "translateY(200px)"), "settled at the next: " + panel.style.transform);
  h.assert(JSON.stringify(opens) === "[true]", "still open: " + JSON.stringify(opens));

  // script moves it: data-snap
  s.setAttribute("data-snap", "600px");
  h.assert(await waitFor(() => panel.style.transform === "translateY(0px)"), "data-snap from script: " + panel.style.transform);
  h.assert(panel.hasAttribute("data-top") && changes.length === 1, "at the top; a script's write isn't a change event");

  // the grabber steps through them, and from the tallest back to the lowest
  h.fire(panel.querySelector("button.lg-sheet-handle"), "click");
  h.assert(s.getAttribute("data-snap") === "200px" && JSON.stringify(changes) === '["400px","200px"]', "grabber: " + s.getAttribute("data-snap") + JSON.stringify(changes));

  // the close button closes it
  h.fire(panel.querySelector(".lg-sheet-close"), "click");
  h.assert(await waitFor(() => !s.open, 4000), "close button");
  h.assert(JSON.stringify(opens) === "[true,false]" && html.style.overflow === "" && !s.querySelector(".lg-sheet-panel"), "closed: " + JSON.stringify(opens));

  // ---- a sheet without heights: a slow drag short of the threshold springs back, one far enough closes it, Escape too
  const r2 = await h.mount(`<dialog class="lg-sheet" id="p" aria-label="Plain">Plain</dialog><dialog class="lg-sheet" id="q" aria-label="Fixed" data-dismissible="false" data-full-width>Fixed</dialog>`);
  const p = r2.querySelector("#p");
  const popen = [];
  p.addEventListener("lg:open-change", (e) => popen.push(e.detail));
  p.showModal();
  await h.frames(2);
  const pp = p.querySelector(".lg-sheet-panel");
  h.assert(names(pp) === '["lg-sheet-handle","lg-scroll lg-sheet-scroll"]' && pp.querySelector(".lg-sheet-handle").tagName === "DIV" && !pp.querySelector(".lg-sheet-bar"), "plain panel " + names(pp));
  await h.wait(1200);
  await drag(pp, 1, 10);
  await h.wait(100);
  h.assert(p.open && popen.length === 1, "a short slow drag doesn't close it");
  await waitFor(() => pp.style.transform === "translateY(0px)");
  h.assert(pp.style.transform === "translateY(0px)", "springs back: " + pp.style.transform);
  await drag(pp, 25, 12);
  h.assert(await waitFor(() => !p.open, 4000), "dragged down far enough closes it");
  h.assert(JSON.stringify(popen) === "[true,false]", "events " + JSON.stringify(popen));

  p.showModal();
  await h.frames(2);
  h.assert(h.fire(p, "cancel").defaultPrevented, "cancel prevented");
  h.assert(await waitFor(() => !p.open, 4000), "Escape closes it");
  p.showModal();
  await h.frames(2);
  h.fire(p.querySelector(".lg-sheet-scrim"), "click");
  h.assert(await waitFor(() => !p.open, 4000), "a press outside closes it");

  const q = r2.querySelector("#q");
  q.showModal();
  await h.frames(2);
  const qp = q.querySelector(".lg-sheet-panel");
  h.assert(qp.hasAttribute("data-full-width"), "full width");
  h.fire(q, "cancel");
  h.fire(q.querySelector(".lg-sheet-scrim"), "click");
  await drag(qp, 25, 12);
  await h.wait(1500);
  h.assert(q.open, "not dismissible: Escape, a press outside and a drag leave it open");
  q.dataset.dismissible = "true";
  q.close();
  h.assert(await waitFor(() => !q.open, 4000), "close() still closes it");
  h.assert(html.style.overflow === "", "unlocked");
}
