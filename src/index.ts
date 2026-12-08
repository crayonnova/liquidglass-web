import { combobox } from "./components/combobox";
import { contextMenu } from "./components/context-menu";
import { dialog } from "./components/dialog";
import { menu } from "./components/menu";
import { modal } from "./components/modal";
import { scrollArea } from "./components/scroll-area";
import { sheet } from "./components/sheet";
import { slider } from "./components/slider";
import { segmented, tabBar } from "./components/segments";
import { sidebar, sidebarGroup, sidebarItem, sidebarMenuButton, sidebarProvider, sidebarSubButton, sidebarTrigger } from "./components/sidebar";
import { select } from "./components/select";
import { stepper } from "./components/stepper";
import { toolbar, toolbarGroup } from "./components/toolbar";
import { lgSwitch } from "./components/switch";
import { button, checkbox, glass, input, progress, refits, spinner, type Enhance } from "./components/simple";
import { refract } from "./engine/refraction";
import { press } from "./engine/press";

// First match wins, so the generic glass goes last. Internal glass (made by the components) is excluded.
const REGISTRY: [string, Enhance][] = [
  // Modal is a dialog.lg-dialog too: it goes first.
  ["dialog.lg-modal", modal],
  ["dialog.lg-sheet", sheet],
  ["dialog.lg-dialog", dialog],
  [".lg-segmented", segmented],
  [".lg-tab-bar", tabBar],
  [".lg-select", select],
  [".lg-stepper", stepper],
  [".lg-toolbar", toolbar],
  [".lg-toolbar-group", toolbarGroup],
  [".lg-scroll-area", scrollArea],
  [".lg-menu", menu],
  [".lg-context-menu", contextMenu],
  [".lg-sidebar-wrapper", sidebarProvider],
  [".lg-sidebar", sidebar],
  [".lg-sidebar-trigger", sidebarTrigger],
  [".lg-sidebar-group", sidebarGroup],
  [".lg-sidebar-menu-item", sidebarItem],
  [".lg-sidebar-menu-button", sidebarMenuButton],
  [".lg-sidebar-menu-sub-button", sidebarSubButton],
  [".lg-slider", slider],
  [".lg-switch", lgSwitch],
  [".lg-button", button],
  [".lg-combobox", combobox],
  [".lg-input", input],
  [".lg-spinner", spinner],
  [".lg-progress", progress],
  ["input.lg-checkbox", checkbox],
  [".lg-glass:not(.lg-tab-bar-glass):not(.lg-tab-lens):not(.lg-dialog-card):not(.lg-sheet-panel):not(.lg-menu-surface):not(.lg-sidebar-panel):not(.lg-sidebar-tooltip)", glass],
];
const ALL = REGISTRY.map(([s]) => s).join(",");
const parked = (el: Element): boolean => {
  const top = el.getRootNode();
  return top instanceof DocumentFragment && !(top instanceof ShadowRoot);
};
const live = new WeakMap<Element, () => void>();

/** Sets up `root` and everything inside it. Safe to call again: ready elements are skipped. */
export function enhance(root: ParentNode = document): void {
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
export function destroy(el: Element): void {
  for (const n of [el, ...el.querySelectorAll("[data-lg-ready]")]) {
    live.get(n)?.();
    live.delete(n);
    n.removeAttribute("data-lg-ready");
  }
}

/** Re-reads --lg-glass-* settings on `el` (after changing them from script). */
export function refit(el: Element): void {
  refits.get(el)?.();
}

export { refract, press };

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
