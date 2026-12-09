// jsdom smoke runner. Usage:
//   bun tools/smoke.mjs <module…>              run tools/smoke/<module>.mjs
//   bun tools/smoke.mjs --examples <slug|name…> mount docs examples, check every component set up
// LG_IIFE (default dist/liquidglass.iife.js) picks the classic bundle the tests load, e.g.
//   LG_IIFE=dist/liquidglass.iife.min.js bun tools/smoke.mjs --examples button
// A core bundle (dist/liquidglass.core.iife*.js) checks the core registry (src/core.ts), and its --examples run skips
// examples that use a full-only component (dialog, menu, toolbar, sidebar, scroll area, combobox). Core modules: segmented, select, stepper, tab-bar, rename.
import { JSDOM, VirtualConsole } from "jsdom";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(here, "..");

const args = process.argv.slice(2);
const examplesMode = args[0] === "--examples";
const targets = examplesMode ? args.slice(1) : args;
if (!targets.length) (console.error("usage: smoke.mjs <module…> | --examples <slug…>"), process.exit(2));

// ---- freshness: the bundle must not be older than the sources
const bundle = resolve(REPO, process.env.LG_IIFE || "dist/liquidglass.iife.js");
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
// All four shipped classic bundles, and the one under test, must be no older than src/
const bundles = [...new Set([...["dist/liquidglass.iife.js", "dist/liquidglass.iife.min.js", "dist/liquidglass.core.iife.js", "dist/liquidglass.core.iife.min.js"].map((p) => join(REPO, p)), bundle])];
const sources = walk(join(REPO, "src"));
for (const b of bundles) {
  if (!existsSync(b)) (console.error(`${b} is missing: run bun run build`), process.exit(2));
  const built = statSync(b).mtimeMs;
  const stale = sources.filter((f) => statSync(f).mtimeMs > built);
  if (stale.length) (console.error(`${b.replace(REPO + "/", "")} is older than ${stale[0]} (+${stale.length - 1} more): run bun run build`), process.exit(2));
}
const code = readFileSync(bundle, "utf8");

const PHOTO = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

/** A fresh jsdom with the shims glisse's test/setup.ts used, the bundle evaluated, errors collected. */
async function boot() {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (e) => {
    if (/Not implemented/.test(e.message)) return;
    errors.push(`jsdomError: ${e.detail?.message ?? e.stack ?? e.message}`);
  });
  virtualConsole.on("error", (...a) => errors.push("console.error: " + a.join(" ")));
  const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", {
    pretendToBeVisual: true,
    runScripts: "outside-only",
    url: "http://localhost/",
    virtualConsole,
  });
  const w = dom.window;
  w.addEventListener("error", (e) => errors.push(`error event: ${e.message}`));

  // shims (from glisse's test/setup.ts)
  w.matchMedia ??= (query) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} });
  // a control rehearses its first lift only where it's laid out, which jsdom never says it is
  w.Element.prototype.getClientRects = () => [new w.DOMRect()];
  w.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  w.Element.prototype.setPointerCapture ??= function () {};
  w.Element.prototype.releasePointerCapture ??= function () {};
  w.Element.prototype.hasPointerCapture ??= () => false;
  w.HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  w.HTMLDialogElement.prototype.close ??= function () {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new w.Event("close"));
  };
  // popover stand-ins (jsdom has none): toggle :popover-open-ish state via an attribute
  const P = w.HTMLElement.prototype;
  P.showPopover ??= function () { this.setAttribute("data-popover-open", ""); this.dispatchEvent(new w.Event("toggle")); };
  P.hidePopover ??= function () { this.removeAttribute("data-popover-open"); this.dispatchEvent(new w.Event("toggle")); };
  // jsdom's default sheet hides every [popover] (display:none), which also makes it unfocusable: a shown one must not be
  w.document.head.insertAdjacentHTML("beforeend", "<style data-shim>[popover][data-popover-open]{display:block}</style>");
  P.togglePopover ??= function () { return this.hasAttribute("data-popover-open") ? (this.hidePopover(), false) : (this.showPopover(), true); };
  // jsdom doesn't reflect `inert`; understudy() sets it and index.ts finds copies by [inert]
  if (!("inert" in P))
    Object.defineProperty(P, "inert", {
      get() { return this.hasAttribute("inert"); },
      set(v) { this.toggleAttribute("inert", !!v); },
    });

  // count rAF calls (leak check)
  const stats = { raf: 0 };
  const raf = w.requestAnimationFrame.bind(w);
  w.requestAnimationFrame = (cb) => (stats.raf++, raf(cb));

  w.eval(code);
  if (w.document.readyState !== "complete") await new Promise((r) => w.addEventListener("load", r));
  return { w, errors, stats };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function helpers(w, roots) {
  const frame = () => new Promise((r) => w.requestAnimationFrame(() => r()));
  return {
    async mount(html) {
      const root = w.document.createElement("div");
      root.innerHTML = html.replaceAll("PHOTO", PHOTO);
      w.document.body.append(root);
      roots.push(root);
      await wait(0); // the MutationObserver sets it up
      return root;
    },
    wait,
    async frames(n = 1) { for (let i = 0; i < n; i++) await frame(); },
    fire(el, type, init = {}) {
      const base = { bubbles: true, cancelable: true, composed: true, ...init };
      const C = /^pointer/.test(type) ? w.PointerEvent ?? w.MouseEvent
        : /^key/.test(type) ? w.KeyboardEvent
        : /^(click|mouse|contextmenu|dblclick)/.test(type) ? w.MouseEvent
        : w.Event;
      const ev = new C(type, base);
      el.dispatchEvent(ev);
      return ev;
    },
    assert(cond, msg = "assertion failed") { if (!cond) throw new Error(msg); },
  };
}

