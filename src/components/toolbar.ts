// Ported from glisse src/toolbar.tsx: items arrays become child markup.
import { press } from "../engine/press";
import { refract } from "../engine/refraction";
import { refits, type Enhance } from "./simple";

/**
 * <div class="lg-toolbar" aria-label="Library">
 *   <div class="lg-glass lg-toolbar-group">
 *     <button class="lg-toolbar-item" aria-label="Back"><svg …></svg></button>
 *     <a class="lg-toolbar-item" href="…">Docs</a>
 *   </div>
 *   <div class="lg-toolbar-title"><span class="lg-toolbar-title-text">Library</span><span class="lg-toolbar-subtitle">24 albums</span></div>
 *   <span class="lg-toolbar-spacer"></span>
 *   <div class="lg-glass lg-input lg-search">…</div>
 * </div>
 * Anything that isn't a group, a spacer or a slot is put in a `.lg-toolbar-slot`, as the React toolbar does.
 */
export const toolbar: Enhance = (el) => {
  el.setAttribute("role", "toolbar");
  for (const child of [...el.children]) {
    if (child.matches(".lg-toolbar-group, .lg-toolbar-slot, .lg-toolbar-spacer, script, style, template")) continue;
    const slot = document.createElement("div");
    slot.className = "lg-toolbar-slot";
    child.replaceWith(slot);
    slot.append(child);
  }

  // Tab stops at each of its buttons in turn, as on macOS. The arrows move
  // between them too, as in any toolbar. Fields and controls with arrows of
  // their own keep them.
  const step = (event: KeyboardEvent) => {
    if (event.defaultPrevented || !(event.target as Element).matches(".lg-toolbar-item")) return;
    // Towards the end of the line, which on a right-to-left page is the left.
    const forward = getComputedStyle(el).direction === "rtl" ? "ArrowLeft" : "ArrowRight";
    const back = forward === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
    const by = event.key === forward ? 1 : event.key === back ? -1 : 0;
    const edge = event.key === "Home" ? 0 : event.key === "End" ? -1 : null;
    if (!by && edge === null) return;
    const buttons = [...el.querySelectorAll<HTMLElement>(".lg-toolbar-item:not(:disabled)")];
    const to = edge === null ? buttons[buttons.indexOf(event.target as HTMLElement) + by] : buttons.at(edge);
    if (!to) return;
    event.preventDefault();
    to.focus();
  };
  el.addEventListener("keydown", step);
  return () => el.removeEventListener("keydown", step);
};

/** A group of buttons that share one piece of glass: pressed together, refracting as one. */
export const toolbarGroup: Enhance = (el) => {
  el.classList.add("lg-glass");
  el.setAttribute("role", "group");
  for (const item of el.querySelectorAll<HTMLElement>(".lg-toolbar-item")) {
    if (item instanceof HTMLButtonElement) {
      if (!item.hasAttribute("type")) item.type = "button";
    }
    else {
      item.draggable = false;
      if (item.getAttribute("target") === "_blank" && !item.hasAttribute("rel")) item.setAttribute("rel", "noopener");
    }
    // An icon's button is named by its label; one without an icon shows it.
    const label = item.getAttribute("aria-label");
    if (label && !item.hasAttribute("title") && !item.textContent!.trim()) item.title = label;
  }
  const p = press(el);
  const r = refract(el);
  refits.set(el, r.refit);
  return () => (p(), r.stop(), refits.delete(el));
};
