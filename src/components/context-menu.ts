// Ported from glisse src/context-menu.tsx. Phase is a variable, not state: `setPhase` does what a render and its effects did.
// The items array is a child <template> of rows (see menu-rows.ts); the portal is a plain append, to the page or the dialog the area is in.
import { createSpring, type Spring } from "../engine/spring";
import { listen, plateOf, rows, surface, valueOf } from "./menu-rows";
import type { Enhance } from "./simple";

// ponytail: no first-open pre-draw (glisse's "ahead" phase, drawn once while the page is idle); the very first open may hitch, add when it does.
type Phase = "closed" | "open" | "leaving";

/** How near the window's edge the card comes, in px. */
const EDGE = 8;
/** How long a finger rests before the menu opens under it, in ms, and how far it may stray, in px. */
const HOLD = 500;
const STRAY = 10;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * <div class="lg-context-menu" aria-label="Photo" [data-disabled]>
 *   …what the area holds…
 *   <template><button data-value="open">Open</button><hr><button data-value="trash" data-destructive>Move to Trash</button></template>
 * </div>
 * Opens where it's right-clicked, held by a finger, or asked for from the keyboard (the Menu key, Shift F10).
 * The card is appended to `<body>` (or to the dialog the area is in, which would hold the page otherwise) as a
 * `popover="manual"`, and removed when the menu closes and when the area is destroyed. Fires `lg:open-change`
 * (detail: boolean) and `lg:select` (detail: the row's `data-value`, else its text) from the area.
 * `data-disabled` leaves the area with the browser's own menu. `aria-label` names the menu, not the area.
 */
export const contextMenu: Enhance = (el) => {
  const label = el.getAttribute("aria-label") ?? "";
  el.removeAttribute("aria-label");
  const template = el.querySelector<HTMLTemplateElement>(":scope > template");
  let phase: Phase = "closed";
  // Counts its openings: each is a card of its own, grown from its own point.
  let point = { x: 0, y: 0, keys: false };
  let before: Element | null = null;
  let held = -Infinity;
  let pressed: Element | null = null;
  let card: HTMLElement | null = null;
  let spring: Spring | null = null;
  let unmount: (() => void) | null = null;
  const disabled = () => el.hasAttribute("data-disabled");

  const openAt = (x: number, y: number, keys = false) => {
    point = { x, y, keys };
    // A pointer's press has taken the focus from what had it by the time the menu is asked for.
    const had = !keys && pressed?.isConnected ? pressed : document.activeElement;
    if (phase !== "open") before = had;
    pressed = null;
    // Each opening is a card of its own.
    unmount?.();
    unmount = null;
    setPhase("open", true);
  };

  const setPhase = (next: Phase, fresh = false) => {
    const opened = phase === "open";
    const was = phase;
    phase = next;
    if (next === "closed") {
      unmount?.();
      unmount = null;
    } else if (fresh || was === "closed") {
      unmount = mount();
    } else {
      if (card) card.dataset.phase = next;
      if (next === "leaving") spring?.set(0);
    }
    if (opened !== (next === "open")) el.dispatchEvent(new CustomEvent("lg:open-change", { bubbles: true, detail: next === "open" }));
  };

  // A finger has no right button: it rests on the area instead. Where a
  // browser asks for the menu itself after a hold, that's the same opening.
  let timer = 0;
  let from = { x: 0, y: 0 };
  const cancel = () => clearTimeout(timer);
  const down = (event: PointerEvent) => {
    cancel();
    pressed = document.activeElement;
    if (disabled() || event.pointerType !== "touch" || !event.isPrimary || card?.contains(event.target as Node)) return;
    from = { x: event.clientX, y: event.clientY };
    timer = window.setTimeout(() => {
      held = performance.now();
      openAt(from.x, from.y);
    }, HOLD);
  };
  const move = (event: PointerEvent) => {
    if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > STRAY) cancel();
  };
  // The finger lifting isn't a press of what it rested on.
  const click = (event: MouseEvent) => {
    if (performance.now() - held > 1500 || card?.contains(event.target as Node)) return;
    held = -Infinity;
    event.preventDefault();
    event.stopPropagation();
  };

  const asked = (event: MouseEvent) => {
    if (disabled() || event.defaultPrevented) return;
    event.preventDefault();
    // Its own card has no menu of its own, nor the browser's.
    if (card?.contains(event.target as Node)) return;
    // Already open under the finger that held it.
    if (performance.now() - held < 1000) return;
    // From the keyboard (the Menu key, Shift F10) there's no pointer to open at: it opens on what has
    // the focus, with its first action lit. A Control click is a pointer's, though not its right button.
    const pointer = (event as Partial<PointerEvent>).pointerType;
    const keys = event.button !== 2 && !event.ctrlKey && pointer !== "mouse" && pointer !== "touch" && pointer !== "pen";
    if (keys) {
      const focused = document.activeElement;
      const box = (focused && el.contains(focused) ? focused : el).getBoundingClientRect();
      openAt(box.left + Math.min(box.width / 2, 24), box.top + Math.min(box.height / 2, 24), true);
    } else {
      openAt(event.clientX, event.clientY);
    }
  };

  // The effect that ran while a card was there, with the card's making: returns what undoes both.
  const mount = (): (() => void) => {
    const own = document.createElement("div");
    own.setAttribute("role", "menu");
    own.tabIndex = -1;
    own.setAttribute("aria-label", label);
    own.className = "lg-menu-card lg-context-menu-card";
    own.dataset.phase = phase;
    own.setAttribute("data-lg-extent", "");
    // At the point from its first layout, where it stays unless an edge of the window turns it: its glass
    // looks for what's behind it before this is placed, and would begin without it.
    own.style.left = `${point.x}px`;
    own.style.top = `${point.y}px`;
    const theme = el.closest("[data-theme]")?.getAttribute("data-theme");
    if (theme) own.setAttribute("data-theme", theme);
    // Out of whatever the area is in, which could cut it off or be all its glass sees behind it,
    // though within a dialog that holds the page: outside it, it couldn't be pressed.
    (el.closest("dialog") ?? document.body).append(own);
    card = own;
    const glass = surface(own);
    const surf = glass.el;
    const content = document.createElement("div");
    content.setAttribute("role", "none");
    content.className = "lg-menu-content";
    const plate = document.createElement("span");
    content.append(rows(template, plate));
    own.append(content);

    const highlight = plateOf(own, plate);
    const width = own.offsetWidth;
    const height = own.offsetHeight;
    const radius = parseFloat(getComputedStyle(own).borderTopLeftRadius) || 0;
    // The glass starts as a drop under the pointer, no smaller than its corners.
    const seed = Math.min(2 * radius, width, height);

    // As a menu's glass leaves its trigger, this grows out of the point it
    // was asked for at, while what it lists comes up to size and into focus,
    // clipped to the glass. It keeps the menu's time (see menu.ts).
    let leaving = false;
    // How far open it was when it was last told to go.
    let kept = 1;
    let shown = 0;
    const base = createSpring(0, 600, 46, (value) => {
      // It goes as a Mac's menu does: as large as it had come to be, fading
      // where it is, drawn a little towards the point it came from.
      // The last tenth of a spring's way is most of its time, and nothing to see: it's gone by then.
      const fade = leaving ? clamp((value / kept - 0.1) / 0.9) : 1;
      const t = leaving ? kept : (shown = clamp(value));
      const settled = t === 1;
      const grown = t ** 1.45;
      const w = seed + (width - seed) * grown;
      const h = seed + (height - seed) * grown;
      const scale = Math.min(1, 0.85 + 0.195 * grown);
      own.style.transform = fade === 1 ? "" : `scale(${0.96 + 0.04 * fade})`;
      surf.style.width = settled ? "" : `${w}px`;
      surf.style.height = settled ? "" : `${h}px`;
      surf.style.opacity = String(clamp(t / 0.08) * fade);
      content.style.opacity = String(clamp((t - 0.3) / 0.4) * fade);
      content.style.transform = settled ? "" : `scale(${scale})`;
      content.style.filter = settled || t < 0.3 ? "" : `blur(${6 * (1 - grown)}px)`;
      // What it lists stays inside the glass: clipped to it, mapped back through its own scale.
      const across = Math.max(0, width - w / scale);
      const down = Math.max(0, height - h / scale);
      const [top, bottom] = own.dataset.y === "end" ? [down, 0] : [0, down];
      const [left, right] = own.dataset.x === "end" ? [across, 0] : [0, across];
      content.style.clipPath = settled ? "" : `inset(${top}px ${right}px ${bottom}px ${left}px round ${radius / scale}px)`;
      if (leaving && !fade) setPhase("closed");
    });
    base.paint();

    // Over everything, a dialog's card as well, which would cut it off.
    if (typeof own.showPopover === "function") {
      own.setAttribute("popover", "manual");
      try {
        own.showPopover();
      } catch {
        // Left where it is: without this, it would be hidden as a popover that isn't shown.
        own.removeAttribute("popover");
      }
    }
    // Its corner on the point, opening away from whichever edges of the window it wouldn't fit before.
    const { x, y, keys } = point;
    const back = x + width > innerWidth - EDGE && x - width >= EDGE;
    const up = y + height > innerHeight - EDGE && y - height >= EDGE;
    own.dataset.x = back ? "end" : "start";
    own.dataset.y = up ? "end" : "start";
    own.style.transformOrigin = `${back ? "100%" : "0"} ${up ? "100%" : "0"}`;
    own.style.left = `${Math.max(EDGE, Math.min(back ? x - width : x, innerWidth - EDGE - width))}px`;
    own.style.top = `${Math.max(EDGE, Math.min(up ? y - height : y, innerHeight - EDGE - height))}px`;

    const mine: Spring = {
      ...base,
      set(target, instant) {
        if (target === 0 && !leaving) kept = Math.max(shown, 0.05);
        leaving = target === 0;
        // Gone in a fifth of a second, without a bounce.
        if (leaving) base.tune(900, 60);
        else base.tune(600, 46);
        base.set(target, instant);
      },
    };
    spring = mine;
    mine.set(1);
    // The keys are the card's from the start; a row is lit only where the keys asked for it.
    ((keys && own.querySelector<HTMLElement>(".lg-menu-item:not(:disabled)")) || own).focus({ preventScroll: true });
    const opened = performance.now();

    const close = (restoreFocus = true) => {
      if (phase === "open") setPhase("leaving");
      if (restoreFocus && before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
    const choose = (index: number) => {
      const row = own.querySelector<HTMLElement>(`.lg-menu-item[data-index="${index}"]`);
      if (!row) return;
      close();
      el.dispatchEvent(new CustomEvent("lg:select", { bubbles: true, detail: valueOf(row) }));
    };
    // Tab too returns the focus to what had it, and moves on from there.
    const unlisten = listen(own, highlight, { choose, close: () => close() });

    // The right button held since it opened, drawn to a row and let go there, chooses it.
    const released = (event: PointerEvent) => {
      if (event.button !== 2 || performance.now() - opened < 350) return;
      const row = (event.target as Element).closest<HTMLButtonElement>(".lg-menu-item");
      if (row && !row.disabled) choose(Number(row.dataset.index));
    };
    const outside = (event: Event) => {
      // The window scrolling has no element to be within it.
      if (!(event.target instanceof Node && own.contains(event.target))) close(false);
    };
    const away = () => close(false);
    own.addEventListener("pointerup", released);
    document.addEventListener("pointerdown", outside, true);
    addEventListener("scroll", outside, true);
    addEventListener("resize", away);
    addEventListener("blur", away);
    return () => {
      base.stop();
      unlisten();
      if (spring === mine) spring = null;
      own.removeEventListener("pointerup", released);
      document.removeEventListener("pointerdown", outside, true);
      removeEventListener("scroll", outside, true);
      removeEventListener("resize", away);
      removeEventListener("blur", away);
      glass.stop();
      if (own.hasAttribute("popover")) {
        try {
          own.hidePopover();
        } catch {
          // not shown
        }
      }
      own.remove();
      if (card === own) card = null;
    };
  };

  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", cancel);
  el.addEventListener("pointercancel", cancel);
  el.addEventListener("click", click, true);
  el.addEventListener("contextmenu", asked);
  return () => {
    cancel();
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", cancel);
    el.removeEventListener("pointercancel", cancel);
    el.removeEventListener("click", click, true);
    el.removeEventListener("contextmenu", asked);
    unmount?.();
    unmount = null;
    phase = "closed";
    if (label) el.setAttribute("aria-label", label);
  };
};
