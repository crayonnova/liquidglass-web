// Docs shell for Liquidglass-web: nav filter, theme, live previews with a Code tab, and the two slider-driven demos.
(() => {
  const BASE = ""; // docs/index.html is the only page
  const SCENES = {
    glow: "Glow", prism: "Prism", ribbons: "Ribbons",
  };
  const h = (html) => Object.assign(document.createElement("template"), { innerHTML: html.trim() }).content.firstElementChild;
  const refit = (el) => window.Liquidglass?.refit(el);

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

  // the nav filter: hides rows, and groups with none left
  const none = wrapper.querySelector(".site-none");
  search.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    const shown = new Set();
    for (const item of wrapper.querySelectorAll(".site-list .lg-sidebar-menu-item")) {
      const hit = item.textContent.toLowerCase().includes(q);
      item.hidden = !hit;
      if (hit) shown.add(item.closest(".lg-sidebar-group"));
    }
    for (const g of wrapper.querySelectorAll(".site-list .lg-sidebar-group")) g.hidden = !shown.has(g);
    none.hidden = shown.size > 0;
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

  // The section being read: its name comes into the bar once its heading has gone up under it, as a large title does
  // in a navigation bar, and its row in the sidebar is the selected one.
  {
    const bar = document.getElementById("bar");
    const title = bar.querySelector(".site-title");
    const text = title.querySelector(".lg-toolbar-title-text");
    const sections = [...document.querySelectorAll(".site-page > .page")];
    let current = null, queued = false;
    const update = () => {
      queued = false;
      const under = bar.offsetHeight;
      let s = sections[0];
      for (const x of sections) if (x.getBoundingClientRect().top <= under + 1) s = x; else break;
      const heading = s.querySelector(".section-title");
      if (s !== current) {
        current = s;
        text.textContent = heading.textContent;
        if (sidebar.getAttribute("data-value") !== s.id) sidebar.setAttribute("data-value", s.id);
      }
      const gone = heading.getBoundingClientRect().bottom < under;
      title.toggleAttribute("data-named", gone);
      title.setAttribute("aria-hidden", String(!gone));
    };
    // capture: whichever element scrolls the page, its scroll reaches here
    document.addEventListener("scroll", () => queued || ((queued = true), requestAnimationFrame(update)), { capture: true, passive: true });
    addEventListener("resize", update);
    update();
  }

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
  document.querySelectorAll(".code").forEach(copyButton);

  // ---- previews
  // One page holds every example, so each is set up (its glass, its scripts, its backdrop) only as it comes near the
  // screen. ponytail: set up once and kept; tear down far-off ones if a long scroll ever gets heavy.
  const near = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && (near.unobserve(e.target), e.target.mount())),
    { rootMargin: "600px 0px" },
  );
  const rerun = (scope) => {
    // Scripts cloned out of a template are inert: replace each with a live copy.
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
      (bleed ? stage : stage.querySelector(".preview-content")).append(content);
      rerun(stage);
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

  document.querySelectorAll("template.example").forEach((t) => {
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

  // ---- slider-driven demos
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
  document.querySelectorAll('[data-widget="lens"]').forEach((slot) => {
    const v = Object.fromEntries(LENS.map((s) => [s.name, s.from]));
    const lens = h(`<div class="lg-glass lens" role="img" tabindex="0" aria-label="Lens. Move it with the arrow keys."></div>`);
    let x = 0, y = 0, held = false, grab = [0, 0];
    const paint = () => {
      lens.style.cssText = `width:${v.size}px;height:${v.size}px;border-radius:50%;cursor:${held ? "grabbing" : "grab"};touch-action:none;translate:${x}px ${y}px;scale:${held ? 1.06 : 1};transition:scale .45s cubic-bezier(.3,1.4,.5,1);--lg-glass-depth:${v.depth};--lg-glass-bend:${v.bend};--lg-glass-dispersion:${v.dispersion};--lg-glass-zoom:${v.zoom + (held ? 0.16 : 0)};--lg-blur:${v.blur}px;--lg-filter:saturate(1);--lg-glass:rgb(255 255 255 / 0.03);--lg-rim-shine:${held ? 1 : 0.8}`;
      refit(lens);
    };
    const keep = (nx, ny) => {
      // stay on the picture: glass reaching past it has something else behind it and stops bending
      const room = lens.offsetParent?.getBoundingClientRect();
      if (!room) return [nx, ny];
      const cx = lens.offsetLeft + lens.offsetWidth / 2, cy = lens.offsetTop + lens.offsetHeight / 2;
      const lim = (c, n, half, size) => Math.min(Math.max(n, half + 4 - c), size - half - 4 - c);
      return [lim(cx, nx, v.size / 2, room.width), lim(cy, ny, v.size / 2, room.height)];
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
    const code = () => `<div class="lg-glass" aria-hidden="true" style="
  width: ${v.size}px; height: ${v.size}px; border-radius: 50%;
  --lg-glass-depth: ${v.depth}; --lg-glass-bend: ${v.bend};
  --lg-glass-dispersion: ${v.dispersion}; --lg-glass-zoom: ${v.zoom};
  --lg-blur: ${v.blur}px; --lg-glass: rgb(255 255 255 / 0.03)"></div>
<!-- over an element marked data-liquidglass-backdrop -->`;
    const fig = figure({ content: lens, code, scene: "ribbons", height: +slot.dataset.height });
    paint();
    slot.replaceWith(settingsRow(LENS, (name, value) => { v[name] = value; paint(); fig.refreshCode(); }), fig);
  });

  document.querySelectorAll('[data-widget="corners"]').forEach((slot) => {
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
})();
