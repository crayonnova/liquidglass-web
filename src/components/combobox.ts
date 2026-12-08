// Ported from glisse src/combobox.tsx. State that React held (phase, typed, active) is variables, and what a render
// did is `refresh()`; the value lives in `data-value`; the items are a child <template> of <option>s, read as they're needed;
// the portal is a plain append, to the page or the dialog the field is in.
import { createSpring, type Spring } from "../engine/spring";
import { surface } from "./menu-rows";
import type { Enhance } from "./simple";

// ponytail: no first-open pre-draw (glisse's "ahead" phase, drawn once while the page is idle); the very first open may hitch, add when it does.
// ponytail: no `filter` option (the default one: the label holds what's typed, in either case), add when someone needs a custom match.
// ponytail: no `inputValue`/`onInputValueChange` (async items): the field's own `input` event still bubbles, and the <template> is read live
// as the list opens or is typed in, but the field's text isn't re-read when only the template changes. Add when fetching items is wanted.
type Phase = "closed" | "open" | "leaving";
interface Item {
  value: string;
  label: string;
  disabled: boolean;
}
interface Motion extends Spring {
  open(): void;
  close(): void;
}

const GAP = 6;
/** The size the list starts out of the field at, of its own. */
const START = 0.5;
/** How far open the list is by the time its glass has faded in whole. */
const FADE = 0.5;
/** The spring the list opens and closes on, its stiffness and damping: quick, and straight to rest. */
const SPRING = [1296, 72] as const;
/** How fast the list is thrown out of the field, in openings a second: moving from its first frame. */
const THROW = 8;
/** How far back towards the field the list goes as it closes, of an opening: it's faded out by there. */
const GIVE = 0.2;
const holds = (item: Item, text: string) => item.label.toLowerCase().includes(text.trim().toLowerCase());
const TOGGLE =
  '<button type="button" class="lg-combobox-toggle" tabindex="-1" aria-label="Show options" aria-expanded="false"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6.5 8 10l3.5-3.5"/></svg></button>';
const CHECK =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7"/></svg>';
let counter = 0;

/**
 * <div class="lg-combobox" [data-value="lisbon"] [data-size="sm|md|lg"] [data-empty="No results"]>
 *   <input aria-label="City" placeholder="Choose a city" [name="city"] [disabled]>
 *   <template><option value="lisbon">Lisbon</option><option value="oslo" disabled>Oslo</option>…</template>
 * </div>
 * The field (a glass Input), the toggle button and, for a `name`, the hidden input a form submits are made for you.
 * `data-value` is the chosen option's value (none: nothing chosen); set it from script and the field reads as the choice.
 * Fires `lg:change` (detail: the value, or null) when the choice changes and `lg:open-change` (detail: boolean) as the list opens and closes.
 * The list is a card appended to `<body>` (or to the dialog the field is in, which would hold the page otherwise) as a
 * `popover="manual"`, and removed when it closes and when the combobox is destroyed.
 */
