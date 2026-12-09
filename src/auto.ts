import { refits, type Enhance } from "./components/simple";

/**
 * Builds one page's engine from its registry (each bundle calls this once with its own list: src/index.ts for the full tier,
 * src/core.ts for the core one). Sets window.Liquidglass, sets up the page and watches it for new markup.
 * A page must load ONE tier: the engine keeps page-wide state (WebGL stage, press listeners, scroll-lock counter).
 */
export function install(REGISTRY: [string, Enhance][]) {
  const ALL = REGISTRY.map(([s]) => s).join(",");
  const parked = (el: Element): boolean => {
    const top = el.getRootNode();
    return top instanceof DocumentFragment && !(top instanceof ShadowRoot);
  };
  const live = new WeakMap<Element, () => void>();

  /** Sets up `root` and everything inside it. Safe to call again: ready elements are skipped. */
  function enhance(root: ParentNode = document): void {
    const els = [...(root instanceof Element && root.matches(ALL) ? [root] : []), ...root.querySelectorAll(ALL)];
    let ran = false;
    for (const el of els) {
      // the engine appends inert, aria-hidden copies of controls (understudy) for pre-drawing: never set those up
      // ...nor what a closed dialog holds back until it opens (it waits in a fragment)
      if (live.has(el) || el.closest("[inert]") || parked(el)) continue;
      const fn = REGISTRY.find(([s]) => el.matches(s))![1];
      live.set(el, () => {}); // claim first so a re-entrant scan can never set it up twice
      el.setAttribute("data-lg-ready", "");
      live.set(el, fn(el as HTMLElement));
      ran = true;
    }
    // A component that makes parts of its own (the Menu's trigger button) has them set up too: the page's observer isn't watching yet on the first pass.
    if (ran) enhance(root);
  }

  /** Tears down `el` and its descendants (called automatically when they leave the page). */
  function destroy(el: Element): void {
    for (const n of [el, ...el.querySelectorAll("[data-lg-ready]")]) {
      live.get(n)?.();
      live.delete(n);
      n.removeAttribute("data-lg-ready");
    }
  }

  /** Re-reads --lg-glass-* settings on `el` (after changing them from script). */
  function refit(el: Element): void {
    refits.get(el)?.();
  }

  if (typeof window !== "undefined") (window as unknown as { Liquidglass: unknown }).Liquidglass = { enhance, destroy, refit };

  if (typeof document !== "undefined") {
    const start = () => {
      enhance();
      // ponytail: one global observer; filter by class before querySelectorAll if it ever shows in profiles.
      new MutationObserver((records) => {
        for (const r of records) {
          r.removedNodes.forEach((n) => n instanceof Element && !n.isConnected && destroy(n));
          r.addedNodes.forEach((n) => n instanceof Element && n.isConnected && enhance(n));
        }
      }).observe(document.documentElement, { childList: true, subtree: true });
    };
    document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
  }

  return { enhance, destroy, refit };
}
