// Ported from glisse src/internal/segments.tsx: the DOM-only engine (attach, rehearse) is verbatim.
// segmented() and tabBar() are the two kinds of Segments, as in upstream (kind="segmented" | "tab-bar").
import { held } from "../engine/hold";
import { createBackdropLens, createLens, quiet, understudy, unseen, type LensOptions } from "../engine/lens";
import { kindOf, refract, refractSelection, refractsBackdrop, rehearsing } from "../engine/refraction";
import { createSpring } from "../engine/spring";
import type { Enhance } from "./simple";

interface Parts {
  bar: HTMLElement;
  glass: HTMLElement;
  /** A segmented control's thumb, under the labels. A tab bar has none. */
  thumb: HTMLElement | null;
  labels: HTMLElement;
  lensed: HTMLElement;
  lens: HTMLElement;
  tint: HTMLElement;
  row: HTMLElement;
}

interface Controller {
  setActive(index: number): void;
  /** Draws the selection as it's held, this far lifted. */
  hold(amount: number): void;
  destroy(): void;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
const REST = [1024, 58.9, 676, 47.8] as const;
// How far the lens lifts before it drops under the labels on a light page.
const UNDER = 0.5;
const DRAG = [2500, 94, 576, 44.2] as const;

// Lifted, the selection is a lens over the labels, bending them at its rim
// as iOS 26.1's tab bar lens does, measured at 3x through gradient and dot
// icons: what's 11px in is drawn out to the rim, pulled 7px at the edge, so
// what crosses the rim smears along it, softened, and split into colours,
// red furthest out. The split is twice iOS's 2 to 3px, and softened as far,
// so its colours run into each other as a rainbow that's seen at a bar's own
// size. The labels are ink (see lens.ts), so black and white labels split
// too. No dome, no splay. The light on its rim lifts and settles with it, as
// iOS's does: gone by the time the lens is the selection's size again.
// --lg-tab-bend overrides the strength, --lg-tab-dispersion the split.
const LENS: LensOptions = {
  strength: 0.2,
  strengthProperty: "--lg-tab-bend",
  dispersion: 4,
  dispersionProperty: "--lg-tab-dispersion",
  depth: 4,
  dome: 0,
  splay: 1,
  ink: true,
  blur: 3,
  lightLifts: true,
};

// A segmented control's lens bends its labels with Aave's toggle group's
// shape: a narrower band and a little dispersion.
// --lg-segment-bend overrides the strength.
const SEGMENT_LENS: LensOptions = {
  strength: 0.3,
  strengthProperty: "--lg-segment-bend",
  dispersion: 0.1,
  depth: 2.5,
  dome: 0,
  splay: 1,
  lightLifts: true,
};

function attach(
  { bar, glass, thumb, labels, lensed, lens, tint, row }: Parts,
  options: LensOptions,
  bendsBackdrop: boolean,
  select: (index: number) => void,
  ahead = true,
): Controller {
  const tabs = [...labels.querySelectorAll<HTMLElement>(".lg-tab")];
  let slot = 0;
  // The selection's size and its gap from its slot's edges, --lg-thumb-inset.
  let width = 0;
  let height = 0;
  let inset = 0;
  let padding = 0;
  let growX = 16;
  let growY = 12;
  let active = -1;
  let shown = false;
  let settleFrame = 0;
  let gesture: { id: number; x: number; anchor: number; moved: boolean; box: DOMRect; scale: number; at: number } | null = null;
  const state = { x: 0, lift: 0 };
  // Through the lifted lens, the labels in full colour stand in for the tint,
  // refracted; at rest the tint shows the selected label.
  const refraction = createLens(lens, lensed, options, labels);
  // On a light page the lifted lens also bends what's behind it, the bar's
  // glass and the page, with the same lens, where the browser can.
  const backdrop = bendsBackdrop && refractsBackdrop() ? createBackdropLens(lens, options) : null;
  let lensing = false;

  // Whether the selection is off the selected tab (data-away). Over it,
  // lifted or not, the selection draws that tab's label: the tint at rest,
  // the lens's copy when lifted. The tab's own label then hides, as drawn
  // twice the two land a fraction of a pixel apart and fringe each other.
  const mark = () => bar.toggleAttribute("data-away", active < 0 || Math.abs(state.x - active * slot) > 0.5);

  const measure = () => {
    const style = getComputedStyle(bar);
    padding = parseFloat(style.paddingLeft) || 0;
    slot = (bar.clientWidth - padding - (parseFloat(style.paddingRight) || 0)) / tabs.length;
    inset = parseFloat(style.getPropertyValue("--lg-thumb-inset")) || 0;
    width = slot - 2 * inset;
    height = lens.offsetHeight;
    growX = parseFloat(style.getPropertyValue("--lg-lens-grow-x")) || 0;
    growY = parseFloat(style.getPropertyValue("--lg-lens-grow-y")) || 0;
  };

  const paint = () => {
    const { x, lift } = state;
    const sx = 1 + (growX / width) * lift;
    const sy = 1 + (growY / height) * lift;
    const transform = `translateX(${x}px) scale(${sx}, ${sy})`;
    lens.style.transform = tint.style.transform = transform;
    if (thumb) thumb.style.transform = transform;
    lens.style.setProperty("--lg-lift", String(clamp(lift, 0, 1)));
    lens.style.setProperty("--lg-lift-y", String(sy));
    // The tint's row of labels sits where the labels do, against the tint's
    // scale about its centre and its inset in its slot.
    row.style.transform = `scale(${1 / sx}, ${1 / sy}) translate(${-x + (sx - 1) * (inset + width / 2)}px, ${(sy - 1) * (inset + height / 2)}px)`;
    if (!gesture && lift < 0.01) delete bar.dataset.refracting;
    mark();
    if (lift > 0.01 !== lensing) {
      lensing = lift > 0.01;
      bar.toggleAttribute("data-lensing", lensing);
      refraction.setActive(lensing);
    }
    // The bend grows as the lens lifts and fades as it settles, so it never
    // switches on or off at a visible strength. On a light page the lens
    // changes over in steps (see styles.css): the selection's grey fades by
    // UNDER, then the lens drops under the labels and its fill and the bend
    // behind it grow from nothing.
    const amount = clamp(lift, 0, 1);
    const under = clamp((lift - UNDER) / (1 - UNDER), 0, 1);
    lens.style.setProperty("--lg-rest", String(clamp(1 - lift / UNDER, 0, 1)));
    lens.style.setProperty("--lg-under", String(under));
    bar.toggleAttribute("data-under", lift > UNDER);
    refraction.update(amount);
    backdrop?.update(under);
  };

  const x = createSpring(0, REST[0], REST[1], (value) => {
    state.x = value;
    paint();
  });
  const lift = createSpring(0, REST[2], REST[3], (value) => {
    state.lift = value;
    paint();
  });

  const move = (target: number, lifted: boolean, instant = false) => {
    const [slideStiffness, slideDamping, liftStiffness, liftDamping] = gesture ? DRAG : REST;
    x.tune(slideStiffness, slideDamping);
    lift.tune(liftStiffness, liftDamping);
    x.set(target, instant);
    lift.set(lifted ? 1 : 0, instant);
  };

  const settle = (instant = false) => {
    // A new selection is marked before the next frame, so its label never
    // blinks out ahead of the selection.
    mark();
    if (gesture) return;
    const show = active >= 0;
    if (show) delete bar.dataset.hidden;
    else bar.dataset.hidden = "";
    if (show) move(active * slot, false, instant || !shown);
    shown = show;
  };

  // The pointer moves in the screen's pixels and the lens in the bar's own:
  // a zoomed or scaled bar's are larger or smaller.
  const position = (event: PointerEvent) =>
    clamp(gesture!.anchor + (event.clientX - gesture!.x) / gesture!.scale, 0, slot * (tabs.length - 1));

  const light = (event: PointerEvent, box: DOMRect, scale: number) => {
    const x = (event.clientX - box.left) / scale;
    glass.style.setProperty("--lg-x", `${clamp((x / (box.width / scale)) * 100, 0, 100)}%`);
    lens.style.setProperty("--lg-x", `${clamp(((x - padding - inset - state.x) / width) * 100, 0, 100)}%`);
  };

  const release = () => {
    const old = gesture;
    gesture = null;
    delete bar.dataset.lifted;
    delete lens.dataset.pressed;
    if (old && bar.hasPointerCapture(old.id)) bar.releasePointerCapture(old.id);
    return old;
  };

  let suppressClick = false;

  const fit = () => {
    measure();
    // On a light page the lifted lens bends the bar behind it and takes a
    // brighter rim (data-light). Read on each hold: the page's theme can change.
    bar.toggleAttribute("data-light", parseFloat(getComputedStyle(lens).getPropertyValue("--lg-lens-shine")) < 0);
    backdrop?.refit();
  };

  const onPointerDown = (event: PointerEvent) => {
    const tab = (event.target as Element).closest<HTMLElement>(".lg-tab");
    if (!event.isPrimary || event.button !== 0 || gesture || !tab) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    cancelAnimationFrame(settleFrame);
    settleFrame = 0;
    fit();
    const box = bar.getBoundingClientRect();
    gesture = {
      id: event.pointerId,
      x: event.clientX,
      anchor: tabs.indexOf(tab) * slot,
      moved: false,
      box,
      scale: bar.offsetWidth && box.width ? box.width / bar.offsetWidth : 1,
      at: performance.now(),
    };
    suppressClick = false;
    bar.dataset.lifted = "";
    bar.dataset.refracting = "";
    delete bar.dataset.hidden;
    lens.dataset.pressed = "";
    light(event, box, gesture.scale);
    move(gesture.anchor, true, !shown);
    shown = true;
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerId !== gesture?.id) return;
    if (!gesture.moved && Math.abs(event.clientX - gesture.x) > 6) {
      gesture.moved = true;
      bar.setPointerCapture(event.pointerId);
    }
    if (gesture.moved) move(position(event), true);
    light(event, gesture.box, gesture.scale);
  };

