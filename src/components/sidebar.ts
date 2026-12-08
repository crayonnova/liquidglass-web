// Ported from glisse src/sidebar.tsx: context becomes closest() and a WeakMap, items arrays become child markup.
import { refract } from "../engine/refraction";
import { button, refits, type Enhance } from "./simple";

/**
 * <div class="lg-sidebar-wrapper" [data-state="collapsed"] [data-shortcut="b"|"false"] [data-breakpoint="768"]>
 *   <div class="lg-sidebar" aria-label="Music" [data-collapsible="offcanvas|icon|none"] [data-side="start|end"] [data-value="home"]>
 *     <div class="lg-sidebar-header"><button class="lg-sidebar-trigger"></button></div>
 *     <div class="lg-sidebar-content"><div class="lg-sidebar-group">…<ul class="lg-sidebar-menu">
 *       <li class="lg-sidebar-menu-item"><button class="lg-sidebar-menu-button" data-value="home">Home</button></li>
 *     </ul></div></div>
 *     <div class="lg-sidebar-footer">…</div>
 *   </div>
 *   <main class="lg-sidebar-inset">…</main>
 * </div>
 * The DOM is the React one's: the `.lg-sidebar` you write becomes the outer div, gains a `.lg-sidebar-bar` (where a trigger written
 * in the header rides) and a glass `nav.lg-sidebar-panel`, which takes your children, `id`, `style` and `aria-label`.
 * ponytail: `data-collapsible`, `data-side` and `data-breakpoint` are read at setup (breakpoint on every resize), add when a page changes them live.
 */

let counter = 0;
const uid = () => `lg-sb${++counter}`;
const emit = (el: Element, type: string, detail: unknown) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));
const ROW = "[data-lg-sidebar-row]";
const KEPT = "SCRIPT, STYLE, TEMPLATE";

const CHEVRON =
  '<svg class="lg-sidebar-chevron" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 1.5 3.5 3.5-3.5 3.5"/></svg>';
const ICON =
  '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><rect x="2.25" y="3.75" width="13.5" height="10.5" rx="2.75"/><path d="M6.75 3.75v10.5"/></svg>';
const chevron = (): Element => {
  const t = document.createElement("template");
  t.innerHTML = CHEVRON;
  return t.content.firstElementChild!;
};
const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, k: K, f: (e: HTMLElementEventMap[K]) => void) => (
  t.addEventListener(k, f as EventListener), () => t.removeEventListener(k, f as EventListener)
);

// ---- the provider's state (SidebarContext)
interface Controller {
  /** Whether it's open beside the content (the wrapper's `data-state`). */
  open: boolean;
  /** Whether it's shown over the content, where there's no room beside it. */
  openMobile: boolean;
  /** Whether there's no room beside the content. */
  mobile: boolean;
  setOpen(open: boolean): void;
  setOpenMobile(open: boolean): void;
  toggle(): void;
  /** What to run when any of the above changes: each sidebar and trigger. */
  subs: Set<() => void>;
}
const controllers = new WeakMap<Element, Controller>();