export const combobox: Enhance = (el) => {
  const input = el.querySelector<HTMLInputElement>("input:not([type=hidden])");
  if (!input) return () => {};
  const id = `lg-combobox-${++counter}`;
  const template = el.querySelector<HTMLTemplateElement>(":scope > template");

  // ---- what's made around the authored input
  let field = el.querySelector<HTMLElement>(":scope > .lg-combobox-field");
  if (!field) {
    field = document.createElement("div");
    field.className = "lg-glass lg-input lg-combobox-field";
    input.before(field);
    field.append(input);
  }
  let toggle = el.querySelector<HTMLButtonElement>(":scope > .lg-combobox-toggle");
  if (!toggle) {
    field.insertAdjacentHTML("afterend", TOGGLE);
    toggle = el.querySelector<HTMLButtonElement>(":scope > .lg-combobox-toggle")!;
  }
  const name = input.getAttribute("name");
  let hidden = el.querySelector<HTMLInputElement>(':scope > input[type="hidden"]');
  if (name != null) {
    hidden = document.createElement("input");
    hidden.type = "hidden";
    hidden.name = name;
    toggle.after(hidden);
    input.removeAttribute("name");
  }
  const form = input.form;
  const attrs = { role: "combobox", "aria-haspopup": "listbox", "aria-autocomplete": "list", autocomplete: "off", autocorrect: "off", spellcheck: "false" };
  for (const [k, v] of Object.entries(attrs)) input.setAttribute(k, v);
  input.setAttribute("aria-expanded", "false");

  const itemsNow = (): Item[] =>
    [...(template?.content.querySelectorAll("option") ?? [])].map((o) => ({
      value: o.getAttribute("value") ?? o.textContent!.trim(),
      label: o.getAttribute("label") ?? o.textContent!.trim(),
      disabled: o.hasAttribute("disabled"),
    }));
  const attr = () => el.getAttribute("data-value");
  const labelOf = (v: string | null) => (v == null ? null : (itemsNow().find((item) => item.value === v)?.label ?? null));

  // ---- state
  let value: string | null = attr();
  const defaultValue = value;
  let phase: Phase = "closed";
  // The list is whole until something's typed: opened on a choice, it shows what else there is.
  let typed = false;
  let active: string | null = null;
  let read = { value, label: labelOf(value) };
  input.value = read.label ?? "";
  let card: HTMLElement | null = null;
  let spring: Motion | null = null;
  let unmount: (() => void) | null = null;
  let relist: (() => void) | null = null;
  let lit = false;
  let litId: string | undefined;
  const rowOf = new Map<HTMLElement, Item>();

  const chosen = () => itemsNow().find((item) => item.value === value);
  const text = () => input.value;
  const setText = (next: string) => {
    if (input.value !== next) input.value = next;
  };
  const listed = () => {
    const items = itemsNow();
    return typed && text().trim() ? items.filter((item) => holds(item, text())) : items;
  };
  const reachable = () => listed().filter((item) => !item.disabled);
  const activeItem = () => (phase === "open" ? reachable().find((item) => item.value === active) : undefined);
  const optionId = (item: Item) => `${id}-option-${itemsNow().findIndex((x) => x.value === item.value)}`;

  const setValue = (next: string | null) => {
    if (next === value) return;
    value = next;
    if (next === null) el.removeAttribute("data-value");
    else el.setAttribute("data-value", next);
    if (hidden) hidden.value = next ?? "";
    el.dispatchEvent(new CustomEvent("lg:change", { bubbles: true, detail: next }));
  };
  if (hidden) hidden.value = value ?? "";

  const sync = () => {
    const open = phase === "open";
    input.setAttribute("aria-expanded", String(open));
    toggle!.setAttribute("aria-expanded", String(open));
    if (open && card) input.setAttribute("aria-controls", `${id}-list`);
    else input.removeAttribute("aria-controls");
    el.toggleAttribute("data-disabled", input.disabled);
    toggle!.disabled = input.disabled;
    hidden && (hidden.disabled = input.disabled);
    if (el.hasAttribute("data-size")) field!.setAttribute("data-size", el.getAttribute("data-size")!);
    else field!.removeAttribute("data-size");
  };

  const setPhase = (next: Phase) => {
    if (next === phase) return;
    const was = phase;
    phase = next;
    if (next === "closed") {
      unmount?.();
      unmount = null;
    } else if (was === "closed") {
      unmount = mount();
    } else if (card) {
      card.dataset.phase = next;
      if (next === "open") spring?.open();
      else spring?.close();
    }
    sync();
    if ((was === "open") !== (next === "open")) el.dispatchEvent(new CustomEvent("lg:open-change", { bubbles: true, detail: next === "open" }));
    refresh();
  };

  // What a render did: the list's options, the lit one, and where the card sits.
  const refresh = () => {
    if (!card) return;
    const list = card.querySelector<HTMLElement>(".lg-combobox-list")!;
    const plate = list.querySelector<HTMLElement>(".lg-menu-plate")!;
    const shown = listed();
    const now = activeItem();
    for (const child of [...list.children]) if (child !== plate) child.remove();
    rowOf.clear();
    for (const item of shown) {
      const row = document.createElement("div");
      row.id = optionId(item);
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", String(item.value === value));
      if (item.disabled) row.setAttribute("aria-disabled", "true");
      row.className = "lg-combobox-option";
      if (now === item) row.setAttribute("data-active", "");
      const label = document.createElement("span");
      label.textContent = item.label;
      row.append(label);
      if (item.value === value) row.insertAdjacentHTML("beforeend", CHECK);
      rowOf.set(row, item);
      list.append(row);
    }
    if (!shown.length) {
      const empty = document.createElement("div");
      empty.className = "lg-combobox-empty";
      empty.textContent = el.getAttribute("data-empty") ?? "No results";
      list.append(empty);
    }
    light();
    relist?.();
  };

  // The lit option is a plate that slides from one to the next, as in a menu: the first lights up in place.
  const light = () => {
    if (!card) return;
    const plate = card.querySelector<HTMLElement>(".lg-menu-plate")!;
    const item = activeItem();
    const next = item ? optionId(item) : undefined;
    const row = next ? document.getElementById(next) : null;
    if (next) input.setAttribute("aria-activedescendant", next);
    else input.removeAttribute("aria-activedescendant");
    for (const option of card.querySelectorAll<HTMLElement>(".lg-combobox-option")) option.toggleAttribute("data-active", option === row);
    if (!row) {
      plate.style.opacity = "0";
      lit = false;
    } else {
      const first = !lit;
      lit = true;
      plate.style.height = `${row.offsetHeight}px`;
      if (first) plate.style.transition = "none";
      plate.style.transform = `translateY(${row.offsetTop}px)`;
      plate.style.opacity = "1";
      if (first) {
        void plate.offsetWidth;
        plate.style.transition = "";
      }
    }
    if (next !== litId) row?.scrollIntoView?.({ block: "nearest" });
    litId = next;
  };

  const show = (at: string | null = chosen() && !chosen()!.disabled ? chosen()!.value : null) => {
    typed = false;
    active = at;
    setPhase("open");
    refresh();
  };

  // Left without a choice made, the field goes back to the one it had: emptied, it has none.
  const leave = () => {
    if (phase === "open") setPhase("leaving");
    typed = false;
    const label = labelOf(value);
    if (text().trim() === "") {
      if (value !== null) {
        read = { value: null, label: null };
        setValue(null);
      }
      setText("");
    } else if (text() !== (label ?? "")) {
      setText(label ?? "");
    }
    refresh();
  };

  const choose = (item: Item) => {
    read = { value: item.value, label: item.label };
    setValue(item.value);
    setText(item.label);
    typed = false;
    setPhase("leaving");
    refresh();
  };

  const key = (event: KeyboardEvent) => {
    // A key pressed while text is being composed is the input method's: Enter there takes what's composed.
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    const open = phase === "open";
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const down = event.key === "ArrowDown";
      if (!open) {
        const all = itemsNow().filter((item) => !item.disabled);
        const now = chosen();
        return show(now && !now.disabled ? now.value : ((down ? all[0] : all[all.length - 1])?.value ?? null));
      }
      const here = reachable();
      if (!here.length) return;
      const index = here.findIndex((item) => item.value === active);
      const next = index < 0 ? (down ? 0 : here.length - 1) : (index + (down ? 1 : -1) + here.length) % here.length;
      active = here[next]!.value;
      light();
    } else if (event.key === "Enter") {
      const now = activeItem();
      if (!now) return;
      event.preventDefault();
      choose(now);
    } else if (event.key === "Escape") {
      if (!open) return;
      // The list's to close, not what the field is in.
      event.preventDefault();
      event.stopPropagation();
      leave();
    }
  };

  const typing = () => {
    typed = true;
    const next = text();
    const matches = next.trim() ? itemsNow().filter((item) => holds(item, next)) : itemsNow();
    active = next.trim() ? (matches.find((item) => !item.disabled)?.value ?? null) : null;
    setPhase("open");
    refresh();
  };

  // ---- the card
  const mount = (): (() => void) => {
    const own = document.createElement("div");
    own.className = "lg-combobox-card";
    own.dataset.phase = phase;
    own.setAttribute("data-lg-extent", "");
    const field0 = el.getBoundingClientRect();
    // Where the card is first laid out: under the field, as it's placed once it's there (below), for its glass to find what's behind it from the start.
    own.style.left = `${field0.left}px`;
    own.style.top = `${field0.bottom + GAP}px`;
    own.style.width = `${field0.width}px`;
    const theme = el.closest("[data-theme]")?.getAttribute("data-theme");
    if (theme) own.setAttribute("data-theme", theme);
    // Out of whatever the field is in, which is all its own glass would see behind it,
    // though within a dialog that holds the page: outside it, it couldn't be pressed.
    (el.closest("dialog") ?? document.body).append(own);
    card = own;
    const glass = surface(own);
    const surf = glass.el;
    const list = document.createElement("div");
    list.id = `${id}-list`;
    list.setAttribute("role", "listbox");
    const labelled = input.getAttribute("aria-label");
    const by = input.getAttribute("aria-labelledby");
    if (labelled) list.setAttribute("aria-label", labelled);
    if (by) list.setAttribute("aria-labelledby", by);
    list.className = "lg-combobox-list";
    const plate = document.createElement("span");
    plate.className = "lg-menu-plate";
    plate.setAttribute("aria-hidden", "true");
    list.append(plate);
    own.append(list);
    own.addEventListener("mousedown", (event) => event.preventDefault());
    own.addEventListener("pointermove", (event) => {
      const row = (event.target as Element).closest<HTMLElement>(".lg-combobox-option");
      const item = row && rowOf.get(row);
      if (item && !item.disabled && active !== item.value) {
        active = item.value;
        light();
      }
    });
    own.addEventListener("click", (event) => {
      const row = (event.target as Element).closest<HTMLElement>(".lg-combobox-option");
      const item = row && rowOf.get(row);
      if (item && !item.disabled) choose(item);
    });

    // Over everything, a dialog's card as well, which would cut it off.
    if (typeof own.showPopover === "function") {
      own.setAttribute("popover", "manual");
      try {
        own.showPopover();
      } catch {
        // Left where it is: without this, it would be hidden as a popover that isn't shown.
        own.removeAttribute("popover");
      }
    }
    let over: boolean | null = null;
    // On a phone less than the window can be seen: the keyboard covers its foot, and zoomed in or panned it's a
    // part of it. The list opens in what's left, or it's cut off by what covers the rest.
    const view = window.visualViewport;
    const place = () => {
      const box = el.getBoundingClientRect();
      // Where a fixed thing is put and where a thing is found aren't always measured from the same place. On iOS
      // with the keyboard up, what's fixed is put from the top of the whole window, and what's on the page is found
      // from the top of the part of it that's seen. The card is fixed, so it says how far apart the two are.
      const set = getComputedStyle(own);
      const found = own.getBoundingClientRect();
      const [dx, dy] = [found.left - parseFloat(set.left), found.top - parseFloat(set.top)].map((by) => (Number.isFinite(by) ? by : 0)) as [number, number];
      const [top, bottom] = view ? [view.offsetTop + dy, view.offsetTop + dy + view.height] : [0, innerHeight];
      const below = bottom - box.bottom - GAP - 8;
      const above = box.top - top - GAP - 8;
      // On the side it opened on, whatever it comes to hold.
      over ??= own.offsetHeight > below && above > below;
      own.dataset.side = over ? "top" : "bottom";
      own.style.left = `${box.left - dx}px`;
      own.style.width = `${box.width}px`;
      own.style.top = over ? "auto" : `${box.bottom + GAP - dy}px`;
      // From the foot of what it's laid out in, which is the window whatever is seen of it (and is without a scrollbar's depth).
      own.style.bottom = over ? `${(document.documentElement.clientHeight || innerHeight) - box.top + GAP + dy}px` : "auto";
      own.style.setProperty("--lg-combobox-room", `${Math.max(80, over ? above : below)}px`);
    };
    // As much of the window comes or goes at once when a keyboard does: the list takes its side again.
    const fit = () => {
      over = null;
      place();
    };
    let count = -1;
    relist = () => {
      const now = list.querySelectorAll(".lg-combobox-option").length;
      if (now !== count) place();
      count = now;
    };
    place();
    addEventListener("scroll", place, true);
    addEventListener("resize", place);
    view?.addEventListener("resize", fit);
    view?.addEventListener("scroll", place);

    const clamp = (at: number) => Math.min(1, Math.max(0, at));
    // The list comes out of the field as one thing, as a Mac's results do under its search field: the glass and what
    // it lists at one scale, about the field's side of it, thrown out and easing to rest, fading in over the first of it.
    // Closing, it fades where it is, drawn a little back. The glass and what's on it fade apart: faded as one, the
    // glass would have only the card to bend.
    let at = 0;
    // Where it's faded out by, once it's been closed.
    let gone: number | null = null;
    const shape = createSpring(0, ...SPRING, (now) => {
      at = now;
      const t = clamp(now);
      const settled = now === 1;
      const fade = gone === null ? 1 : clamp((now - gone) / GIVE);
      const scale = settled ? "" : `scale(${START + (1 - START) * t})`;
      surf.style.transform = scale;
      list.style.transform = scale;
      surf.style.opacity = String(clamp(t / FADE) * fade);
      list.style.opacity = String(clamp((t - 0.2) / 0.6) * fade * fade);
      list.style.filter = t === 1 ? "" : `blur(${4 * (1 - t)}px)`;
      if (own.dataset.phase === "leaving" && fade < 0.03) setPhase("closed");
    });
    const motion: Motion = {
      ...shape,
      // Opened again as it closes, it fades back in the way it was fading out.
      open: () => ((gone = null), shape.set(1, false, at < 0.05 ? THROW : undefined)),
      close() {
        gone = at - GIVE;
        shape.set(gone);
      },
    };
    spring = motion;
    motion.paint();
    motion.open();
    return () => {
      motion.stop();
      if (spring === motion) spring = null;
      relist = null;
      lit = false;
      litId = undefined;
      input.removeAttribute("aria-activedescendant");
      removeEventListener("scroll", place, true);
      removeEventListener("resize", place);
      view?.removeEventListener("resize", fit);
      view?.removeEventListener("scroll", place);
      glass.stop();
      if (own.hasAttribute("popover")) {
        try {
          own.hidePopover();
        } catch {
          // not shown
        }
      }
      own.remove();
      if (card === own) card = null;
    };
  };

  // ---- wiring
  const on = <T extends EventTarget>(target: T, type: string, fn: (e: any) => void, capture = false) => {
    target.addEventListener(type, fn, capture);
    return () => target.removeEventListener(type, fn, capture);
  };
  // A form's reset puts the field back to what it started as, and says so.
  let timer = 0;
  const reset = () => {
    // Once the form has reset it.
    timer = window.setTimeout(() => {
      const label = labelOf(defaultValue);
      read = { value: defaultValue, label };
      setValue(defaultValue);
      setText(label ?? "");
      typed = false;
      if (phase === "open") setPhase("leaving");
      refresh();
    });
  };
  const offs = [
    on(input, "input", typing),
    on(input, "keydown", key),
    on(input, "click", (event: Event) => {
      if (phase !== "open" && !event.defaultPrevented) show();
    }),
    on(input, "blur", leave),
    on(toggle, "mousedown", (event: Event) => event.preventDefault()),
    on(toggle, "click", () => {
      input.focus();
      if (phase === "open") leave();
      else show();
    }),
    ...(form ? [on(form, "reset", reset)] : []),
  ];
  // Chosen from outside, the field reads as the choice, as it does once the choice's item arrives.
  const watch = new MutationObserver(() => {
    sync();
    const next = attr();
    if (next !== value) {
      value = next;
      if (hidden) hidden.value = next ?? "";
    }
    const label = labelOf(value);
    if (read.value === value && read.label === label) return;
    read = { value, label };
    if (phase !== "open" && text() !== (label ?? "")) setText(label ?? "");
    refresh();
  });
  watch.observe(el, { attributes: true, attributeFilter: ["data-value", "data-size"] });
  const disabled = new MutationObserver(sync);
  disabled.observe(input, { attributes: true, attributeFilter: ["disabled"] });
  sync();

  return () => {
    clearTimeout(timer);
    offs.forEach((off) => off());
    watch.disconnect();
    disabled.disconnect();
    unmount?.();
    unmount = null;
    phase = "closed";
  };
};
