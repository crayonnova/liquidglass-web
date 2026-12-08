// Ported from glisse src/scroll-area.tsx.
import { scrollEdges } from "../engine/scroll";
import type { Enhance } from "./simple";

const KEPT = "SCRIPT, STYLE, TEMPLATE";
/** A bare number is px; anything else is a CSS length as written. */
const length = (value: string) => (/^\d+(\.\d+)?$/.test(value.trim()) ? `${value.trim()}px` : value.trim());

/**
 * <div class="lg-scroll-area" [data-bar="56"] [data-foot="40"] style="height:300px">…content…</div>
 * `data-bar` / `data-foot` are how deep what lies over its top / bottom is: a number is px, anything else a CSS length;
 * written bare they take the stylesheet's default. Like the React component, the element is the sized frame
 * and the child `.lg-scroll-view`, which the enhancer makes from the content, is what scrolls: that is the
 * element to read `scrollTop` from, give a `tabindex` or `aria-label` to, and add content to later.
 * ponytail: attributes and props aren't forwarded to the view, add when a page needs `aria-label`/`tabindex` on it.
 */
export const scrollArea: Enhance = (el) => {
  el.classList.add("lg-scroll");
  const view = document.createElement("div");
  view.className = "lg-scroll-view";
  const held = [...el.childNodes].filter((n) => !(n instanceof Element && n.matches(KEPT)));
  el.prepend(view);
  view.append(...held);

  let stop = () => {};
  const depth = (attribute: string, property: string) => {
    const value = el.getAttribute(attribute);
    if (value == null || value.trim() === "") el.style.removeProperty(property);
    else el.style.setProperty(property, length(value));
    return value != null;
  };
  const start = () => {
    stop();
    const bar = depth("data-bar", "--lg-edge-top-size");
    const foot = depth("data-foot", "--lg-edge-bottom-size");
    stop = scrollEdges(view, { bar, foot });
  };
  start();
  // Set again from script, as a rerender would: the edges are made over.
  const mo = new MutationObserver(start);
  mo.observe(el, { attributes: true, attributeFilter: ["data-bar", "data-foot"] });

  return () => {
    mo.disconnect();
    stop();
    el.style.removeProperty("--lg-edge-top-size");
    el.style.removeProperty("--lg-edge-bottom-size");
    el.classList.remove("lg-scroll");
    el.prepend(...view.childNodes);
    view.remove();
  };
};