/** Holds a sidebar and the content beside it, and whether the sidebar is open. The wrapper's `data-state` is the state. */
export const sidebarProvider: Enhance = (el) => {
  // By its own width, not the window's: it may be a pane of a larger page.
  const narrow = () => {
    const at = parseFloat(el.getAttribute("data-breakpoint") ?? "");
    return el.offsetWidth > 0 && el.offsetWidth < (Number.isNaN(at) ? 768 : at);
  };
  const ctl: Controller = {
    open: el.getAttribute("data-state") !== "collapsed",
    openMobile: false,
    mobile: narrow(),
    subs: new Set(),
    setOpen(open) {
      el.setAttribute("data-state", open ? "expanded" : "collapsed");
      apply();
    },
    setOpenMobile(open) {
      if (open === ctl.openMobile) return;
      ctl.openMobile = open;
      ctl.subs.forEach((f) => f());
      emit(el, "lg:open-change", open);
    },
    toggle() {
      if (ctl.mobile) ctl.setOpenMobile(!ctl.openMobile);
      else ctl.setOpen(!ctl.open);
    },
  };
  controllers.set(el, ctl);

  // Also what a script's `data-state` does: the attribute is the state.
  function apply() {
    const open = el.getAttribute("data-state") !== "collapsed";
    const want = open ? "expanded" : "collapsed";
    if (el.getAttribute("data-state") !== want) el.setAttribute("data-state", want);
    const changed = open !== ctl.open;
    ctl.open = open;
    ctl.subs.forEach((f) => f());
    if (changed) emit(el, "lg:open-change", open);
  }
  apply();
  const mo = new MutationObserver(apply);
  mo.observe(el, { attributes: true, attributeFilter: ["data-state"] });

  // A window being resized isn't a sidebar being closed: where the width crosses the breakpoint the layout changes in that
  // same frame, and without the slide that a press plays.
  let was = ctl.mobile;
  let settled = 0;
  const ro =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(() => {
          const now = narrow();
          if (now === was) return;
          was = now;
          el.setAttribute("data-resizing", "");
          ctl.mobile = now;
          ctl.subs.forEach((f) => f());
          cancelAnimationFrame(settled);
          settled = requestAnimationFrame(() => {
            settled = requestAnimationFrame(() => el.removeAttribute("data-resizing"));
          });
        });
  ro?.observe(el);

  const pressed = (event: KeyboardEvent) => {
    const key = el.getAttribute("data-shortcut") || "b";
    if (key === "false") return;
    if (event.key.toLowerCase() !== key.toLowerCase() || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
    event.preventDefault();
    ctl.toggle();
  };
  window.addEventListener("keydown", pressed);

  return () => {
    window.removeEventListener("keydown", pressed);
    mo.disconnect();
    ro?.disconnect();
    cancelAnimationFrame(settled);
    el.removeAttribute("data-resizing");
    controllers.delete(el);
  };
};

// ---- the sidebar
interface Panel {
  nav: HTMLElement;
  bar: HTMLElement;
  /** Where a trigger written inside goes, if it goes: not when there's nothing to open and close it. */
  own: boolean;
  claim(): () => void;
  select(value: string): void;
}
const panels = new WeakMap<Element, Panel>();
/** The tooltips that are showing, for a sidebar that opens to hide them. */
const tips = new Set<{ row: Element; hide: () => void }>();

/** Whether the sidebar `el` is in is down to its icons. */
const iconsOf = (el: Element): boolean => {
  const bar = el.closest(".lg-sidebar");
  return !!bar && bar.getAttribute("data-state") === "collapsed" && bar.getAttribute("data-collapsible") === "icon" && !bar.hasAttribute("data-mobile");
};

const syncRow = (row: Element, value: string | null) => {
  const active = row.hasAttribute("data-value") ? value !== null && row.getAttribute("data-value") === value : row.hasAttribute("data-active");
  row.toggleAttribute("data-active", active);
  if (active) row.setAttribute("aria-current", "page");
  else row.removeAttribute("aria-current");
};

export const sidebar: Enhance = (el) => {
  const wrapper = el.closest<HTMLElement>(".lg-sidebar-wrapper");
  const ctl = wrapper ? controllers.get(wrapper) : undefined;
  const authored = { collapsible: el.getAttribute("data-collapsible"), side: el.getAttribute("data-side") };
  // With nothing to open and close it, it stays as it is.
  const asked = authored.collapsible === "icon" || authored.collapsible === "none" ? authored.collapsible : "offcanvas";
  const collapsible = ctl ? asked : "none";
  el.setAttribute("data-collapsible", collapsible);
  el.setAttribute("data-side", authored.side === "end" ? "end" : "start");

  const nav = document.createElement("nav");
  nav.className = "lg-glass lg-sidebar-panel";
  const moved = ["id", "aria-label", "aria-labelledby", "style"].flatMap((name) => {
    const value = el.getAttribute(name);
    if (value === null) return [];
    nav.setAttribute(name, value);
    el.removeAttribute(name);
    return [[name, value] as const];
  });
  nav.id ||= uid();
  const bar = document.createElement("div");
  bar.className = "lg-sidebar-bar";
  nav.append(...[...el.childNodes].filter((n) => !(n instanceof Element && n.matches(KEPT))));
  el.prepend(bar, nav);
  const r = refract(nav);
  refits.set(nav, r.refit);

  let triggers = 0;
  let scrim: HTMLElement | null = null;
  let was = { open: collapsible === "none" || !ctl || ctl.open, over: false };
  let before: HTMLElement | null = null;

  // Over the content it takes the keyboard while it's there, and Escape closes it; what was focused before it has the keyboard back.
  const escape = (event: KeyboardEvent) => {
    if (event.key === "Escape" && !event.defaultPrevented) ctl!.setOpenMobile(false);
  };

  let dead = false;
  const apply = () => {
    if (dead) return;
    const mobile = !!ctl && ctl.mobile && collapsible !== "none";
    const open = mobile ? ctl!.openMobile : collapsible === "none" || !ctl || ctl.open;
    const icons = !open && collapsible === "icon" && !mobile;
    el.setAttribute("data-state", open ? "expanded" : "collapsed");
    el.toggleAttribute("data-mobile", mobile);
    el.toggleAttribute("data-trigger", triggers > 0);
    if (mobile) nav.tabIndex = -1;
    else nav.removeAttribute("tabindex");
    if (mobile && !scrim) {
      scrim = document.createElement("div");
      scrim.className = "lg-sidebar-scrim";
      scrim.setAttribute("aria-hidden", "true");
      scrim.addEventListener("click", () => ctl!.setOpenMobile(false));
      el.prepend(scrim);
    } else if (!mobile && scrim) {
      scrim.remove();
      scrim = null;
    }
    // What a row shows and hides is open down to its icons.
    for (const c of el.querySelectorAll(".lg-sidebar-collapse")) c.toggleAttribute("data-lg-collapsed", !(c.parentElement?.hasAttribute("data-open") || icons));
    if (!icons) for (const t of [...tips]) if (el.contains(t.row)) t.hide();

    const over = mobile && open;
    if (over && !was.over) {
      before = document.activeElement as HTMLElement | null;
      if (!nav.contains(before)) (nav.querySelector<HTMLElement>(`${ROW}[aria-current]`) ?? nav).focus({ preventScroll: true });
      document.addEventListener("keydown", escape);
    } else if (!over && was.over) {
      document.removeEventListener("keydown", escape);
      if (nav.contains(document.activeElement)) before?.focus?.({ preventScroll: true });
    }
    // Gone off the edge, it can't keep the keyboard: its trigger takes it.
    if (!open && was.open && collapsible === "offcanvas" && nav.contains(document.activeElement)) {
      const trigger = [...document.querySelectorAll<HTMLElement>("[aria-controls]")].find((b) => b.getAttribute("aria-controls") === nav.id);
      if (trigger) trigger.focus({ preventScroll: true });
      else (document.activeElement as HTMLElement).blur();
    }
    was = { open, over };
  };

  const syncRows = () => {
    const value = el.getAttribute("data-value");
    for (const row of el.querySelectorAll(".lg-sidebar-menu-button, .lg-sidebar-menu-sub-button")) syncRow(row, value);
  };
  const select = (next: string) => {
    if (next !== el.getAttribute("data-value")) {
      el.setAttribute("data-value", next);
      syncRows();
      emit(el, "lg:change", next);
    }
    // Over the content, it's in the way of what was just opened.
    if (el.hasAttribute("data-mobile")) ctl!.setOpenMobile(false);
  };
  const mo = new MutationObserver(syncRows);
  mo.observe(el, { attributes: true, attributeFilter: ["data-value"] });

  panels.set(el, {
    nav,
    bar,
    own: !!ctl && collapsible !== "none",
    claim: () => {
      triggers++;
      apply();
      return () => (triggers--, apply());
    },
    select,
  });

  // The arrows move between its rows, as in a macOS sidebar; left and right close and open a row that holds others
  // (see the menu button), and left from one of those goes back to it.
  const step = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    const at = (event.target as HTMLElement).closest<HTMLElement>(ROW);
    if (!at) return;
    const by = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    const edge = event.key === "Home" ? 0 : event.key === "End" ? -1 : null;
    const back = event.key === (getComputedStyle(at).direction === "rtl" ? "ArrowRight" : "ArrowLeft");
    let to: HTMLElement | null | undefined;
    if (by || edge !== null) {
      const rows = [...nav.querySelectorAll<HTMLElement>(ROW)].filter((row) => !row.closest("[data-lg-collapsed]"));
      to = edge === null ? rows[rows.indexOf(at) + by] : rows.at(edge);
    } else if (back) {
      to = at.closest(".lg-sidebar-menu-sub")?.closest(".lg-sidebar-menu-item")?.querySelector<HTMLElement>(ROW);
    }
    if (!to) return;
    event.preventDefault();
    to.focus();
  };
  const off = on(nav, "keydown", step);

  ctl?.subs.add(apply);
  apply();
  syncRows();

  return () => {
    dead = true;
    off();
    mo.disconnect();
    ctl?.subs.delete(apply);
    document.removeEventListener("keydown", escape);
    for (const t of [...tips]) if (el.contains(t.row)) t.hide();
    r.stop();
    refits.delete(nav);
    panels.delete(el);
    scrim?.remove();
    for (const a of ["data-state", "data-mobile", "data-trigger"]) el.removeAttribute(a);
    for (const [name, value] of [["data-collapsible", authored.collapsible], ["data-side", authored.side]] as const)
      value === null ? el.removeAttribute(name) : el.setAttribute(name, value);
    for (const [name, value] of moved) el.setAttribute(name, value);
    el.prepend(...nav.childNodes);
    nav.remove();
    bar.remove();
  };
};

