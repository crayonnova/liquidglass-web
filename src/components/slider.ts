import { createLens, quiet, understudy, unseen, type Lens, type LensOptions } from "../engine/lens";
import { createOpticLens, drawsGlass, drawsWhole, type Optic } from "../engine/optics";
import { findBackdrop, kindOf, onBackdropChange, rehearsing, type Rehearsal } from "../engine/refraction";
import { createSpring } from "../engine/spring";
import type { Enhance } from "./simple";

const LENS: LensOptions = {
  strength: 0.75,
  strengthProperty: "--lg-slider-bend",
  dispersion: 0.65,
  depth: 2,
  dome: 5,
  splay: 0.5,
};

// Drawn, the lifted thumb is a shallow dome: the track swells under it, and
// what's behind bends at its rim.
const OPTIC: Optic["tune"] = { depth: 0.3, bend: 2.6, dispersion: -0.4, blur: 0.3, zoom: 1.08, rim: 0.9 };

interface Parts {
  thumb: HTMLElement;
  bed: HTMLElement;
  magnified: HTMLElement;
  track: HTMLElement;
  fill: HTMLElement;
}

// Where there's WebGL the thumb draws the track it shows, a little thicker
// as if magnified, and any picture marked behind the slider with it;
// elsewhere it filters that track.
function lensOf({ thumb, bed, magnified, track, fill }: Parts, behind: ReturnType<typeof findBackdrop>): Lens {
  const filtered = () => createLens(thumb, magnified, LENS, bed);
  if (!drawsGlass()) return filtered();
  return createOpticLens(thumb, behind && drawsWhole(behind) ? behind : null, LENS, {
    layers: () => [track, fill],
    replaces: bed,
    tune: OPTIC,
    instead: filtered,
  });
}

const STEPS = 20;

/**
 * Draws a slider's first lift ahead of its first press, where it can't be
 * seen, as a switch's is (see switch.tsx): while the page is idle a copy of
 * the slider, all but transparent and out of reach, lifts its thumb once, a
 * step each frame, and is gone. Returns a function that calls it off.
 */
function rehearse(root: HTMLElement, busy: () => boolean): Rehearsal {
  let copy: HTMLElement | null = null;
  let lens: Lens | null = null;
  let frame = 0;
  const end = () => {
    cancelAnimationFrame(frame);
    lens?.destroy();
    copy?.remove();
    lens = copy = null;
  };
  const run = (done: (drew?: boolean) => void) => {
    if (quiet() || busy() || unseen(root)) return done();
    copy = understudy(root);
    // What the slider's own lens has drawn stays with the slider.
    for (const drawn of copy.querySelectorAll(".lg-drawn")) drawn.remove();
    const part = (selector: string) => copy!.querySelector<HTMLElement>(selector)!;
    const thumb = part(".lg-slider-thumb");
    const face = part(".lg-thumb-face");
    lens = lensOf(
      {
        thumb,
        bed: part(".lg-slider-bed:not(.lg-slider-magnified)"),
        magnified: part(".lg-slider-magnified"),
        track: part(".lg-slider-magnified .lg-slider-track"),
        fill: part(".lg-slider-magnified .lg-slider-fill"),
      },
      findBackdrop(root),
    );
    const clear = drawsGlass() ? 0.95 : 0.85;
    let step = 0;
    frame = requestAnimationFrame(function next() {
      if (step === STEPS) {
        end();
        return done(true);
      }
      const amount = ++step / STEPS;
      thumb.style.scale = String(0.6 + 0.4 * amount);
      copy!.style.setProperty("--lg-lift", String(amount));
      face.style.opacity = String(1 - clear * amount);
      lens!.setActive(true);
      lens!.update();
      frame = requestAnimationFrame(next);
    });
  };
  return rehearsing(run, end, () => kindOf(root, root.querySelector(".lg-slider-thumb")!), root);
}


const PARTS =
  '<span class="lg-slider-bed" aria-hidden="true"><span class="lg-slider-track"><span class="lg-slider-fill"></span></span></span>' +
  '<span class="lg-slider-bed lg-slider-magnified" aria-hidden="true"><span class="lg-slider-track"><span class="lg-slider-fill"></span></span></span>' +
  '<span class="lg-slider-thumb" aria-hidden="true"><span class="lg-thumb-face"></span></span>';

/** `<div class="lg-slider"><input type="range" aria-label="…"></div>`. The native input stays the source of truth (value, form, input/change events). */
export const slider: Enhance = (root) => {
  const input = root.querySelector<HTMLInputElement>('input[type="range"]')!;
  input.insertAdjacentHTML("beforebegin", PARTS);
  const q = (sel: string) => root.querySelector<HTMLElement>(sel)!;
  const thumb = q(".lg-slider-thumb");
  const face = q(".lg-thumb-face");
  const parts = {
    thumb,
    bed: q(".lg-slider-bed:not(.lg-slider-magnified)"),
    magnified: q(".lg-slider-magnified"),
    track: q(".lg-slider-magnified .lg-slider-track"),
    fill: q(".lg-slider-magnified .lg-slider-fill"),
  };
  const drawn = drawsGlass();
  let behind = findBackdrop(root);
  let lens = lensOf(parts, behind);
  let active = false;
  const stopFinding = onBackdropChange(() => {
    const found = findBackdrop(root);
    if (!drawn || found === behind) return;
    behind = found;
    lens.destroy();
    lens = lensOf(parts, behind);
    lens.setActive(active);
    lens.update();
  });
  const lift = createSpring(0, 2000, 80, (amount) => {
    const lifted = Math.min(1, Math.max(0, amount));
    thumb.style.scale = String(0.6 + 0.4 * amount);
    root.style.setProperty("--lg-lift", String(lifted));
    face.style.opacity = String(1 - (drawn ? 0.95 : 0.85) * lifted);
    lens.setActive((active = amount > 0.01));
    lens.update();
  });
  const progress = () => {
    const min = parseFloat(input.min || "0");
    const max = parseFloat(input.max || "100");
    const v = max > min ? Math.min(1, Math.max(0, (input.valueAsNumber - min) / (max - min))) : 0;
    root.style.setProperty("--lg-progress", String(v));
    lens.update();
  };
  progress();
  let held = false;
  const hold = () => {
    if (input.disabled) return;
    held = true;
    lift.set(1);
  };
  const release = () => {
    held = false;
    lift.set(0);
  };
  const ready = rehearse(root, () => held || input.disabled);
  const ends = ["pointerup", "pointercancel", "lostpointercapture", "blur"] as const;
  input.addEventListener("pointerdown", hold);
  ends.forEach((type) => input.addEventListener(type, release));
  window.addEventListener("pointerup", release);
  input.addEventListener("input", progress);
  input.addEventListener("change", progress);
  // ponytail: setting input.value from script fires no event; call Liquidglass.refit(root) after, or dispatch "input".
  const mo = new MutationObserver(() => (progress(), input.disabled || ready.retry()));
  mo.observe(input, { attributes: true, attributeFilter: ["value", "min", "max", "disabled"] });
  return () => {
    mo.disconnect();
    lift.stop();
    ready();
    stopFinding();
    lens.destroy();
    input.removeEventListener("pointerdown", hold);
    ends.forEach((type) => input.removeEventListener(type, release));
    window.removeEventListener("pointerup", release);
    input.removeEventListener("input", progress);
    input.removeEventListener("change", progress);
    root.querySelectorAll(".lg-slider-bed, .lg-slider-thumb").forEach((n) => n.remove());
  };
};