  const onPointerEnd = (event: PointerEvent) => {
    if (event.pointerId !== gesture?.id) return;
    // Touch implicitly captures the tab before a drag captures the bar. The
    // tab's bubbling capture-loss event is a handoff, not the end of the drag.
    if (event.type === "lostpointercapture" && event.target !== bar) return;
    const index = Math.round(position(event) / slot);
    const { moved, box } = release()!;
    // A drag selects wherever it leaves the lens, even released off the bar.
    // A tap only counts if it ends on the bar, as with a button.
    const near = event.clientY >= box.top - 24 && event.clientY <= box.bottom + 24;
    if (event.type === "pointerup" && (moved || near)) {
      // Activate taps and drags at release, before settling. Waiting for the
      // browser's click briefly sends the lens back toward the old selection.
      suppressClick = true;
      // React may commit a controlled selection after the click handler. Use
      // its new value, or settle back if the consumer declines the change.
      settleFrame = requestAnimationFrame(() => {
        settleFrame = 0;
        settle();
      });
      tabs[index]?.click();
    } else {
      suppressClick = moved;
      settle();
    }
  };

  // A quick swipe that starts on the bar still scrolls the page, but a press
  // that has rested there, or a drag already under way, keeps the touch.
  const onTouchMove = (event: TouchEvent) => {
    if (gesture && event.cancelable && held(gesture.at, gesture.moved)) event.preventDefault();
  };