/**
 * <button class="lg-sidebar-trigger"></button>: a glass button that shows and hides the sidebar. In the sidebar's header it's the
 * window's own: it rides the panel's corner as that slides away and stops at the content's. In the content's toolbar it stays where it is.
 */
export const sidebarTrigger: Enhance = (el) => {
  el.classList.add("lg-glass", "lg-button");
  if (el instanceof HTMLButtonElement && !el.hasAttribute("type")) el.type = "button";
  if (!el.querySelector(":scope > svg")) el.insertAdjacentHTML("afterbegin", ICON);
  if (!el.hasAttribute("aria-label") && !el.hasAttribute("aria-labelledby")) el.setAttribute("aria-label", "Toggle Sidebar");
  const wrapper = el.closest<HTMLElement>(".lg-sidebar-wrapper");
  const ctl = wrapper ? controllers.get(wrapper) : undefined;
  const within = el.closest(".lg-sidebar");
  const panel = within ? panels.get(within) : undefined;
  const offs: (() => void)[] = [];

  if (panel?.own) {
    const slot = document.createElement("span");
    slot.className = "lg-sidebar-trigger-slot";
    slot.setAttribute("aria-hidden", "true");
    el.replaceWith(slot);
    panel.bar.append(el);
    const release = panel.claim();
    offs.push(() => (release(), slot.isConnected && slot.replaceWith(el), slot.remove()));
  }
  offs.push(button(el));

  if (ctl) {
    const sync = () => {
      el.setAttribute("aria-controls", (within ? panel?.nav : wrapper!.querySelector(".lg-sidebar-panel"))?.id ?? "");
      if (!el.getAttribute("aria-controls")) el.removeAttribute("aria-controls");
      el.setAttribute("aria-expanded", String(ctl.mobile ? ctl.openMobile : ctl.open));
    };
    ctl.subs.add(sync);
    sync();
    offs.push(on(el, "click", (event) => !event.defaultPrevented && ctl.toggle()), () => ctl.subs.delete(sync));
  }
  return () => offs.reverse().forEach((f) => f());
};

