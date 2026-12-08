// Engine attributes after the rename: content marked data-liquidglass-backdrop is found behind glass (findBackdrop),
// data-liquidglass-refraction="off" turns bending off (flat), and the old data-glisse-* names are no longer recognised.
// The engine is imported from src/ (it is what the bundle is built from); jsdom has no layout, so boxes come from inline styles.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export default async (w, h) => {
  const box = (el) => {
    if (!(el instanceof w.HTMLElement)) return { x: 0, y: 0, w: 0, h: 0 };
    const p = el.parentElement ? box(el.parentElement) : { x: 0, y: 0 };
    const s = el.style;
    return { x: p.x + (parseFloat(s.left) || 0), y: p.y + (parseFloat(s.top) || 0), w: parseFloat(s.width) || 0, h: parseFloat(s.height) || 0 };
  };
  w.Element.prototype.getBoundingClientRect = function () { const b = box(this); return new w.DOMRect(b.x, b.y, b.w, b.h); };
  Object.defineProperty(w.HTMLElement.prototype, "offsetWidth", { configurable: true, get() { return box(this).w; } });
  Object.defineProperty(w.HTMLElement.prototype, "offsetHeight", { configurable: true, get() { return box(this).h; } });

  // the engine reads these as globals, so point them at this window
  for (const k of ["document", "window", "HTMLElement", "Element", "SVGElement", "Node", "Event", "CustomEvent", "DOMRect", "MutationObserver", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "ResizeObserver", "matchMedia", "CSS"]) {
    Object.defineProperty(globalThis, k, { configurable: true, writable: true, value: w[k] });
  }
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: w.navigator });
  const { findBackdrop } = await import("/home/nova/pjs/liquidglass/src/engine/refraction.ts");
  const { flat } = await import("/home/nova/pjs/liquidglass/src/engine/lens.ts");

  const scene = (backdropAttr, refractionAttr = "") => `<div ${refractionAttr} style="position:absolute;left:0;top:0;width:400px;height:300px">
    <img ${backdropAttr} src="PHOTO" style="position:absolute;left:0;top:0;width:400px;height:300px">
    <div class="lg-glass" id="g" style="position:absolute;left:50px;top:50px;width:120px;height:80px"></div></div>`;

  // new names: found as a backdrop
  let root = await h.mount(scene("data-liquidglass-backdrop"));
  const g = root.querySelector("#g");
  const img = root.querySelector("img");
  h.assert(findBackdrop(g) === img, "data-liquidglass-backdrop is not found behind glass");
  h.assert(!flat(g), "glass is flat without data-liquidglass-refraction");
  root.remove();

  // old name: no longer found
  root = await h.mount(scene("data-glisse-backdrop"));
  h.assert(findBackdrop(root.querySelector("#g")) === null, "old data-glisse-backdrop is still recognised");
  root.remove();

  // new refraction name: bending off for the glass under it
  root = await h.mount(scene("", 'data-liquidglass-refraction="off"'));
  h.assert(flat(root.querySelector("#g")) === true, 'data-liquidglass-refraction="off" does not turn bending off');
  root.remove();

  // old refraction name: ignored
  root = await h.mount(scene("", 'data-glisse-refraction="off"'));
  h.assert(flat(root.querySelector("#g")) === false, "old data-glisse-refraction is still recognised");
  root.remove();

  // the built bundle carries no old engine names
  const bundle = readFileSync(join("/home/nova/pjs/liquidglass", "dist/liquidglass.iife.js"), "utf8");
  h.assert(!/data-glisse|glisse-(lens|bend|backdrop|selection)-/.test(bundle), "old engine names in the bundle");
  h.assert(/data-liquidglass-backdrop/.test(bundle) && /liquidglass-lens-/.test(bundle), "new engine names missing from the bundle");
};
