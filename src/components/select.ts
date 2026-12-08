// Ported from glisse src/select.tsx. The list is the browser's own, so it labels and submits as a select.
import { refract } from "../engine/refraction";
import { refits, type Enhance } from "./simple";

const CHEVRON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m5 6.5 3-3 3 3M5 9.5l3 3 3-3"/></svg>';

/**
 * <span class="lg-glass lg-select" [data-size]>
 *   <select name aria-label><option value="a">A</option>…</select>
 * </span>
 * The chosen option is the select's own value; a change fires `lg:change` (detail: string).
 */
export const select: Enhance = (el) => {
  const field = el.querySelector("select");
  if (!field) return () => {};
  if (!el.querySelector(":scope > svg")) el.insertAdjacentHTML("beforeend", CHEVRON);
  const r = refract(el);
  refits.set(el, r.refit);
  const sync = () => el.toggleAttribute("data-disabled", field.disabled);
  sync();
  const mo = new MutationObserver(sync);
  mo.observe(field, { attributes: true, attributeFilter: ["disabled"] });

  // A form's reset puts the browser's select back to its first option or its
  // `selected` one without a word: it's put back to what it started as, and says so.
  const initial = field.value;
  let value = field.value;
  const say = () => {
    value = field.value;
    el.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: value }));
  };
  const onChange = () => field.value !== value && say();
  field.addEventListener("change", onChange);
  const form = field.form;
  let timer = 0;
  const reset = () => {
    // Once the form has reset it.
    timer = window.setTimeout(() => {
      field.value = initial;
      if (field.value !== value) say();
    });
  };
  form?.addEventListener("reset", reset);
  return () => {
    clearTimeout(timer);
    form?.removeEventListener("reset", reset);
    field.removeEventListener("change", onChange);
    mo.disconnect();
    r.stop();
    refits.delete(el);
  };
};