// ---- groups and rows
/** What a group or a row shows and hides: its `data-open` is the state, and what's inside closes by its height. */
const disclosures = new WeakMap<Element, { isOpen(): boolean; toggle(to?: boolean): void }>();

const wrap = (inner: Element): HTMLElement => {
  const collapse = document.createElement("div");
  collapse.className = "lg-sidebar-collapse";
  inner.replaceWith(collapse);
  collapse.append(inner);
  return collapse;
};
const unwrap = (collapse: HTMLElement) => (collapse.firstElementChild ? collapse.replaceWith(...collapse.childNodes) : collapse.remove());

export const sidebarGroup: Enhance = (el) => {
  const id = uid();
  let label = el.querySelector<HTMLElement>(":scope > .lg-sidebar-group-label");
  const content = el.querySelector<HTMLElement>(":scope > .lg-sidebar-group-content");
  for (const action of el.querySelectorAll(":scope > .lg-sidebar-group-action")) if (action instanceof HTMLButtonElement && !action.hasAttribute("type")) action.type = "button";
  if (label) label.id ||= `${id}label`;
  if (content) content.id ||= `${id}content`;
  if (!el.hasAttribute("data-collapsible")) {
    el.setAttribute("data-open", "");
    return () => {};
  }
  // A collapsible group's heading is the button that shows and hides it.
  if (label && !(label instanceof HTMLButtonElement)) {
    const b = document.createElement("button");
    for (const a of label.attributes) b.setAttribute(a.name, a.value);
    b.append(...label.childNodes);
    label.replaceWith(b);
    label = b;
  }
  if (label) {
    (label as HTMLButtonElement).type = "button";
    label.setAttribute("data-lg-sidebar-row", "");
    if (content) label.setAttribute("aria-controls", content.id);
  }
  if (el.getAttribute("data-default-open") !== "false") el.setAttribute("data-open", "");
  const span = document.createElement("span");
  const arrow = chevron();
  if (label) {
    span.append(...label.childNodes);
    label.append(span, arrow);
  }
  const collapse = content ? wrap(content) : null;
  let last = el.hasAttribute("data-open");
  const apply = () => {
    const open = el.hasAttribute("data-open");
    label?.setAttribute("aria-expanded", String(open));
    collapse?.toggleAttribute("data-lg-collapsed", !(open || iconsOf(el)));
    if (open !== last) emit(el, "lg:open-change", (last = open));
  };
  apply();
  const mo = new MutationObserver(apply);
  mo.observe(el, { attributes: true, attributeFilter: ["data-open"] });
  disclosures.set(el, { isOpen: () => el.hasAttribute("data-open"), toggle: (to = !el.hasAttribute("data-open")) => (el.toggleAttribute("data-open", to), apply()) });
  const off = label ? on(label, "click", (event) => !event.defaultPrevented && disclosures.get(el)!.toggle()) : () => {};
  return () => {
    off();
    mo.disconnect();
    disclosures.delete(el);
    if (collapse) unwrap(collapse);
    if (label) {
      label.removeAttribute("aria-expanded");
      span.replaceWith(...span.childNodes);
      arrow.remove();
    }
  };
};

