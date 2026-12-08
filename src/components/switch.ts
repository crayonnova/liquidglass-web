import { held } from "../engine/hold";
import { boxUnits, createLens, liftAhead, quiet, understudy, unseen, type LensOptions } from "../engine/lens";
import { createOpticLens, drawsGlass, type Optic } from "../engine/optics";
import { kindOf, rehearsing, type Rehearsal } from "../engine/refraction";
import { createSpring } from "../engine/spring";
import type { Enhance } from "./simple";

const TRAVEL = 57.9 * (26 / 67);
const unit = (value: number) => Math.min(1, Math.max(0, value));

// Lifted, the thumb is a lens. As in Aave's switch, it shows the track drawn
// a little smaller, ringed by the glass, and bent at its rim. --lg-switch-bend
// overrides the strength.
const LENS: LensOptions = {
  strength: 0.45,
  strengthProperty: "--lg-switch-bend",
  dispersion: 1,
  depth: 2,
  dome: 6,
  splay: 0.4,
};

// WebKit filters too slowly to keep up with a drag, so there the thumb draws
// the same lens (see optics.ts): the track a little smaller, bent at its rim.
const OPTIC: Optic["tune"] = { depth: 0.35, bend: 0.6, dispersion: 0.5, blur: 1, zoom: 0.8, saturate: 1.45, rim: 0.9 };

const STEPS = 20;

/**
 * Draws a switch's first lift ahead of its first press, where it can't be
 * seen, as a bar's is (see segments.tsx): while the page is idle a copy of
 * the switch, all but transparent and out of reach, lifts its thumb once
 * along its track, a step each frame, and is gone. Returns a function that
 * calls it off.
 */
function rehearse(el: HTMLElement, travel: () => number, busy: () => boolean): Rehearsal {
  let copy: HTMLElement | null = null;
  let lens: ReturnType<typeof createLens> | null = null;
  let frame = 0;
  const end = () => {
    cancelAnimationFrame(frame);
    lens?.destroy();
    copy?.remove();
    lens = copy = null;
  };
  const run = (done: (drew?: boolean) => void) => {
    if (quiet() || busy() || unseen(el)) return done();
    copy = understudy(el);
    const part = (selector: string) => copy!.querySelector<HTMLElement>(selector)!;
    const thumb = part(".lg-switch-thumb");
    const face = part(".lg-thumb-face");
    lens = createLens(thumb, part(".lg-switch-inset"), LENS, part(".lg-switch-bed"));
    let step = 0;
    frame = requestAnimationFrame(function next() {
      if (step === STEPS) {
        end();
        return done(true);
      }
      const amount = ++step / STEPS;
      thumb.style.transform = `translate(${amount * travel()}px, -50%) scale(${0.65 + 0.25 * amount})`;
      face.style.opacity = String(1 - 0.85 * amount);
      copy!.style.setProperty("--lg-lift", String(amount));
      lens!.setActive(true);
      lens!.update();
      frame = requestAnimationFrame(next);
    });
  };
  return rehearsing(run, end, () => kindOf(el, el.querySelector(".lg-switch-thumb")!), el);
}


const PARTS =
  '<span class="lg-switch-bed" aria-hidden="true"><span class="lg-switch-track"><span class="lg-switch-fill"></span></span></span>' +
  '<span class="lg-switch-bed lg-switch-inset" aria-hidden="true"><span class="lg-switch-track"><span class="lg-switch-fill"></span></span></span>' +
  '<span class="lg-switch-thumb" aria-hidden="true"><span class="lg-thumb-face"></span></span>';

