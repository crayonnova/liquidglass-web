// Ported from glisse modal.tsx. Its parts are markup: the card, scroll and bar are built around what's written.
import { overlay } from "../engine/modal";
import { scrollEdges } from "../engine/scroll";
import { card } from "./dialog";
import type { Enhance } from "./simple";

export const CROSS =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg>';

let seq = 0;
/**
 * <dialog class="lg-modal" [data-title="New project"] [data-close-button="false"] [data-size="sm"] [data-dismissible="false"]>
 *   [<div class="lg-sheet-action">…</div>]   what sits in the bar's far corner
 *   …what it holds, or <div class="lg-modal-body">…</div>…
 *   [<div class="lg-modal-footer"><button data-close>Cancel</button>…</div>]
 * </dialog>
 * The bar is made from `data-title`, a close button (unless `data-close-button="false"`) and the action; write
 * `<div class="lg-sheet-bar lg-modal-bar">` yourself, its `h2.lg-sheet-title` named, for a bar of your own.
 * ponytail: `data-title`, `data-close-button` and the parts are read as it opens, and an `open` set from script after setup isn't heard; add when a page needs it.
 * The size reaches the controls inside through CSS (`--lg-control-size`), as in React: nothing is copied to them.
 */
export const modal: Enhance = (root) => {
  const el = root as HTMLDialogElement;
  const id = `lg-modal-${++seq}`;
  const added = !el.classList.contains("lg-dialog");
  if (added) el.classList.add("lg-dialog");

  const stop = overlay(el, "modal", (latest, { ahead, kids }) =>
    card(el, latest, {
      ahead,
      className: "lg-modal-card",
      fill: (c) => {
        if (ahead) {
          c.insertAdjacentHTML("beforeend", '<span class="lg-ahead-thumb" aria-hidden="true"></span>');
          return () => {};
        }
        const held = [...kids.childNodes];
        const part = (selector: string) => held.find((n): n is HTMLElement => n instanceof HTMLElement && n.matches(selector));
        const bar = part(".lg-modal-bar");
        const foot = part(".lg-modal-footer");
        const action = bar ? undefined : part(".lg-sheet-action");
        let body = part(".lg-modal-body");
        const wrapped = !body;
        if (!body) {
          body = document.createElement("div");
          body.className = "lg-modal-body";
          body.append(...held.filter((n) => n !== bar && n !== foot && n !== action));
        }
        const scroll = document.createElement("div");
        scroll.className = "lg-scroll lg-modal-scroll";
        scroll.append(body);

        let header = bar;
        const title = el.dataset.title;
        const closeButton = el.dataset.closeButton !== "false";
        if (!header && (title != null || closeButton || action)) {
          header = document.createElement("div");
          header.className = "lg-sheet-bar lg-modal-bar";
          if (title != null) {
            const h = document.createElement("h2");
            h.className = "lg-sheet-title";
            h.textContent = title;
            header.append(h);
          }
          if (closeButton) {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "lg-glass lg-button lg-sheet-close";
            b.setAttribute("aria-label", "Close");
            b.dataset.side = action ? "near" : "far";
            b.innerHTML = CROSS;
            b.addEventListener("click", () => latest.open && latest.ask(false));
            header.append(b);
          }
          if (action) header.append(action);
        }
        const heading = header?.querySelector<HTMLElement>(".lg-sheet-title");
        if (heading) (heading.id ||= `${id}-title`), el.hasAttribute("aria-label") || el.setAttribute("aria-labelledby", heading.id);

        // The bar comes last though it's drawn first, as a sheet's: focus goes to what the modal holds.
        c.append(scroll, ...(foot ? [foot] : []), ...(header ? [header] : []));
        const edges = scrollEdges(body, { bar: header != null });
        return () => {
          edges();
          if (wrapped) kids.append(...body.childNodes);
          else kids.append(body);
          if (foot) kids.append(foot);
          if (bar) kids.append(bar);
          if (action) kids.append(action);
        };
      },
    }),
  );
  return () => {
    stop();
    if (added) el.classList.remove("lg-dialog");
  };
};