/** After a module: remove what it mounted, let things settle, then rAF calls must stop. */
async function leakCheck(w, roots, stats) {
  for (const r of roots) r.remove();
  await wait(1000);
  const before = stats.raf;
  await wait(500);
  const grew = stats.raf - before;
  if (grew > 0) throw new Error(`leak: ${grew} requestAnimationFrame calls in 500ms after the root was removed`);
}

// ---- REGISTRY selectors, read from src/index.ts (full) and src/core.ts (core)
const registryOf = (file) => {
  const src = readFileSync(join(REPO, file), "utf8");
  const block = /const REGISTRY[^=]*=\s*\[([\s\S]*?)\n\];/.exec(src)?.[1] ?? "";
  const sels = [...block.matchAll(/^\s*\[\s*"([^"]+)"\s*,/gm)].map((m) => m[1]);
  if (!sels.length) (console.error(`could not read REGISTRY from ${file}`), process.exit(2));
  return sels;
};
const FULL = registryOf("src/index.ts");
const CORE = registryOf("src/core.ts");
const CORE_TIER = /\.core\.iife/.test(bundle);
const SELECTORS = CORE_TIER ? CORE : FULL;
// selectors only the full tier sets up: an example that has one is not expected to work on a core bundle
const FULL_ONLY = FULL.filter((s) => !CORE.includes(s));

let failed = 0;
const report = (name, err) => {
  if (err) (failed++, console.log(`FAIL ${name}: ${err.stack?.split("\n").slice(0, 3).join(" | ") ?? err}`));
  else console.log(`PASS ${name}`);
};

if (!examplesMode) {
  for (const name of targets) {
    const { w, errors, stats } = await boot();
    const roots = [];
    try {
      const modPath = [join(REPO, "tools/smoke", name + ".mjs"), join(here, "smoke", name + ".mjs")].find(existsSync);
      if (!modPath) throw new Error(`no module tools/smoke/${name}.mjs`);
      const mod = await import(pathToFileURL(modPath).href);
      await mod.default(w, helpers(w, roots));
      await wait(0);
      if (errors.length) throw new Error("collected errors: " + errors.join(" ; "));
      await leakCheck(w, roots, stats);
      if (errors.length) throw new Error("collected errors after teardown: " + errors.join(" ; "));
      report(name);
    } catch (e) {
      report(name, e);
    }
    w.close();
  }
} else {
  const { EXAMPLES } = await import(pathToFileURL(join(REPO, "docs/examples.mjs")).href);
  const components = JSON.parse(readFileSync(join(REPO, "docs/data/components.json"), "utf8"));
  for (const t of targets) {
    const names = components[t] ? components[t].examples.map((e) => e.name) : [t];
    for (const name of names) {
      const { w, errors } = await boot();
      const roots = [];
      try {
        if (!(name in EXAMPLES)) throw new Error(`no example "${name}" in docs/examples.mjs`);
        const h = helpers(w, roots);
        const root = await h.mount(EXAMPLES[name]);
        await h.frames(3);
        if (CORE_TIER && root.querySelector(FULL_ONLY.join(","))) {
          console.log(`SKIP example ${name}: needs the full tier`);
          w.close();
          continue;
        }
        const missing = [...root.querySelectorAll(SELECTORS.join(","))].filter(
          (el) => !el.closest("[inert],template") && !el.hasAttribute("data-lg-ready"),
        );
        if (missing.length) throw new Error(`${missing.length} not set up: ` + missing.map((e) => e.outerHTML.slice(0, 70)).join(" ; "));
        if (errors.length) throw new Error("collected errors: " + errors.join(" ; "));
        report(`example ${name}`);
      } catch (e) {
        report(`example ${name}`, e);
      }
      w.close();
    }
  }
}
console.log(failed ? `${failed} FAILED` : "all passed");
process.exit(failed ? 1 : 0);
