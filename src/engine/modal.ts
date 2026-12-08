// Ported from glisse internal/modal.ts (`lock`, `AHEAD`, `hide` verbatim; `useAhead` is `ahead`). `overlay` is what the
// Dialog, Modal and Sheet components share in React (own `open` state, `shown`, `useAhead`, `latest`), made into one driver.
import { quiet, unseen } from "./lens";
import { rehearsing, type Rehearsal } from "./refraction";

// The page behind doesn't scroll while a sheet or dialog is open, however
// many are.
let locks = 0;
let unlock = (): void => {};
/** Stops the page scrolling until the function it returns is called. */
export function lock(): () => void {
  if (!locks++) {
    const root = document.documentElement;
    const body = document.body;
    const { overflow, paddingRight } = root.style;
    const gutter = window.innerWidth - root.clientWidth;
    const [left, top] = [window.scrollX, window.scrollY];
    root.style.overflow = "hidden";
    if (gutter > 0) root.style.paddingRight = `${parseFloat(getComputedStyle(root).paddingRight) + gutter}px`;
    // On a page whose body scrolls, a browser hands that scrolling up to the
    // window, and takes it back once the root has an overflow of its own:
    // the page would jump to its top. The body is put where the window was,
    // and the window back there after.
    const jumped = window.scrollX !== left || window.scrollY !== top;
    if (jumped) {
      body.scrollLeft = left;
      body.scrollTop = top;
    }
    unlock = () => {
      root.style.overflow = overflow;
      root.style.paddingRight = paddingRight;
      if (jumped) window.scrollTo({ left, top, behavior: "instant" });
    };
  }
  return () => {
    if (!--locks) unlock();
  };
}

/** How many frames a first opening takes when it's drawn ahead. */
export const AHEAD = 20;

/** Shows a closed dialog where it can't be seen or reached, until the function it returns is called. */
export function hide(root: HTMLDialogElement): () => void {
  root.dataset.ahead = "";
  root.inert = true;
  root.setAttribute("aria-hidden", "true");
  return () => {
    delete root.dataset.ahead;
    root.inert = false;
    root.removeAttribute("aria-hidden");
  };
}

/**
 * A sheet's or dialog's first opening is drawn ahead, as a first lift is (see
 * segments.ts): while the page is idle its glass comes into view once, empty
 * and where it can't be seen or reached, so a browser has what it takes to
 * draw it before it's asked for. `busy` is whether the real one is in the page,
 * `mount` puts the empty one there and returns what takes it away again. What
 * it returns: `drawn`, for the empty one to call once it's drawn; `opened`, for
 * the real one's coming in to call, which takes the copy's place; `stop`.
 */
export function ahead(
  dialog: HTMLDialogElement,
  name: string,
  busy: () => boolean,
  mount: () => () => void,
): { drawn(): void; opened(): void; stop: Rehearsal } {
  let done: ((drew?: boolean) => void) | null = null;
  let unmount: (() => void) | null = null;
  const take = () => {
    unmount?.();
    unmount = null;
  };
  const stop = rehearsing(
    (finish) => {
      const parent = dialog.parentElement;
      if (quiet() || busy() || !parent || unseen(parent)) return finish();
      done = finish;
      unmount = mount();
    },
    () => {
      done = null;
      take();
    },
    () => `${name}|${dialog.className}|${dialog.closest<HTMLElement>("[data-theme]")?.dataset.theme ?? ""}`,
    dialog.parentElement,
  );
  return {
    drawn() {
      take();
      done?.(true);
      done = null;
    },
    // Opened while it's being drawn ahead, the real one takes its place.
    opened() {
      if (!done) return;
      done();
      done = null;
      take();
    },
    stop,
  };
}

/** What a card or panel is once it's in the page. */
export interface Surface {
  /** The dialog's being open or closed has changed: come in, or go out. */
  set(open: boolean): void;
  /** Takes it out of the page. */
  stop(): void;
}

/** What a card or panel asks of the dialog it's in (the React `Latest`). */
export interface Latest {
  readonly open: boolean;
  readonly dismissible: boolean;
  /** Asks to open or close: says so, and does it. */
  ask(open: boolean): void;
  /** It has gone out of sight: its card or panel can leave the page. */
  left(): void;
  /** The empty copy drawn ahead is drawn. */
  drawn(): void;
}

const KEPT = "SCRIPT, STYLE, TEMPLATE";

/**
 * The part of Dialog, Modal and Sheet that is the same: what the dialog holds waits in a fragment while it's closed
 * (as in React it isn't rendered), and `make` puts it in a card or panel, once drawn ahead empty and when it opens;
 * `showModal()` and `close()` are replaced by ones that animate; Escape, a press outside, `[data-close]` and the
 * card's own buttons ask to close. `lg:open-change` (`detail`: a boolean) fires from the dialog as it opens or closes.
 * `kids` is where what it holds is while there's no surface: `make` takes it and must give it back.
 */
export function overlay(
  el: HTMLDialogElement,
  name: string,
  make: (latest: Latest, o: { ahead: boolean; kids: DocumentFragment }) => Surface,
): () => void {
  const wasOpen = el.open;
  // Opened by its attribute it isn't modal: made so below, once everything is in place.
  if (wasOpen) el.removeAttribute("open");
  const kids = document.createDocumentFragment();
  for (const node of [...el.childNodes]) if (!(node instanceof Element && node.matches(KEPT))) kids.append(node);

  let open = false;
  let surface: Surface | null = null;
  let rehearsal: ReturnType<typeof ahead>;
  const latest: Latest = {
    get open() {
      return open;
    },
    get dismissible() {
      return el.dataset.dismissible !== "false";
    },
    ask(next) {
      if (open === next) return;
      open = next;
      el.dispatchEvent(new CustomEvent("lg:open-change", { bubbles: true, detail: next }));
      if (surface) surface.set(next);
      else if (next) {
        rehearsal.opened();
        surface = make(latest, { ahead: false, kids });
      }
    },
    left() {
      surface?.stop();
      surface = null;
    },
    drawn: () => rehearsal.drawn(),
  };
  rehearsal = ahead(
    el,
    name,
    () => surface !== null,
    () => {
      const copy = make(latest, { ahead: true, kids });
      return () => copy.stop();
    },
  );

  el.showModal = () => latest.ask(true);
  el.close = (returnValue?: string) => {
    if (!open) return;
    if (returnValue !== undefined) el.returnValue = returnValue;
    latest.ask(false);
  };
  const click = (e: Event) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-close]");
    if (b && el.contains(b)) el.close((b as HTMLButtonElement).value || undefined);
  };
  el.addEventListener("click", click);
  if (wasOpen) {
    open = true;
    surface = make(latest, { ahead: false, kids });
  }

  return () => {
    rehearsal.stop();
    el.removeEventListener("click", click);
    surface?.stop();
    surface = null;
    delete (el as Partial<HTMLDialogElement>).showModal;
    delete (el as Partial<HTMLDialogElement>).close;
    el.append(kids);
  };
}
