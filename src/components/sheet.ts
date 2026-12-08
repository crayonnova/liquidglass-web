// Ported from glisse sheet.tsx (`Panel`): the drag, snap and settle logic is verbatim, with `latest.current` read from attributes.
import { AHEAD, hide, lock, overlay, type Latest, type Surface } from "../engine/modal";
import { refract } from "../engine/refraction";
import { scrollEdges } from "../engine/scroll";
import { createSpring } from "../engine/spring";
import { CROSS } from "./modal";
import type { Enhance } from "./simple";

/** A height a sheet rests at: a fraction of the window from 0 to 1, or a length in pixels such as `"320px"`. */
type SnapPoint = number | string;

// How far past its lowest snap point, as a share of the way to closed, a
// slow drag has to leave it to close it, and how fast, in pixels a
// millisecond, a flick has to be to take it to the next stop whatever the
// distance.
const CLOSE = 0.25;
const FLICK = 0.4;
// A press becomes a drag once it has moved this far.
const SLOP = 4;
// For this long after what it holds was last scrolled, in milliseconds, a
// finger there doesn't drag the sheet: a scroll thrown to its top isn't
// carried on into the sheet. As vaul's drawer.
const SCROLL_LOCK = 100;
// Settling of its own accord it doesn't overshoot; let go of, it has the
// drag's force to spend, and springs a little past.
const SETTLE = [380, 39] as const;
const THROWN = [380, 31] as const;

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

// Past where it can go it follows at a falling share of the drag, as a
// scroll view does past its end.
const band = (past: number, room: number): number => (1 - 1 / ((past * 0.55) / room + 1)) * room;

/** `data-snap-points="148px 355px 0.95"`: numbers are fractions of the window, anything else a length. */
const parse = (value: string | null): SnapPoint[] | undefined => {
  const list = value
    ?.split(/[\s,]+/)
    .filter(Boolean)
    .map((token) => (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(token) ? Number(token) : token));
  return list?.length ? list : undefined;
};
const same = (point: SnapPoint, text: string | null): boolean => text != null && (typeof point === "number" ? Number(text) === point : point === text);

let seq = 0;
/**
 * <dialog class="lg-sheet" [data-snap-points="148px 355px 0.95"] [data-snap="355px"] [data-full-width] [data-handle="false"]
 *         [data-dismissible="false"] [data-fade-from-index="1"] [data-title="Share"] [data-close-button]>
 *   [<div class="lg-sheet-action">…</div>] …what it holds…
 * </dialog>
 * `data-snap` is the snap point it rests at, the first to begin with: set it from script and the sheet moves. `lg:change`
 * (`detail`: the point) fires when a drag or the grabber leaves it at another; `lg:open-change` as it opens and closes.
 */
export const sheet: Enhance = (root) => {
  const el = root as HTMLDialogElement;
  const id = `lg-sheet-${++seq}`;
  const points = () => parse(el.getAttribute("data-snap-points"));
  const active = () => el.getAttribute("data-snap");
  // Rests at the first snap point until it's told another.
  const first = () => {
    const list = points();
    if (list && !list.some((point) => same(point, active()))) el.setAttribute("data-snap", String(list[0]));
  };
  first();
  const observer = new MutationObserver(() => first());
  observer.observe(el, { attributes: true, attributeFilter: ["data-snap-points", "data-snap"] });

  const stop = overlay(el, "sheet", (latest, { ahead, kids }) => panel(el, id, latest, ahead, kids, points, active));
  return () => {
    observer.disconnect();
    stop();
  };
};

