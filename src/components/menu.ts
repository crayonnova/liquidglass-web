// Ported from glisse src/menu.tsx. Phase is a variable, not state: `setPhase` does what a render and its effects did.
// The items array is a child <template> of rows (see menu-rows.ts).
import { createSpring, type Spring } from "../engine/spring";
import { listen, plateOf, rows, surface, valueOf } from "./menu-rows";
import type { Enhance } from "./simple";

// ponytail: no first-open pre-draw (glisse's "ahead" phase, drawn once while the page is idle); the very first open may hitch, add when it does.
type Phase = "closed" | "open" | "leaving";

const clamp = (value: number) => Math.min(1, Math.max(0, value));

// Read off an iOS menu opening, frame by frame, against how far the card's
// spring has run, a twentieth at a time: how far the glass's top has fallen
// below the trigger's, of the furthest it falls; how far its outer edge has
// drawn in, likewise; and how many degrees it leans.
const FALL = [0, 0.02, 0.07, 0.13, 0.21, 0.3, 0.38, 0.47, 0.56, 0.65, 0.73, 0.82, 0.89, 0.95, 0.99, 1, 0.98, 0.92, 0.78, 0.5, 0];
const INSET = [0, 0.07, 0.24, 0.46, 0.69, 0.88, 1, 0.98, 0.89, 0.8, 0.72, 0.64, 0.57, 0.52, 0.42, 0.31, 0.21, 0.1, 0, 0, 0];
const TILT = [0, 0.4, 0.8, 4.5, 9.5, 11.1, 10.1, 8.4, 6.8, 4.9, 2.9, 1.9, 1.1, 0.2, 0, 0, 0, 0, 0, 0, 0];
const LEAN = Math.max(...TILT);
const curve = (points: number[], at: number) => {
  const index = Math.min(points.length - 2, Math.floor(at * (points.length - 1)));
  return points[index]! + (points[index + 1]! - points[index]!) * (at * (points.length - 1) - index);
};

const ELLIPSIS =
  '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="13" cy="8" r="1.4"/></svg>';

/**
 * <div class="lg-menu" aria-label="More" [data-align="start|end"]>
 *   [<svg>…</svg>  the trigger's icon; an ellipsis if none]
 *   <template>
 *     <button data-value="copy"><svg>…</svg>Copy</button>
 *     <hr>
 *     <button data-value="delete" data-destructive>Delete</button>
 *   </template>
 * </div>
 * The trigger button and the card are made here. The card opens in place, inside the root, as the React Menu's does.
 * Fires bubbling `lg:open-change` (detail: boolean) and, for a chosen row, `lg:select` (detail: its `data-value`, else its text).
 * `aria-label` moves from the root to the trigger and the card.
 */
