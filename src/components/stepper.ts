// Ported from glisse src/stepper.tsx. State is data-value on the root; changes fire `lg:change` (detail: number).
import { press } from "../engine/press";
import { refract } from "../engine/refraction";
import { refits, type Enhance } from "./simple";

const BUTTONS = [
  [-1, "Decrease", "M3.5 8h9"],
  [1, "Increase", "M3.5 8h9M8 3.5v9"],
] as const;

/**
 * <div class="lg-glass lg-stepper" data-value="0" [data-min] [data-max] [data-step] [data-name] [data-disabled] [data-size]></div>
 * Two buttons on one piece of glass. It shows no number itself: put the value beside it.
 */
export const stepper: Enhance = (el) => {
  const num = (name: string, fallback: number) => {
    const n = parseFloat(el.getAttribute(name) ?? "");
    return Number.isNaN(n) ? fallback : n;
  };
  const value = () => num("data-value", 0);
  const range = () => [num("data-min", -Infinity), num("data-max", Infinity)] as const;
  const disabled = () => el.hasAttribute("data-disabled");
  const initial = value();
  el.setAttribute("role", "group");
  el.dataset.value = String(initial);
  el.innerHTML =
    BUTTONS.map(
      ([, label, path]) => `<button type="button" aria-label="${label}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg></button>`,
    ).join("") +
    // It shows no number, but says it as it changes to those who can't see the one beside it.
    `<output class="lg-stepper-value" aria-live="polite"></output>`;
  const buttons = [...el.querySelectorAll("button")];
  const output = el.querySelector("output")!;
  let hidden: HTMLInputElement | null = null;

  const render = () => {
    const [min, max] = range();
    const now = value();
    output.textContent = String(now);
    // At its least or its most a button is only marked off, not turned off:
    // turned off, it would drop the focus it has.
    [now <= min, now >= max].forEach((spent, i) => {
      if (spent) buttons[i]!.setAttribute("aria-disabled", "true");
      else buttons[i]!.removeAttribute("aria-disabled");
      buttons[i]!.disabled = disabled();
    });
    const name = el.getAttribute("data-name");
    if (name == null) hidden?.remove(), (hidden = null);
    else {
      if (!hidden) el.append((hidden = Object.assign(document.createElement("input"), { type: "hidden" })));
      hidden.name = name;
      hidden.value = String(now);
      hidden.disabled = disabled();
    }
  };
  render();

  const setValue = (next: number) => {
    el.dataset.value = String(next); // the observer below draws it
    render();
    el.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: next }));
  };
  // Stepped in whole steps, so 0.1 three times is 0.3 and not a hair over.
  const by = (direction: 1 | -1) => {
    const step = num("data-step", 1);
    const places = (String(step).split(".")[1] ?? "").length;
    const [min, max] = range();
    const now = value();
    const next = Math.min(max, Math.max(min, Number((now + direction * step).toFixed(places))));
    if (next !== now) setValue(next);
  };

  // Held, a button keeps stepping: after a pause, then ten times a second.
  let held = 0;
  const release = () => {
    clearTimeout(held);
    clearInterval(held);
  };
  const hold = (direction: 1 | -1) => {
    release();
    held = window.setTimeout(() => {
      held = window.setInterval(() => by(direction), 100);
    }, 450);
  };
  const stop: (() => void)[] = [];
  BUTTONS.forEach(([direction], i) => {
    const button = buttons[i]!;
    const onClick = (event: MouseEvent) => event.detail === 0 && by(direction);
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || button.getAttribute("aria-disabled") === "true") return;
      by(direction);
      hold(direction);
    };
    button.addEventListener("click", onClick);
    button.addEventListener("pointerdown", onPointerDown);
    for (const type of ["pointerup", "pointerleave", "pointercancel"]) button.addEventListener(type, release);
    stop.push(() => {
      button.removeEventListener("click", onClick);
      button.removeEventListener("pointerdown", onPointerDown);
      for (const type of ["pointerup", "pointerleave", "pointercancel"]) button.removeEventListener(type, release);
    });
  });

  // A form's reset passes a hidden input by: it's put back to what it started as.
  const form = el.closest("form");
  const reset = () => {
    if (el.getAttribute("data-name") != null && value() !== initial) setValue(initial);
  };
  form?.addEventListener("reset", reset);

  const mo = new MutationObserver(render);
  mo.observe(el, { attributes: true, attributeFilter: ["data-value", "data-min", "data-max", "data-step", "data-name", "data-disabled"] });
  const p = press(el);
  const r = refract(el);
  refits.set(el, r.refit);
  return () => {
    release();
    mo.disconnect();
    form?.removeEventListener("reset", reset);
    stop.forEach((off) => off());
    p();
    r.stop();
    refits.delete(el);
  };
};