export const sidebarItem: Enhance = (el) => {
  for (const action of el.querySelectorAll(":scope > .lg-sidebar-menu-action")) if (action instanceof HTMLButtonElement && !action.hasAttribute("type")) action.type = "button";
  const row = el.querySelector<HTMLElement>(":scope > .lg-sidebar-menu-button");
  const sub = el.querySelector<HTMLElement>(":scope > .lg-sidebar-menu-sub");
  if (!el.hasAttribute("data-collapsible") || !row || !sub) return () => {};
  const id = uid();
  // Named by its row, and out of the tab order: the row's arrow keys do the same.
  row.id ||= `${id}label`;
  sub.id ||= `${id}content`;
  if (el.getAttribute("data-default-open") !== "false") el.setAttribute("data-open", "");
  const collapse = wrap(sub);
  const disclosure = document.createElement("button");
  disclosure.type = "button";
  disclosure.className = "lg-sidebar-menu-disclosure";
  disclosure.tabIndex = -1;
  disclosure.setAttribute("aria-labelledby", row.id);
  disclosure.setAttribute("aria-controls", sub.id);
  disclosure.append(chevron());
  el.append(disclosure);
  let last = el.hasAttribute("data-open");
  const apply = () => {
    const open = el.hasAttribute("data-open");
    row.setAttribute("aria-expanded", String(open));
    disclosure.setAttribute("aria-expanded", String(open));
    collapse.toggleAttribute("data-lg-collapsed", !(open || iconsOf(el)));
    if (open !== last) emit(el, "lg:open-change", (last = open));
  };
  apply();
  const mo = new MutationObserver(apply);
  mo.observe(el, { attributes: true, attributeFilter: ["data-open"] });
  const toggle = (to = !el.hasAttribute("data-open")) => (el.toggleAttribute("data-open", to), apply());
  disclosures.set(el, { isOpen: () => el.hasAttribute("data-open"), toggle });
  const off = on(disclosure, "click", () => toggle());
  return () => {
    off();
    mo.disconnect();
    disclosures.delete(el);
    unwrap(collapse);
    disclosure.remove();
    row.removeAttribute("aria-expanded");
  };
};

