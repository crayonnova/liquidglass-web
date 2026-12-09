// The glass's per-frame watch (refraction.ts `ask`): one frame reads each ancestor of the content once for all the glass
// on screen; glass reported off screen isn't read at all, and with nothing on screen no frame is requested.
// jsdom has no layout or IntersectionObserver, so both are stubbed: a `data-rect="x y w h"` attribute gives an element its box,
// and the test reports each glass's visibility itself.
export default async (w, h) => {
  const observers = [];
  w.IntersectionObserver = class {
    constructor(callback) {
      this.callback = callback;
      this.targets = new Set();
      observers.push(this);
    }
    observe(el) { this.targets.add(el); }
    unobserve(el) { this.targets.delete(el); }
    disconnect() { this.targets.clear(); }
    report(el, isIntersecting) { this.callback([{ target: el, isIntersecting }]); }
  };
  const boxOf = w.Element.prototype.getBoundingClientRect;
  w.Element.prototype.getBoundingClientRect = function () {
    const at = this.getAttribute?.("data-rect");
    if (!at) return boxOf.call(this);
    const [x, y, width, height] = at.split(" ").map(Number);
    return new w.DOMRect(x, y, width, height);
  };
  const reads = new Map();
  const styleOf = w.getComputedStyle;
  w.getComputedStyle = (el, pseudo) => {
    reads.set(el, (reads.get(el) ?? 0) + 1);
    return styleOf(el, pseudo);
  };
  let frames = 0;
  const frameOf = w.requestAnimationFrame;
  w.requestAnimationFrame = (cb) => (frames++, frameOf(cb));

  const root = await h.mount(
    `<div class="page"><div id="host" data-liquidglass-backdrop data-rect="0 0 500 500"></div>` +
      `<div class="lg-glass" id="a" data-rect="10 10 100 100"></div>` +
      `<div class="lg-glass" id="b" data-rect="200 10 100 100"></div>` +
      `<div class="lg-glass" id="c" data-rect="300 200 100 100"></div></div>`,
  );
  const host = root.querySelector("#host");
  const [viewer] = observers;
  h.assert(viewer, "no IntersectionObserver was made for the glass");
  await h.wait(300); // set up: first paints, rims and fittings

  // 1. On screen: each frame reads the shared ancestor once for all three glass, not once per glass.
  reads.clear();
  await h.frames(10);
  const seen = reads.get(host) ?? 0;
  h.assert(seen >= 9 && seen <= 11, `on screen, ancestor read ${seen} times over 10 frames (want once a frame)`);

  // 2. Off screen: nothing reads it, and with nothing on screen no frame is requested at all.
  for (const id of ["a", "b", "c"]) viewer.report(root.querySelector(`#${id}`), false);
  await h.frames(3);
  reads.clear();
  frames = 0;
  await h.wait(400);
  h.assert(!reads.get(host), `off screen, ancestor still read ${reads.get(host)} times`);
  h.assert(frames === 0, `off screen, ${frames} animation frames requested in 400ms (want 0)`);

  // 3. Back on screen: asked again at once.
  viewer.report(root.querySelector("#b"), true);
  await h.frames(3);
  h.assert((reads.get(host) ?? 0) >= 2, "back on screen, the glass was not asked again");
};
