// From glisse's test/{modal,dialog}.test.tsx: showModal locks and says so; cancel and [data-close] close; the bar, scroll and footer
// are built around what's written; the size reaches the controls by CSS; a modal over a sheet unlocks in order.
import { readFileSync } from "node:fs";

const MODAL = `<dialog class="lg-modal" id="m" data-size="sm" data-title="New project">
  <div class="lg-sheet-action"><button class="lg-glass lg-button" id="done">Done</button></div>
  <p id="held">Hello</p>
  <div class="lg-modal-footer"><button class="lg-glass lg-button" data-close id="cancel">Cancel</button></div>
</dialog>`;

export default async (w, h) => {
  const html = w.document.documentElement;
  const root = await h.mount(MODAL);
  const m = root.querySelector("#m");
  const events = [];
  m.addEventListener("lg:open-change", (e) => events.push(e.detail));
  const gone = async () => { for (let i = 0; i < 80 && m.open; i++) await h.wait(50); return !m.open; };

  h.assert(m.hasAttribute("data-lg-ready") && m.classList.contains("lg-dialog"), "modal not set up / lg-dialog not added");
  h.assert(m.children.length === 0 || m.hasAttribute("data-ahead"), "closed, it holds nothing in the page");
  h.assert(!m.open && html.style.overflow === "", "open or locked before showModal");

  m.showModal();
  await h.frames(2);
  h.assert(m.open && html.style.overflow === "hidden", "showModal: open " + m.open + ", overflow " + html.style.overflow);
  h.assert(JSON.stringify(events) === "[true]", "open-change: " + JSON.stringify(events));
  // reference modal-open: dialog > scrim + glass.lg-dialog-card.lg-modal-card > [scroll, footer, bar]
  h.assert(JSON.stringify([...m.children].map((c) => c.className)) === JSON.stringify(["lg-dialog-scrim", "lg-glass lg-dialog-card lg-modal-card"]), "dialog children: " + [...m.children].map((c) => c.className));
  const card = m.querySelector(".lg-modal-card");
  h.assert(JSON.stringify([...card.children].map((c) => c.className)) === JSON.stringify(["lg-scroll lg-modal-scroll", "lg-modal-footer", "lg-sheet-bar lg-modal-bar"]), "card children: " + [...card.children].map((c) => c.className));
  const scroll = card.firstElementChild;
  h.assert(JSON.stringify([...scroll.children].map((c) => c.className)) === JSON.stringify(["lg-modal-body", "lg-scroll-edge", "lg-scroller"]), "scroll children: " + [...scroll.children].map((c) => c.className));
  h.assert(scroll.querySelector(".lg-scroll-edge").hasAttribute("data-bar") && scroll.querySelector(".lg-modal-body #held"), "edge has the bar / body holds the content");
  const bar = card.querySelector(".lg-modal-bar");
  h.assert(JSON.stringify([...bar.children].map((c) => c.className.replace(/\s*data-.*/, ""))) === JSON.stringify(["lg-sheet-title", "lg-glass lg-button lg-sheet-close", "lg-sheet-action"]), "bar children: " + [...bar.children].map((c) => c.className));
  const close = bar.querySelector(".lg-sheet-close");
  h.assert(close.getAttribute("aria-label") === "Close" && close.dataset.side === "near" && close.hasAttribute("data-lg-ready") && close.dataset.icon === "only", "close button attrs/setup");
  h.assert(m.getAttribute("aria-labelledby") === bar.querySelector(".lg-sheet-title").id, "named by its title");
  h.assert(m.querySelector("#done").hasAttribute("data-lg-ready"), "what it holds is set up once it's in the page");

  // Escape asks to close (cancel is prevented, the animation closes it)
  const esc = h.fire(m, "cancel");
  h.assert(esc.defaultPrevented, "cancel not prevented");
  h.assert(await gone(), "cancel did not close it");
  h.assert(JSON.stringify(events) === "[true,false]", "open-change after cancel: " + JSON.stringify(events));
  h.assert(html.style.overflow === "", "overflow not restored: " + html.style.overflow);
  h.assert(m.querySelector("#held") === null && root.querySelector("#held") === null, "back to waiting");

  // reopened: what it holds is back, and [data-close] closes it
  m.showModal();
  await h.frames(2);
  h.assert(m.open && m.querySelector("#held") && m.querySelector(".lg-modal-footer"), "reopened with its content");
  h.fire(m.querySelector("#cancel"), "click");
  h.assert(await gone(), "[data-close] did not close it");
  h.assert(JSON.stringify(events) === "[true,false,true,false]", "events " + JSON.stringify(events));

  // the close button, and a modal that isn't dismissible
  m.dataset.dismissible = "false";
  m.showModal();
  await h.frames(2);
  h.assert(h.fire(m, "cancel").defaultPrevented, "cancel not prevented (not dismissible)");
  h.fire(m.querySelector(".lg-scrim, .lg-dialog-scrim"), "click");
  await h.wait(600);
  h.assert(m.open, "closed by Escape or a press outside though not dismissible");
  h.fire(m.querySelector(".lg-sheet-close"), "click");
  h.assert(await gone(), "the close button did not close it");
  delete m.dataset.dismissible;

  // no bar at all without a title, a close button or an action
  const bare = await h.mount(`<dialog class="lg-modal" id="bare" data-close-button="false" aria-label="Bare"><div class="lg-modal-body">Only body</div></dialog>`);
  const b = bare.querySelector("#bare");
  b.showModal();
  await h.frames(2);
  h.assert(!b.querySelector(".lg-modal-bar") && b.querySelector(".lg-modal-body").textContent === "Only body", "bare modal has no bar and keeps its own body");
  h.assert(!b.querySelector(".lg-scroll-edge").hasAttribute("data-bar") && !b.hasAttribute("aria-labelledby"), "bare modal: no bar edge, not named by a title");
  b.close();
  await gone.call(null);
  for (let i = 0; i < 80 && b.open; i++) await h.wait(50);
  h.assert(!b.open, "bare did not close");

  // an `open` attribute at load opens it, modal, over a locked page
  const lo = await h.mount(`<dialog class="lg-modal" id="lo" open data-title="Loaded">Loaded body</dialog>`);
  const l = lo.querySelector("#lo");
  await h.frames(2);
  h.assert(l.open && html.style.overflow === "hidden" && l.querySelector(".lg-modal-body").textContent === "Loaded body", "open at load");
  l.close();
  for (let i = 0; i < 80 && l.open; i++) await h.wait(50);
  h.assert(!l.open && html.style.overflow === "", "closed after open-at-load");

  // size: by CSS inheritance of --lg-control-size from the dialog (nothing is copied to the controls), as upstream
  const css = readFileSync(new URL("../../dist/liquidglass.css", import.meta.url), "utf8");
  for (const size of ["sm", "md", "lg"]) {
    const rule = new RegExp(`:is\\(([^)]*)\\)\\[data-size="${size}"\\]\\s*\\{[^}]*--lg-control-size`).exec(css);
    h.assert(rule && /\.lg-dialog\b/.test(rule[1]), `.lg-dialog[data-size="${size}"] sets --lg-control-size`);
  }
  const bases = css.match(/--lg-control-size:/g).length;
  h.assert(bases === 3, `--lg-control-size is declared ${bases} times: a control's own default would stop the inheritance`);
  const sized = await h.mount(`<dialog class="lg-modal" id="sz" data-size="sm" aria-label="Sized"><button class="lg-glass lg-button" id="go">Go</button><button class="lg-glass lg-button" data-size="lg" id="big">Big</button></dialog>`);
  const sz = sized.querySelector("#sz");
  sz.showModal();
  await h.frames(2);
  const later = w.document.createElement("button");
  later.className = "lg-glass lg-button";
  sz.querySelector(".lg-modal-body").append(later);
  await h.wait(0);
  h.assert(sz.dataset.size === "sm" && !sz.querySelector("#go").hasAttribute("data-size") && sz.querySelector("#big").dataset.size === "lg" && !later.hasAttribute("data-size") && later.hasAttribute("data-lg-ready"), "size attributes");
  sz.close();
  for (let i = 0; i < 80 && sz.open; i++) await h.wait(50);

  // nested: a sheet, then a modal over it
  const both = await h.mount(`<dialog class="lg-sheet" id="s" aria-label="S">Sheet</dialog><dialog class="lg-modal" id="n" data-title="N">Modal</dialog>`);
  const s = both.querySelector("#s");
  const n = both.querySelector("#n");
  html.style.overflow = "scroll";
  html.style.paddingRight = "3px";
  s.showModal();
  await h.frames(2);
  n.showModal();
  await h.frames(2);
  h.assert(html.style.overflow === "hidden", "locked while both are open");
  h.assert(n.hasAttribute("data-over") === false && s.open && n.open, "both open"); // a sheet isn't an lg-dialog: the modal isn't over one
  n.close();
  for (let i = 0; i < 80 && n.open; i++) await h.wait(50);
  h.assert(!n.open && s.open && html.style.overflow === "hidden", "closing the modal leaves the page locked: " + html.style.overflow);
  s.close();
  for (let i = 0; i < 80 && s.open; i++) await h.wait(50);
  h.assert(!s.open && html.style.overflow === "scroll" && html.style.paddingRight === "3px", `closing the sheet restores them: "${html.style.overflow}" "${html.style.paddingRight}"`);
  html.style.overflow = "";
  html.style.paddingRight = "";

  // a modal over a modal (both lg-dialog) is marked as over another
  const two = await h.mount(`<dialog class="lg-modal" id="a" aria-label="A">A</dialog><dialog class="lg-modal" id="b2" aria-label="B">B</dialog>`);
  const [a, b2] = [two.querySelector("#a"), two.querySelector("#b2")];
  a.showModal();
  await h.frames(2);
  b2.showModal();
  await h.frames(2);
  h.assert(!a.hasAttribute("data-over") && b2.hasAttribute("data-over"), "the second is over the first");
  b2.close(); a.close();
  for (let i = 0; i < 80 && (a.open || b2.open); i++) await h.wait(50);
  h.assert(html.style.overflow === "", "unlocked at the end");
};