function panel(
  root: HTMLDialogElement,
  id: string,
  latest: Latest,
  ahead: boolean,
  kids: DocumentFragment,
  snapPoints: () => SnapPoint[] | undefined,
  activeSnapPoint: () => string | null,
): Surface {
  const title = root.dataset.title;
  const closeButton = root.hasAttribute("data-close-button") && root.dataset.closeButton !== "false";
  const handle = root.dataset.handle !== "false";
  const fadeFromIndex = () => {
    const value = root.dataset.fadeFromIndex;
    return value == null || value === "" || isNaN(Number(value)) ? undefined : Number(value);
  };
  const contents = ahead ? [] : [...kids.childNodes];
  const action = ahead ? undefined : contents.find((n): n is HTMLElement => n instanceof HTMLElement && n.matches(".lg-sheet-action"));
  const bar = !ahead && (title != null || closeButton || action != null);
  // The grabber is a button when there are heights to move between; drawn ahead, it's only a stand-in.
  const resizes = !ahead && (snapPoints()?.length ?? 0) > 1;

  const scrim = document.createElement("div");
  scrim.className = "lg-sheet-scrim";
  const panel = document.createElement("div");
  panel.className = "lg-glass lg-sheet-panel";
  panel.toggleAttribute("data-full-width", root.hasAttribute("data-full-width"));
  const body = document.createElement("div");
  body.className = "lg-sheet-body";
  const scroll = document.createElement("div");
  scroll.className = "lg-scroll lg-sheet-scroll";
  scroll.append(body);
  let grabber: HTMLButtonElement | null = null;
  if (handle && !resizes) panel.insertAdjacentHTML("afterbegin", '<div class="lg-sheet-handle" aria-hidden="true"></div>');
  panel.append(scroll);
  if (handle && resizes) {
    grabber = document.createElement("button");
    grabber.type = "button";
    grabber.className = "lg-sheet-handle";
    grabber.setAttribute("aria-label", "Resize");
    panel.append(grabber);
  }
  let barEl: HTMLElement | null = null;
  if (bar) {
    barEl = document.createElement("div");
    barEl.className = "lg-sheet-bar";
    if (title != null) {
      const h = document.createElement("h2");
      h.id = `${id}-title`;
      h.className = "lg-sheet-title";
      h.textContent = title;
      barEl.append(h);
      if (!root.hasAttribute("aria-label")) root.setAttribute("aria-labelledby", h.id);
    }
    if (closeButton) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lg-glass lg-button lg-sheet-close";
      b.dataset.side = action ? "near" : "far";
      b.setAttribute("aria-label", "Close");
      b.innerHTML = CROSS;
      b.addEventListener("click", () => latest.open && latest.ask(false));
      barEl.append(b);
    }
    if (action) barEl.append(action);
    panel.append(barEl);
  }
  if (!ahead) body.append(...contents.filter((n) => n !== action));
  root.append(scrim, panel);
  // Frosted, not bent: a sheet is too much glass to bend each frame it moves.
  const r = refract(panel, { selection: false, bendsBackdrop: false });
  const edges = ahead ? () => {} : scrollEdges(body, { bar });

  const sheet: { settle(): void; next(): void } = { settle() {}, next() {} };
  let teardown = (): void => {};
  let wrote: string | null = null;
  const setActiveSnapPoint = (point: SnapPoint | null | undefined) => {
    if (point == null) return;
    // Our own write isn't a request to move.
    wrote = String(point);
    root.setAttribute("data-snap", wrote);
    root.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: point }));
  };

  const nativeShow = HTMLDialogElement.prototype.showModal;
  const nativeClose = HTMLDialogElement.prototype.close;
  let rests = [0];
  let closed = 0;
  let at = 0;
  let y = 0;
  let leaving = false;
  let gone = false;

  const measure = () => {
    const list = snapPoints();
    const heights = list?.length ? list.map((point) => (typeof point === "number" ? point * window.innerHeight : parseFloat(point))) : null;
    // Full width, the panel hangs a tail below the window's bottom edge,
    // so springing a little past its rest shows no gap: a height is of
    // what can be seen, the tail apart.
    panel.style.height = "";
    const below = Math.max(0, panel.offsetTop + panel.offsetHeight - root.clientHeight);
    panel.style.height = heights ? `${Math.max(...heights) + below}px` : "";
    const height = panel.offsetHeight - below;
    rests = heights ? heights.map((visible) => Math.max(0, height - visible)) : [0];
    closed = root.clientHeight - panel.offsetTop + 48;
    const chosen = list ? list.findIndex((point) => same(point, activeSnapPoint())) : -1;
    if (chosen >= 0) at = chosen;
    at = Math.min(at, rests.length - 1);
  };

  const paint = (value: number) => {
    y = value;
    panel.style.transform = `translateY(${value}px)`;
    // The page dims as far as the sheet has come, so the two never part,
    // caught and turned back mid-way as much as left alone.
    // As an iPad's sheet, the page isn't dimmed until it's at its tallest,
    // unless it's told where to dim from.
    const from = Math.min(fadeFromIndex() ?? rests.length - 1, rests.length - 1);
    const [clear, dim] = from > 0 ? [rests[from - 1]!, rests[from]!] : [closed, rests[0]!];
    scrim.style.opacity = String(clamp((clear - value) / Math.max(1, clear - dim)));
    // Gone once it's out of sight, shadow and all, not when the spring has
    // crept its last fraction of a pixel: the page is held until then.
    if (leaving && value >= closed - 8 && !gone) {
      gone = true;
      if (root.open) nativeClose.call(root);
      latest.left();
    }
  };

  if (ahead) {
    const show = hide(root);
    measure();
    let step = 0;
    let frame = requestAnimationFrame(function next() {
      if (step === AHEAD) return latest.drawn();
      paint(closed + (rests[at]! - closed) * (++step / AHEAD));
      frame = requestAnimationFrame(next);
    });
    teardown = () => {
      cancelAnimationFrame(frame);
      show();
    };
  } else {
    if (!root.open) {
      // A dialog gives the focus, as it opens, to the first thing in it that takes it. Where that would be the grabber,
      // which is there to be dragged, the sheet opened with a ring round its grabber. The grabber is passed over for
      // that moment: the focus goes to what the sheet holds, or to the sheet itself, as it does in one with no heights
      // to move between, and the grabber is a Tab away as before.
      if (grabber) grabber.disabled = true;
      nativeShow.call(root);
      if (grabber) grabber.disabled = false;
    }

    const release = lock();
    const spring = createSpring(0, ...SETTLE, paint);

    const rest = (velocity?: number) => {
      const top = at === rests.length - 1;
      if (top) panel.dataset.top = "";
      else delete panel.dataset.top;
      const [stiffness, damping] = velocity === undefined ? SETTLE : THROWN;
      spring.tune(stiffness, damping);
      spring.set(rests[at]!, false, velocity);
    };
    // `under` is what a finger that came down there would scroll, innermost first.
    let drag: { id: number; from: number; start: number; held: boolean; trail: [number, number][]; under: Element[] } | null = null;
    // When anything it holds was last scrolled.
    let scrolledAt = -Infinity;
    const settle = (velocity?: number) => {
      leaving = !latest.open;
      // Held, it stays under the pointer: where it goes is settled on release.
      if (drag?.held) return;
      if (!leaving) return rest(velocity);
      spring.tune(...SETTLE);
      spring.set(closed, false, velocity);
    };
    sheet.settle = () => (measure(), settle());
    // The grabber, pressed, takes it to its next height up, and from the
    // tallest back to the lowest: how a keyboard moves it.
    sheet.next = () => {
      if (leaving || rests.length < 2) return;
      at = (at + 1) % rests.length;
      rest();
      setActiveSnapPoint(snapPoints()?.[at] ?? null);
    };
    grabber?.addEventListener("click", sheet.next);

    measure();
    spring.set(closed, true);
    settle();

    // Resized, it's put where it now belongs: at once if it was resting,
    // and on its way there still if it was moving.
    let size = panel.offsetHeight;
    const fit = () => {
      const resting = y === (leaving ? closed : rests[at]);
      measure();
      if (!drag?.held) spring.set(leaving ? closed : rests[at]!, resting);
    };
    window.addEventListener("resize", fit);
    const sized = new ResizeObserver(() => {
      if (panel.offsetHeight === size) return;
      size = panel.offsetHeight;
      fit();
    });
    sized.observe(panel);

    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || gone) return;
      const target = event.target as Element;
      if (target.closest("input, textarea, select, [contenteditable], [data-lg-no-drag]")) return;
      // What it holds scrolls under a finger once it's at its tallest, and
      // anything of its own that scrolls does at any height: whether the
      // finger scrolls it or drags the sheet is settled as it moves (see
      // `claim`). A mouse doesn't scroll by dragging, so it drags the sheet,
      // as the grabber and anything that doesn't scroll always do.
      const under: Element[] = [];
      if (event.pointerType !== "mouse") {
        for (let box: Element | null = target; box && box !== panel; box = box.parentElement) {
          if (box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY)) under.push(box);
        }
      }
      drag = { id: event.pointerId, from: y, start: event.clientY, held: false, trail: [], under };
      // Followed across the window: a drag up by the grabber leaves the
      // panel before it has moved far enough to be one.
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
    };
    // An image or a link under the pointer would be picked up to drag off the
    // page, which ends the pointer's own drag.
    const held = (event: DragEvent) => {
      if (drag) event.preventDefault();
    };
    const unfollow = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };

    // Whether the press under way has become a drag of the sheet: it has once
    // it's moved past the slop. A finger on something that scrolls is the
    // exception, as on vaul's drawer: it drags the sheet only when it's drawn
    // down from the very top of everything under it that scrolls, and not
    // just after any of it was scrolled; any other way it's the scrolling's,
    // and the sheet lets go of it.
    const claim = (clientY: number, time: number): boolean => {
      if (!drag) return false;
      if (drag.held) return true;
      const by = clientY - drag.start;
      if (Math.abs(by) < SLOP) return false;
      if (drag.under.length) {
        const down = by > 0 && drag.under.every((box) => box.scrollTop <= 0) && time - scrolledAt > SCROLL_LOCK;
        if (!down) {
          drag = null;
          unfollow();
          return false;
        }
      }
      drag.held = true;
      // From the edge of the slop, not from wherever this move landed: a
      // browser that reports a finger in big steps would leave the panel a
      // whole step behind it.
      drag.start += Math.sign(by) * SLOP;
      drag.from = y;
      spring.stop();
      // Caught on its way out, it's asked back in, as it's caught on its way in.
      if (leaving) {
        leaving = false;
        latest.ask(true);
      }
      panel.setPointerCapture(drag.id);
      panel.dataset.dragging = "";
      // A mouse that came down on text began selecting it before this was a drag.
      getSelection()?.removeAllRanges();
      return true;
    };

    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (!claim(event.clientY, event.timeStamp) || !drag) return;
      const top = rests[rests.length - 1]!;
      const low = rests[0]!;
      const room = Math.max(1, panel.offsetHeight);
      let next = drag.from + event.clientY - drag.start;
      if (next < top) next = top - band(top - next, room);
      else if (!latest.dismissible && next > low) next = low + band(next - low, room);
      drag.trail.push([event.timeStamp, event.clientY]);
      if (drag.trail.length > 6) drag.trail.shift();
      // Through the spring, so it's let go of from where it was dragged to.
      spring.set(next, true);
    };

    const end = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { held, trail } = drag;
      drag = null;
      unfollow();
      if (!held) return;
      delete panel.dataset.dragging;
      if (panel.hasPointerCapture(event.pointerId)) panel.releasePointerCapture(event.pointerId);
      // The press that dragged it isn't also a click on what it started on.
      const swallow = (click: Event) => click.stopPropagation();
      panel.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => panel.removeEventListener("click", swallow, { capture: true }));

      // Its speed over the last tenth of a second, in pixels a millisecond.
      const recent = trail.filter(([time]) => event.timeStamp - time <= 100);
      const [first, last] = [recent[0], recent[recent.length - 1]];
      const speed = first && last && last[0] > first[0] ? (last[1] - first[1]) / (last[0] - first[0]) : 0;

      const dismissible = latest.dismissible;
      // Caught on its way out but not taken back by its owner, it goes on out.
      if (!latest.open) return settle(speed * 1000);
      const low = rests[0]!;
      let to: number | "closed";
      if (Math.abs(speed) > FLICK) {
        // A flick goes to the next stop the way it was thrown: the snap
        // points run lowest first, so the next one down is the last below.
        const places = rests.map((_, index) => index);
        const next = speed > 0 ? places.filter((index) => rests[index]! > y + 1).pop() : places.find((index) => rests[index]! < y - 1);
        to = next ?? (speed < 0 ? rests.length - 1 : dismissible ? "closed" : 0);
      } else {
        to = rests.reduce((nearest, place, index) => (Math.abs(place - y) < Math.abs(rests[nearest]! - y) ? index : nearest), 0);
        if (dismissible && y - low > CLOSE * (closed - low)) to = "closed";
      }
      if (to === "closed") {
        // Heads home until it's told it's closed, which an owner that
        // refuses leaves it at.
        rest(speed * 1000);
        return latest.ask(false);
      }
      const moved = to !== at;
      at = to;
      rest(speed * 1000);
      if (moved) setActiveSnapPoint(snapPoints()?.[at] ?? null);
    };

    // A finger that's dragging the sheet from something that scrolls mustn't
    // scroll that too: a browser that starts to scroll takes the finger for
    // itself, and the sheet hears no more of it. Only this can stop it, as
    // touch-action can't say "not down from the top": each move of a finger
    // the sheet has claimed is kept from scrolling.
    const touch = (event: TouchEvent) => {
      const finger = event.changedTouches[0];
      if (finger && claim(finger.clientY, event.timeStamp) && event.cancelable) event.preventDefault();
    };
    const scrolled = (event: Event) => {
      scrolledAt = event.timeStamp;
    };

    const cancel = (event: Event) => {
      event.preventDefault();
      if (latest.dismissible && latest.open) latest.ask(false);
    };
    // Closed some other way, as by a second Escape, it says so. The event
    // comes late: by then the dialog may be showing again.
    const shut = () => {
      if (gone || root.open) return;
      gone = true;
      if (latest.open) latest.ask(false);
      latest.left();
    };
    // Asked once: not again by a second press or key while it's on its way out.
    const outside = () => latest.dismissible && latest.open && latest.ask(false);

    // The sheet is moved by its attributes, as React's props: another snap point, other heights, full width.
    // ponytail: the grabber's kind (a button for two heights or more) and `data-handle` are read as it opens, add when a page changes them while it's open
    const changed = new MutationObserver(() => {
      panel.toggleAttribute("data-full-width", root.hasAttribute("data-full-width"));
      if (wrote !== null && activeSnapPoint() === wrote) return void (wrote = null);
      wrote = null;
      sheet.settle();
    });
    changed.observe(root, { attributes: true, attributeFilter: ["data-snap", "data-snap-points", "data-full-width"] });

    panel.addEventListener("pointerdown", down);
    panel.addEventListener("touchmove", touch, { passive: false });
    // Scrolling isn't heard of from above what scrolls, but on the way down to it.
    panel.addEventListener("scroll", scrolled, { capture: true, passive: true });
    panel.addEventListener("dragstart", held);
    root.addEventListener("cancel", cancel);
    root.addEventListener("close", shut);
    scrim.addEventListener("click", outside);

    teardown = () => {
      sheet.settle = () => {};
      sheet.next = () => {};
      gone = true;
      spring.stop();
      sized.disconnect();
      changed.disconnect();
      window.removeEventListener("resize", fit);
      panel.removeEventListener("pointerdown", down);
      panel.removeEventListener("touchmove", touch);
      panel.removeEventListener("scroll", scrolled, { capture: true });
      panel.removeEventListener("dragstart", held);
      unfollow();
      root.removeEventListener("cancel", cancel);
      root.removeEventListener("close", shut);
      scrim.removeEventListener("click", outside);
      release();
      if (root.open) nativeClose.call(root);
    };
  }

  return {
    set: () => sheet.settle(),
    stop() {
      teardown();
      edges();
      r.stop();
      // What it held goes back to wait, with the action.
      kids.append(...body.childNodes);
      if (action) kids.append(action);
      scrim.remove();
      panel.remove();
      if (title != null) root.removeAttribute("aria-labelledby");
    },
  };
}