  const onClick = (event: MouseEvent) => {
    if (event.isTrusted && suppressClick && event.detail !== 0) {
      suppressClick = false;
      event.preventDefault();
      return;
    }
    const tab = (event.target as Element).closest<HTMLElement>(".lg-tab");
    if (!tab || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const index = tabs.indexOf(tab);
    if (tab instanceof HTMLAnchorElement) {
      active = index;
      settle();
    }
    select(index);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const tab = (event.target as Element).closest<HTMLElement>(".lg-tab");
    if (!tab || tab instanceof HTMLAnchorElement || !keys.includes(event.key)) return;
    event.preventDefault();
    const current = tabs.indexOf(tab);
    const index =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? tabs.length - 1
          : (current + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    select(index);
    tabs[index]?.focus();
  };

  const reset = () => {
    cancelAnimationFrame(settleFrame);
    settleFrame = 0;
    release();
    settle(true);
  };
  const onVisibilityChange = () => {
    if (document.hidden) reset();
  };
  const observer = new ResizeObserver(() => {
    measure();
    if (!gesture) settle(true);
  });

  measure();
  bar.dataset.ready = "";
  bar.addEventListener("pointerdown", onPointerDown);
  // A mouse isn't captured until it has moved, so follow it past the bar.
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerEnd);
  window.addEventListener("pointercancel", onPointerEnd);
  bar.addEventListener("lostpointercapture", onPointerEnd);
  bar.addEventListener("touchmove", onTouchMove, { passive: false });
  bar.addEventListener("click", onClick, true);
  bar.addEventListener("keydown", onKeyDown);
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("blur", reset);
  observer.observe(bar);

  const ready = ahead ? rehearse(bar, options, bendsBackdrop, () => (gesture ? -1 : active)) : () => {};

  return {
    setActive(index) {
      cancelAnimationFrame(settleFrame);
      settleFrame = 0;
      active = index;
      settle();
    },
    hold(amount) {
      fit();
      bar.dataset.lifted = bar.dataset.refracting = lens.dataset.pressed = "";
      // Lifted, and drawn off its tab as a drag draws it.
      x.set((active + (active ? -amount : amount) / 2) * slot, true);
      lift.set(amount, true);
    },
    destroy() {
      ready();
      cancelAnimationFrame(settleFrame);
      x.stop();
      lift.stop();
      refraction.destroy();
      backdrop?.destroy();
      observer.disconnect();
      for (const key of ["ready", "hidden", "lifted", "refracting", "lensing", "away", "light", "under"]) delete bar.dataset[key];
      bar.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      bar.removeEventListener("lostpointercapture", onPointerEnd);
      bar.removeEventListener("touchmove", onTouchMove);
      bar.removeEventListener("click", onClick, true);
      bar.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", reset);
    },
  };
}

const STEPS = 20;

/**
 * Draws a bar's first lift ahead of its first press, where it can't be seen.
 * A browser readies what it draws a lift with on first drawing it, and a
 * press waits while it does. So while the page is idle a copy of the bar, all
 * but transparent and out of reach, lifts its selection once, a step each
 * frame however long the frame takes, and is gone. Returns a function that
 * calls it off.
 */
function rehearse(bar: HTMLElement, options: LensOptions, bendsBackdrop: boolean, selected: () => number): () => void {
  let copy: HTMLElement | null = null;
  let instance: Controller | null = null;
  let unfit = () => {};
  let frame = 0;
  const end = () => {
    cancelAnimationFrame(frame);
    unfit();
    instance?.destroy();
    copy?.remove();
    instance = copy = null;
  };
  const run = (done: (drew?: boolean) => void) => {
    const index = selected();
    if (quiet() || index < 0 || unseen(bar)) return done();
    copy = understudy(bar);
    const part = (selector: string) => copy!.querySelector<HTMLElement>(selector);
    // The lens is fitted as the bar's is (see Segments), which React does there.
    unfit = refractSelection(part(".lg-tab-lens")!, bendsBackdrop === false);
    instance = attach(
      {
        bar: copy,
        glass: part(".lg-tab-bar-glass")!,
        thumb: part(".lg-segmented-thumb"),
        labels: part(".lg-tab-labels")!,
        lensed: part(".lg-tab-lensed")!,
        lens: part(".lg-tab-lens")!,
        tint: part(".lg-tab-tint")!,
        row: part(".lg-tab-row")!,
      },
      options,
      bendsBackdrop,
      () => {},
      false,
    );
    instance.setActive(index);
    let step = 0;
    frame = requestAnimationFrame(function next() {
      if (step === STEPS) {
        end();
        return done(true);
      }
      instance!.hold(++step / STEPS);
      frame = requestAnimationFrame(next);
    });
  };
  return rehearsing(run, end, () => kindOf(bar, bar.querySelector(".lg-tab-lens") ?? bar), bar);
}



/** One choice, read from a child of the root: a tab bar's tab (maybe with an icon or a link), or a segment. */
interface Item {
  value: string;
  /** The tab's content as markup, without its icon. */
  label: string;
  /** A tab bar's icon, drawn above the label as in an iOS tab bar. */
  icon?: string;
  href?: string;
  /** Attributes carried over to the tab: they name it or say where a link goes. */
  attrs: [string, string][];
}

const CARRIED = ["aria-label", "title", "target", "rel"];
const attr = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

function read(child: HTMLElement, tabBarKind: boolean): Item {
  const copy = child.cloneNode(true) as HTMLElement;
  let icon: string | undefined;
  const first = copy.firstElementChild;
  // An <svg> (or an existing .lg-tab-icon) before the label is the icon; it's decoration.
  if (tabBarKind && first?.matches("svg, .lg-tab-icon")) {
    const svg = first.matches("svg") ? first : first.querySelector("svg");
    svg?.setAttribute("aria-hidden", "true");
    icon = first.matches("svg") ? first.outerHTML : first.innerHTML;
    first.remove();
  }
  const href = child.getAttribute("href") ?? undefined;
  return {
    value: child.dataset.value ?? (href && tabBarKind ? href : copy.textContent!.trim()),
    label: copy.innerHTML.trim(),
    icon,
    href,
    attrs: CARRIED.flatMap((name) => (child.hasAttribute(name) ? [[name, child.getAttribute(name)!] as [string, string]] : [])),
  };
}

// A tab's content: its label, under its icon if it has one. A label alone is
// boxed so it can be centred by its letters rather than its font's line box.
const content = (item: Item) =>
  item.icon === undefined
    ? `<span class="lg-tab-text">${item.label}</span>`
    : `<span class="lg-tab-icon" aria-hidden="true">${item.icon}</span><span class="lg-tab-label">${item.label}</span>`;

/**
 * A row of choices with one selected, under a selection that lifts into a
 * lens while held: a tab bar's, over glass, or a segmented control's, a thumb
 * on a track. State is data-value on the root; changes fire `lg:change`
 * (detail: string).
 */
function segments(kind: "tab-bar" | "segmented"): Enhance {
  const isSegmented = kind === "segmented";
  return (bar) => {
    const items = [...bar.children].filter((c): c is HTMLElement => c instanceof HTMLElement).map((c) => read(c, !isSegmented));
    const navigation = !isSegmented && items.length > 0 && items.every((i) => i.href !== undefined);
    const icons = !isSegmented && items.some((i) => i.icon !== undefined);
    const index = () => items.findIndex((i) => i.value === bar.dataset.value);
    bar.setAttribute("role", isSegmented ? "radiogroup" : navigation ? "navigation" : "tablist");
    bar.toggleAttribute("data-icons", icons);
    const copies = (cls = "") => items.map((i) => `<span class="lg-tab-copy${cls}">${content(i)}</span>`).join("");
    const tab = (i: Item) => {
      const extra = i.attrs.map(([k, v]) => ` ${k}="${attr(v)}"`).join("");
      const face = `<span class="lg-tab-face">${content(i)}</span>`;
      return i.href !== undefined
        ? `<a href="${attr(i.href)}" class="lg-tab" draggable="false"${extra}>${face}</a>`
        : `<button type="button" role="${isSegmented ? "radio" : "tab"}" class="lg-tab"${extra}>${face}</button>`;
    };
    bar.innerHTML =
      '<span class="lg-glass lg-tab-bar-glass" aria-hidden="true"></span>' +
      (isSegmented ? '<span class="lg-segmented-thumb" aria-hidden="true"></span>' : "") +
      `<span class="lg-tab-labels" role="none">${items.map(tab).join("")}</span>` +
      `<span class="lg-tab-labels lg-tab-lensed" aria-hidden="true">${copies()}</span>` +
      `<span class="lg-tab-tint" aria-hidden="true"><span class="lg-tab-row">${copies()}</span></span>` +
      '<span class="lg-glass lg-tab-lens" aria-hidden="true"><span class="lg-tab-rim"></span></span>';
    const q = (sel: string) => bar.querySelector<HTMLElement>(sel)!;
    const tabs = [...bar.querySelectorAll<HTMLElement>(".lg-tab")];
    const marks = [...q(".lg-tab-lensed").children] as HTMLElement[];
    const mark = () => {
      const sel = index();
      tabs.forEach((t, i) => {
        const on = i === sel;
        t.toggleAttribute("data-selected", on);
        if (isSegmented) t.setAttribute("aria-checked", String(on));
        else if (items[i]!.href !== undefined) on ? t.setAttribute("aria-current", "page") : t.removeAttribute("aria-current");
        else t.setAttribute("aria-selected", String(on));
        if (items[i]!.href === undefined) t.tabIndex = on || (sel < 0 && i === 0) ? 0 : -1;
        marks[i]!.toggleAttribute("data-selected", on);
      });
      bar.style.setProperty("--lg-index", String(Math.max(sel, 0)));
      bar.style.setProperty("--lg-tabs", String(items.length));
    };
    mark();
    const glassR = refract(q(".lg-tab-bar-glass"));
    // Where the browser can, the lens bends what's behind it (see attach): a tab bar's with its own lens, a segmented control's as before.
    const lensR = refract(q(".lg-tab-lens"), { selection: true, bendsBackdrop: isSegmented });
    const instance = attach(
      {
        bar,
        glass: q(".lg-tab-bar-glass"),
        thumb: isSegmented ? q(".lg-segmented-thumb") : null,
        labels: q(".lg-tab-labels"),
        lensed: q(".lg-tab-lensed"),
        lens: q(".lg-tab-lens"),
        tint: q(".lg-tab-tint"),
        row: q(".lg-tab-row"),
      },
      isSegmented ? SEGMENT_LENS : LENS,
      !isSegmented,
      (i) => {
        const item = items[i];
        if (!item || item.value === bar.dataset.value) return;
        bar.dataset.value = item.value; // the observer below moves the selection
        bar.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: item.value }));
      },
    );
    instance.setActive(index());
    const mo = new MutationObserver(() => (mark(), instance.setActive(index()), lensR.refit()));
    mo.observe(bar, { attributes: true, attributeFilter: ["data-value"] });
    // ponytail: items are fixed at init; to change them, rebuild the element (Liquidglass.destroy + enhance).
    return () => {
      mo.disconnect();
      instance.destroy();
      lensR.stop();
      glassR.stop();
    };
  };
}

/**
 * <div class="lg-segmented" data-value="week" aria-label="Range">
 *   <button data-value="day">Day</button><button data-value="week">Week</button>
 * </div>
 */
export const segmented: Enhance = segments("segmented");

/**
 * <div class="lg-tab-bar" data-value="home" aria-label="Sections">
 *   <button data-value="home"><svg …></svg>Home</button><a href="/search" data-value="search">Search</a>
 * </div>
 * If every tab is a link the bar is navigation, and the selected one is aria-current="page".
 */
export const tabBar: Enhance = segments("tab-bar");
