import { press } from "../engine/press";
import { refract } from "../engine/refraction";

export type Enhance = (el: HTMLElement) => () => void;

/** Per-element refit hooks, for Liquidglass.refit(el) after script changes glass settings (--lg-glass-*). */
export const refits = new WeakMap<Element, () => void>();

/** Glass surface. `data-interactive` makes it answer presses. */
export const glass: Enhance = (el) => {
  const r = refract(el);
  refits.set(el, r.refit);
  const p = press(el, el.hasAttribute("data-interactive"));
  return () => (p(), r.stop(), refits.delete(el));
};

const SPOKES = '<span aria-hidden="true"></span>'.repeat(8);
export const spinner: Enhance = (el) => {
  if (!el.firstElementChild) el.innerHTML = SPOKES;
  el.setAttribute("role", "progressbar");
  if (!el.hasAttribute("aria-label") && !el.hasAttribute("aria-labelledby")) el.setAttribute("aria-label", "Loading");
  return () => {};
};

/** Reads aria-valuenow / aria-valuemax (default max 1); none = indeterminate. */
export const progress: Enhance = (el) => {
  el.setAttribute("role", "progressbar");
  if (!el.querySelector(".lg-progress-fill")) el.insertAdjacentHTML("beforeend", '<span class="lg-progress-fill"></span>');
  const sync = () => {
    const now = el.getAttribute("aria-valuenow");
    const max = parseFloat(el.getAttribute("aria-valuemax") ?? "1") || 1;
    el.setAttribute("aria-valuemin", "0");
    el.setAttribute("aria-valuemax", String(max));
    if (now == null) {
      el.setAttribute("data-indeterminate", "");
      el.style.removeProperty("--lg-progress");
    } else {
      el.removeAttribute("data-indeterminate");
      el.style.setProperty("--lg-progress", String(Math.min(1, Math.max(0, parseFloat(now) / max))));
    }
  };
  sync();
  const mo = new MutationObserver(sync);
  mo.observe(el, { attributes: true, attributeFilter: ["aria-valuenow", "aria-valuemax"] });
  return () => mo.disconnect();
};

/** `indeterminate` attribute -> the property CSS keys on. */
export const checkbox: Enhance = (el) => {
  const input = el as HTMLInputElement;
  const sync = () => (input.indeterminate = input.hasAttribute("indeterminate"));
  sync();
  const mo = new MutationObserver(sync);
  mo.observe(el, { attributes: true, attributeFilter: ["indeterminate"] });
  return () => mo.disconnect();
};

const SPIN = '<span class="lg-spinner lg-button-spinner" data-size="sm" aria-hidden="true">' + SPOKES + "</span>";
/** `data-loading` swaps in a spinner and eats clicks. ponytail: no width-morph/spring (polish), add if the jump bothers. */
export const button: Enhance = (el) => {
  const p = press(el);
  const r = refract(el);
  refits.set(el, r.refit);
  const sync = () => {
    const on = el.hasAttribute("data-loading");
    const has = el.querySelector(":scope > .lg-button-spinner");
    el.toggleAttribute("aria-busy", on);
    if (on) el.setAttribute("aria-busy", "true");
    on ? el.setAttribute("aria-disabled", "true") : el.removeAttribute("aria-disabled");
    if (on && !has) el.insertAdjacentHTML("afterbegin", SPIN);
    if (!on && has) has.remove();
    const label = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
    if (!el.hasAttribute("data-icon-manual")) {
      const icon = el.querySelector(":scope > svg, :scope > .lg-button-spinner");
      icon ? el.setAttribute("data-icon", label ? "" : "only") : el.removeAttribute("data-icon");
    }
    r.refit();
  };
  const block = (e: Event) => el.hasAttribute("data-loading") && (e.preventDefault(), e.stopImmediatePropagation());
  el.addEventListener("click", block, true);
  sync();
  const mo = new MutationObserver(sync);
  mo.observe(el, { attributes: true, attributeFilter: ["data-loading"] });
  return () => (mo.disconnect(), el.removeEventListener("click", block, true), p(), r.stop());
};

const CLEAR =
  '<button type="button" class="lg-input-clear" aria-label="Clear"><svg viewBox="0 0 16 16" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1ZM8.00 8.99 9.80 10.79 10.79 9.80 8.99 8.00 10.79 6.20 9.80 5.21 8.00 7.01 6.20 5.21 5.21 6.20 7.01 8.00 5.21 9.80 6.20 10.79Z"/></svg></button>';
const MAGNIFIER =
  '<span class="lg-input-icon"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7.25" r="4.6"/><path d="m10.4 10.65 3.1 3.1"/></svg></span>';

/** `<div class="lg-glass lg-input"><input></div>`. Add `lg-search` for the magnifier + clear button. */
export const input: Enhance = (el) => {
  const field = el.querySelector("input")!;
  if (el.classList.contains("lg-search")) {
    field.type = "search";
    field.placeholder ||= "Search";
    if (!el.querySelector(".lg-input-icon")) el.insertAdjacentHTML("afterbegin", MAGNIFIER);
  }
  const clearable = el.getAttribute("data-clearable") ?? (field.type === "search" ? "" : null);
  const r = refract(el);
  refits.set(el, r.refit);
  let pressed = false;
  const sync = () => {
    const has = el.querySelector(".lg-input-clear");
    const want = clearable !== null && clearable !== "false" && field.value && !field.disabled;
    if (want && !has) {
      el.insertAdjacentHTML("beforeend", CLEAR);
      const b = el.querySelector<HTMLButtonElement>(".lg-input-clear")!;
      b.addEventListener("pointerdown", (e) => e.preventDefault());
      b.addEventListener("click", () => {
        field.value = "";
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.focus();
      });
    } else if (!want && has) has.remove();
  };
  const on = <K extends keyof HTMLElementEventMap>(t: HTMLElement, k: K, f: (e: HTMLElementEventMap[K]) => void, c = false) => (
    t.addEventListener(k, f, c), () => t.removeEventListener(k, f, c)
  );
  const offs = [
    on(el, "pointerdown", () => (pressed = true), true),
    on(field, "focus", () => (el.toggleAttribute("data-focus-ring", !pressed), (pressed = false))),
    on(field, "blur", () => (el.removeAttribute("data-focus-ring"), (pressed = false))),
    // A press on the icon or edge focuses the field instead of stealing focus.
    on(el, "mousedown", (e) => {
      const t = e.target as Element;
      if (t === field || t.closest("button")) return;
      e.preventDefault();
      field.focus();
    }),
    on(field, "input", sync),
  ];
  sync();
  return () => (offs.forEach((f) => f()), r.stop());
};
