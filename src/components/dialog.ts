import { refract } from "../engine/refraction";
import { createSpring } from "../engine/spring";
import { AHEAD, hide, lock, overlay, type Latest, type Surface } from "../engine/modal";
import type { Enhance } from "./simple";

/**
 * Ported from glisse dialog.tsx `Card`: the scrim and the glass card a dialog or modal holds, in the dialog. `fill` puts what
 * it holds in the card, and returns what takes it out again. `ahead` makes it only the empty copy drawn ahead of the first
 * opening, which is gone once it has come in. Its spring swells it into place, as a macOS alert, and shrinks it away quicker.
 */
export function card(
  root: HTMLDialogElement,
  latest: Latest,
  { ahead, className = "", fill }: { ahead: boolean; className?: string; fill?: (card: HTMLElement) => () => void },
): Surface {
  const scrim = document.createElement("div");
  scrim.className = "lg-dialog-scrim";
  const el = document.createElement("div");
  el.className = `lg-glass lg-dialog-card ${className}`.trim();
  root.append(scrim, el);
  const unfill = fill?.(el);
  // Opened over another, it's the same glass on the same glass: it takes a surface of its own (see
  // [data-over]), marked before its glass is first drawn.
  if (!ahead && !root.open) root.toggleAttribute("data-over", root.ownerDocument.querySelector("dialog.lg-dialog[open]") != null);
  const r = refract(el);

  const nativeShow = HTMLDialogElement.prototype.showModal;
  const nativeClose = HTMLDialogElement.prototype.close;
  let leaving = false;
  let gone = false;
  let release: (() => void) | null = null;
  let frame = 0;
  let off = (): void => {};

  const spring = createSpring(0, 520, 42, (value) => {
    const t = Math.min(1, Math.max(0, value));
    el.style.opacity = String(Math.min(1, t / 0.6));
    el.style.transform = value === 1 ? "" : `scale(${0.92 + 0.08 * value})`;
    scrim.style.opacity = String(t);
    // Gone once it can't be made out, not when the spring has crept its
    // last fraction: the page is held until then.
    if (leaving && value < 0.02 && !gone) {
      gone = true;
      if (root.open) nativeClose.call(root);
      latest.left();
    }
  });
  const set = (now: boolean) => {
    leaving = !now;
    if (leaving) spring.tune(900, 60);
    else spring.tune(520, 42);
    spring.set(now ? 1 : 0);
  };

  if (ahead) {
    const show = hide(root);
    let step = 0;
    frame = requestAnimationFrame(function next() {
      if (step === AHEAD) return latest.drawn();
      spring.set(++step / AHEAD, true);
      frame = requestAnimationFrame(next);
    });
    off = () => {
      cancelAnimationFrame(frame);
      spring.stop();
      show();
    };
  } else {
    if (!root.open) nativeShow.call(root);
    release = lock();
    spring.paint();
    set(latest.open);

    const cancel = (event: Event) => {
      event.preventDefault();
      if (latest.dismissible && latest.open) latest.ask(false);
    };
    // Closed some other way, as by a second Escape or a form[method=dialog], it says so. The event
    // comes late: by then the dialog may be showing again.
    const shut = () => {
      if (gone || root.open) return;
      gone = true;
      if (latest.open) latest.ask(false);
      latest.left();
    };
    // Asked once: not again by a second press or key while it's on its way out.
    const outside = () => latest.dismissible && latest.open && latest.ask(false);
    root.addEventListener("cancel", cancel);
    root.addEventListener("close", shut);
    scrim.addEventListener("click", outside);
    off = () => {
      gone = true;
      spring.stop();
      root.removeEventListener("cancel", cancel);
      root.removeEventListener("close", shut);
      scrim.removeEventListener("click", outside);
      release?.();
      if (root.open) nativeClose.call(root);
    };
  }

  return {
    set: (now) => set(now),
    stop() {
      off();
      r.stop();
      unfill?.();
      scrim.remove();
      el.remove();
    },
  };
}

let seq = 0;
/**
 * <dialog class="lg-dialog" [data-dismissible="false"]>
 *   <h2 class="lg-dialog-title">…</h2><p class="lg-dialog-description">…</p>
 *   <div class="lg-dialog-actions"><button data-close>Cancel</button>…</div>
 * </dialog>
 * Open with dialog.showModal(), close with dialog.close() (or a `[data-close]` button): both animate, and `lg:open-change`
 * (detail: a boolean) fires. Closed, it holds nothing in the page: what's in it waits and comes in as it opens.
 */
export const dialog: Enhance = (root) => {
  const el = root as HTMLDialogElement;
  const id = `lg-dialog-${++seq}`;
  if (el.dataset.dismissible === "false") el.setAttribute("role", "alertdialog");
  return overlay(el, "dialog", (latest, { ahead, kids }) =>
    card(el, latest, {
      ahead,
      fill: ahead
        ? undefined
        : (c) => {
            c.append(kids);
            // Named and described by what it says.
            const title = c.querySelector(".lg-dialog-title");
            const desc = c.querySelector(".lg-dialog-description");
            if (title) (title.id ||= `${id}-title`), el.setAttribute("aria-labelledby", title.id);
            if (desc) (desc.id ||= `${id}-desc`), el.setAttribute("aria-describedby", desc.id);
            return () => kids.append(...c.childNodes);
          },
    }),
  );
};
