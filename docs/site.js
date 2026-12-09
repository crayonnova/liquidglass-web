// Docs shell for Liquidglass-web: a hash router over one page of sections, nav filter, theme, live previews with a Code tab, and the two slider-driven demos.
(() => {
  const BASE = ""; // index.html sits in this folder
  const SCENES = {
    glow: "Glow", prism: "Prism", ribbons: "Ribbons",
  };
  const h = (html) => Object.assign(document.createElement("template"), { innerHTML: html.trim() }).content.firstElementChild;
  const refit = (el) => window.Liquidglass?.refit(el);

  // ---- smooth scrolling: Lenis (pinned in index.html) eases the wheel on the page itself. Off under reduced motion.
  // ponytail: decided once at load; a change of the preference while the page is open isn't followed, add when it's needed.
  // A scroller of its own takes the wheel only while it can move in the gesture's direction; otherwise the page (Lenis) does.
  // Lenis reads a gesture as horizontal when |deltaX| >= |deltaY| (shift+wheel, sideways trackpad), as its own code does, so a
  // sideways gesture goes to a code block or table that can scroll sideways, and a vertical one to a list that can scroll down/up.
  // data-lenis-prevent is the exception: Lenis hands that element the wheel whatever the direction, so it's only on the sidebar list.
  let gesture = { deltaX: 0, deltaY: 0 }; // the wheel or touch move being handled: recorded by virtualScroll, which Lenis calls first
  const ownScroll = (node) => {
    if (!(node instanceof Element)) return false;
    const style = getComputedStyle(node);
    if (Math.abs(gesture.deltaX) >= Math.abs(gesture.deltaY)) {
      const d = gesture.deltaX;
      return /auto|scroll/.test(style.overflowX) && (d < 0 ? node.scrollLeft > 0 : node.scrollLeft + node.clientWidth < node.scrollWidth - 1);
    }
    const d = gesture.deltaY;
    return /auto|scroll/.test(style.overflowY) && (d < 0 ? node.scrollTop > 0 : node.scrollTop + node.clientHeight < node.scrollHeight - 1);
  };
  // anchors is off: a link's #/route is the router's (Lenis would look up "#/route" as an element id and warn)
  const lenis = matchMedia("(prefers-reduced-motion: reduce)").matches || !window.Lenis
    ? null
    : new window.Lenis({
        autoRaf: true,
        lerp: 0.2, // the default 0.1 eases twice as long: 0.2 settles in about half the frames
        virtualScroll: (data) => void (gesture = data), // returns nothing, so Lenis carries on
        prevent: ownScroll,
      });
  // A dialog locks the page behind it (engine/modal.ts), so Lenis stops too, or the wheel would still move the page under it.
  const shown = new Set();
  document.addEventListener("lg:open-change", (e) => {
    if (!lenis || !(e.target instanceof HTMLDialogElement)) return;
    if (e.detail) shown.add(e.target);
    else shown.delete(e.target);
    if (shown.size) lenis.stop();
    else lenis.start();
  });

  // ---- theme
  const root = document.documentElement;
  const isDark = () => (root.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
  const toggleTheme = () => {
    const next = isDark() ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("liquidglass-theme", next); } catch {}
  };

  // ---- the chrome (sidebar, toolbar) is static markup from docs/build.mjs and set up by Liquidglass-web; this adds what is the site's own
  const wrapper = document.querySelector(".lg-sidebar-wrapper.site");
  const sidebar = wrapper.querySelector(":scope > .lg-sidebar");
  const search = wrapper.querySelector(".site-search input");
  document.getElementById("theme").addEventListener("click", toggleTheme);
  // each section is a <template data-route="<id>" data-title="<title>"> in the page; the route is its id
  const routes = new Map([...document.querySelectorAll("template[data-route]")].map((t) => [t.dataset.route, t]));
  const order = [...routes.keys()];
  const main = document.querySelector("main.site-page");

  // the nav filter: hides rows (by their section's title), and groups with none left
  const none = wrapper.querySelector(".site-none");
  search.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    const found = new Set();
    for (const item of wrapper.querySelectorAll(".site-list .lg-sidebar-menu-item")) {
      const title = routes.get(item.querySelector("[data-value]").dataset.value)?.dataset.title ?? "";
      const hit = title.toLowerCase().includes(q);
      item.hidden = !hit;
      if (hit) found.add(item.closest(".lg-sidebar-group"));
    }
    for (const g of wrapper.querySelectorAll(".site-list .lg-sidebar-group")) g.hidden = !found.has(g);
    none.hidden = found.size > 0;
    wrapper.querySelector(".site-search kbd").hidden = !!search.value;
  });
  search.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !search.value) search.blur();
  });
  // "/" puts the caret in the filter from anywhere on the page, opening the sidebar first if it is shut
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || e.target.closest("input, textarea, select, [contenteditable]")) return;
    e.preventDefault();
    if (sidebar.getAttribute("data-state") === "collapsed") sidebar.querySelector(".lg-sidebar-trigger")?.click();
    requestAnimationFrame(() => search.focus());
  });

  // ---- code blocks
  const dedent = (s) => {
    const lines = s.replace(/^\n+|\s+$/g, "").split("\n");
    const pad = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
    return lines.map((l) => l.slice(pad)).join("\n");
  };
  const copyButton = (box) => {
    const b = h('<button type="button" class="code-copy" aria-label="Copy code">Copy</button>');
    b.onclick = async () => {
      try { await navigator.clipboard.writeText(box.querySelector("code").textContent); } catch { return; }
      b.textContent = "Copied";
      setTimeout(() => (b.textContent = "Copy"), 1200);
    };
    box.prepend(b);
  };
  const codeBox = (text) => {
    const box = h(`<div class="code"><pre><code></code></pre></div>`);
    box.querySelector("code").textContent = text;
    copyButton(box);
    return box;
  };

  // ---- previews
  // A section holds its examples, so each is set up (its glass, its scripts, its backdrop) only as it comes near the
  // screen. ponytail: set up once and kept; tear down far-off ones if a long scroll ever gets heavy. A figure that leaves
  // before it nears the screen stays observed until the page is gone; unobserve it on route change, add when that shows.
  const near = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && (near.unobserve(e.target), e.target.mount())),
    { rootMargin: "600px 0px" },
  );
  const rerun = (scope) => {
    // Scripts cloned out of a template run as soon as they're inserted, raw, at global scope: so each is swapped for a
    // wrapped copy while `scope` is still detached (call this before the append). Only the copy runs, once.
    scope.querySelectorAll("script").forEach((old) => {
      const s = document.createElement("script");
      // each demo in its own block, so two demos on one page can both declare `const box`
      s.textContent = `{\n${old.textContent}\n}`;
      old.replaceWith(s);
    });
  };
  /**
   * A live example over a backdrop, its source under a Code tab. `code()` gives the source text.
   * `bleed`: the example is a whole window, filling the stage over its own content, with no backdrop to choose.
   */
  function figure({ content, code, scene = "prism", height = 260, without = [], bleed = false }) {
    const scenes = bleed ? [] : ["plain", ...Object.keys(SCENES)].filter((s) => !without.includes(s));
    const fig = h(`<figure class="preview">
      <div class="preview-bar">
        <div class="preview-tabs" data-value="preview" aria-label="Show"><button data-value="preview">Preview</button><button data-value="code">Code</button></div>
        ${bleed ? "" : '<div class="swatches" role="group" aria-label="Backdrop"></div>'}
      </div>
      ${
        bleed
          ? `<div class="preview-stage preview-window" style="height:${height}px"></div>`
          : `<div class="preview-stage" style="height:${height}px"><img class="backdrop" data-liquidglass-backdrop alt=""><div class="preview-content"></div></div>`
      }
    </figure>`);
    const stage = fig.querySelector(".preview-stage");
    const img = stage.querySelector("img");
    const swatches = fig.querySelector(".swatches");
    let codeBox_ = null;
    const set = (name) => {
      if (bleed) return;
      if (!scenes.includes(name)) name = "plain";
      stage.toggleAttribute("data-plain", name === "plain");
      if (name === "plain") (img.hidden = true), stage.removeAttribute("data-theme");
      else (img.hidden = false), (img.src = `${BASE}backdrops/${name}.webp`), stage.setAttribute("data-theme", "dark");
      swatches.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.scene === name)));
    };
    // its tabs are made glass only once it nears the screen too: set up at load, ~45 segmented controls were a large share of startup script time
    const tabs = fig.querySelector(".preview-tabs");
    fig.mount = () => {
      // swatches are made here, not at load: each thumb is a background image, so ~45 figures would fetch every thumb up front
      if (scenes.length > 1)
        for (const name of scenes) {
          const b = h(`<button type="button" data-scene="${name}" aria-label="${name === "plain" ? "Plain" : SCENES[name]}" title="${name === "plain" ? "Plain" : SCENES[name]}"></button>`);
          if (name !== "plain") b.style.backgroundImage = `url(${BASE}backdrops/${name}-thumb.jpg)`;
          b.onclick = () => set(name);
          swatches.append(b);
        }
      tabs.classList.add("lg-segmented");
      window.Liquidglass?.enhance(tabs);
      // a picture is shown only once it has loaded: until then a browser may draw its broken/loading icon (site.css)
      for (const pic of [img, ...content.querySelectorAll("img")])
        pic?.addEventListener("load", () => pic.setAttribute("data-loaded", ""), { once: true });
      rerun(content); // before the append: the template's own scripts would run raw when inserted
      (bleed ? stage : stage.querySelector(".preview-content")).append(content);
      set(scene);
    };
    queueMicrotask(() => near.observe(fig)); // once the caller has put it in the page
    fig.querySelector(".preview-tabs").addEventListener("lg:change", (e) => {
      e.stopPropagation();
      const showCode = e.detail === "code";
      stage.hidden = showCode;
      if (swatches) swatches.hidden = showCode;
      codeBox_?.remove();
      if (showCode) fig.append((codeBox_ = codeBox(code())));
    });
    fig.refreshCode = () => codeBox_ && (codeBox_.querySelector("code").textContent = code());
    return fig;
  }

  const settingsRow = (settings, onInput) => {
    const box = h(`<div class="lens-settings" role="group"></div>`);
    for (const s of settings) {
      const cell = h(`<div><span>${s.label}<output></output></span><div class="lg-slider"><input type="range" aria-label="${s.label}" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.from}"></div></div>`);
      const input = cell.querySelector("input"), out = cell.querySelector("output");
      const sync = () => ((out.textContent = s.show ? s.show(+input.value) : (+input.value).toFixed(s.places)), onInput(s.name, +input.value));
      input.addEventListener("input", sync);
      out.textContent = s.show ? s.show(s.from) : s.from.toFixed(s.places);
      box.append(cell);
    }
    return box;
  };

  const LENS = [
    { name: "size", label: "Size", min: 80, max: 240, step: 2, from: 150, places: 0 },
    { name: "depth", label: "Depth", min: 0.05, max: 1, step: 0.01, from: 0.55, places: 2 },
    { name: "bend", label: "Bend", min: -1, max: 3, step: 0.05, from: 1.7, places: 2 },
    { name: "dispersion", label: "Dispersion", min: 0, max: 3, step: 0.05, from: 1.4, places: 2 },
    { name: "zoom", label: "Zoom", min: 1, max: 2, step: 0.01, from: 1.29, places: 2 },
    { name: "blur", label: "Frost", min: 0, max: 12, step: 0.5, from: 0, places: 1 },
  ];

  // A lens a reader drags over its picture, or moves with the arrow keys. It stays on the picture: glass reaching past it
  // has something else behind it and stops bending. `size()` is its width; `look(held)` is the rest of its inline style.
  // Returns the function that repaints it (and refits its glass).
  function draggable(lens, size, look) {
    let x = 0, y = 0, held = false, grab = [0, 0];
    const paint = () => {
      lens.style.cssText = `${look(held)};cursor:${held ? "grabbing" : "grab"};touch-action:none;translate:${x}px ${y}px;scale:${held ? 1.06 : 1};transition:scale .45s cubic-bezier(.3,1.4,.5,1)`;
      refit(lens);
    };
    const keep = (nx, ny) => {
      const room = lens.offsetParent?.getBoundingClientRect();
      if (!room) return [nx, ny];
      const cx = lens.offsetLeft + lens.offsetWidth / 2, cy = lens.offsetTop + lens.offsetHeight / 2;
      const lim = (c, n, half, span) => Math.min(Math.max(n, half + 4 - c), span - half - 4 - c);
      return [lim(cx, nx, size() / 2, room.width), lim(cy, ny, size() / 2, room.height)];
    };
    lens.addEventListener("pointerdown", (e) => { lens.setPointerCapture(e.pointerId); grab = [e.clientX - x, e.clientY - y]; held = true; paint(); });
    lens.addEventListener("pointermove", (e) => { if (!lens.hasPointerCapture(e.pointerId)) return; [x, y] = keep(e.clientX - grab[0], e.clientY - grab[1]); paint(); });
    for (const t of ["pointerup", "pointercancel"]) lens.addEventListener(t, () => { held = false; paint(); });
    lens.addEventListener("keydown", (e) => {
      const d = e.shiftKey ? 40 : 10;
      const m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
      if (!m) return;
      e.preventDefault();
      [x, y] = keep(x + m[0], y + m[1]);
      paint();
    });
    paint();
    return paint;
  }

  // ---- theme editor: a data-widget="theme" in the Theming section, right after its lead. Its first section is Glass: a lens
  // over a picture, with sample text at its top, and beside it the values the lens shows (its tint, finish, corners, optics,
  // rim). Below those, the panels' rows over their demo. Then one section per other group: its rows left, its demo right.
  // Above them, for the whole theme: Edit or Code, the Light/Dark toggle (the scheme the rows edit and the demos show),
  // Download and Reset all. The rows are the library's own controls: sliders, segmented controls, inputs, and a colour input
  // in a swatch, sized as they are. The live style is page-wide: one <style id="lg-theme-live"> after the page's own, holding
  // the download's text.
  // ponytail: edits last only while the page is open, and stay on the page after leaving Theming until it's opened again
  // (which empties them); add persistence or import when asked.
  // ponytail: Motion has no demo, only its hint: its ease shows in fades (menus, tooltips, the sidebar), not in a control.
  // ponytail: the held lens doesn't zoom 0.16 further, as the Glass page's does: its zoom is the theme's value, not the lens's.
  // ponytail: no stepper or switch: the editor has no whole-number or on/off value. Selects are segmented controls (2-3 options each); add lg-select past three.
  // ponytail: only the lens and the demos are refitted on a change, not the rows' own glass (their rims may lag a change to a shine or edge).
  const THEME_DEMO = {
    Text: `<div class="lg-glass theme-card"><strong>Title</strong><p>Body text on glass, in the foreground colour.</p><p class="theme-muted">Secondary text, muted.</p></div>`,
    Glass: `<div class="lg-glass theme-card" data-variant="regular"><span>Regular glass</span></div><div class="lg-glass theme-card" data-variant="clear"><span>Clear glass</span></div>`,
    Controls: `<div class="theme-samples"><button type="button" class="lg-glass lg-button">Button</button><div class="lg-glass lg-input"><input aria-label="Name" placeholder="Name"></div></div>
      <div class="theme-samples"><span class="lg-glass lg-select"><select aria-label="Appearance"><option>Automatic</option><option>Light</option></select></span><div class="lg-glass lg-stepper" aria-label="Copies" data-value="3" data-min="1" data-max="10"></div></div>
      <div class="lg-segmented" data-value="week" aria-label="Range"><button data-value="day">Day</button><button data-value="week">Week</button><button data-value="month">Month</button></div>`,
    Accents: `<div class="theme-samples"><button type="button" class="lg-glass lg-button" data-variant="filled">Filled</button><button type="button" class="lg-glass lg-button" data-destructive>Delete</button></div>
      <div class="theme-samples"><button type="button" class="lg-switch" role="switch" aria-checked="true" aria-label="Wi-Fi"></button><div class="lg-slider"><input type="range" min="0" max="100" value="40" aria-label="Volume"></div><label><input type="checkbox" class="lg-checkbox" checked> Checked</label></div>
      <div class="lg-progress" aria-label="Uploading" aria-valuenow="0.4" style="width:220px"></div>`,
    "Selection and states": `<div class="lg-segmented" data-value="week" aria-label="Range"><button data-value="day">Day</button><button data-value="week">Week</button><button data-value="month">Month</button></div>
      <div class="lg-tab-bar" data-value="home" aria-label="Sections"><button data-value="home">Home</button><button data-value="search">Search</button><button data-value="you">You</button></div>`,
    Motion: `<p class="theme-muted">No demo: this is the easing of the library's fades.</p>`,
  };

  // The lens's own settings, not theme names: its size, corner radius and frost, as on the Glass page (frost is --lg-blur on
  // the lens, which the library sets per variant on :root's behalf, so it stays here).
  const LENS_OWN = [
    LENS.find((s) => s.name === "size"),
    { name: "radius", label: "Radius", min: 0, max: 50, step: 1, from: 50, places: 0, show: (n) => `${n}%` },
    LENS.find((s) => s.name === "blur"),
  ];
  // The picture the lens is over. Its sample text is in the same marked container as the picture, so the glass bends it
  // (a backdrop is what's marked, and the lens sits beside it, not in it).
  const LENS_SCENE = `<div class="theme-lens-scene" data-liquidglass-backdrop>
      <img alt="" src="backdrops/ribbons.webp">
      <div class="theme-sample" aria-hidden="true"><strong>Liquid Glass</strong><span>Glass bends, frosts and lights what's behind it.</span><span>Drag the lens over these words.</span></div>
    </div>`;

  function themeEditor(box, T) {
    const LIVE = "lg-theme-live";
    document.getElementById(LIVE)?.remove();
    const scratch = document.createElement("canvas").getContext("2d");
    const varsOf = T.GROUPS.flatMap((g) => g.vars);
    // The value as the editor holds it: colours in the library's form, numbers as numbers, the rest as written.
    const canonical = (v, raw) => {
      if (!raw) return "";
      if (v.kind === "number") return Number.isFinite(+raw) ? String(+raw) : raw;
      if (v.kind !== "color") return raw.trim();
      scratch.fillStyle = "#000000";
      scratch.fillStyle = raw; // canvas reads any colour a browser can, as #rrggbb or rgba(...); an unreadable one keeps the old value
      const c = T.parseColour(scratch.fillStyle);
      return c ? T.colour(c.r, c.g, c.b, c.a) : raw;
    };
    // Read the library's values before any live style is in place: a probe per scheme, in the page's own cascade.
    const probe = (scheme) => {
      const p = document.createElement("div");
      p.dataset.theme = scheme;
      p.style.display = "none";
      document.body.append(p);
      const cs = getComputedStyle(p);
      const out = {};
      for (const v of varsOf) out[v.name] = cs.getPropertyValue(v.name).trim() || (v.fallback && cs.getPropertyValue(v.fallback).trim()) || v.default || "";
      p.remove();
      return out;
    };
    const defaults = { light: {}, dark: {} };
    for (const scheme of ["light", "dark"]) {
      const raw = probe(scheme);
      for (const v of varsOf) defaults[scheme][v.name] = canonical(v, raw[v.name]);
    }
    // A colour the canvas can't read, in either scheme, is edited as text.
    for (const v of varsOf) if (v.kind === "color" && ["light", "dark"].some((s) => !T.parseColour(defaults[s][v.name] || ""))) v.kind = "text";

    // The changed values: light and dark per scheme, the theme-independent ones in `any`. Only what differs from its default.
    const values = { light: {}, dark: {}, any: {} };
    let scheme = "light";
    let frame = 0;
    const bucket = (v) => (v.themed === false ? values.any : values[scheme]);
    const base = (v) => defaults[v.themed === false ? "light" : scheme][v.name];
    const current = (v) => bucket(v)[v.name] ?? base(v);
    const store = (v, value) => (value === base(v) || value === "" ? delete bucket(v)[v.name] : (bucket(v)[v.name] = value));
    const css = () => T.themeCss({ any: values.any, light: values.light, dark: values.dark }, defaults);
    const EMPTY = "/* Nothing changed yet: the file is empty until a value differs from the library's. */";

    const live = document.createElement("style");
    live.id = LIVE;
    document.head.append(live);

    const view = h(`<div class="lg-segmented" data-value="edit" aria-label="Show"><button data-value="edit">Edit</button><button data-value="code">Code</button></div>`);
    const toggle = h(`<div class="lg-segmented" data-value="light" aria-label="Edit the values for"><button data-value="light">Light</button><button data-value="dark">Dark</button></div>`);
    const download = h('<button type="button" class="lg-glass lg-button" data-variant="filled">Download .css</button>');
    const resetAll = h('<button type="button" class="lg-glass lg-button">Reset all</button>');
    const groups = h('<div class="theme-groups"></div>');
    const codeWrap = h("<div hidden></div>");
    const codeEl = codeBox(EMPTY);
    codeWrap.append(codeEl);

    // One change, one repaint: the stylesheet text, then each demo's and the lens's own data-theme (same value; the rim watcher
    // reacts to the attribute, as to a page's theme change) and a refit of their glass (drawn glass and rims read their settings only then).
    const apply = () => {
      frame = 0;
      const text = css();
      live.textContent = text;
      box.querySelectorAll(".theme-demo, .theme-lens-stage").forEach((d) => d.setAttribute("data-theme", scheme));
      box.querySelectorAll(".theme-demo .lg-glass, .theme-lens-stage .lg-glass").forEach(refit);
      download.disabled = !text;
      resetAll.disabled = !text;
      codeEl.querySelector("code").textContent = text || EMPTY;
    };
    const schedule = () => frame || (frame = requestAnimationFrame(apply));

    // ---- the rows: each a library control (a slider, a segmented control, an input, a colour in a swatch) with its name,
    // its value and a reset. The rows are the .lens-settings look of the Glass page.
    const rows = [];
    // The library's slider reads a value set from script on "change": it fires no event for that itself.
    const setRange = (input, value) => {
      input.value = String(value);
      input.dispatchEvent(new Event("change"));
    };
    const sliderOf = (min, max, step, label) => {
      const wrap = h(`<div class="lg-slider"><input type="range" min="${min}" max="${max}" step="${step}" aria-label="${label}"></div>`);
      return [wrap, wrap.querySelector("input")];
    };
    const rowFor = (v) => {
      const el = h(`<div class="theme-row"><span><code class="theme-name">${v.name}</code><span class="theme-tail"><output></output><button type="button" class="lg-glass lg-button" data-size="sm" aria-label="Reset ${v.name}">Reset</button></span></span><div class="theme-control"></div></div>`);
      const control = el.querySelector(".theme-control");
      const out = el.querySelector("output");
      const reset = el.querySelector("button");
      let sync;
      if (v.kind === "color") {
        const swatch = h('<span class="theme-swatch"></span>');
        const pick = h(`<input type="color" aria-label="${v.name} colour">`);
        const [slider, alpha] = sliderOf(0, 1, 0.001, `${v.name} opacity`);
        swatch.append(pick);
        control.append(swatch, slider);
        sync = () => {
          const c = T.parseColour(current(v));
          out.textContent = current(v);
          if (!c) return; // a value no colour input can show (the canvas and the kind check keep this from happening): its text stays
          pick.value = T.colour(c.r, c.g, c.b, 1);
          setRange(alpha, c.a);
        };
        const edit = () => {
          const c = T.parseColour(pick.value);
          const value = T.colour(c.r, c.g, c.b, +alpha.value);
          store(v, value);
          out.textContent = value;
          mark();
          schedule();
        };
        pick.addEventListener("input", edit);
        alpha.addEventListener("input", edit);
      } else if (v.kind === "number") {
        const [slider, range] = sliderOf(v.min, v.max, v.step, v.name);
        control.append(slider);
        sync = () => {
          setRange(range, current(v));
          out.textContent = current(v);
        };
        range.addEventListener("input", () => {
          const x = String(+(+range.value).toFixed(4));
          store(v, x);
          out.textContent = x;
          mark();
          schedule();
        });
      } else if (v.kind === "select") {
        const seg = h(`<div class="lg-segmented" data-size="sm" aria-label="${v.name}">${v.options.map((o) => `<button type="button" data-value="${o}">${o}</button>`).join("")}</div>`);
        control.append(seg);
        sync = () => (seg.dataset.value = current(v)); // the segmented control moves its thumb on data-value
        seg.addEventListener("lg:change", (e) => {
          store(v, e.detail);
          mark();
          schedule();
        });
      } else {
        const field = h(`<div class="lg-glass lg-input" data-size="sm"><input type="text" spellcheck="false" autocomplete="off" aria-label="${v.name}"></div>`);
        const input = field.querySelector("input");
        control.append(field);
        sync = () => (input.value = current(v));
        input.addEventListener("input", () => {
          store(v, input.value.trim());
          mark();
          schedule();
        });
      }
      const mark = () => {
        el.toggleAttribute("data-changed", v.name in bucket(v));
        reset.disabled = !(v.name in bucket(v));
      };
      const refresh = () => (sync(), mark());
      reset.addEventListener("click", () => {
        delete bucket(v)[v.name];
        refresh();
        schedule();
      });
      rows.push({ refresh });
      refresh();
      return el;
    };
    // A section's rows left and its demo right, over a backdrop.
    const split = (vars, demo) => {
      const s = h(`<div class="theme-split"><div class="theme-rows lens-settings"></div><div class="theme-stage"><img class="theme-backdrop" data-liquidglass-backdrop alt="" loading="lazy" src="backdrops/prism.webp"><div class="theme-demo"></div></div></div>`);
      s.querySelector(".theme-rows").append(...vars.map(rowFor));
      s.querySelector(".theme-demo").innerHTML = demo;
      return s;
    };

    // ---- Glass, the hero: the lens over its picture (stage, left), the values it shows (right), then the panels' split.
    const lensOwn = Object.fromEntries(LENS_OWN.map((s) => [s.name, s.from]));
    const lensEl = h('<div class="lg-glass lens" role="img" tabindex="0" aria-label="Lens. Move it with the arrow keys."></div>');
    const paintLens = draggable(lensEl, () => lensOwn.size, () => `width:${lensOwn.size}px;height:${lensOwn.size}px;border-radius:${lensOwn.radius}%;--lg-blur:${lensOwn.blur}px`);
    const hero = (g) => {
      const d = h(`<details class="theme-section theme-hero" open><summary>${g.label}</summary><p class="theme-hint">${g.hint}</p><div class="theme-hero-grid"><div class="theme-lens-stage">${LENS_SCENE}</div><div class="theme-hero-side"></div></div></details>`);
      d.querySelector(".theme-lens-stage").append(lensEl);
      const side = d.querySelector(".theme-hero-side");
      const lensRows = h('<div class="theme-rows lens-settings"></div>');
      lensRows.append(...g.vars.filter((v) => v.lens).map(rowFor));
      side.append(settingsRow(LENS_OWN, (name, value) => { lensOwn[name] = value; paintLens(); }), lensRows);
      d.append(split(g.vars.filter((v) => !v.lens), THEME_DEMO[g.label] ?? ""));
      return d;
    };
    const section = (g) => {
      const d = h(`<details class="theme-section"><summary>${g.label}</summary><p class="theme-hint">${g.hint}</p></details>`);
      d.append(split(g.vars, THEME_DEMO[g.label] ?? ""));
      return d;
    };
    groups.append(...T.GROUPS.map((g) => (g.hero ? hero(g) : section(g))));

    // Edit or Code: the code view is the same text Download saves.
    view.addEventListener("lg:change", (e) => {
      const code = e.detail === "code";
      groups.hidden = code;
      codeWrap.hidden = !code;
    });
    // The Light/Dark toggle picks which scheme the rows edit and which one the demos are in.
    toggle.addEventListener("lg:change", (e) => {
      scheme = e.detail;
      rows.forEach((r) => r.refresh());
      schedule();
    });
    resetAll.addEventListener("click", () => {
      for (const k of ["light", "dark", "any"]) for (const n of Object.keys(values[k])) delete values[k][n];
      rows.forEach((r) => r.refresh());
      schedule();
    });
    download.addEventListener("click", () => {
      const url = URL.createObjectURL(new Blob([css()], { type: "text/css" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "liquidglass-theme.css";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    const bar = h('<div class="theme-bar"></div>');
    bar.append(view, toggle, download, resetAll);
    box.replaceChildren(bar, groups, codeWrap);
    apply();
  }

  // Sets up one section's examples and widgets, in the clone that is about to go into the page (so, detached): its
  // scripts, its example figures, the lens, corners and theme-editor widgets, and the code copy buttons.
  const prepare = (scope, route) => {
    rerun(scope);
    scope.querySelectorAll(".code").forEach(copyButton);
    scope.querySelectorAll("template.example").forEach((t) => {
      const src = dedent(t.innerHTML);
      const content = t.content.cloneNode(true);
      for (const img of content.querySelectorAll("img")) img.src = img.src.replace(/__BACKDROP__$/, BASE + "backdrops/ribbons.webp");
      const wrap = document.createDocumentFragment();
      wrap.append(content);
      t.replaceWith(figure({
        content: wrap,
        code: () => src.replace(/__BACKDROP__/g, "photo.jpg"),
        scene: t.dataset.scene,
        height: +t.dataset.height,
        without: (t.dataset.without || "").split(" ").filter(Boolean),
        bleed: t.dataset.bleed !== undefined,
      }));
    });

    scope.querySelectorAll('[data-widget="lens"]').forEach((slot) => {
      const v = Object.fromEntries(LENS.map((s) => [s.name, s.from]));
      const lens = h(`<div class="lg-glass lens" role="img" tabindex="0" aria-label="Lens. Move it with the arrow keys."></div>`);
      const paint = draggable(lens, () => v.size, (held) => `width:${v.size}px;height:${v.size}px;border-radius:50%;--lg-glass-depth:${v.depth};--lg-glass-bend:${v.bend};--lg-glass-dispersion:${v.dispersion};--lg-glass-zoom:${v.zoom + (held ? 0.16 : 0)};--lg-blur:${v.blur}px;--lg-filter:saturate(1);--lg-glass:rgb(255 255 255 / 0.03);--lg-rim-shine:${held ? 1 : 0.8}`);
      const code = () => `<div class="lg-glass" aria-hidden="true" style="
  width: ${v.size}px; height: ${v.size}px; border-radius: 50%;
  --lg-glass-depth: ${v.depth}; --lg-glass-bend: ${v.bend};
  --lg-glass-dispersion: ${v.dispersion}; --lg-glass-zoom: ${v.zoom};
  --lg-blur: ${v.blur}px; --lg-glass: rgb(255 255 255 / 0.03)"></div>
<!-- over an element marked data-liquidglass-backdrop -->`;
      const fig = figure({ content: lens, code, scene: "ribbons", height: +slot.dataset.height });
      slot.replaceWith(settingsRow(LENS, (name, value) => { v[name] = value; paint(); fig.refreshCode(); }), fig);
    });

    scope.querySelectorAll('[data-widget="corners"]').forEach((slot) => {
      const wrap = h(`<div style="display:grid;justify-items:center;gap:20px">
        <div class="lg-glass" data-variant="clear" aria-hidden="true" style="width:240px;height:120px;border-radius:44px"></div>
        <button class="lg-glass lg-button">Continue</button>
        <div class="lg-segmented" data-value="week" aria-label="Range"><button data-value="day">Day</button><button data-value="week">Week</button><button data-value="month">Month</button></div>
      </div>`);
      const shapeOf = (n) => (n <= 0 ? "round" : n >= 1 ? "squircle" : `superellipse(${(1 + n).toFixed(2)})`);
      const apply = (n) => { wrap.style.setProperty("--lg-corner-shape", shapeOf(n)); wrap.querySelectorAll(".lg-glass").forEach(refit); };
      const row = settingsRow([{ name: "squircle", label: "Squircle", min: 0, max: 1, step: 0.05, from: 1, show: shapeOf }], (_, n) => { apply(n); fig.refreshCode(); });
      const fig = figure({ content: wrap, code: () => `<div style="--lg-corner-shape: ${wrap.style.getPropertyValue("--lg-corner-shape")}">\n  <div class="lg-glass" data-variant="clear" style="width: 240px; height: 120px; border-radius: 44px"></div>\n  <button class="lg-glass lg-button">Continue</button>\n</div>`, scene: "ribbons", height: +slot.dataset.height });
      apply(1);
      slot.replaceWith(row, fig);
    });

    // The theme editor loads its module when its section is shown (theme-css.js: the names and the file's CSS).
    scope.querySelectorAll('[data-widget="theme"]').forEach((slot) => {
      const box = h('<div class="theme-editor"></div>');
      slot.replaceWith(box);
      import("./theme-css.js").then(
        (T) => themeEditor(box, T),
        (err) => {
          box.textContent = "The theme editor didn't load.";
          console.error(err);
        },
      );
    });

    // Prev and Next, from the order of the sections
    const i = order.indexOf(route);
    const pager = h(`<nav class="page-pager" aria-label="Sections"></nav>`);
    const link = (id, dir) => {
      const a = h(`<a href="#/${id}"><span>${dir}</span>${routes.get(id).dataset.title}</a>`);
      a.classList.add(dir === "Previous" ? "prev" : "next");
      return a;
    };
    if (i > 0) pager.append(link(order[i - 1], "Previous"));
    if (i < order.length - 1) pager.append(link(order[i + 1], "Next"));
    scope.append(pager);
  };

  // ---- routes: #/<section> shows that section; #/<section>/<heading id> also scrolls to the heading. The section is a
  // clone of its <template>, set up (prepare) before it goes into <main>, which removes the last one: the library's
  // observer sets up what comes in and tears down what leaves.
  const announcer = document.getElementById("announce");
  const bar = document.getElementById("bar");
  const bartitle = bar.querySelector(".site-title");
  const bartext = bartitle.querySelector(".lg-toolbar-title-text");
  let route = null; // the section on screen
  let heading = null; // its h1: the bar names the page once that has gone up under the bar

  // the hash as a route and a heading id; an old link (#button, #install, #backdrops) maps to what it was: a section,
  // a section's name it starts with, or the section a heading of that id is in. Anything else goes to Introduction.
  const parse = () => {
    const hash = location.hash.slice(1); // ids are plain ASCII, so no decoding
    if (hash.startsWith("/")) {
      const [id, ...sub] = hash.slice(1).split("/");
      return routes.has(id) ? [id, sub.join("/")] : ["introduction", ""];
    }
    if (routes.has(hash)) return [hash, ""];
    const start = hash && order.find((id) => id.startsWith(hash));
    if (start) return [start, ""];
    const owner = hash && order.find((id) => routes.get(id).content.getElementById(hash));
    return owner ? [owner, hash] : ["introduction", ""];
  };

  // Scrolls to the top, or to a heading: its scroll-margin clears the bar, and Lenis reads that margin as well.
  const scrollPage = (el) => {
    if (lenis) lenis.scrollTo(el ?? 0, { immediate: true });
    else if (el) el.scrollIntoView();
    else window.scrollTo(0, 0);
  };

  // Shows section `id` in <main>: its clone, set up, swapped in, with the title, the sidebar row and the focus moved.
  const show = (id) => {
    const t = routes.get(id);
    const page = t.content.cloneNode(true);
    prepare(page, id);
    // a dialog open on the page before has gone with it, so its lock is over
    shown.clear();
    lenis?.start();
    main.replaceChildren(page);
    lenis?.resize();
    route = id;
    heading = main.querySelector(".section-title");
    heading.focus({ preventScroll: true });
    bartext.textContent = t.dataset.title;
    document.title = `${t.dataset.title} · Liquidglass-web`;
    sidebar.setAttribute("data-value", id); // the library marks its row aria-current
    announcer.textContent = t.dataset.title;
  };

  // Shows the route the hash names, then scrolls to its heading (or to the top). A hash that names nothing is replaced by the URL it means.
  const navigate = () => {
    const [id, sub] = parse();
    const canon = `#/${id}${sub ? `/${sub}` : ""}`;
    if (location.hash !== canon) history.replaceState(null, "", canon);
    if (id !== route) show(id);
    const el = sub ? main.querySelector("#" + CSS.escape(sub)) : null;
    scrollPage(el);
  };
  addEventListener("hashchange", navigate);
  navigate();

  // The bar's name: comes in once the section's heading has gone up under it, as a large title does in a navigation bar.
  let queued = false;
  const update = () => {
    queued = false;
    if (!heading) return;
    const gone = heading.getBoundingClientRect().bottom < bar.offsetHeight;
    bartitle.toggleAttribute("data-named", gone);
    bartitle.setAttribute("aria-hidden", String(!gone));
  };
  // capture: whichever element scrolls the page, its scroll reaches here
  document.addEventListener("scroll", () => queued || ((queued = true), requestAnimationFrame(update)), { capture: true, passive: true });
  addEventListener("resize", update);
  update();
})();