/** `<button class="lg-switch" role="switch" aria-checked="false" aria-label="…">`. State lives in aria-checked; changes fire `lg:change` (detail: boolean). */
export const lgSwitch: Enhance = (root) => {
  const el = root as HTMLButtonElement;
  el.type = "button";
  el.setAttribute("role", "switch");
  if (!el.hasAttribute("aria-checked")) el.setAttribute("aria-checked", "false");
  el.innerHTML = PARTS;
  const q = (sel: string) => el.querySelector<HTMLElement>(sel)!;
  const bed = q(".lg-switch-bed");
  const track = q(".lg-switch-track");
  const inset = q(".lg-switch-inset");
  const fills = [...el.querySelectorAll<HTMLElement>(".lg-switch-fill")];
  const thumb = q(".lg-switch-thumb");
  const face = q(".lg-thumb-face");
  const isOn = () => el.getAttribute("aria-checked") === "true";
  const setChecked = (v: boolean) => {
    el.setAttribute("aria-checked", String(v));
    el.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: v }));
  };
  const filtered = () => createLens(thumb, inset, LENS, bed);
  const drawn = boxUnits() && drawsGlass();
  const lens = drawn
    ? createOpticLens(thumb, null, LENS, { layers: () => [track, fills[0]!], replaces: bed, tune: OPTIC, instead: filtered })
    : filtered();
  let x = 0;
  let scale = 0.65;
  const paint = () => {
    thumb.style.transform = `translate(${x}px, -50%) scale(${scale})`;
    lens.update();
  };
  const initial = isOn() ? 1 : 0;
  const position = createSpring(initial, 1000, 80, (value) => {
    x = value * TRAVEL;
    paint();
  });
  const color = createSpring(initial, 1000, 80, (value) => {
    for (const fill of fills) fill.style.opacity = String(unit(value));
  });
  const lift = createSpring(0, 2000, 80, (value) => {
    scale = 0.65 + 0.25 * value;
    face.style.opacity = String(1 - 0.85 * unit(value));
    el.style.setProperty("--lg-lift", String(unit(value)));
    lens.setActive(value > 0.01);
    paint();
  });
  position.paint();
  color.paint();
  lift.paint();

  let gesture: { id: number; x: number; y: number; from: number; moved: boolean; at: number; box: DOMRect; scale: number } | null = null;
  let ignoreClick = false;
  const busy = () => !!gesture || el.disabled;
  let rehearsal: Rehearsal | null = null;
  const ready = drawn ? liftAhead((amount) => lift.set(amount, true), busy) : (rehearsal = rehearse(el, () => TRAVEL, busy));

  const sync = () => {
    position.set(isOn() ? 1 : 0);
    color.set(isOn() ? 1 : 0);
  };
  const settle = (next?: boolean) => {
    const old = gesture;
    gesture = null;
    lift.set(0);
    if (old && el.hasPointerCapture(old.id)) el.releasePointerCapture(old.id);
    if (next === undefined || next === isOn()) return sync();
    setChecked(next);
    requestAnimationFrame(sync);
  };
  const down = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0 || el.disabled) return;
    event.preventDefault();
    ignoreClick = false;
    const box = el.getBoundingClientRect();
    gesture = {
      id: event.pointerId, x: event.clientX, y: event.clientY, from: isOn() ? 1 : 0, moved: false,
      at: performance.now(), box, scale: el.offsetWidth && box.width ? box.width / el.offsetWidth : 1,
    };
    el.setPointerCapture(event.pointerId);
    lift.set(1);
  };
  const move = (event: PointerEvent) => {
    if (event.pointerId !== gesture?.id) return;
    const dx = (event.clientX - gesture.x) / gesture.scale;
    const dy = Math.abs(event.clientY - gesture.y);
    if (!held(gesture.at, gesture.moved) && dy > 10 && dy > Math.abs(dx) + 4) {
      ignoreClick = true;
      return settle();
    }
    if (!gesture.moved && Math.abs(dx) < 4) return;
    gesture.moved = true;
    const value = gesture.from + dx / TRAVEL;
    const overshoot = value < 0 ? value : value > 1 ? value - 1 : 0;
    position.set(unit(value) + overshoot / 22);
    color.set(value > 0.5 ? 1 : 0);
  };
  const up = (event: PointerEvent) => {
    if (event.pointerId !== gesture?.id) return;
    ignoreClick = true;
    const { from, x, moved, box, scale } = gesture;
    const value = from + (event.clientX - x) / scale / TRAVEL;
    const near = event.clientY >= box.top - 24 && event.clientY <= box.bottom + 24;
    settle(moved ? value > 0.5 : near ? !isOn() : undefined);
  };
  const keep = (event: TouchEvent) => {
    if (gesture && event.cancelable && held(gesture.at, gesture.moved)) event.preventDefault();
  };
  const cancel = () => {
    if (!gesture) return;
    ignoreClick = true;
    settle();
  };
  const click = () => {
    if (ignoreClick) ignoreClick = false;
    else if (!el.disabled) setChecked(!isOn());
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", cancel);
  el.addEventListener("lostpointercapture", cancel);
  el.addEventListener("touchmove", keep, { passive: false });
  el.addEventListener("click", click);
  // External changes (script sets aria-checked) animate too; disabled -> enabled retries the rehearsal.
  const mo = new MutationObserver(() => {
    sync();
    if (!el.disabled) rehearsal?.retry();
  });
  mo.observe(el, { attributes: true, attributeFilter: ["aria-checked", "disabled"] });
  return () => {
    mo.disconnect();
    ready();
    [position, color, lift].forEach((spring) => spring.stop());
    lens.destroy();
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", cancel);
    el.removeEventListener("lostpointercapture", cancel);
    el.removeEventListener("touchmove", keep);
    el.removeEventListener("click", click);
  };
};