export const menu: Enhance = (el) => {
  const label = el.getAttribute("aria-label") ?? "";
  el.removeAttribute("aria-label");
  const icon = el.querySelector<SVGElement>(":scope > svg");
  // a copy for the trigger and another for the card's glyph: without the id they'd share
  const copy = icon?.cloneNode(true) as SVGElement | undefined;
  copy?.removeAttribute("id");
  const iconHTML = copy ? copy.outerHTML : ELLIPSIS;
  const template = el.querySelector<HTMLTemplateElement>(":scope > template");
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "lg-glass lg-button";
  trigger.setAttribute("data-icon", "only");
  trigger.setAttribute("aria-label", label);
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");
  trigger.innerHTML = iconHTML;
  icon?.remove();
  el.prepend(trigger);

  let phase: Phase = "closed";
  let morph: Spring | null = null;
  let unmount: (() => void) | null = null;

  const setPhase = (next: Phase) => {
    if (next === phase) return;
    const was = phase;
    const opened = phase === "open";
    phase = next;
    const now = next === "open";
    trigger.setAttribute("aria-expanded", String(now));
    if (next === "closed") {
      unmount?.();
      unmount = null;
      return;
    }
    if (was === "closed") unmount = mount();
    else {
      const card = el.querySelector<HTMLElement>(":scope > .lg-menu-card");
      if (card) card.dataset.phase = next;
      if (next === "open") morph?.set(1);
      if (next === "leaving") morph?.set(0);
    }
    // Told once the card is there, or on its way out.
    if (opened !== now) el.dispatchEvent(new CustomEvent("lg:open-change", { bubbles: true, detail: now }));
  };

  // The effect that ran while the card was there, with the card's making: returns what undoes both.
  const mount = (): (() => void) => {
    const card = document.createElement("div");
    card.setAttribute("role", "menu");
    card.setAttribute("aria-label", label);
    card.className = "lg-menu-card";
    card.dataset.phase = phase;
    card.setAttribute("data-lg-extent", "");
    card.dataset.align = el.dataset.align === "start" ? "start" : "end";
    el.append(card);
    const glass = surface(card);
    const glyph = document.createElement("span");
    glyph.className = "lg-menu-glyph";
    glyph.setAttribute("aria-hidden", "true");
    glyph.innerHTML = iconHTML;
    const content = document.createElement("div");
    content.setAttribute("role", "none");
    content.className = "lg-menu-content";
    const plate = document.createElement("span");
    content.append(rows(template, plate));
    card.append(glyph, content);
    const surf = glass.el;

    // As on iOS, the glass leaves the trigger as a drop. The trigger draws
    // in, falls away leaning back towards where it was, and fills out below
    // as a capsule that squares up into the card last; its icon goes with it
    // for a moment, and the items are laid out inside, clipped to it and
    // coming into focus. Closing runs it back.
    const from = { width: trigger.offsetWidth, height: trigger.offsetHeight };
    const to = { width: card.offsetWidth, height: card.offsetHeight };
    const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius);
    // Held by the trigger's start or end as the text runs: its left edge or its right.
    const trailing = (card.dataset.align !== "start") !== (getComputedStyle(card).direction === "rtl");
    card.dataset.held = trailing ? "end" : "start";
    // With no room to fall it rises instead: the same motion turned over, from the trigger's foot.
    const up = rises(trigger, to.height);
    card.dataset.side = up ? "top" : "bottom";
    const side = (trailing ? 1 : -1) * (up ? -1 : 1);
    const drop = Math.min(1.85 * from.height, 0.3 * Math.max(0, to.height - from.height));
    content.style.transformOrigin = "0 0";
    glyph.style.width = `${from.width}px`;
    glyph.style.height = `${from.height}px`;
    let leaving = false;
    const shape = createSpring(0, 600, 46, (value) => {
      const t = clamp(value);
      const settled = t === 1;
      // Drawn in to two thirds before it grows.
      const dip = t < 0.4 ? Math.sin((Math.PI * t) / 0.4) ** 2 : 0;
      const grown = clamp((t - 0.27) / 0.73) ** 1.45;
      const width = from.width * (1 - 0.32 * dip) + (to.width - from.width) * grown;
      const fall = drop * curve(FALL, t);
      // Taller than it's wide while it falls, as far as the card's foot allows.
      const tall = Math.min(width * (1 + 0.45 * clamp(t / 0.18) * clamp((0.9 - t) / 0.4)), to.height - fall);
      const height = Math.max(from.height * (1 - 0.2 * dip) + (to.height - from.height) * grown, tall);
      const left = trailing ? to.width - width - 0.41 * from.width * curve(INSET, t) : 0.41 * from.width * curve(INSET, t);
      const top = up ? to.height - fall - height : fall;
      const lean = side * curve(TILT, t);
      // A capsule, whose corners tighten to the card's only as it lands; and
      // while it leans, a drop: narrow at its head, towards the trigger.
      const round = Math.min(width, height) / 2;
      const corner = round + (radius - round) * clamp((t - 0.9) / 0.09) ** 2;
      const egg = curve(TILT, t) / LEAN;
      const head = corner + ((up ? 0.38 : 0.62) * height - corner) * egg;
      const foot = corner + ((up ? 0.62 : 0.38) * height - corner) * egg;
      const corners = (by: number) => `${corner / by}px / ${head / by}px ${head / by}px ${foot / by}px ${foot / by}px`;
      const x = left + width / 2;
      const y = top + height / 2;
      if (settled || t === 0) delete card.dataset.morphing;
      else card.dataset.morphing = "";
      surf.style.width = settled ? "" : `${width}px`;
      surf.style.height = settled ? "" : `${height}px`;
      surf.style.transform = settled ? "" : `translate(${left - (trailing ? to.width - width : 0)}px, ${top}px) rotate(${lean}deg)`;
      surf.style.borderRadius = settled ? "" : corners(1);
      // Its edge gives way to the card's rim as its corners come to the card's (see styles.css).
      surf.style.setProperty("--lg-landed", settled ? "" : String(clamp((t - 0.9) / 0.09) ** 2));
      surf.style.opacity = String(clamp(t / 0.08));
      trigger.style.opacity = t === 0 ? "" : String(1 - clamp(t / 0.08));
      // The trigger's icon goes with the glass as it draws in, and is lost in it.
      glyph.style.opacity = String(1 - clamp((t - 0.06) / 0.16));
      glyph.style.transform = `translate(${x - (trailing ? to.width - from.width / 2 : from.width / 2)}px, ${y - from.height / 2}px) rotate(${lean}deg) scale(${width / from.width})`;
      glyph.style.filter = t === 0 ? "" : `blur(${5 * clamp(t / 0.2)}px)`;
      // The items are larger than the glass they're in until it's most of the
      // card's width: laid out from its top, about its middle, and clipped to it.
      const scale = to.width ? Math.min(1, (1.3 * width) / to.width) : 1;
      const across = left + (width - to.width * scale) / 2;
      content.style.opacity = String(leaving ? clamp((t - 0.55) / 0.45) : clamp((t - 0.3) / 0.4));
      // Laid out from the edge the trigger is at.
      const start = up ? top + height - to.height * scale : top;
      const hidden = Math.max(0, to.height - height / scale);
      content.style.transform = settled
        ? ""
        : `translate(${x}px, ${y}px) rotate(${lean}deg) translate(${across - x}px, ${start - y}px) scale(${scale})`;
      content.style.filter = settled || t < 0.3 ? "" : `blur(${6 * (1 - grown)}px)`;
      content.style.clipPath = settled
        ? ""
        : `inset(${up ? hidden : 0}px ${to.width - (left + width - across) / scale}px ${up ? 0 : hidden}px ${(left - across) / scale}px round ${corners(scale)})`;
      if (leaving && value <= 0) setPhase("closed");
    });
    morph = {
      ...shape,
      set(target, instant) {
        leaving = target === 0;
        // Back up more slowly than it came down, and through its start, so it's gone at once.
        if (leaving) shape.tune(121, 15.4);
        else shape.tune(600, 46);
        shape.set(target, instant);
      },
    };
    shape.paint();

    const highlight = plateOf(card, plate);
    morph.set(1);
    card.querySelector<HTMLButtonElement>(".lg-menu-item:not(:disabled)")?.focus({ preventScroll: true });

    const close = (restoreFocus = true) => {
      setPhase("leaving");
      if (restoreFocus) trigger.focus({ preventScroll: true });
    };
    const unlisten = listen(card, highlight, {
      choose(index) {
        const row = card.querySelector<HTMLElement>(`.lg-menu-item[data-index="${index}"]`);
        if (!row) return;
        close();
        el.dispatchEvent(new CustomEvent("lg:select", { bubbles: true, detail: valueOf(row) }));
      },
      close,
    });

    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!card.contains(target) && !trigger.contains(target)) close(false);
    };
    document.addEventListener("pointerdown", outside, true);
    return () => {
      shape.stop();
      unlisten();
      morph = null;
      trigger.style.opacity = "";
      document.removeEventListener("pointerdown", outside, true);
      glass.stop();
      card.remove();
    };
  };

  const click = () => setPhase(phase === "open" ? "leaving" : "open");
  trigger.addEventListener("click", click);

  return () => {
    trigger.removeEventListener("click", click);
    unmount?.();
    unmount = null;
    phase = "closed";
    trigger.remove();
    if (icon) el.prepend(icon);
    if (label) el.setAttribute("aria-label", label);
  };
};

/** Whether a card this tall, falling from the trigger, would pass the window's foot or be cut off by what it's in, with more room above. */
function rises(trigger: HTMLElement, height: number): boolean {
  const at = trigger.getBoundingClientRect();
  let top = 0;
  let bottom = innerHeight;
  for (let around = trigger.parentElement; around; around = around.parentElement) {
    const flow = getComputedStyle(around).overflowY;
    if (!flow || flow === "visible") continue;
    const rect = around.getBoundingClientRect();
    top = Math.max(top, rect.top);
    bottom = Math.min(bottom, rect.bottom);
  }
  const below = bottom - at.top - height;
  const above = at.bottom - height - top;
  return below < 8 && above > below;
}