// A row's own work, the menu button's and the sub button's: it's the open one when its `data-value` is the sidebar's, and a press on it opens it.
const row = (el: HTMLElement, main: boolean): (() => void) => {
  el.setAttribute("data-lg-sidebar-row", "");
  if (el instanceof HTMLButtonElement && !el.hasAttribute("type")) el.type = "button";
  const within = el.closest(".lg-sidebar");
  const panel = within ? panels.get(within) : undefined;
  syncRow(el, within?.getAttribute("data-value") ?? null);
  const item = () => (main ? disclosures.get(el.closest(".lg-sidebar-menu-item")!) : undefined);
  const offs: (() => void)[] = [];
  // A `data-active` written by hand (no `data-value`) marks the open row; `aria-current` follows it.
  const mo = new MutationObserver(() => !el.hasAttribute("data-value") && syncRow(el, null));
  mo.observe(el, { attributes: true, attributeFilter: ["data-active"] });

  offs.push(
    on(el, "click", (event) => {
      if (event.defaultPrevented) return;
      const value = el.getAttribute("data-value");
      // A row that holds others and goes nowhere itself shows and hides them on a press, as its chevron does.
      if (value === null && el.tagName !== "A" && !iconsOf(el)) item()?.toggle();
      if (value !== null) panel?.select(value);
    }),
  );
  if (main) {
    offs.push(
      on(el, "keydown", (event) => {
        const it = item();
        if (event.defaultPrevented || !it || iconsOf(el)) return;
        const rtl = getComputedStyle(el).direction === "rtl";
        const opens = event.key === (rtl ? "ArrowLeft" : "ArrowRight");
        const closes = event.key === (rtl ? "ArrowRight" : "ArrowLeft");
        if ((opens && !it.isOpen()) || (closes && it.isOpen())) {
          event.preventDefault();
          it.toggle(opens);
        }
      }),
    );

    // The label of a row that's down to its icon, shown beside it while the pointer or the keyboard is on it.
    // ponytail: the tooltip is `data-tooltip` text, not markup, add when a page needs more.
    let tip: { node: HTMLElement; stop: () => void } | null = null;
    const entry = { row: el, hide: () => {} };
    const hide = (entry.hide = () => {
      if (!tip) return;
      tip.stop();
      tip.node.remove();
      tip = null;
      tips.delete(entry);
    });
    const show = () => {
      const text = el.getAttribute("data-tooltip");
      if (tip || !text || !iconsOf(el)) return;
      const node = document.createElement("div");
      node.setAttribute("role", "tooltip");
      node.className = "lg-glass lg-sidebar-tooltip";
      node.textContent = text;
      const box = el.getBoundingClientRect();
      const rtl = getComputedStyle(el).direction === "rtl";
      const end = el.closest(".lg-sidebar")?.getAttribute("data-side") === "end";
      node.style.top = `${box.top + box.height / 2}px`;
      if (rtl !== end) node.style.right = `${window.innerWidth - box.left + 10}px`;
      else node.style.left = `${box.right + 10}px`;
      document.body.append(node);
      tip = { node, stop: refract(node).stop };
      tips.add(entry);
    };
    offs.push(on(el, "pointerenter", show), on(el, "pointerleave", hide), on(el, "focus", show), on(el, "blur", hide), hide);
  }
  return () => (mo.disconnect(), offs.forEach((f) => f()));
};

export const sidebarMenuButton: Enhance = (el) => row(el, true);
export const sidebarSubButton: Enhance = (el) => row(el, false);
