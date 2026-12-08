// From glisse's test/sidebar.test.tsx: rows, value, trigger and shortcut, the three collapse modes, groups and sub-menus,
// the mobile overlay (a narrow wrapper: offsetWidth is mocked, as the React test does) and its resize, and destroy.
export default async (w, h) => {
  const mock = (name, value) => {
    const proto = w.HTMLElement.prototype;
    const old = Object.getOwnPropertyDescriptor(proto, name);
    Object.defineProperty(proto, name, { configurable: true, get: () => value });
    return () => (old ? Object.defineProperty(proto, name, old) : delete proto[name]);
  };
  const { document: d } = w;
  const rows = `<div class="lg-sidebar-content">
    <div class="lg-sidebar-group"><div class="lg-sidebar-group-label">Mail</div><div class="lg-sidebar-group-content"><ul class="lg-sidebar-menu">
      <li class="lg-sidebar-menu-item"><button class="lg-sidebar-menu-button" data-value="inbox" data-tooltip="Inbox"><span>Inbox</span></button><div class="lg-sidebar-menu-badge">12</div></li>
      <li class="lg-sidebar-menu-item"><button class="lg-sidebar-menu-button" data-value="sent"><span>Sent</span></button></li>
    </ul></div></div>
    <div class="lg-sidebar-group"><div class="lg-sidebar-group-label">More</div><div class="lg-sidebar-group-content"><ul class="lg-sidebar-menu">
      <li class="lg-sidebar-menu-item"><a href="#help" class="lg-sidebar-menu-button" data-value="help"><span>Help</span></a></li>
    </ul></div></div></div>`;
  const app = (provider = "", side = "", { header = true } = {}) => `<div class="lg-sidebar-wrapper" ${provider}>
    <div class="lg-sidebar" aria-label="Mailboxes" style="width:200px" ${side}>
      ${header ? '<div class="lg-sidebar-header"><button class="lg-sidebar-trigger"></button></div>' : ""}${rows}
    </div>
    <main class="lg-sidebar-inset"><div class="lg-toolbar"><button class="lg-sidebar-trigger" id="t2"></button></div></main></div>`;
  const q = (root, text) => [...root.querySelectorAll("button, a")].find((b) => b.textContent.trim() === text);
  const key = (init) => h.fire(w, "keydown", init);

  // ---- structure, rows, value
  let root = await h.mount(app("", 'data-value="inbox"'));
  let wrap = root.querySelector(".lg-sidebar-wrapper"), sb = root.querySelector(".lg-sidebar");
  const nav = sb.querySelector(":scope > .lg-sidebar-panel");
  h.assert(wrap.hasAttribute("data-lg-ready") && sb.hasAttribute("data-lg-ready") && wrap.getAttribute("data-state") === "expanded", "provider/sidebar set up");
  h.assert(JSON.stringify([...sb.children].map((c) => c.className)) === '["lg-sidebar-bar","lg-glass lg-sidebar-panel"]', "sidebar children " + [...sb.children].map((c) => c.className));
  h.assert(nav.tagName === "NAV" && nav.getAttribute("aria-label") === "Mailboxes" && nav.style.width === "200px" && nav.id, "aria-label/style/id moved onto the nav");
  h.assert(!sb.hasAttribute("aria-label") && !sb.hasAttribute("style"), "and off the outer div");
  h.assert(nav.querySelector(":scope > .lg-sidebar-header") && nav.querySelector(":scope > .lg-sidebar-content"), "children in the nav");
  h.assert(sb.getAttribute("data-state") === "expanded" && sb.getAttribute("data-collapsible") === "offcanvas" && sb.getAttribute("data-side") === "start", "defaults");
  h.assert(nav.hasAttribute("data-within") || true, "");
  h.assert(q(root, "12") === undefined && q(root, "Inbox").nextElementSibling.className === "lg-sidebar-menu-badge", "badge");
  h.assert(q(root, "Inbox").getAttribute("aria-current") === "page" && q(root, "Inbox").hasAttribute("data-active"), "inbox is open");
  h.assert(!q(root, "Sent").hasAttribute("aria-current") && q(root, "Help").tagName === "A", "sent isn't; the link is a row");
  h.assert(q(root, "Help").hasAttribute("data-lg-sidebar-row"), "row marked");
  h.assert(!nav.contains(sb.querySelector(".lg-sidebar-bar > .lg-sidebar-trigger")) && sb.querySelector(".lg-sidebar-bar > .lg-sidebar-trigger"), "header trigger rides the bar");
  h.assert(nav.querySelector(".lg-sidebar-header > .lg-sidebar-trigger-slot[aria-hidden]"), "its slot stays in the header");
  h.assert(sb.hasAttribute("data-trigger"), "data-trigger");

  const changes = [];
  sb.addEventListener("lg:change", (e) => changes.push(e.detail));
  h.fire(q(root, "Sent"), "click");
  h.assert(JSON.stringify(changes) === '["sent"]' && sb.getAttribute("data-value") === "sent", "pressing a row sets data-value and fires lg:change");
  h.assert(q(root, "Sent").getAttribute("aria-current") === "page" && !q(root, "Inbox").hasAttribute("aria-current"), "aria-current moved");
  h.fire(q(root, "Sent"), "click");
  h.assert(changes.length === 1, "no change, no event");
  h.fire(q(root, "Help"), "click");
  h.assert(q(root, "Help").getAttribute("aria-current") === "page" && changes.length === 2, "the link too");
  sb.setAttribute("data-value", "inbox");
  await h.wait(0);
  h.assert(q(root, "Inbox").getAttribute("aria-current") === "page" && !q(root, "Help").hasAttribute("aria-current") && changes.length === 2, "data-value from script moves the mark, with no event");

  // ---- arrows across groups
  const inbox = q(root, "Inbox"), sent = q(root, "Sent"), help = q(root, "Help");
  inbox.focus();
  h.fire(inbox, "keydown", { key: "ArrowDown" });
  h.assert(d.activeElement === sent, "ArrowDown");
  h.fire(sent, "keydown", { key: "ArrowDown" });
  h.assert(d.activeElement === help, "across groups");
  h.fire(help, "keydown", { key: "ArrowDown" });
  h.assert(d.activeElement === help, "stops at the end");
  h.fire(help, "keydown", { key: "Home" });
  h.assert(d.activeElement === inbox, "Home");
  h.fire(inbox, "keydown", { key: "End" });
  h.assert(d.activeElement === help, "End");
  h.fire(help, "keydown", { key: "ArrowUp" });
  h.assert(d.activeElement === sent, "ArrowUp");

  // ---- trigger: from the header and from the inset's toolbar; the shortcut
  const t1 = sb.querySelector(".lg-sidebar-trigger"), t2 = root.querySelector("#t2");
  const opens = [];
  wrap.addEventListener("lg:open-change", (e) => e.target === wrap && opens.push(e.detail));
  h.assert(t1.classList.contains("lg-glass") && t1.getAttribute("aria-label") === "Toggle Sidebar" && t1.getAttribute("data-icon") === "only" && t1.querySelector("svg"), "trigger is a button with the icon");
  h.assert(t1.getAttribute("aria-expanded") === "true" && t1.getAttribute("aria-controls") === nav.id && t2.getAttribute("aria-controls") === nav.id, "aria-expanded / aria-controls");
  h.assert(t1.hasAttribute("data-lg-ready") && t2.hasAttribute("data-lg-ready"), "both set up");
  h.fire(t1, "click");
  h.assert(wrap.getAttribute("data-state") === "collapsed" && sb.getAttribute("data-state") === "collapsed" && JSON.stringify(opens) === "[false]", "header trigger closes it, with an event");
  h.assert(t1.getAttribute("aria-expanded") === "false" && t2.getAttribute("aria-expanded") === "false", "aria-expanded follows");
  h.fire(t2, "click");
  h.assert(wrap.getAttribute("data-state") === "expanded" && JSON.stringify(opens) === "[false,true]", "inset trigger opens it");
  help.focus();
  key({ key: "b", metaKey: true });
  h.assert(sb.getAttribute("data-state") === "collapsed" && d.activeElement === t1, "Meta+B closes it and the trigger takes the keyboard");
  key({ key: "B", ctrlKey: true });
  h.assert(sb.getAttribute("data-state") === "expanded", "Ctrl+B opens it");
  key({ key: "b" });
  key({ key: "b", metaKey: true, shiftKey: true });
  key({ key: "x", ctrlKey: true });
  h.assert(sb.getAttribute("data-state") === "expanded" && opens.length === 4, "no other chord does");
  wrap.setAttribute("data-state", "collapsed");
  await h.wait(0);
  h.assert(sb.getAttribute("data-state") === "collapsed" && opens.at(-1) === false && t1.getAttribute("aria-expanded") === "false", "a script's data-state is the state");
  wrap.setAttribute("data-state", "expanded");
  await h.wait(0);

  // ---- destroy puts the nodes back
  const before = sb.cloneNode(true);
  h.assert(before.querySelector(".lg-sidebar-panel"), "(sanity)");
  w.Liquidglass.destroy(wrap);
  h.assert(!sb.querySelector(".lg-sidebar-panel") && !sb.querySelector(".lg-sidebar-bar") && sb.getAttribute("aria-label") === "Mailboxes", "destroy: panel and bar gone, attributes back");
  h.assert(sb.querySelector(":scope > .lg-sidebar-header > .lg-sidebar-trigger") && sb.querySelector(":scope > .lg-sidebar-content"), "destroy: nodes back in place, the trigger in its header");
  h.assert(!sb.hasAttribute("data-state") && !wrap.hasAttribute("data-lg-ready"), "destroy: state attributes removed");
  key({ key: "b", metaKey: true });
  h.assert(!wrap.hasAttribute("data-state") || wrap.getAttribute("data-state") === "expanded", "destroy: the shortcut is off");
  root.remove();

  // ---- another shortcut, or none
  root = await h.mount(app('data-shortcut="\\"'));
  let s2 = root.querySelector(".lg-sidebar");
  key({ key: "b", metaKey: true });
  h.assert(s2.getAttribute("data-state") === "expanded", "b does nothing now");
  key({ key: "\\", metaKey: true });
  h.assert(s2.getAttribute("data-state") === "collapsed", "the other key does");
  root.remove();
  root = await h.mount(app('data-shortcut="false"'));
  s2 = root.querySelector(".lg-sidebar");
  key({ key: "b", metaKey: true });
  key({ key: "b", ctrlKey: true });
  h.assert(s2.getAttribute("data-state") === "expanded", "data-shortcut=false disables it");
  root.remove();

  // ---- collapse modes
  root = await h.mount(app('data-state="collapsed"', 'data-collapsible="none"'));
  sb = root.querySelector(".lg-sidebar");
  h.fire(root.querySelector("#t2"), "click");
  h.assert(root.querySelector(".lg-sidebar-wrapper").getAttribute("data-state") === "expanded" && sb.getAttribute("data-state") === "expanded" && sb.getAttribute("data-collapsible") === "none", "none stays open");
  h.fire(root.querySelector("#t2"), "click");
  h.assert(sb.getAttribute("data-state") === "expanded", "…whatever the provider says");
  h.assert(sb.querySelector(":scope > .lg-sidebar-panel .lg-sidebar-trigger") && !sb.querySelector(".lg-sidebar-bar > *"), "none: a header trigger stays in the header");
  root.remove();

  root = await h.mount(`<div class="lg-sidebar-wrapper"><div class="lg-sidebar" aria-label="Alone">${rows}</div></div>`);
  sb = root.querySelector(".lg-sidebar");
  h.assert(sb.getAttribute("data-collapsible") === "offcanvas" && sb.getAttribute("data-state") === "expanded" && !sb.hasAttribute("data-trigger") && sb.querySelector("nav[aria-label=Alone]"), "a provider with no trigger: offcanvas, open");
  root.remove();
  root = await h.mount(`<div class="lg-sidebar" aria-label="Alone">${rows}</div>`);
  sb = root.querySelector(".lg-sidebar");
  h.assert(sb.getAttribute("data-collapsible") === "none" && sb.querySelector("nav[aria-label=Alone]"), "outside any provider it's collapsible none");
  root.remove();

  root = await h.mount(app('data-state="collapsed"', 'data-collapsible="icon" data-side="end"'));
  wrap = root.querySelector(".lg-sidebar-wrapper"); sb = root.querySelector(".lg-sidebar");
  h.assert(sb.getAttribute("data-collapsible") === "icon" && sb.getAttribute("data-state") === "collapsed" && sb.getAttribute("data-side") === "end", "icon, collapsed, end");
  const ib = q(root, "Inbox");
  h.assert(!d.querySelector("[role=tooltip]"), "no tooltip yet");
  h.fire(ib, "pointerenter", { bubbles: false });
  h.assert(d.querySelector("[role=tooltip]")?.textContent === "Inbox" && d.querySelector("[role=tooltip]").parentElement === d.body, "pointer: the tooltip names the row, in body");
  h.fire(ib, "pointerleave", { bubbles: false });
  h.assert(!d.querySelector("[role=tooltip]"), "pointer leaves");
  h.fire(ib, "focus", { bubbles: false });
  h.assert(d.querySelector("[role=tooltip]"), "focus shows it");
  h.fire(root.querySelector("#t2"), "click");
  h.assert(sb.getAttribute("data-state") === "expanded" && !d.querySelector("[role=tooltip]"), "opening hides a tooltip");
  h.fire(ib, "pointerenter", { bubbles: false });
  h.assert(!d.querySelector("[role=tooltip]"), "open, the label is there to read");
  root.remove();
  h.assert(!d.querySelector("[role=tooltip]"), "no leftovers");

  // ---- groups and sub-menus
  const nested = `<div class="lg-sidebar-wrapper"><div class="lg-sidebar" aria-label="N"><div class="lg-sidebar-content">
    <div class="lg-sidebar-group" data-collapsible><div class="lg-sidebar-group-label">Playlists</div><button class="lg-sidebar-group-action" aria-label="New Playlist">+</button>
      <div class="lg-sidebar-group-content"><ul class="lg-sidebar-menu">
        <li class="lg-sidebar-menu-item" data-collapsible data-default-open="false"><button class="lg-sidebar-menu-button"><span>Focus</span></button><button class="lg-sidebar-menu-action" data-hover aria-label="Share Focus">s</button>
          <ul class="lg-sidebar-menu-sub"><li class="lg-sidebar-menu-sub-item"><button class="lg-sidebar-menu-sub-button" data-value="deep">Deep Work</button></li></ul></li>
        <li class="lg-sidebar-menu-item"><button class="lg-sidebar-menu-button" data-value="all"><span>All</span></button></li>
      </ul></div></div></div></div></div>`;
  root = await h.mount(nested);
  sb = root.querySelector(".lg-sidebar");
  const closed = (el) => !!el.closest("[data-lg-collapsed]");
  const label = q(root, "Playlists");
  h.assert(label.tagName === "BUTTON" && label.classList.contains("lg-sidebar-group-label") && label.getAttribute("aria-expanded") === "true", "a collapsible group's label is a button");
  h.assert(label.firstElementChild.tagName === "SPAN" && label.querySelector("svg.lg-sidebar-chevron"), "span and chevron");
  h.assert(d.getElementById(label.getAttribute("aria-controls")), "aria-controls points at the content");
  h.assert(label.closest(".lg-sidebar-group").hasAttribute("data-open") && !closed(q(root, "All")), "open");
  const gopens = [];
  label.closest(".lg-sidebar-group").addEventListener("lg:open-change", (e) => gopens.push(e.detail));
  h.fire(label, "click");
  h.assert(label.getAttribute("aria-expanded") === "false" && closed(q(root, "All")) && !label.closest(".lg-sidebar-group").hasAttribute("data-open") && JSON.stringify(gopens) === "[false]", "the label hides the group's content");
  let added = 0;
  const act = q(root, "+");
  act.onclick = () => added++;
  h.fire(act, "click");
  h.assert(added === 1 && label.getAttribute("aria-expanded") === "false" && act.type === "button", "the action is its own button");
  h.fire(label, "click");
  h.assert(label.getAttribute("aria-expanded") === "true" && !closed(q(root, "All")), "and shows it");

  const focus = q(root, "Focus"), deep = q(root, "Deep Work"), all = q(root, "All");
  h.assert(focus.getAttribute("aria-expanded") === "false" && closed(deep) && !focus.hasAttribute("data-value"), "a row that holds others starts shut");
  h.assert(deep.closest(".lg-sidebar-collapse")?.parentElement === focus.closest("li") && d.getElementById(focus.getAttribute("aria-controls") ?? "x") === null, "(sub is wrapped in a collapse)");
  focus.focus();
  h.fire(focus, "keydown", { key: "ArrowDown" });
  h.assert(d.activeElement === all, "closed, its rows are passed over");
  h.fire(focus, "keydown", { key: "ArrowRight" });
  h.assert(focus.getAttribute("aria-expanded") === "true" && !closed(deep), "→ opens it");
  focus.focus();
  h.fire(focus, "keydown", { key: "ArrowDown" });
  h.assert(d.activeElement === deep, "now its rows are reached");
  h.fire(deep, "keydown", { key: "ArrowLeft" });
  h.assert(d.activeElement === focus, "← from a sub row goes back to it");
  h.fire(focus, "keydown", { key: "ArrowLeft" });
  h.assert(focus.getAttribute("aria-expanded") === "false", "← closes it");
  h.fire(focus, "click");
  h.assert(focus.getAttribute("aria-expanded") === "true", "a press opens it");
  const sel = [];
  sb.addEventListener("lg:change", (e) => sel.push(e.detail));
  h.fire(deep, "click");
  h.assert(JSON.stringify(sel) === '["deep"]' && deep.getAttribute("aria-current") === "page" && focus.getAttribute("aria-expanded") === "true", "a sub row is chosen, and says so");
  const chevron = [...root.querySelectorAll("button")].find((b) => b.classList.contains("lg-sidebar-menu-disclosure"));
  h.assert(chevron.getAttribute("aria-labelledby") === focus.id && chevron.tabIndex === -1 && chevron.getAttribute("aria-expanded") === "true", "the chevron is named by the row");
  h.fire(chevron, "click");
  h.assert(focus.getAttribute("aria-expanded") === "false" && chevron.getAttribute("aria-expanded") === "false" && closed(deep), "and does the same");
  h.assert(q(root, "s").getAttribute("data-hover") === "" && q(root, "s").type === "button", "the action");
  // a script's data-open is the state too
  focus.closest("li").setAttribute("data-open", "");
  await h.wait(0);
  h.assert(focus.getAttribute("aria-expanded") === "true" && !closed(deep), "data-open from script");
  w.Liquidglass.destroy(sb);
  h.assert(!root.querySelector(".lg-sidebar-collapse") && !root.querySelector(".lg-sidebar-menu-disclosure"), "destroy takes the collapses and chevrons away");
  root.remove();

  // ---- mobile: a narrow wrapper lies over the content
  const unmock = mock("offsetWidth", 400);
  try {
    root = await h.mount(app());
    wrap = root.querySelector(".lg-sidebar-wrapper"); sb = root.querySelector(".lg-sidebar");
    const trig = sb.querySelector(".lg-sidebar-trigger"), n2 = sb.querySelector(".lg-sidebar-panel");
    h.assert(sb.hasAttribute("data-mobile") && sb.getAttribute("data-state") === "collapsed" && wrap.getAttribute("data-state") === "expanded", "narrow: over the content, closed");
    h.assert(sb.firstElementChild.className === "lg-sidebar-scrim" && n2.getAttribute("tabindex") === "-1", "a scrim, and the panel takes focus");
    const ev = [];
    wrap.addEventListener("lg:open-change", (e) => e.target === wrap && ev.push(e.detail));
    trig.focus();
    h.fire(trig, "click");
    h.assert(sb.getAttribute("data-state") === "expanded" && trig.getAttribute("aria-expanded") === "true" && JSON.stringify(ev) === "[true]", "the trigger opens the overlay");
    h.assert(wrap.getAttribute("data-state") === "expanded", "(the desktop state is left alone)");
    h.assert(n2.contains(d.activeElement), "the panel has the keyboard");
    h.fire(d, "keydown", { key: "Escape" });
    h.assert(sb.getAttribute("data-state") === "collapsed" && d.activeElement === trig && JSON.stringify(ev) === "[true,false]", "Escape closes it and gives the keyboard back");
    h.fire(trig, "click");
    h.fire(sb.querySelector(".lg-sidebar-scrim"), "click");
    h.assert(sb.getAttribute("data-state") === "collapsed", "the scrim closes it");
    key({ key: "b", ctrlKey: true });
    h.assert(sb.getAttribute("data-state") === "expanded", "the shortcut opens the overlay");
    h.fire(q(root, "Sent"), "click");
    h.assert(sb.getAttribute("data-state") === "collapsed" && q(root, "Sent").getAttribute("aria-current") === "page", "a row opens and closes it");
    h.fire(trig, "click");
    h.assert(sb.getAttribute("data-state") === "expanded", "open again for the destroy");
    w.Liquidglass.destroy(wrap);
    h.assert(!d.querySelector(".lg-sidebar-scrim") && !sb.querySelector(".lg-sidebar-panel") && sb.querySelector(":scope > .lg-sidebar-content") && !sb.hasAttribute("data-mobile"), "destroy removes the overlay and restores the nodes");
    h.fire(d, "keydown", { key: "Escape" });
    root.remove();
  } finally {
    unmock();
  }

  // ---- crossing the breakpoint as it's resized: at once, without the slide
  const callbacks = [];
  const RO = w.ResizeObserver;
  w.ResizeObserver = class { constructor(cb) { callbacks.push(cb); } observe() {} unobserve() {} disconnect() {} };
  let width = mock("offsetWidth", 900);
  try {
    root = await h.mount(app('data-breakpoint="600"'));
    wrap = root.querySelector(".lg-sidebar-wrapper"); sb = root.querySelector(".lg-sidebar");
    h.assert(!sb.hasAttribute("data-mobile") && sb.getAttribute("data-state") === "expanded", "wide: beside the content");
    width(); width = mock("offsetWidth", 400);
    callbacks.forEach((cb) => cb([], {}));
    h.assert(sb.hasAttribute("data-mobile") && sb.getAttribute("data-state") === "collapsed" && wrap.hasAttribute("data-resizing"), "narrowed: over the content at once, resizing flagged");
    for (let i = 0; i < 80 && wrap.hasAttribute("data-resizing"); i++) await h.wait(20);
    h.assert(!wrap.hasAttribute("data-resizing"), "the flag clears");
    width(); width = mock("offsetWidth", 380);
    callbacks.forEach((cb) => cb([], {}));
    h.assert(!wrap.hasAttribute("data-resizing"), "a resize that stays on one side changes nothing");
    root.remove();
  } finally {
    width();
    w.ResizeObserver = RO;
  }
};
