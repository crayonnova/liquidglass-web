> Project renamed to **Liquidglass-web** (2026-12-08), forked from Glisse; older sections say "Glisse"/"vanilla port" and use the old names `window.Glisse`, `dist/glisse.*`, `data-glisse-*`. The current names are `window.Liquidglass`, `dist/liquidglass.*`, `data-liquidglass-*`.
>
> **Independent of upstream** (2026-12-08): `vendor/glisse`, `/tmp/glisse-ref`, `tools/setup.sh` and `tools/ref-markup.tsx` are gone. The stylesheet is `src/styles.css`, the build is `bun run build` (`build.ts`), smoke tests run in place (`bun tools/smoke.mjs`), and the Agent skill page was removed. Older sections that mention them are history.
>
> **One docs page** (2026-12-08, `45f93dd`): `docs/components/*.html`, `docs/installation.html`, `docs/theming.html` and `docs/pages.js` are gone. `node docs/build.mjs` writes only `docs/index.html`, with one section per topic (it prints `sections: 26`). Older mentions of "27 pages" and per-page URLs are history. CI runs in `nix develop` (`flake.nix`) and no longer clones upstream.
>
> **Backdrops** (2026-12-09, uncommitted, see Phase 4): `ventura`, `sonoma`, `ipad`, `sky` (`.jpg`) were replaced by `glow`, `prism`, `ribbons` (`.webp`, with `-thumb.jpg` swatches). Older mentions of the old scene names are history.

# PLAN: Glisse → vanilla CSS + JS (for barebones `.html`)

> ~~On approval, first copy this file to `PLAN.md` so the implementing agent has it there.~~ (done)

## Context

[Glisse](https://glisse.kelvinzhang.com) (npm `glisse@1.0.2`, MIT, repo `github.com/0kzh/glisse`, tag `v1.0.2`) is a React version of Apple's Liquid Glass. The user wants to use it in a plain `.html` file: one `<link>` and one `<script>`, with no React and no build step on their side.

### Feasibility: high. Why:
- **The glass engine is already plain DOM code.** `src/internal/{svg,spring,layout,lens,optics,drawn,refraction,press}.ts` (~4.3k lines) build SVG `feDisplacementMap` filters, WebGL2/canvas lenses for WebKit, rim-light PNGs and spring physics, all on real DOM elements. React shows up in only 3 places:
  - `useLayout`, an alias for `useLayoutEffect`, in `layout.ts`
  - `useRefraction(ref, selection, bendsBackdrop)` in `refraction.ts`
  - `usePress(ref, active)` in `press.ts`

  Each one is just setup code plus a cleanup function inside an effect.
- **The CSS already works without React.** `src/styles.css` is class- and attribute-based (`.lg-glass.lg-button[data-variant=filled]`, `--lg-*` variables, `[data-theme]`, `@supports`, reduced-motion/transparency queries). It can be shipped unchanged as `glisse.css`.
- **Components render native elements**: `<button>`, `<input type=range|checkbox|radio>`, `<select>`, `<dialog>`. Accessibility and form submission come from the browser for free.
- **Browser behaviour stays the same as the original.** Chromium bends the live page through an SVG filter used in `backdrop-filter`. Safari and Firefox bend only elements marked `data-glisse-backdrop` (redrawn via WebGL/canvas). Elsewhere they show frost plus the rim light. Backdrop images must be same-origin or CORS-enabled.

### Decisions (confirmed with user)
- **API:** classes + data attributes on native markup. `glisse.js` sets elements up automatically, including ones added later.
- **Scope:** core plus simple components only. Glass, Button, Spinner, Progress, Checkbox, RadioGroup, Input, SearchField, Switch, Slider, SegmentedControl, Dialog.
  - **Out of scope:** Sheet, Sidebar, Combobox, ContextMenu, Menu, Modal, TabBar, Toolbar, ScrollArea, Select, Stepper.

## Approach: extract the engine, don't rewrite it

Port the TS source, not the bundled dist: it's typed and split into modules. Bundle once with esbuild to make a single `glisse.js`. The user never runs a build; the output files are committed.

### Output layout (`/liquidglass/`)
```
vendor/glisse/        # git clone --depth 1 --branch v1.0.2 (reference only, untouched)
src/
  engine/             # copied verbatim from vendor/glisse/src/internal/, minus React
  components/         # one small file per component: enhance(el) → cleanup
  index.ts            # registry + auto-init
dist/glisse.js        # esbuild output (ESM, also works as a plain <script type=module>)
dist/glisse.css       # = vendor/glisse/src/styles.css, copied
demo/index.html       # every component over a background image, light/dark toggle
LICENSE               # keep Glisse's MIT notice + Kelvin Zhang copyright
```

### Step 1: Remove React from the engine
1. Copy `vendor/glisse/src/internal/{cx,layout,spring,svg,lens,optics,drawn,refraction,press,controllable}.ts` → `src/engine/`.
2. `refraction.ts`: turn `useRefraction(ref, selection, bendsBackdrop)` into `refract(el, {selection=false, bendsBackdrop=true}) → {refit(), stop()}`.
   - Merge its two `useLayout` bodies, in order (attribute/rim setup, then the observer setup).
   - The `useRef` `refit` becomes a local variable.
   - The trailing `useEffect(() => refit.current?.())` (refit after every render) becomes the returned `refit()`. Components call it after they change markup themselves.
3. `press.ts`: turn `usePress(ref, active)` into `press(el) → stop`. The effect body becomes the function body; its cleanup becomes `stop`.
4. Delete `useLayout` from `layout.ts`. `controllable.ts` (`useControllable`) is React state, so drop it. Vanilla state lives in DOM attributes (see Step 3).
5. Delete `styles.ts` (`insertStyles`). The CSS ships as a file. Optional: also export `injectStyles()` for single-file use. Skip unless asked.
6. Check: `grep -rn "react" src/engine` returns nothing.

### Step 2: Auto-init (`src/index.ts`, ~40 lines)
- Keep a registry of `selector → enhance(el) => cleanup`, e.g. `'.lg-button': button`, `'.lg-switch': switch_`, `'.lg-glass:not(.lg-button)…': glass`.
- On `DOMContentLoaded`, set up every match. One `MutationObserver` on `document.documentElement` (childList, subtree) sets up added nodes and runs cleanups for removed ones. Track them in `WeakMap<Element, cleanup>`, marked with a `data-lg-ready` attribute.
- Export `{ enhance(root), destroy(el), refit(el) }` on `window.Glisse` and as ESM exports, for people who add markup by hand.
- `// ponytail:` One global MutationObserver. It's fine for normal pages. If it ever shows up in profiles, filter on class names before calling `querySelectorAll`.

### Step 3: Components (one file each, simple → harder)
Pattern: **markup is the API, attributes are the state, and events are native `change`/`input` or a `CustomEvent`.**
- `checked` / `value` live on `aria-checked`, `data-value` or the native input.
- On user changes, dispatch a bubbling `CustomEvent('lg:change', {detail: value})`, plus a native `change` where it fits.
- To get the exact markup for each component, render it once with `react-dom/server` `renderToStaticMarkup` in a throwaway Node script against `vendor/glisse` (dev-only, not shipped). Document that HTML in the README.
- For each component, port its `useEffect`/`useLayout` bodies from `vendor/glisse/src/<name>.tsx` into `enhance(el)`:

| Component | Source | Port work |
|---|---|---|
| Glass | `glass.tsx` (23 lines) | `refract(el)`. If `data-interactive` is set, also `press(el)`. `data-tint` → `--lg-tint` (CSS already handles it). |
| Spinner, Progress, Checkbox, RadioGroup | tiny `.tsx` | Markup + CSS only. Progress needs `aria-valuenow` → `--lg-progress`. Checkbox `indeterminate` attribute → set the `.indeterminate` property. |
| Input, SearchField | `input.tsx`, `search-field.tsx` | `refract` on the field's glass. Clear button: clear the input, focus it, dispatch `input`. |
| Button | `button.tsx` (126) | `press` + `refract`. `data-loading` → insert the spinner markup and set `aria-busy`, and block clicks. `// ponytail:` skip the width-morph and spin springs (they're polish). Add them when someone notices the jump. |
| Switch | `switch.tsx` (282) | Port the drag/toggle logic and springs. Toggle `aria-checked` on click, Space and drag-release. |
| Slider | `slider.tsx` (213) | Keep the native `<input type=range>` as the source of truth. Port the thumb-lens and spring logic. Listen to `input`. |
| SegmentedControl | `segmented-control.tsx` + `internal/segments.tsx` (~500) | The hardest one in scope. Port the thumb positioning and the lift-into-lens on drag, using `refract(thumb, {selection:true})`. Markup is radio-group style buttons with `role=radio`, so keep arrow-key handling. |
| Dialog | `dialog.tsx` + `internal/modal.ts` | Native `<dialog class="lg-dialog">`. `showModal()` / `close()`. Port the open/close animation and click-outside handling. `data-dismissible="false"` blocks Escape (`cancel` event `preventDefault`). Export `Glisse.open(dialog)` / `.close()`, or document `dialog.showModal()` directly if no animation code is needed. |

### Step 4: Build
- `npx esbuild src/index.ts --bundle --format=esm --minify --outfile=dist/glisse.js`. Also emit an unminified `dist/glisse.dev.js` for debugging.
- `cp vendor/glisse/src/styles.css dist/glisse.css`.
- Put both commands in a 2-line `build.sh`. Don't add a package.json unless esbuild needs one: `npx` is enough.
- The CSS still styles the out-of-scope components' classes. That's harmless; don't trim it.

## Verification
1. **Engine check:** `grep -rn "from \"react" src/` returns nothing, and `dist/glisse.js` contains no `react`.
2. **Demo page:** serve with `python3 -m http.server` (it can't be file://: the canvas reads pixels and needs same-origin). `demo/index.html` shows:
   - a large `<img data-glisse-backdrop>` with each in-scope component over it
   - a `data-theme` toggle
   - a button that adds a new `.lg-button` at runtime, to prove auto-init works on new elements
3. **Visual parity:** build a reference page from the Glisse docs site (`vendor/glisse/site`, `npm run dev` on :5199), or a tiny React page using `glisse`.
4. **Cross-browser (the user tests):** Chromium-based browsers (bend the live page too) and Firefox or WebKit (bends only marked backdrops, frost elsewhere). No console errors in any of them.
5. **Behaviour:** keyboard-only pass on each component (Tab, Space/Enter, arrows on Slider and Segmented, Escape on Dialog). Switch, Slider, Checkbox and Radio values submit through a `<form>`. `lg:change` fires with the right `detail`.
6. **Cleanup:** remove a component from the DOM and confirm no running rAF loops or observers are left behind. Check in DevTools Performance, or count `requestAnimationFrame` calls by wrapping it.

## Out of scope / later
Menu, Modal, Sheet, Sidebar, Combobox, ContextMenu, TabBar, Toolbar, ScrollArea, Select, Stepper. They follow the same pattern (markup + `enhance(el)` ported from the matching `.tsx`), so add them one at a time when needed.

---

# Phase 2: Docs site (vanilla replica of glisse.kelvinzhang.com)

> ~~On approval, append this section to `PLAN.md`.~~ (done)

## Context
Phase 1 is done: `dist/glisse.{js,css}` ships Glass, Button, Spinner, Progress, Checkbox, RadioGroup, Input, SearchField, Switch, Slider, SegmentedControl and Dialog.

Now rebuild the official docs (source: `vendor/glisse/site/src/`) as plain static HTML that uses only the ported files. It should prove the port works and give vanilla users the same reference.
- Same pages, sections and order as the original, each with a live demo and a Code tab.
- Components that aren't ported get a nav entry and a stub page marked **WIP**.

## Source map (read these; don't guess content)
- **Routes and nav order:** `pages/pages.tsx`, `SECTIONS`.
  - Getting started: Introduction `/`, Installation, Theming, Agent skill.
  - Components, in the `COMPONENTS` key order: glass, button, switch, slider, segmented-control, tab-bar, menu, context-menu, sheet, dialog, modal, sidebar, toolbar, scroll-area, input, search-field, checkbox, combobox, radio-group, stepper, select, progress, spinner.
- **Per-component content:** `COMPONENTS[slug]`, which holds `title`, `lead`, `usage`, `examples[]` (`name`, `title`, `text`, `scene`, `height`) and `props[]`. Rendered by `Component()`: examples, then "Usage" after the first example, then "Props".
- **Getting-started pages:**
  - `Introduction()`: tab-bar demo plus `LensDemo`.
  - `Installation()`
  - `Theming()`: TOKENS table, press, corners and refraction demos.
  - `Skill()`
  - `Backdrops()`: the last section of the Glass page.
- **Demos:** `examples/<name>.tsx`. Every example used by a **ported** page imports only ported components (checked: glass, glass-lens, glass-tint, backdrop, lens, button, button-icon, press, corners, refraction, switch, slider, segmented-control, dialog, input, input-trailing, search-field, search-field-shortcut, checkbox, radio-group, progress, spinner, spinner-button).
- **Layout and styles to reuse:** `ui/page.tsx` (Page and Props table), `ui/preview.tsx` (Preview/Code tabs, backdrop swatches), `ui/code.tsx` (copy button), `site.css`. The site is MIT, same repo; keep the attribution.

## Output
```
docs/
  index.html                  # Introduction
  installation.html  theming.html  skill.html
  components/<slug>.html      # one per COMPONENTS key (23), WIP stubs included
  site.css                    # adapted from vendor/glisse/site/src/site.css
  site.js                     # nav, previews, code tabs, copy, theme toggle (~150 lines)
  backdrops/*.webp            # our own generated backgrounds (see Constraints)
```
Static files only: no router, no build step. Load order on each page: `../dist/glisse.css`, `site.css`, `site.js` (classic script), then `../dist/glisse.js` (module).

## How it works
1. **Shell (no Sidebar/Toolbar port needed).**
   - The original chrome uses Sidebar, Toolbar and ScrollArea, which aren't ported. Rebuild it as plain HTML: a fixed left `<nav>` on a `.lg-glass` panel, a top bar with the theme toggle and GitHub link, and the `<article class="page">` content.
   - `site.js` builds the nav from one `PAGES` array (`{ section, title, href, wip }`), so the 27 HTML files don't each carry nav markup.
   - It marks the current page with `aria-current` and adds a `<span class="wip">WIP</span>` badge after the title of unported entries.
   - It runs the "Find a page" filter on the nav, using a ported `.lg-input.lg-search` with the `/` shortcut, as in `app.tsx` `Search`.
   - Mobile: the nav collapses behind a button below 768px (CSS plus one toggle).
2. **Demos: write the markup once, show it twice.** Each example is a `<template class="example" data-scene="sonoma" data-height="320">` holding the vanilla HTML.
   - `site.js` turns it into the Preview figure. That means:
     - a bar with a ported `.lg-segmented` Preview/Code switch;
     - backdrop swatches;
     - a stage holding `<img data-glisse-backdrop>` plus the cloned template content;
     - a `<pre><code>` with the template's `innerHTML`, dedented, as the Code tab.
   - `<script>`s cloned out of a template may not run. After cloning, replace each with a fresh `document.createElement("script")` carrying the same `textContent`, scoped as `{ const root = <stage>; … }` so demos don't collide.
   - Template content is inert, so glisse never touches the source copy. The cloned copy is set up automatically by the MutationObserver.
   - The Code tab therefore always matches the demo exactly. No syntax highlighter: plain `<pre>` with the copy button (`navigator.clipboard`).
   - The stage gets `data-theme="dark"` over a picture, unset on the plain scene, as in `Preview`.
   - **Scene changes:** swap the `<img>` src. The engine watches `data-glisse-backdrop` elements and refits on its own; verify this.
3. **Translating an example.** Convert each `examples/<name>.tsx` to the Phase 1 markup listed in README.md, for example:
   - `<Glass variant="clear" interactive style={card}>` becomes `<div class="lg-glass" data-variant="clear" data-interactive style="…">`
   - `<Switch defaultChecked>` becomes `<button class="lg-switch" role="switch" aria-checked="true">`
   - Handlers in demos become a few lines of inline `<script>` inside the template, kept inside the template so the Code tab shows them too. Examples: Dialog open buttons, `spinner-button` toggling `data-loading`, `refraction` toggling `data-glisse-refraction`.
4. **Usage block.** Rewrite each ported page's `usage` string as the minimal vanilla snippet (link and script tags plus the element markup), not the React import.
5. **Props tables become "Attributes" tables.**
   - Same columns (Attribute / Type / Default), mapping React props to the vanilla API: `variant`→`data-variant`, `checked`→`aria-checked`, `onValueChange`→`lg:change` event (`event.detail`), `value`→`data-value` or the native input, and so on.
   - Drop rows the port doesn't support, and list them under "Not yet supported" so nothing is silently missing. Examples: Button `icon` as a prop (it's an `<svg>` child here), Input `trailing` if it isn't ported.
6. **Interactive sections.**
   - **`LensDemo`** (Introduction, Glass "lens" section): a Glass lens over a backdrop plus ported Sliders. On slider `input`, set `--lg-glass-depth` / `--lg-glass-bend` / `--lg-glass-zoom` on the glass and call `Glisse.refit(glass)`.
   - **Theming TOKENS table:** static HTML from the `TOKENS` array.
7. **WIP stub pages** (tab-bar, menu, context-menu, sheet, modal, sidebar, toolbar, scroll-area, combobox, stepper, select):
   - title plus a WIP badge, and the original `lead`;
   - a placeholder stage saying "Not ported to vanilla yet", over a backdrop;
   - the original props table as read-only reference, labelled "React API (for reference)";
   - a link to the original page `https://glisse.kelvinzhang.com/docs/components/<slug>`.
   - The tab-bar demo on Introduction is replaced by the same WIP placeholder; `LensDemo` stays.

## Prerequisites (small Phase 1 fixes this phase needs)
- **Add `refit(el)` to `src/index.ts`.** README already documents `Glisse.refit`, but it doesn't exist. Have the glass/button/input `enhance` record `r.refit` in a `WeakMap<Element, () => void>` and export `refit(el)`. LensDemo depends on it.
- **Expose the API on `window`.** Set `window.Glisse = { enhance, destroy, refit }` from the ESM build too, so inline demo scripts work without imports.

## Constraints
- **Backdrop pictures:** the original site's backdrops are Apple's desktop pictures (Ventura, Sonoma, iPadOS, Sky). They're Apple's copyright, not covered by the MIT licence, so don't copy them.
  - Generate 4 of our own, similar in feel (dark, colourful, 16:10, ~1600×1000), with ImageMagick into `docs/backdrops/`, using the same method as `demo/bg.jpg`. Keep the scene keys so `data-scene` values map 1:1.
  - Also generate a small thumb per backdrop for the swatches.
- **Copy:** reuse the docs text (MIT), but rewrite anything React-specific: hooks, `onValueChange`, `npm install`, "Requires React 18". Installation becomes "download `dist/` or use a CDN path, add two tags".
- **Fonts:** the original uses Geist via npm `@fontsource`. Use a `system-ui` stack; don't add a dependency.
- **Glass budget:** each preview holds a few glass elements, and a page holds at most about 4 previews. That's fine, since the engine fits lazily when idle and on screen. Don't build a single all-in-one page.

## Verification
1. Serve the repo root (`npx http-server -c-1 .`), open `/docs/index.html`, and click through every nav entry. There should be no 404s, every unported entry should show WIP, and the nav filter and `/` shortcut should work.
3. On each preview:
   - Preview/Code switch works, and the Code text matches the rendered markup and pastes into a blank `.html` that works.
   - Copy button works.
   - Swatches change the backdrop, and the glass refits (the bend follows the new picture).
4. LensDemo sliders visibly change the lens (needs `refit`).
5. The theme toggle flips `data-theme` on `<html>` and persists in `localStorage` (`glisse-theme`), as in the original.
6. No console errors on any page (use a `window.__errs` error-capture script while testing; remove it afterwards).

## Status
- **Phase 1:** core implemented. Still open: verification items 3-6 (parity, other browsers, keyboard/forms, cleanup).
- **Phase 2:** implemented (`refit`/`window.Glisse` added; `enhance` skips the engine's inert clones). Still open: side-by-side comparison with the original site.
- **Phase 3: complete (planned 2026-12-08; P3-1 to P3-7 done 2026-12-08).** Repo state at planning (snapshot, kept for history): `src/components/` = dialog, segmented, simple, slider, switch; `REGISTRY` had the 12 Phase 1 components; `PORTED` had 12 slugs; the 11 Phase 3 pages were WIP stubs. Repo state after P3-5 (kept for history): 15 component files; `REGISTRY` 21 entries (the "21" recorded after P3-4 was one too many: it was 20); `PORTED` 22 of 23; still WIP: the sidebar page and the Toolbar's `window` example. Repo state after P3-6 (kept for history): 16 component files; `REGISTRY` 28 entries; `PORTED` 23 of 23; 23 component pages, none WIP. Repo state now (after P3-7, re-counted 2026-12-08): `src/components/` = combobox, context-menu, dialog, menu, menu-rows, modal, scroll-area, segments, select, sheet, sidebar, simple, slider, stepper, switch, toolbar (16 files, unchanged); `REGISTRY` has 28 entries, the generic `.lg-glass` last (unchanged); `PORTED` has 23 of 23 slugs; `docs/` has 27 HTML pages (23 in `docs/components/`), none with a WIP badge; no `docs/try/` (optional `/try/modals` skipped). The docs shell is now built from the ported Sidebar, Scroll Area, Search Field and Toolbar. Typecheck (`bunx -p typescript@5.9.3 tsc -p .`) is clean. Brief order (details under "Phase 3 → Task order"):
  1. [x] **P3-1** Harness: reference markup + jsdom smoke runner (Step 0.1). Done 2026-12-08: `tools/setup.sh`, `tools/ref-markup.tsx`, `tools/smoke.mjs`, `tools/smoke/{segmented,dialog}.mjs`; src/vendor/dist untouched.
     - Verified: 29 files in `/tmp/glisse-ref/markup` (22 examples, open-state renders for modal, modal-parts, sheet, dialog, plus NOTE files for the click-mounted menu/context-menu/combobox cards; their line ranges are approximate). `bun /tmp/glisse-ref/smoke.mjs segmented dialog` and `--examples segmented-control dialog switch slider` pass. A broken assertion exits 1; a stale dist exits 2. tsc and `./build.sh` are clean.
     - Not verified: the leak check was never forced to fail. jsdom can't check layout, rendering, SVG filters, canvas or the top layer, and inline `<script>` in docs examples doesn't run under the harness.
     - Findings for later briefs: jsdom doesn't reflect `inert` (the harness shims it). Modal reuses `lg-sheet-*` classes and puts its bar after the content (`.lg-modal-card > .lg-scroll.lg-modal-scroll ... .lg-modal-footer, .lg-sheet-bar.lg-modal-bar`). The static open-state dialogs lack the `open` attribute.
  2. [x] **P3-2** Tier 1: Tab Bar, Select, Stepper, Toolbar + their docs, bleed previews, Introduction tab bar. Done 2026-12-08: `segmented.ts` renamed to `segments.ts` (`segmented` + `tabBar`); new `select.ts`, `stepper.ts`, `toolbar.ts` (`toolbar` + `toolbarGroup`); 5 new `REGISTRY` entries; `tools/smoke/{tab-bar,select,stepper,toolbar}.mjs`; docs `examples.mjs` and `build.mjs` (PORTED, USAGE, ATTRS, NOT_YET, missing-example guard, `bleed` passthrough, Introduction tab bar), `site.js` (bleed figure), `site.css` (`.preview-window`); `demo/index.html`, `README.md` and `dist/` rebuilt.
     - Verified (developer): tsc clean; `./build.sh` ok and fresh; `node docs/build.mjs` warns only about `window`; smoke `tab-bar select stepper toolbar segmented dialog` all PASS; `--examples` PASS for all except `window` (expected until P3-6, so `--examples toolbar` exits 1 until then); curl 200 on pages and assets. Enhanced DOM matches the reference markup, with documented differences: SearchField written as `.lg-search`, tabs carry no `data-value`, the toolbar wraps loose children in `.lg-toolbar-slot`.
     - Verified (main session): `?errs` empty on `docs/index.html` and `docs/components/{tab-bar,select,stepper,toolbar}.html`; demo sets up 37 elements; clicking a tab sets `data-value` to "library" and fires `lg:change` once; two clicks on Stepper + go 3 to 5 and the output updates; screenshots look right (tab bar on Ventura, select, stepper, toolbar).
     - Not verified: tab bar lens lift on a real pointer hold/drag, stepper hold-repeat, keyboard nav and select form reset in a real browser; the bleed `figure()` path (no example uses it yet); the Toolbar "In a window" example is a placeholder until P3-6 (renders as an empty backdrop).
     - Ponytails: none new. The existing `segments.ts` note ("tabs fixed at setup") now also covers the Tab Bar. NOT_YET covers the toolbar `items` array and `window`.
  3. [x] **P3-3** Tier 2: `engine/scroll.ts`, Scroll Area, `menu-rows.ts`, Menu, Context Menu + docs. Done 2026-12-08: new `src/engine/scroll.ts` (`scrollEdges(view, {bar, foot}) → stop`), `src/components/{menu-rows,scroll-area,menu,context-menu}.ts`, `tools/smoke/{scroll-area,menu,context-menu}.mjs`; `src/index.ts` (3 `REGISTRY` entries, `.lg-menu-surface` added to the glass `:not`, `enhance()` rescans once so component-created controls such as the Menu trigger get set up); docs `examples.mjs`, `build.mjs` (scroll-area notes rendered in vanilla form), `site.css` (`.context-area`); `demo/index.html`, `README.md`; `tools/smoke.mjs` shim `[popover][data-popover-open]{display:block}`; `dist/` rebuilt.
     - Verified (developer): tsc clean; build fresh; `node docs/build.mjs` warns only about `window`; smoke `scroll-area menu context-menu tab-bar select stepper toolbar segmented dialog` all PASS; `--examples scroll-area menu context-menu` (incl. menu-icons) PASS; curl 200. Enhanced DOM matches the reference markup (Scroll Area class order differs); open-state cards were checked against the upstream JSX, since no static render exists.
     - Verified (main session): re-ran tsc and the 9-module smoke, all PASS; `?errs` empty on menu, context-menu, scroll-area; the Menu trigger opens the card (`aria-expanded` true, `lg:open-change` true), clicking "Rename" fires `open:false` then `select:rename` and removes the card; a Context Menu right-click puts a visible popover card in `<body>` and Escape removes it; the Scroll Area view scrolls under the bar; screenshots look right.
     - Compare with the original site: the context-menu card top sat 16px above the click point (upstream offset, or measured mid-animation?); the scroll-area bar subtitle looks smeared by the softened content behind it (likely intended).
     - Not verified: Menu flip near the viewport bottom, `data-align="start"`, RTL; context-menu long press, Shift+F10, edge clamping, use inside a `<dialog>`; Safari/Firefox scroll-edge mode.
     - Ponytails: Menu and Context Menu have no first-open pre-draw; Scroll Area doesn't forward `aria-label` / `tabindex` to the view. Both are listed in NOT_YET and the README.
     - Deviation from brief: the context-menu card mounts in the nearest `<dialog>` when there is one (as upstream does), otherwise in `<body>`.
  4. [x] **P3-4** Tier 3: `engine/modal.ts` (Dialog refactor), Modal, Sheet + docs. Done 2026-12-08: new `src/engine/modal.ts` (`lock`, `AHEAD` and `hide` verbatim, `ahead()`, and an `overlay()` driver shared by Dialog, Modal and Sheet), `src/components/{modal,sheet}.ts`, `tools/smoke/{modal,sheet,ahead}.mjs`; `src/components/dialog.ts` rewritten onto the shared module (now fires `lg:open-change`); `src/index.ts`, `tools/smoke/dialog.mjs`, docs `examples.mjs` and `build.mjs`, `demo/index.html`, `README.md`; docs pages regenerated.
     - Main-session fix (Phase 2 bug): `docs/site.js` `rerun()` now wraps each re-run demo script in its own `{ }` block. Several examples on one page each declared `const box`, so every script after the first threw "Identifier 'box' has already been declared" and those buttons were dead. The jsdom harness can't catch this, because it doesn't run inline scripts.
     - Verified (developer): tsc clean; build fresh; `node docs/build.mjs` warns only about `window`; smoke `modal sheet ahead dialog scroll-area menu context-menu tab-bar select stepper toolbar segmented` (12 modules) all PASS; `--examples modal sheet dialog` (8 examples) PASS; curl 200. Open-state DOM matches the reference, with documented differences: class order `lg-modal lg-dialog`, author `data-*` kept, engine attributes, ids.
     - Verified (main session): re-ran tsc and the 12-module smoke, all PASS; before the site.js fix `?errs` showed the `box` redeclaration on modal and sheet, after it `?errs` is empty on modal, sheet and dialog; all 3 modal and 4 sheet examples open and close; Escape closes the modal and restores overflow; Modal over Sheet keeps overflow hidden until the sheet closes; setting `data-snap` from script moves the sheet (148px to 0.95); regression after the site.js change: spinner-button loading, the theming refraction toggle and the dialog example still work, no errors.
     - Not verified: sheet drag, flick-to-close and grabber with a real pointer; first-open "no hitch" by eye; full-width sheet visuals; modal-compact control sizing by eye. Known: `lg:change` doesn't fire on a programmatic `data-snap` write (drags only, as upstream).
     - Ponytails: removed Dialog's "first open may hitch" (comment, NOT_YET entry, README). New: Modal reads `data-title`, `data-close-button` and its parts at open, and doesn't hear an `open` attribute set from script after setup; Sheet reads `data-handle` and the snap count at open. Both are in NOT_YET and the README.
     - Deviations from brief: no JS size propagation. Upstream relies on CSS (`:is(…, .lg-dialog)[data-size]` sets `--lg-control-size`, which controls inherit; upstream's test asserts the button has no `data-size`), and the smoke test checks that contract. `.lg-modal-header` / `-title` / `-close` don't exist in `styles.css`; the modal bar uses the upstream classes, built from `data-title` / `data-close-button` plus an optional `.lg-sheet-action` child.
  5. [x] **P3-5** Tier 4a: Combobox + docs. Done 2026-12-08: new `src/components/combobox.ts`, `tools/smoke/combobox.mjs`; `src/index.ts` (`.lg-combobox` entry before `.lg-input`); `demo/index.html` (a section, plus a combobox inside a `data-size="sm"` Modal); docs `examples.mjs` (`combobox`, `combobox-modal`) and `build.mjs`; `README.md` ("Not ported" now lists only Sidebar); combobox page regenerated.
     - Markup: the author writes `div.lg-combobox` holding an `<input>` and a `<template>` of `<option value [disabled]>`. Enhancement generates `div.lg-glass.lg-input.lg-combobox-field`, the toggle and a hidden `<input name>`; the card is `popover="manual"` in `<body>` or the nearest `<dialog>`. State is `data-value`; events `lg:change` and `lg:open-change`. Size inside a Modal comes through CSS only.
     - Verified (developer): tsc clean; build fresh; `node docs/build.mjs` warns only about `window`; smoke `combobox modal sheet ahead dialog scroll-area menu context-menu tab-bar select stepper toolbar segmented` (13 modules) all PASS; `--examples combobox` (incl. combobox-modal) PASS; curl 200. The open DOM matches upstream's card and listbox structure.
     - Verified (main session): re-ran tsc and the 13-module smoke, all PASS; `?errs` empty; typing "a" opens a card in `<body>` with 6 filtered cities; picking Amsterdam fires `lg:change` once, sets the field and `data-value`, and removes the card; in combobox-modal, ArrowDown opens the list inside the dialog, drawn above the open Modal (screenshot); Escape closes only the list and the Modal stays open.
     - Not verified: open animation and the upward flip; disabled-option skipping and Tab-to-close in a real browser; 28px size inside a small Modal, by eye.
     - Ponytails (all in NOT_YET and the README): no first-open pre-draw (3 upstream ahead tests dropped); no custom filter (default only: label contains the text, any case); no `inputValue`/`onInputValueChange` or `icon`; the field text isn't re-read when only the `<template>` changes.
     - Deviation from brief: the author root is `div.lg-combobox`, not `.lg-glass.lg-input.lg-combobox`; the glass field wrapper is generated, as in the reference markup.
  6. [x] **P3-6** Tier 4b: Sidebar + docs + Toolbar's `window` example. Done 2026-12-08: new `src/components/sidebar.ts` (exports `sidebarProvider`, `sidebar`, `sidebarTrigger`, `sidebarGroup`, `sidebarItem`, `sidebarMenuButton`, `sidebarSubButton`), `tools/smoke/sidebar.mjs`; `src/index.ts` (7 entries before `.lg-slider`, so `.lg-sidebar-trigger` matches before `.lg-button`; the generic glass entry adds `:not(.lg-sidebar-panel):not(.lg-sidebar-tooltip)`); docs `examples.mjs` (the 4 sidebar examples and `window`), `build.mjs` (`sidebar` in PORTED with USAGE, ATTRS and a NOTES "Parts" table; the Toolbar `window` NOT_YET entry removed; scroll-area note rewritten; new `EXTEXT` map for 3 captions that `components.json` stores as React trees, which used to print `[object Object]`), `site.css` (`.demo-*` window styles, `--site-sidebar`, `--thread`, `--bubble`); `demo/index.html`, `README.md`.
     - Markup: the wrapper is `.lg-sidebar-wrapper` (state in `data-state`). Rows use `data-value`, or `data-active` when they have no value. Groups and rows use `data-collapsible`, `data-default-open` and `data-open`, and each fires its own bubbling `lg:open-change`, so listeners should check `e.target`.
     - Verified (developer): tsc clean; build fresh; `node docs/build.mjs` gives `pages: 27` with no missing-example warnings; smoke (14 modules) all PASS; `--examples sidebar toolbar` (incl. `window`) PASS; curl 200. Developer's own page checks: `?errs` empty on sidebar and toolbar; the 4 bleed previews render as windows; offcanvas collapses; icon mode goes 50px to 240px with a tooltip; at a 440px viewport the mobile overlay opens and Escape closes it; the `window` example's row press fires `lg:change` and Add opens the Sheet.
     - Verified (main session): re-ran tsc and the 14-module smoke, all PASS; docs build has 0 pages with a WIP badge; the sidebar trigger collapses (fires `lg:open-change` `false`) and re-expands (screenshots); the Toolbar `window` example renders as a full window and Add opens the Sheet; a **real Escape key press closes the Sheet** and unlocks the page (the developer's earlier failure was an artefact of its synthetic key event); `?errs` empty.
     - Not verified: real pointer, touch or hover (the developer only dispatched events); clicking the overlay scrim; light/dark parity and RTL; `side="end"` by eye; crossing between desktop and mobile with real resizing (only covered by a stub).
     - Ponytails (all in NOT_YET and the README): the tooltip is `data-tooltip` text only; `data-collapsible` and `data-side` are read at setup (the breakpoint is re-read on resize); no `render` prop; `preventDefault` on a row click can't cancel selection; a div group label turned into a button isn't restored on destroy.
     - Deviations from brief (the brief's guesses were wrong; marked as corrections under "Phase 3" step 4, the source map, Tier 4, "Decisions" and "Task order"): the provider class is `lg-sidebar-wrapper`, not `lg-sidebar-provider`; the mobile overlay stays inside the wrapper, because `styles.css` positions it absolutely there (not moved to `<body>`, no WeakMap); mobile is decided by the wrapper's own `offsetWidth` plus a ResizeObserver, not `matchMedia` (as upstream `vendor/glisse/src/sidebar.tsx` lines 93-101).
  7. [x] **P3-7** Part B wrap-up: dogfood the docs shell, README, full verification sweep (optional `/try/modals` skipped). Done 2026-12-08: `docs/build.mjs` `shell()` emits a static shell from the ported components (`div.lg-sidebar-wrapper.site` > `.lg-sidebar` with a header of brand, trigger and `.lg-search` filter, a `.lg-scroll-area.site-list` of groups and `a.lg-sidebar-menu-button` rows, and a footer; an inset with `.lg-toolbar.site-bar` (title, GitHub, theme) and `main.site-page`; the current page selected through the sidebar's `data-value`); `docs/site.js` (hand-built nav and bar removed; kept the theme toggle, nav filter with a "none" message, `/` shortcut (reopens a collapsed sidebar first), Escape to blur the filter, previews and widgets; added the upstream title reveal via IntersectionObserver); `docs/site.css` (old `.site-nav`, `.site-bar` and mobile-menu rules removed, vendor `.site*` rules ported, sidebar glass vars for light and dark); `README.md` ("Not ported" replaced by "Not yet supported", rebuilt from `grep -rn "ponytail:" src`; added the missing Slider `input.value`, Modal open-from-script and global MutationObserver entries).
     - Verified (developer, plus the harness): tsc clean; build fresh; `node docs/build.mjs` gives 27 pages, no warnings; smoke (14 modules) all PASS; `--examples` PASS for every slug; 0 WIP badges; curl 200 on all 27 pages and their assets; `?errs` empty with the correct `aria-current` on all 27; nav filter, `/` focus and theme persistence across reload work; the trigger collapses the sidebar; title reveal works; at a real 400px viewport the trigger opens the mobile overlay and Escape and a scrim click close it.
     - Verified (main session): re-ran tsc, the 14-module smoke and `--examples` for all slugs, all PASS; 0 WIP badges; desktop screenshots of the button and theming pages look right (glass sidebar with groups, selected row, toolbar with GitHub and theme, footer "Glisse by Kelvin Zhang"); `?errs` empty on button, theming and sheet; the trigger collapses the sidebar. Could NOT verify mobile or mid-range widths: the window manager ignores resizes (innerWidth stays 1553) and the tab reports `visibilityState: hidden`, so ResizeObserver only fires when a screenshot forces a frame (`data-mobile` appeared one frame late). An environment limit, not a bug: the resize code matches upstream.
     - Not verified: real pointer and hover; light theme versus upstream, RTL; WebKit/Firefox; reduced motion and contrast for the new chrome; the 861-1319px range (the `--site-clear` transition).
     - Ponytails (docs shell only): the brand is text, not the wordmark SVG; no per-page nav icons; no npm version chip; static multi-page navigation (full reloads); `/try/modals` skipped.
     - Deviation from plan: the page-level sidebar is `position: fixed`, because the library's wrapper sidebar is `absolute` and would scroll away with the page. PLAN.md didn't anticipate this.
- **Post-Phase 3 (2026-12-08): deployed, renamed, made independent of upstream, docs merged into one page. All committed, pushed and live** (re-checked 2026-12-09: `main` = `origin/main` at `45f93dd`).
  1. [x] **Deploy.** Public repo `crayonnova/liquidglass-web`; initial commit `3f51cf3` (author and committer the user, no Claude trailer). `.gitignore` excludes `vendor/`. `.github/workflows/pages.yml` clones upstream v1.0.2, builds, typechecks, generates the docs and deploys `dist/`, `docs/` and `demo/`. Live: https://crayonnova.github.io/liquidglass-web/
     - Superseded by `0dbdcf5`: the workflow now runs everything in `nix develop` (Determinate installer): `tsc -p .` and `bun run build`, `node docs/build.mjs` (fails on any `WARNING`), then every `tools/smoke` module and `--examples` for every `components.json` slug, against both `dist/liquidglass.iife.js` and `.iife.min.js`. Only a push to `main` assembles `_site/` (`dist docs demo` plus a redirect `index.html` and `.nojekyll`) and deploys. `vendor/` is no longer in `.gitignore`. The jsdom smoke tests now run in CI.
     - Verified: the first workflow run succeeded; the live URLs returned 200 (re-checked by the main session).
     - Not in CI: the jsdom smoke tests.
  2. [x] **Rename** (breaking, the user's choice: no `window.Glisse` alias). `window.Glisse` → `window.Liquidglass` (IIFE `--global-name=Liquidglass`); `dist/glisse.*` → `dist/liquidglass.{js,dev.js,iife.js,css}` (old files removed); `data-glisse-backdrop` / `data-glisse-refraction` → `data-liquidglass-*` via the engine constants `MARK` and `REFRACTION`; internal id prefixes `liquidglass-*`; docs theme key `liquidglass-theme`; branding, titles and footer read "Liquidglass-web · forked from Glisse by Kelvin Zhang"; fork notice at the top of `README.md` and in the docs Introduction; the docs GitHub icon points to `crayonnova/liquidglass-web`; `build.sh` no longer swallows IIFE build failures; `.claude` agent descriptions updated; new `tools/smoke/rename.mjs`.
     - Kept on purpose: upstream credits ("Ported from glisse" comments), the `vendor/glisse` / `0kzh/glisse` / `glisse@1.0.2` references, upstream prose on the Agent skill and Installation pages, `components.json`, `LICENSE`, and PLAN.md history.
     - Verified (developer): tsc clean; `./build.sh` ok; docs build 27 pages, no warnings; 14 smoke modules plus `rename` all PASS; `--examples` for all 23 slugs (40 examples) PASS; old API names appear only in `tools/smoke/rename.mjs` (as fixtures); curl 200 on the new `dist/` files and pages, 404 on `dist/glisse.js`.
     - Verified (main session): re-ran tsc (clean) and the 15 smoke modules (all PASS); `dist/` holds only `liquidglass.*`; README and Introduction show the fork notice.
     - Not verified: anything in a browser (the user's; checklist under "Still open" below).
     - ~~Pending: commit and push to redeploy.~~ Done: shipped in `0dbdcf5` together with the Bun build.
  3. [x] **Bun build, no upstream** (`0dbdcf5`, `321caa2`). `build.sh` replaced by `build.ts` (`bun run build`: ESM and IIFE, each readable and `.min`, plus `liquidglass.css` and `.min.css`, with `tools/css/check.mjs` failing the build if the minified CSS differs in meaning); `src/styles.css` is now the stylesheet source; `flake.nix`/`flake.lock` dev shell; `package.json` + `bun.lock` (`jsdom`, `lightningcss-wasm`); `tools/setup.sh`, `tools/ref-markup.tsx` and `docs/skill.html` removed; `docs/data/components.json` trimmed. The first CI run of `0dbdcf5` **failed**; `321caa2` "Fix build" (`tools/smoke/{modal,rename}.mjs`) made it pass.
  4. [x] **One docs page** (`45f93dd`): every section in `docs/index.html`, the per-page HTML removed, `docs/site.js` uses `BASE = ""`. CI run succeeded.
     - Consequence: the old URLs (`/docs/components/<slug>.html`, `/docs/installation.html`, `/docs/theming.html`) now return 404 on the live site (checked 2026-12-09). No redirects. Acceptable for a fresh project; add stub redirects only if someone links to them.
     - Not verified: browser pass of the single page (the user's).
- **Phase 4 (2026-12-09): load performance and new backdrops, committed.** See "Phase 4" below. Build, typecheck, docs and the full CI smoke suite pass locally; the working-tree `dist/` and `docs/index.html` are byte-identical to a fresh rebuild. ~~Next: commit and push (brief P4-1).~~ Done: `3ea4cdd`, `793ecd5`, `c76cd7b`, `fd03e6f` (re-checked 2026-12-09 with `git log`).
- **Phase 5 (2026-12-09): two-tier JS build, committed** in `18a4aca` (0.2.0). After it: `1227149` docs SPA hash router + Lenis (0.3.0), `231e76c` agent config. `main` is 1 commit ahead of `origin/main` (2026-12-09). Working tree: uncommitted **user** changes in `docs/build.mjs` (per-row nav `ICONS`) and the regenerated `docs/index.html`.
- **Phase 6 (2026-12-09): theme overrides + interactive editor. P6-1 done, uncommitted** (not committed or pushed, per the user). Theme editor second in the Theming section, per-group sections (rows left, live demo right; `data-widget="theme"`), `docs/theme-css.js` (names, groups, file writer), `tools/theme-css.check.mjs` (11 checks, passes; fails when the dark block is dropped). Verified: tsc, `bun run build` (`dist/` unchanged), `node docs/build.mjs` (26 sections, no WARNING), full smoke suite, curl 200. Browser checks: user (see "Phase 6" below). Next: user's browser pass; then P6-2 only if the user wants component knobs (open question 1 stays default: left out).

**Still open across phases** (merged from the "Still open" and "Not verified" notes above). Every browser item is the user's to check; agents only list them in their reports.
- [x] ~~**Commit and push the rename**~~ Done in `0dbdcf5`; live URLs return 200.
- [x] ~~**Commit and push Phase 4**~~ Done (commits listed above).
- **Phase 4 browser checks (user):** listed under "Phase 4 → Verification".
- **Rename browser checks (user):** brand, titles, footer and fork notice; glass bending over marked backdrops (`data-liquidglass-backdrop`); the Theming refraction toggle; theme persistence under the `liquidglass-theme` key; the demo page; the GitHub icon link.
- [x] ~~**Optional:** run the jsdom smoke tests in CI~~ Done in `0dbdcf5` (both IIFE bundles).
- **Cross-browser (user):** WebKit and Firefox, for the components and the docs shell (Phase 1 item 4; P3-3 scroll-edge mode).
- **Real input (user):** real pointer, touch and hover (tab bar lens, stepper hold-repeat, sheet drag/flick, sidebar scrim and tooltip, context-menu long press); keyboard-only pass and `<form>` submit/reset (Phase 1 item 5; P3-2 select reset).
- **Theme and direction (user):** light theme versus upstream, RTL, reduced motion and contrast for the new docs chrome.
- **Side-by-side with glisse.kelvinzhang.com (user):** visual parity (Phase 1 item 3, Phase 2), incl. the P3-3 context-menu 16px offset question.
- **Phase 1 cleanup check (user, browser devtools):** no rAF loops or observers left after removal (item 6).
- **Responsive range (user):** desktop/mobile crossing with real resizing, and the 861-1319px `--site-clear` transition.
- [x] **Docs nit:** a few captions still use React prop names (e.g. the Sheet page's "closeButton, title and action put a bar across the sheet's top"); rewrite them with the vanilla attribute names.
  - Done 2026-12-08, `docs/build.mjs` only: 4 per-example `EXTEXT` overrides; the render line uses `EXTEXT[e.name]` before `e.text`; `components.json` untouched (upstream data).
  - Rewritten: sheet-close (`data-close-button`, `data-title`, `.lg-sheet-action`), sheet-full-width (`data-full-width`), input-trailing (`.lg-input-trailing`, `data-clearable`), search-field-shortcut (`.lg-input-trailing`).
  - Kept on purpose: 3 sidebar uses of "collapsible" (plain adjective); React names in "Not yet supported" lists (`onSelect`, `onOpenChange`, `inputValue`, `useSidebar()`), since they name missing features.
  - Verified: `node docs/build.mjs` 27 pages, no warnings; developer sweep finds no React prop names in prose; main-session grep: `closeButton`/`fullWidth` in 0 generated pages, new captions render; `--examples sheet input search-field sidebar` passes; new names are in ATTRS or code, `.lg-input-trailing` is in `dist/glisse.css`.
  - Not verified: browser visual check (text-only change; the user's).
- **Optional:** the `/try/modals` page.

---

# Phase 3: Port the 11 WIP components, then update the docs

## Context
Phases 1–2 shipped 12 components and a 27-page docs site where 11 pages are WIP stubs.
- **Part A:** port Tab Bar, Toolbar, Select, Stepper, Scroll Area, Menu, Context Menu, Modal, Sheet, Combobox and Sidebar.
- **Part B:** replace every WIP stub with a real page.

The rule stays the same: copy DOM logic verbatim from `vendor/glisse/src`, and replace React only where React is actually used.

## What makes these harder than Phase 1 (from reading the sources)
| Component | Lines (+ internal deps) | React features to replace |
|---|---|---|
| Tab Bar | 34 + `internal/segments.tsx` | **Almost free.** `src/components/segmented.ts` already holds `attach()`/`rehearse()`. It needs a `kind` parameter (LENS vs SEGMENT_LENS, `bendsBackdrop`, roles, icons, `<a href>` tabs). |
| Toolbar | 145 | `usePress`/`useRefraction` ×2 only. Items array becomes child markup. |
| Select | 81 | `useRefraction` only; native `<select>`. |
| Stepper | 125 | `usePress`/`useRefraction`. Native `<input type=number>`-style state. |
| Scroll Area | 50 + `internal/scroll.tsx` (263) | Hooks only. Port `scroll.tsx` to `src/engine/scroll.ts` (Modal and Sheet use it too). |
| Menu | 318 + `internal/menu-rows.tsx` (251) | Items array; rows component. Port `menu-rows` to `src/components/menu-rows.ts` (shared with Context Menu). |
| Context Menu | 356 | `createPortal` + `popover`. The card goes to `document.body` with the `popover` attribute (top layer). |
| Modal | 252 + `internal/modal.ts` | `createContext` (size passes down to controls), `Children` (Header/Body/Footer parts), `useAhead`. |
| Sheet | 577 | `showModal`, `useAhead`, drag and snap points, scroll. |
| Combobox | 514 | `createPortal` + `popover`, filtering, controlled input. Builds on the Input port. |
| Sidebar | 728 | **Hardest.** Five contexts (provider state shared by Trigger/Inset/rows), `cloneElement` (`render` prop), `createPortal` (mobile overlay; **correction (P3-6):** upstream portals only the Trigger into a toolbar bar, line 348, and the icon-mode tooltip into `document.body`, line 608; the mobile overlay renders inside `.lg-sidebar-wrapper`), `flushSync`, keyboard shortcut, three collapse modes. |

## Step 0: Shared groundwork (do first)
1. **Get the reference markup.** In a scratch dir (not shipped), install `react`, `react-dom` and `glisse@1.0.2`. Render every Phase 3 component with `renderToStaticMarkup` for its docs examples' props. Save the output to `/tmp/glisse-ref/markup/<name>.html` (outside the repo; react is not installed in it). The scripts that produce it live in `tools/` and are copied there by `tools/setup.sh`.
   - Phase 1 skipped this and wrote markup by hand. These components have nested parts, so get the real DOM.
   - Overlays render closed: open them by passing `defaultOpen`.
2. **Move the modal helpers into one shared module.** Move `lock()` out of `src/components/dialog.ts` into `src/engine/modal.ts`, and port the rest of `internal/modal.ts`: `hide`, `AHEAD`, and `useAhead` as `ahead(dialog, shown, name) → { busy, drawn, stop }`. Dialog, Modal and Sheet all use it.
   - This also closes Phase 1's "first open may hitch" ponytail on Dialog.
3. **Port `internal/scroll.tsx`** to `src/engine/scroll.ts`, with its hooks turned into `attach(el, opts) → stop` (the same pattern as `refract`).
4. **Replace React patterns, once, the same way everywhere:**
   - **`items={[…]}` arrays become child markup.** Examples: `<button data-value data-destructive>` rows, `<hr>` for `"separator"`, `<a href>` for links. Document each in README.
   - **Context becomes the DOM tree.** A component finds its parent with `closest()` (`.lg-sidebar-provider`, `dialog.lg-modal`; **correction (P3-6):** the sidebar class is `.lg-sidebar-wrapper`, as in upstream and `styles.css`) and keeps shared state on that element's attributes (`data-state="expanded|collapsed"`, `data-open`). It talks through bubbling events: `lg:change`, plus `lg:open-change` with `detail: boolean` for anything that opens.
   - **Portals use `popover` plus `document.body`.** Append the card to `<body>`, show it with `showPopover()`, and remove it in cleanup. The engine's `glassUnder()` already treats `[popover]` as off-glass.
   - **Modal size.** React passes `size` down through context, and the CSS has no ancestor rule for it. At enhance time, copy the Modal's `data-size` onto descendant `.lg-button`, `.lg-input`, `.lg-select`, `.lg-stepper` and `.lg-segmented` elements that have none. Also do this for nodes added later, through the global observer. **Correction (P3-4):** there is no JS copying. Upstream relies on CSS (`:is(…, .lg-dialog)[data-size]` sets `--lg-control-size`, which controls inherit), and the smoke test checks that contract.
   - **`cloneElement` (`render` prop).** Not needed: the user writes the `<a>` or `<button>` with the class directly.
   - **`flushSync`.** Drop it. DOM writes are already synchronous.
5. **Registry.** Each component adds its own entries to `REGISTRY` in `src/index.ts`. Keep the generic `.lg-glass` entry last, and add any new internal glass classes to its `:not(...)` list (e.g. `.lg-menu-card`, `.lg-sheet` parts).
   - Remember the Phase 2 lesson: the engine appends inert copies (`understudy`), and `enhance` already skips `[inert]`.

## Part A: Components, in tiers (each tier builds, typechecks and works in `demo/index.html` before the next)
- **Tier 1: reuse and small.**
  - **Tab Bar:** generalise `segmented.ts` into `segments.ts` with `segmented(el)` and `tabBar(el)`.
  - **Select**, **Stepper**, **Toolbar.**
- **Tier 2: shared parts.**
  - **Scroll Area** (on `engine/scroll.ts`).
  - **Menu**, then **Context Menu** (both on `menu-rows.ts`).
- **Tier 3: overlays** (on `engine/modal.ts`).
  - **Modal:** reuse `dialog.ts`'s card spring and close handling. Parts are classes (`.lg-modal-header`, `-title`, `-action`, `-close`, `-body`, `-footer`) taken from the reference markup.
  - **Sheet:** keep `snapPoints` as `data-snap-points="0.4 1"` and expose the active snap point as `data-snap`. A drag down closes it.
- **Tier 4: the big two.**
  - **Combobox:** an `.lg-input` with a popover list. Items are `<option>`-like children of a `<template>` or `<datalist>`, whichever the reference markup makes simpler; decide in Step 0.
  - **Sidebar:** port in this order:
    1. provider and state (`data-state`, `defaultOpen`, the `⌘/Ctrl+shortcut`, the `breakpoint` → mobile overlay); **correction (P3-6):** mobile means the wrapper's own `offsetWidth` is below `breakpoint` (a ResizeObserver, not `matchMedia`), and the overlay stays inside the wrapper, which `styles.css` positions it against;
    2. `Sidebar` with `collapsible="offcanvas|icon|none"` and `side`;
    3. Trigger and Inset;
    4. groups and menu rows (collapsible groups, sub-menus, badges, actions).

Keep `// ponytail:` notes for any polish skipped (as with Button's width-morph). List them in the README's "Not yet supported".

## Part B: Update the docs (after Part A, or per tier as each lands)
1. **For each ported component, edit three files:**
   - **`docs/examples.mjs`:** translate its examples from the components.json list:
     - tab-bar: `tab-bar`
     - toolbar: `toolbar`, `window`
     - select: `select`
     - stepper: `stepper`
     - scroll-area: `scroll-area`
     - menu: `menu`, `menu-icons`
     - context-menu: `context-menu`
     - modal: `modal`, `modal-scroll`, `modal-compact`
     - sheet: `sheet`, `sheet-close`, `sheet-snap`, `sheet-full-width`
     - combobox: `combobox`, `combobox-modal`
     - sidebar: `sidebar`, `sidebar-icon`, `sidebar-rows`, `sidebar-scroll`
   - **`docs/build.mjs`:** add `USAGE[slug]` and `ATTRS[slug]`, plus `NOT_YET[slug]` where something is skipped, and add the slug to `PORTED`. The WIP badge, stub and "React API" table then disappear on their own.
2. **Window-style demos** (`window`, all four sidebar examples are `bleed: true`): give `figure()` in `docs/site.js` a `bleed` option, as in the original `Preview`. That means a full-stage `.preview-window` in the site theme, no backdrop swatches, and `data-height` from the example.
3. **Glisse page parts.** The Modal and Sidebar pages have "Parts" sections (`COMPONENTS[...].notes`, which `build.mjs` currently drops). Write vanilla versions of them as part tables.
4. **Introduction.** Replace the WIP placeholder with the real `tab-bar` example (scene `ventura`, height 300).
5. **Dogfood the shell (last).** The original site's chrome is Sidebar, Toolbar, ScrollArea and SearchField. Rebuild `docs/site.js`'s nav and bar from the ported components, and delete the hand-rolled `.site-nav` and `.site-bar` CSS.
6. **Optional:** add the hidden `/try/modals` page (`TRYOUT` in pages.tsx: `modal-network`, `modal-save`, `modal-print`, `modal-assistant`). It's a good stress test, since it combines Modal, Select, Stepper, Menu and RadioGroup.

## Verification
- **Per component, before moving on:**
  - The rendered DOM matches `/tmp/glisse-ref/markup/<name>.html`: same classes and structure, ignoring React ids.
  - No console errors (`?errs` hook in docs pages).
  - Keyboard behaviour matches the original: arrows in Menu, Combobox, Tab Bar and Stepper; Escape closes overlays; Tab order.
  - The remove-then-re-add cycle leaves no animation loops behind.
- **Overlays:** they open over everything with no `z-index` set; page scroll locks and unlocks (nested Modal over Sheet); and Context Menu and Combobox cards are removed from `<body>` on destroy.
- **Sidebar:** check all three collapse modes; the mobile overlay below `breakpoint`; that the shortcut toggles it; and that Trigger works both inside the sidebar header and in the content toolbar.
- **Docs:** no WIP badges remain. Every page loads with no errors, and its sections line up with the original (the user compares). The dogfooded shell works on mobile width.
- **Still owed from earlier phases** (do alongside this one): cross-browser check (WebKit/Firefox: frost and marked-backdrop bending), form submission for native controls, and the side-by-side comparison with the original site.

## Decisions (settled while slicing, 2026-12-08)
- **Where Step 0 lands.** Step 0.1 (reference markup) is its own task, P3-1, because every tier verifies against it. Step 0.2 (`engine/modal.ts`) moves to Tier 3 and Step 0.3 (`engine/scroll.ts`) to Tier 2: each lands with its first user.
- **Docs ship with each tier.** Each component's `examples.mjs`, `USAGE`/`ATTRS`/`NOT_YET` and `PORTED` entries land in the same task as the component, so each slice is verified end to end. Part B items 2 (bleed) and 4 (Introduction) go into Tier 1; item 3 (notes/Parts) goes in with Scroll Area, Modal and Sidebar; items 5 and 6 stay last.
- **Examples that need later tiers.** `window` (Toolbar page) uses Sheet and Sidebar, so it lands with Sidebar (P3-6). `modal-compact` needs Menu (Tier 2), which is earlier, so that's fine. `combobox-modal` needs Modal (Tier 3), also earlier. `build.mjs` must show a visible per-example WIP placeholder and warn for any example that is missing from `EXAMPLES` on a ported page. Today it silently renders an empty template.
- **Headless check.** Upstream's own tests run in jsdom (`vendor/glisse/vitest.config.ts`, shims in `vendor/glisse/test/setup.ts`). `tools/smoke.mjs` loads `dist/glisse.iife.js` into jsdom with the same shims and runs per-component assertions translated from `vendor/glisse/test/<name>.test.tsx`. Real-browser checks (`?errs`, visuals, top layer) are done by the user; agents list them in their report.
- **Markup API rules for all of Phase 3:**
  - **State:** kept in attributes: `data-value`, `data-state`, `data-snap`, the native `open`.
  - **Value changes:** fire bubbling `lg:change` (`detail` = new value). This includes form `reset`, matching upstream's "and they say so".
  - **Open/close:** anything that opens fires bubbling `lg:open-change` (`detail: boolean`). Menu rows fire `lg:select` (`detail` = row's `data-value`, else its text).
  - **Popup lists:** the rows go in a child `<template>`. Menu and Context Menu rows are `<button data-value [data-destructive] [disabled]>` with an optional leading `<svg>` icon, and `<hr>` is a separator. Combobox options are `<option value [disabled]>label</option>`. Select stays a native `<select>` with its options inline.
  - **Portals:** Context Menu and Combobox cards are appended to `<body>` with `popover="manual"` and `showPopover()`, and removed on destroy. Menu stays in place, as upstream.
  - **Context:** parents are found with `closest()` (`.lg-sidebar-provider`, `dialog.lg-modal`). Modal size: `enhance()` copies the closest `dialog.lg-modal[data-size]`'s size onto sizeable controls that have none, before setting them up.
    - **Correction (P3-6):** the sidebar parent is `.lg-sidebar-wrapper`, not `.lg-sidebar-provider`. Its mobile overlay is not a portal: it stays inside the wrapper (absolutely positioned there by `styles.css`), so there is no `<body>` move and no WeakMap. Mobile is the wrapper's own `offsetWidth < breakpoint`, re-checked by a ResizeObserver, not `matchMedia`.
    - **Correction (P3-4):** Modal size has no JS copying. It is CSS-only (`[data-size]` on the dialog sets `--lg-control-size`, which controls inherit), and controls get no `data-size`.
  - **Class names** come from upstream `styles.css` (shipped verbatim as `dist/glisse.css`) and the reference markup. Never invent a class the CSS doesn't style.

## Task order (one developer run each; full briefs come from the planner)
Common done-checks for every task:
- `bunx -p typescript@5.9.3 tsc -p .` is clean.
- `bun run build` succeeds.
- `node docs/build.mjs` succeeds.
- `bun tools/smoke.mjs <names…>` passes, including the regression set `segmented dialog`.
- Servers are stopped by port (`lsof -ti:PORT | xargs -r kill`).

The tasks:
1. **P3-1 Harness.** Create `tools/setup.sh`, `tools/ref-markup.tsx` and `tools/smoke.mjs`. They produce `/tmp/glisse-ref/markup/*.html` for all 22 Phase 3 examples, plus open-state renders, and smoke-test the Phase 1 components. No `src/` changes.
2. **P3-2 Tier 1.**
   - `segments.ts` (Tab Bar and Segmented), `select.ts`, `stepper.ts`, `toolbar.ts`.
   - Docs for tab-bar, select, stepper and toolbar (`window` deferred).
   - `figure()` gets a `bleed` option; the missing-example guard is added; the Introduction gets its tab bar.
3. **P3-3 Tier 2.**
   - `engine/scroll.ts`, `scroll-area.ts`, `menu-rows.ts`, `menu.ts`, `context-menu.ts`.
   - Docs for scroll-area (with notes), menu and context-menu.
4. **P3-4 Tier 3.**
   - `engine/modal.ts` (`lock`, `hide`, `AHEAD`, `ahead`).
   - `dialog.ts` exports its card and uses `ahead`; this closes its ponytail.
   - `modal.ts`, `sheet.ts`, and Modal size propagation in `enhance()`. **Correction (P3-4):** no JS propagation; the controls inherit `--lg-control-size` from `.lg-dialog[data-size]` through CSS, as upstream does.
   - Docs for modal (with Parts) and sheet.
5. **P3-5 Tier 4a.** `combobox.ts` plus its docs (`combobox`, `combobox-modal`).
6. **P3-6 Tier 4b.** `sidebar.ts` plus docs (4 bleed examples, Parts), and the Toolbar's `window` example. Done. **Correction:** the brief's three sidebar guesses were wrong (`lg-sidebar-provider`; overlay moved to `<body>` with a WeakMap; `matchMedia`). See the corrections under Decisions.
7. **P3-7 Wrap-up.**
   - Dogfood the docs shell (Sidebar, Toolbar, ScrollArea, SearchField) and delete `.site-nav`/`.site-bar` CSS.
   - Update the README markup table and "Not ported".
   - Optional `/try/modals`.
   - Run the whole Phase 3 Verification list (browser parts done by the user).

---

# Phase 4: Load performance, new backdrops, then commit and push (2026-12-09)

## Context
After `45f93dd` put every docs section on one page, the page did a lot of work at load: ~45 previews each set up a glass segmented control and fetched every swatch thumb, each glass read its layout right after the previous one's writes (forced reflow per glass), and the sidebar jumped into place when the script ran. The working tree fixes that and swaps the docs backdrops for three new, much smaller pictures. None of it is committed. The user's next goal: clean up, commit, push, and let the Pages workflow redeploy.

Assessed 2026-12-09 from `git status`, `git diff`, `git diff --cached`, and local runs (results under Verification).

## Source map (what changed, uncommitted)
- **Engine:** `src/engine/refraction.ts`. `paintRim` split into `rimOf` (reads only) and `putRim` (writes only); new `paintFirst` / `flushFirstPaints` batch the first rim paint and the first `getBoundingClientRect` of every glass set up in the same task into one microtask (all reads, then all writes). `refract()` no longer calls `paintRim` for plain glass; its stop clears its `firstPaints` entry.
- **Library CSS:** `src/styles.css` (+43 lines near the sidebar rules). `.lg-sidebar:not([data-state])` lays out the author's markup as the panel column before the script runs. New ponytail at line ~2666 (no glass or breakpoint before the script).
- **Docs build:** `docs/build.mjs` `shell()` inlines `dist/liquidglass.min.css` and `docs/site.css` as `<style>` (no render-blocking requests) and preloads `backdrops/glow.webp`; `ex()` defaults to scene `prism` and gives each `template.example` a `--h` height; Introduction uses `glow`, Theming refraction uses `ribbons`.
- **Docs runtime:** `docs/site.js`. `SCENES` is `glow`, `prism`, `ribbons`; full pictures are `.webp`, swatches still `-thumb.jpg`; swatches and the glass `.lg-segmented` tabs are made in `fig.mount()` (when a figure nears the screen), not at load; images get `data-loaded` on load.
- **Docs CSS:** `docs/site.css`. Pre-script sidebar placement (860px breakpoint), reserved height for `template.example`, scrollable swatch bar, hidden-until-loaded preview images, `content-visibility: auto` on `.site-page > .page`.
- **Data:** `docs/data/components.json`. Scene names remapped (`sky`→`ribbons`, `sonoma`→`prism`, `ventura`→`glow`); `without` lists that named removed scenes dropped.
- **Assets:** `docs/backdrops/`. Staged deletions of 8 tracked `.jpg` files (`ipad`, `sky`, `sonoma`, `ventura` and their thumbs, ~530 KB); untracked replacements `glow.webp`, `prism.webp`, `ribbons.webp` (1600x1000, ~24 KB each) and their `-thumb.jpg` (~700 B each), 88 KB in total. No generator script is in the repo.
- **Build output:** `dist/*` (all six files) rebuilt from the two `src/` changes.
- **Generated page:** `docs/index.html`.
- **Agent config:** `.claude/agents/{deployer,developer,planner}.md` each gain one `skills:` frontmatter line (`nix-flakes, bash-scripting, caveman-commit`; `ponytail:ponytail`; `ponytail:ponytail-debt, herdr`). These name skills installed on this machine only.
- **Plan:** `PLAN.md` (Phase 2 output tree says `backdrops/*.webp`; this assessment).
- **Not in git, correctly:** `.claude/settings.local.json` (ignored by the user's global `~/.config/git/ignore`, not by the repo's `.gitignore`), `_site/`, `node_modules/`.

## Steps
1. [x] Batched first rim paint and layout read (`refraction.ts`).
2. [x] Pre-script sidebar layout (`styles.css`, `site.css`).
3. [x] Lazy preview chrome, inlined CSS, reserved heights, `content-visibility` (docs).
4. [x] New backdrops, scene names remapped everywhere (grep for `ventura|sonoma|ipad|sky` in `docs src tools demo README.md .github` finds nothing).
5. [ ] **P4-1 Commit and push** (brief below). Deployer, only on the user's go-ahead.
6. [ ] Browser checks (user), see Verification.
7. [ ] Optional nits (not blocking the push):
   - `docs/site.css` swatch comment says "11 swatches"; there are 4 now (plain + 3).
   - Backdrops are third-party wallpapers (from a wallpaper site; visually Apple's iMac/iPad/macOS art). Renamed `imac`→`glow`, `iridescence`→`prism`, `studio`→`ribbons` (2026-12-09); README line 77 now says third-party, not covered by the licence. Copyright unresolved: swap for self-made images before treating the site as public-ready.

## Verification
Run locally 2026-12-09 by the planner (no code changed):
- `bun run build`: exit 0, CSS equivalence check all PASS (1835 declarations, 139 `--lg-*` properties, 125 `lg-*` classes survive minification).
- `bunx -p typescript@5.9.3 tsc -p .`: clean.
- `node docs/build.mjs`: `sections: 26`, no `WARNING`.
- Freshness: md5 of `dist/*` and `docs/index.html` identical before and after the rebuild, so the working tree holds exactly what CI will build.
- Smoke, as CI runs it: all 15 `tools/smoke` modules and `--examples` for all 23 slugs PASS against both `dist/liquidglass.iife.js` and `dist/liquidglass.iife.min.js` (exit 0).
- Live site (curl): `/`, `/docs/index.html`, `/dist/liquidglass.min.{js,css}` 200; `/docs/backdrops/glow.webp` 404 (expected until the push).

**Browser checks for the user** (pending):
- Load `docs/index.html` cold: the sidebar doesn't jump when the script runs, at desktop width and below 860px; preview boxes keep their height (no layout shift as figures mount).
- Every preview's swatches: Plain, Glow, Prism, Ribbons switch the backdrop, thumbs show, the glass refits; no broken-image icon while a picture loads.
- Preview/Code tabs still work, and become glass once scrolled into view.
- Glass rims are present on first paint (no glass flashes without a rim); the Introduction tab bar and the Lens demo bend over the new backdrops.
- Scrolling the long page with `content-visibility`: the scrollbar settles, the nav filter and `#section` links land on the right section.
- DevTools Performance: fewer forced reflows at load than on the live site.
- `demo/index.html` unchanged in behaviour (it uses `demo/bg.jpg`, not the docs backdrops).

## P4-1 brief: clean up, commit, push (deployer)
**Goal:** the working tree is committed in a few reviewable commits, pushed to `origin/main`, and the Pages run is green with the new backdrops live.

**Cleanup before committing** (findings 2026-12-09):
- Stray files: none. `git status --ignored` shows only `.claude/settings.local.json`, `_site/`, `node_modules/` as ignored, which is right.
- `.gitignore` gap: `.claude/settings.local.json` is ignored only by the user's global git ignore. Add it to the repo's `.gitignore` so another clone can't commit it by accident (it holds a local SessionStart hook, no secrets).
- `dist/`: keep committing it. It is tracked, the workflow rebuilds it anyway, and README's usage serves files from `dist/`, so a cloned repo works without a build. The committed copy is verified fresh (md5 above).
- Backdrops: stage the new folder with `git add docs/backdrops`. Git will record 8 deletions and 6 additions (different names and formats, so no rename detection). Images total 88 KB, no large-binary risk; no LFS needed.
- `.claude/agents/*.md` `skills:` lines: user's call. They reference skills that exist only on this machine (how another machine handles a missing skill wasn't checked), so they are personal config. Either commit them separately or leave them out.
- Secrets: none found in the diff; the workflow uses only the built-in OIDC `id-token` for Pages.

**Proposed commits** (in order; the user authors them, no Claude trailer unless the user wants one, as in the earlier commits):
1. `Batch first glass paint, lay out sidebar before script`: `src/engine/refraction.ts`, `src/styles.css`, `dist/*`.
2. `Docs: new backdrops, lazy preview chrome, inline CSS`: `docs/backdrops/` (deletions + additions), `docs/build.mjs`, `docs/data/components.json`, `docs/site.css`, `docs/site.js`, `docs/index.html`.
3. `Ignore local Claude settings`: `.gitignore`.
4. `Update plan`: `PLAN.md`.
5. (optional) `Agent skills`: `.claude/agents/*.md`.

Commit 1 must be pushed together with commit 2, since `docs/index.html` inlines `dist/liquidglass.min.css`. Push once, after all commits.

**Files to touch:** `.gitignore` only; everything else is staged as is.

**Checks that prove it's done:**
- Before committing: `bun run build && node docs/build.mjs` leaves `git status` unchanged for `dist/` and `docs/index.html`.
- `git status` clean except anything deliberately left out (the agent files, if the user says so).
- `git push origin main`, then `gh run watch` (or `gh run list -L 1`): the Pages run completes with `success`. It runs typecheck, build, docs (fails on `WARNING`), 15 smoke modules + 23 example slugs on both bundles, then deploys `_site/`.
- curl 200: `/liquidglass-web/`, `/docs/index.html`, `/docs/backdrops/{glow,prism,ribbons}.webp`, `/docs/backdrops/glow-thumb.jpg`, `/dist/liquidglass.min.js`. Expect 404 for `/docs/backdrops/sky.jpg` afterwards.

**Risks:**
- Low: the build is verified locally with the same commands as CI; the only difference is CI's Nix `typescript` versus the pinned `typescript@5.9.3` used locally.
- Old backdrop and per-page URLs 404 after deploy (no redirects); only matters if something external links to them.
- Backdrop provenance (see step 7) is a licence question to settle before publishing, not a build risk.
- `concurrency: cancel-in-progress: false`: pushing again while a run is going queues it, it doesn't cancel it.

**Browser checks for the user:** the Phase 4 list above, on the live URL after the run is green.

---

# Phase 5: Two-tier JS build (2026-12-09)

## Context
The one bundle carries every component (about 161 KB min, 54 KB gzip). A page that only uses buttons, a switch or a slider still ships the menus, dialogs, sidebar and scroll code. The CSS is one file and stays one file. The user approved splitting the JS only, into two tiers.

## Decisions (settled)
- **JS only.** One stylesheet, `dist/liquidglass(.min).css`, shared by both tiers. No CSS split.
- **Two tiers.** `full` is today's bundle: same components, same names, same behaviour. `core` is the common controls: segmented control, tab bar, select, stepper, slider, switch, button, input, spinner, progress, checkbox, glass. Full adds dialog, modal, sheet, menu, context menu, combobox, toolbar(+group), scroll area and sidebar.
- **Standalone bundles.** Each tier is one file per format (ESM and classic, readable and min). No code splitting and no shared chunks. Hashed chunk names would break jsDelivr `@0` caching, and "one file = one engine" is simpler to reason about.
- **Delivery is deferred.** No loader. A page picks its tier by its script tag. Manual import versus an auto-loader is a later decision.
- **One tier per page, never both.** The engine holds page-wide state (WebGL stage, press listeners, scroll-lock counter), and a second copy would overwrite `window.Liquidglass`. Documented in README (Tiers).
- **Shared engine.** `src/auto.ts` holds `install(registry)`: enhance, destroy, refit, auto-start, the MutationObserver and `window.Liquidglass`. `src/index.ts` (full registry) and `src/core.ts` (core registry) each call it. The public API is the same from both.
- **Registry order kept.** Core is the full list minus the full-only entries, in the same order, with the same generic-glass `:not(...)` selector.

## Steps
1. `src/auto.ts`: move the engine code out of `src/index.ts`, unchanged except that it takes the registry.
2. `src/index.ts`: full registry, `export const { enhance, destroy, refit } = install(REGISTRY)`.
3. `src/core.ts`: core registry, same exports.
4. `build.ts`: loop over both entries. Ten files in `dist/`.
5. `tools/smoke.mjs`: a core bundle (`*.core.iife*.js`) reads the core registry. Its `--examples` run skips any example that uses a full-only component (printed as `SKIP`). Every shipped IIFE is checked for freshness.
6. Workflows: release attaches and purges the ten files. Pages runs the full suite as before, then the core modules (`segmented select stepper tab-bar rename`) and all slugs' examples against both core IIFEs.
7. README "Tiers" (sizes, lists, one-tier rule, CDN links). PLAN (this section).

## Measured (after the change)
| File | Raw | gzip -9 |
|---|---|---|
| `liquidglass.min.js` (full ESM) | 160,853 | 54,428 |
| `liquidglass.iife.min.js` (full classic) | 161,448 | 54,720 |
| `liquidglass.core.min.js` (core ESM) | 102,797 | 36,718 |
| `liquidglass.core.iife.min.js` (core classic) | 103,392 | 37,023 |
| `liquidglass.min.css` (both tiers) | 71,575 | 12,875 |

Before this phase the full min ESM was 160,781 raw (54,387 gz). The +72 B raw / +33 B gz is the `install()` wrapper (closure, returned object, destructuring). It is not a behaviour change, and the code was not contorted to save those bytes.

## Verification
- `bunx -p typescript@5.9.3 tsc -p .`: clean.
- `bun run build`: exits 0, lists ten files.
- Full: all 16 smoke modules and all 40 examples pass on both `liquidglass.iife.js` and `liquidglass.iife.min.js`.
- Core: `segmented select stepper tab-bar rename` pass, and all examples pass or skip (20 pass, 20 skipped as needing the full tier), on both core IIFEs.
- Negative: the core bundle fails `dialog` (it isn't registered there), so the modules really test the tiers apart.
- `node docs/build.mjs`: `sections: 26`, no `WARNING`, `docs/` unchanged. Docs keep the full bundle.
- Browser checks: the user's (see the list below).

## Status
~~Done in the working tree, uncommitted.~~ Committed in `18a4aca` (re-checked 2026-12-09).

**Browser checks for the user** (serve with `npx http-server -c-1 .`):
- Docs page (`docs/index.html?errs`, full bundle): `window.__errs` is `[]`. `demo/index.html` has no `?errs` hook: check its console for errors instead.
- A core test page with only core markup (buttons, switch, slider, segmented control, tab bar, select, stepper, input, checkbox, spinner, progress, glass) loading `dist/liquidglass.core.iife.min.js`: everything behaves as on full, and `window.__errs` is `[]`.
- The same core page with a dialog or menu in it: those stay plain markup (not set up), with no errors. This is expected.
- Try click, drag on slider and switch, keyboard arrows on segmented control and tab bar, and Escape on the select.

---

# Phase 6: User theme overrides + interactive theme editor (planned 2026-12-09)

## Context
Goal (user): end users tweak the library's `--lg-*` custom properties on the docs Theming section, see it live, and download a separate `.css` file that, loaded after `liquidglass(.min).css`, overrides the defaults (light and dark).

Two parts: (A) audit whether a later stylesheet can override every exposed property, and fix or document what can't; (B) an editor in the Theming section. Planner audit only so far: nothing implemented.

**Working tree warning:** `docs/build.mjs` (new `ICONS` map + `nav()` change) and `docs/index.html` hold uncommitted **user** changes. Build on top of them. Never `git checkout`, `git stash`, `git restore` or reset those files; regenerate `docs/index.html` only with `node docs/build.mjs`.

## Audit findings (evidence read 2026-12-09)
`src/styles.css` has 678 `--lg-*` references; 101 distinct names are declared, 134 are read via `var()`.

**1. Theme palette: overridable, no blocker.**
- All theme defaults sit in zero-specificity `:where()` blocks: light `:where(:root, [data-theme="light"])` (`styles.css:1-39`, `48-62`), `@supports (mix-blend-mode: plus-darker)` light (`64-68`), dark `:where([data-theme="dark"])` (`70-121`), OS dark `@media (prefers-color-scheme: dark) { :where(:root:not([data-theme="light"])) }` (`123-176`).
- 51 names: 50 themed (light + dark), 1 theme-independent (`--lg-ease`, light block only). The two dark blocks are identical except for the selector (checked with `diff`).
- Consequence: any later rule wins, even a zero-specificity one, **but** a plain `:root { --lg-x }` override applies in light *and* dark (it beats the `:where` dark block). A correct override file must carry both schemes (see "Output format").
- `[data-theme]` works on any element, not just `<html>` (`:where([data-theme="dark"])` matches anything). The docs rely on this: preview stages set `data-theme="dark"` when a backdrop is chosen (`docs/site.js:156-157`). The output must keep that working.

**2. Component-level aliases: not blockers, but they decide which name to edit.** These rules re-point a palette name on the component itself, so a `:root` override of the left-hand name never reaches them; editing the right-hand name does:
- `--lg-glass`/`--lg-glass-active`/`--lg-saturate`/`--lg-gain`/`--lg-rim-shine` → `--lg-field-*` on `.lg-button` (`367-372`), tab-bar/segmented glass (`540-544`), `.lg-input` (`944-948`), `.lg-toolbar-group` (`3594-3598`), `.lg-select` (`3849-3853`). So the controls' glass is `--lg-field-glass`, not `--lg-glass`.
- `--lg-glass: var(--lg-surface)` on dialog-over and modal cards (`2184`, `2248`); `--lg-dialog-action*` (`2228-2229`); `--lg-within*` (`4124-4125`); `--lg-scroll-around: var(--lg-glass)` (`2362`).
- Editor grouping must follow this, with a one-line hint per group (e.g. "Controls (buttons, inputs, selects, toolbars)").

**3. Component-scoped knobs: NOT overridable from `:root` (the real limit).** Declared on component selectors, so an inherited root value loses:
- `--lg-blur`: `.lg-glass[data-variant=regular]` 16px (`276`), `clear` 0.5px (`280`), menu 12px (`1437`), sheet 16px (`1946`), dialog 16px/30px (`2160`, `2185`), modal 30px (`2249`), sidebar panel 16px (`2916`), tooltip 12px (`3486`). A root `--lg-blur` only reaches default-variant `.lg-glass` (fallback 3px, `202-203`).
- `--lg-control-size/pad/font` per `data-size` (`329-344`); a root value only reaches unsized controls (fallback 40px, `352`).
- `--lg-tab-width/height/inset`, `--lg-thumb-inset`, `--lg-lens-grow-x/y` (`513-518`, `664-668`, `873-879`); `--lg-spinner-size` (`3979-3987`); `--lg-sidebar-inset` (`2550`).
- Minimal fixes, pick one (open question 1): **(a, default for v1)** leave them out of the editor, document "target the component selector, e.g. `.lg-glass[data-variant="regular"] { --lg-blur: 20px }`"; (b) library change: indirect each, e.g. `--lg-blur: var(--lg-blur-regular, 16px)`, adding new public names (API growth, every value needs a name).

**4. Theme-independent hooks: overridable at `:root`.** Read with a fallback and never declared, so root wins: `--lg-corner-shape`, `--lg-off` (`1196`, falls back to `--lg-track`), `--lg-press-stretch` (`engine/press.ts:27`), `--lg-glass-bend`/`-dispersion` (`engine/refraction.ts:30-35`, defaults strength 2, dispersion 0.6), `--lg-glass-depth`, `--lg-glass-zoom`, sizing hooks (`--lg-dialog-width`, `--lg-sidebar-width`, `--lg-sheet-radius`, ...). The documented ones are the `TOKENS` table (`docs/build.mjs:524-535`). v1 editor: the `TOKENS` rows only.

**5. JS: nothing clobbers public vars; some are baked at fit time.**
- Inline writes are internal only: `--lg-x/-y` (`engine/press.ts:61-62`), `--lg-lift`, `--lg-progress`, `--lg-index`, `--lg-tabs`, `--lg-rest`, `--lg-under` (components), `--lg-edge-top/-bottom`, `--lg-scroll-gutter` (`engine/scroll.ts`), `--lg-rim`, `--lg-rim-bright`, `--lg-filter` (`engine/refraction.ts:311`, `1223-1226`). `--lg-filter` keeps `var(--lg-finish, ...)` (`engine/lens.ts:1361`), so gain/saturate stay live. Exclude all of these from the editor.
- **Baked:** the rim light is a PNG painted from `--lg-rim-shine`, `--lg-rim-lit` and `--lg-edge` (`engine/refraction.ts:301-304`); bend/dispersion are read at fit (`engine/lens.ts:855-858`); WebKit's drawn glass reads `--lg-blur`/`--lg-gain`/`--lg-saturate` (`engine/drawn.ts:827`, `engine/optics.ts:444-447`).
- Static override file: fine, it's loaded before the first fit. Load it in `<head>` right after the library CSS, not async.
- **Live editing:** needs a nudge after each change. Rims repaint on any `data-theme` attribute mutation in the document (`refraction.ts:360-369`, `1015`); drawn glass goes stale only on `<html>` attribute mutations (`drawn.ts:605-606`); `Liquidglass.refit(el)` (`src/auto.ts:44`) re-fits only glass in the `refits` map (`components/simple.ts:7`: set by simple, stepper, toolbar, select, sidebar; not segments, switch, slider). Plan: after each (rAF-throttled) change, re-set the editor preview wrapper's own `data-theme` (same value; MutationObserver still fires) **and** call `refit` on each `.lg-glass` in it.
- `--lg-lens-shine` is read per hold (`components/segments.ts:205`): live, no nudge needed.

**6. Accessibility media blocks don't fight overrides.** `prefers-reduced-transparency`/`prefers-contrast` (`1836-1876`) set properties, not variables, so they still win.

**7. Docs-only shadowing (expected, not a library bug).** `docs/site.css:39-43` re-points `--lg-sidebar-glass`/`--lg-glass`/`--lg-rim-shine` for the docs sidebar, so the docs shell won't reflect every edit. The editor's own preview is what counts.

**8. Docs load order already matches users'.** `docs/build.mjs:460-463` inlines `dist/liquidglass.min.css` and then `site.css` in `<head>`; a `<style>` appended later sits after both, like a user's `<link>` after the library.

## Output format (decided, open question 4 can revisit)
Only changed names. Mirror the library's blocks, zero specificity, in this order:
```css
/* Liquidglass-web theme. Load after liquidglass(.min).css. */
:where(:root) { --lg-corner-shape: squircle; }                         /* theme-independent */
:where(:root, [data-theme="light"]) { --lg-fill: #ff2d55; }
:where([data-theme="dark"]) { --lg-fill: #ff375f; }
@media (prefers-color-scheme: dark) {
  :where(:root:not([data-theme="light"])) { --lg-fill: #ff375f; }
}
```
- Rule: a themed name changed in **either** scheme is written in **both** (the unchanged side carries the library default). Otherwise the light block, being later than the library's dark block, would win in dark mode.
- Why `:where()`: the user's own rules (`.toolbar { --lg-fill: ... }`) keep winning, as the docs promise ("Set them on any ancestor"). Cost: it must load after the library CSS (stated in the header comment and README). `@layer` won't work: the library is unlayered, and unlayered beats layered.
- Colours are written as `#rrggbb` when opaque, else `rgb(r g b / a)`.

## Source map (read before editing)
- `src/styles.css:1-176`: palette blocks (names, light/dark defaults).
- `docs/build.mjs:524-535` `TOKENS`, `:497` `tokens()`, `:553-579` Theming `section({ id: "theming", ... })`. The user's uncommitted `ICONS`/`nav()` hunk is around `:357-401`: leave it alone.
- `docs/site.js:193-205` `settingsRow` (native range rows, `.lens-settings`), `:215-284` `prepare()` with the `lens` and `corners` widgets (the pattern to copy: `data-widget` slot → controls + `figure()`), `:8` `refit`, `:156-157` backdrop swatches set `data-theme="dark"` on the stage, `fig.refreshCode()`.
- `docs/site.css:444-471` `.lens-settings` styles.
- `src/auto.ts:44` `refit`; `src/engine/refraction.ts:360-369` theme watcher.
- `package.json`: `"type": "module"`, devDeps `jsdom`, `lightningcss-wasm` (usable by the check; no new deps).
- `.github/workflows/pages.yml:33` docs step.

## Steps (ordered; P6-1 is one developer run)
1. [x] **P6-1a `docs/theme-css.js`** (done: `GROUPS`, `LEFT_OUT`, `NAMES`, `colour`, `parseColour`, `themeCss`; the `--lg-off` fallback is a name, `fallback: "--lg-track"`) (new, plain ES module; `.js` so Pages serves a JS MIME and Node treats it as ESM). Exports:
   - `GROUPS`: `[{ label, hint, vars: [{ name, kind: "color"|"number"|"text"|"select", min?, max?, step?, options?, themed: bool, fallback? }] }]`. Groups: Text; Glass (panels); Controls (`--lg-field-*`, `--lg-placeholder`, `--lg-input-clear`, `--lg-vibrant*`); Accents (`--lg-fill`, `--lg-on`, `--lg-off`, `--lg-destructive`, `--lg-ring`, `--lg-track`, `--lg-rail`); Selection and states (selection, tab-*, lens*, segment-*, highlight, hover, separator, within*, dialog-action*, surface*, shadow, edge, drop); Glass optics (`TOKENS` hooks: bend, dispersion, depth, zoom, rim-shine, press-stretch select `normal|none`, corner-shape select `round|squircle`); Motion (`--lg-ease`, text). Numbers need ranges: `--lg-field-saturate` 0-3, `--lg-field-gain` 0-2, `--lg-field-shine`/`--lg-rim-shine`/`--lg-vibrant-icon` 0-1, `--lg-lens-shine` -2-2, bend -1-3, dispersion 0-3, depth 0.05-1, zoom 1-2. `--lg-tab-vivid` (`#000 8%`, a `color-mix` fragment) and `--lg-vibrant-blend` are `text`.
   - `themeCss({ any, light, dark }, defaults)` → string (empty string when nothing changed), per "Output format". `defaults` = `{ light: {name: value}, dark: {...} }`, passed in (the page reads them; the check passes fixtures).
2. [x] **P6-1b `tools/theme-css.check.mjs`** (done: 11 checks; defaults parsed from `src/styles.css`; `lightningcss` input is a Buffer) (new, `node tools/theme-css.check.mjs`, exits 1 on failure, plain `assert`):
   - no changes → `""`;
   - light-only `--lg-fill` change → all three themed blocks present, dark ones carry the dark default;
   - `--lg-corner-shape` only → just the `:where(:root)` block;
   - output parses with `lightningcss-wasm` without errors;
   - drift guard: every `GROUPS` name is declared in `src/styles.css` or read via `var()` there / in `src/engine`/`src/components`; every themed name is declared in both the light (`1-68`) and dark (`70-121`) blocks.
3. [x] **P6-1c editor in `docs/site.js`** (done, not browser-tested; `themeEditor()` + the `prepare()` branch). Follow-up (2026-12-09): one `<details>` per group, rows left and a backdrop demo right (`THEME_DEMO`, by group label), stacked under 760px; Edit/Code tabs replace the figure; Light/Dark, Download and Reset all stay whole-theme.: new `data-widget="theme"` branch in `prepare()`:
   - Read defaults once, **before** injecting any live style: two hidden probes `<div data-theme="light|dark">` appended to `<body>`, `getComputedStyle(probe).getPropertyValue(name)`; remove probes. Theme-independent hooks use the `fallback` from `GROUPS`.
   - Controls, native only: colour = `<input type=color>` + alpha `<input type=range>` (0-1); parse a default to rgba with a 2D canvas `fillStyle` round-trip (as `engine/refraction.ts` `parseColour` does); unparseable → `text`. Numbers = range + `<output>` (reuse `settingsRow` look). Select = `<select>`. Text = `<input type=text>`. Each row: name in `<code>`, a changed marker, a per-row reset button. Groups as `<details>` (first open). A Light/Dark segmented toggle picks which scheme the controls edit and which `data-theme` the preview wrapper has.
   - Preview: `figure()` holding an inner `<div data-theme=...>` with samples: plain `.lg-glass` panel, filled + plain button, destructive button, switch, slider, segmented control, input, checkbox, progress. Inner wrapper, so swatches can still set the stage's own theme.
   - Live: one `<style id="lg-theme-live">` appended to `<head>`, its text = `themeCss(...)` (the preview tests the exact downloaded file, page-wide). rAF-throttle; then nudge (finding 5).
   - Code tab (`fig.refreshCode`) shows the same CSS. **Download .css**: `Blob([css], {type: "text/css"})`, `a[download="liquidglass-theme.css"]`, revoke the URL; disabled while nothing changed. **Reset all**: clear changes, empty the style, re-sync controls, nudge.
   - Load `theme-css.js` with dynamic `import("./theme-css.js")` inside the widget (site.js stays a classic `defer` script).
   - `// ponytail:` notes: no persistence across reloads; component-scoped knobs (finding 3) not editable; live preview is page-wide.
4. [x] **P6-1d docs text + layout** (done: Theming's "Theme editor" section, now second after the lead (follow-up 2026-12-09), `site.css` `.theme-*`, README line 69 and a "Not yet supported" bullet): in the Theming `section()` (`docs/build.mjs:553-579`) add `<h2 id="theme-editor">Theme editor</h2>`, a short paragraph (load order, light and dark both written, controls use `--lg-field-*`, component-scoped knobs need their selector, with one example), and `<div data-widget="theme" data-height="420"></div>`. Styles in `docs/site.css` next to `.lens-settings` (grid of rows, wraps under 760px). Add one line to `README.md` after line 69: custom theme file, load order.
5. [x] **P6-1e (optional) CI** (done: `pages.yml` "Theme file check" step after the docs step; not pushed): add `node tools/theme-css.check.mjs` to the docs step in `.github/workflows/pages.yml:33`. Local file edit only; pushing is the deployer's, on go-ahead.
6. [ ] Browser checks (user), below.
7. [ ] Open question 1 resolved (default taken: left out, documented); if (b), a follow-up P6-2 adds the indirection names to `src/styles.css` and the editor.

## Verification (developer runs all; report output)
- `git diff docs/build.mjs` still contains the user's `ICONS` hunk unchanged.
- `node tools/theme-css.check.mjs`: exit 0. Then break one assertion on purpose (e.g. drop the dark-default rule) and confirm exit 1; restore.
- `bunx -p typescript@5.9.3 tsc -p .` clean; `bun run build` exit 0 (no `src/` change expected, `git status dist/` clean).
- `node docs/build.mjs`: `sections: 26`, no `WARNING`; `grep -c 'data-widget="theme"' docs/index.html` = 1.
- Smoke as CI: all `tools/smoke` modules + `--examples` for all slugs against `dist/liquidglass.iife.js` (unchanged behaviour).
- Local serve (`bunx http-server -c-1 .`), curl 200 for `/docs/index.html` and `/docs/theme-css.js` (and its `Content-Type` is JavaScript).
- No browser automation by agents.

**Browser checks for the user** (pending; serve with `bun run preview`, open `docs/index.html#/theming?errs`):
- `window.__errs` is `[]` after opening Theming and using the editor.
- Change `--lg-fill` in Light: filled button, slider and checkbox recolour at once; switch the toggle to Dark: dark default still shown; switch the site theme too.
- Change `--lg-field-glass` and `--lg-rim-shine`/`--lg-field-shine`: glass tint and rim light update without a reload (tests the nudge), in Chrome and Safari.
- Bend/dispersion sliders change the bend over a backdrop swatch (Chrome; Safari over `data-liquidglass-backdrop`).
- Per-row reset and Reset all restore defaults; Download is disabled with no changes.
- Download, then a blank page with `liquidglass.min.css`, the downloaded file, the script and a few components: values apply in light, with `<html data-theme="dark">`, and with OS dark mode and no `data-theme`; a nested `data-theme="light"` box inside dark shows light values.
- Swapping the `<link>` order (theme before library) breaks it, as documented.
- Keyboard: every control reachable and labelled; colour inputs work on mobile Safari.

### Follow-up 2 (2026-12-09): lg controls, Glass as the hero (done, not browser-tested)
Supersedes P6-1c's "Controls, native only" bullet and P6-1d's layout note (the rest of P6-1 stands).
1. [x] **Rows are library controls.** Numbers: `.lg-slider` (the library's slider; a value set from script fires `change`, which the slider reads). Selects (2-3 options): `.lg-segmented`, `data-size="sm"`. Text: `.lg-glass.lg-input`. Colour: native `<input type=color>` in a 44x28 `.theme-swatch` (round, library edge and shadow), alpha as an lg slider. Reset per row: `.lg-glass.lg-button` `data-size="sm"`. Rows use the Glass page's `.lens-settings` look (name and value over the control, one column). Stepper and switch not used: no whole-number or on/off value (ponytail in `site.js`).
2. [x] **Glass is the first section (open), the hero.** A lens over `backdrops/ribbons.webp` in a marked container (`.theme-lens-scene[data-liquidglass-backdrop]`, sample text at its top; the lens is a sibling, since a marked backdrop can't contain what's behind it). Stage 460px tall, 1.7fr; beside it the lens's values: Size, Radius (corner radius, lens-local %), Frost (lens-local `--lg-blur`), then the theme values: tint `--lg-glass`, `--lg-saturate`, `--lg-gain`, `--lg-corner-shape`, `--lg-glass-bend`, `--lg-glass-dispersion`, `--lg-glass-depth`, `--lg-glass-zoom`, `--lg-rim-shine`, `--lg-rim-lit`, `--lg-edge`. Below: the panels' rows (active, clear, clear-active, sidebar glass, surface, surface edge, drop, shadow, press-stretch) over the Glass demo. Lens drag and arrow keys: `draggable()`, extracted from the Glass page's lens (same code path there).
3. [x] **Lens shows theme values, not the Glass page's tuning.** The Glass page's lens sets bend 1.7, dispersion 1.4, zoom 1.29, depth 0.55 inline; the editor's lens reads the theme (library defaults: 2, 0.6, 1, 0.6) so a change to any of them shows on it. No inline `--lg-glass`, `--lg-rim-shine` or `--lg-filter` on the editor's lens.
4. [x] **Names added** (`docs/theme-css.js`, rows in TOKENS for `docs/build.mjs`): `--lg-rim-lit` (select `edge|along`, default `edge`, unthemed), `--lg-saturate` (0-3, 1.5), `--lg-gain` (0-2, 1), both unthemed: read by panels and lenses (`.lg-glass` finish), not by controls, which take `--lg-field-*`. `--lg-glass-zoom` default 1. "Glass optics" group merged into Glass (`hero: true`, `lens: true` per var). Group order: Glass, Text, Controls, Accents, Selection and states, Motion. `--lg-blur` still left out (finding 3).
5. [x] **Refit scope.** `apply()` refits the demos' and the lens's glass only, not every row's control (60+ glass controls per change would be heavy). Noted as a ponytail.
6. [x] **Colour guard.** A colour is a colour input only if both schemes parse (was light only: a dark value the canvas couldn't read would throw on Light/Dark). An unreadable value keeps its text.

Verified (developer): `node tools/theme-css.check.mjs` 11/11; `bunx --bun tsc -p .` exit 0; `bun run build` exit 0; `node docs/build.mjs` sections 26, no WARNING; `bun tools/smoke.mjs ahead combobox context-menu dialog menu modal rename scroll-area segmented select sheet sidebar stepper tab-bar toolbar` all PASS; curl 200 (with MIME types) for docs/index.html, site.js, site.css, theme-css.js, dist css/js, ribbons and prism backdrops. jsdom harness (in `/tmp`, not committed): the real `dist/liquidglass.iife.js` + the real `docs/site.js` with its `import()` pointed at `theme-css.js`: 61 rows, 146 library-set-up controls, bend slider writes `:where(:root)`, tint writes all three themed blocks, segmented writes corner shape, Dark toggle sets the lens's `data-theme`, per-row reset disables itself, lens moves by arrow keys and resizes from its Size slider, Code view matches the live text, Reset all empties it; no errors. The Glass page's lens: mounts, moves with shift+arrow, Size resizes it. jsdom has no layout, no real pointers, no WebGL: none of the visuals below were checked by an agent.

Browser checks (user, `docs/index.html#/theming?errs`; `window.__errs` is `[]`):
- Glass hero: the lens sits centre of a 460px stage over the ribbons; the sample text is at the top. Drag it across the text: the words bend and split (Chrome; Safari needs the marked container, which is the scene).
- Change `--lg-glass-bend` to 3 and to -1: the lens's rim bends more or inverts, at once; `--lg-glass-dispersion` 0 kills the colour split; `--lg-glass-depth` 1 gives a dome; `--lg-glass-zoom` 2 magnifies the text.
- Radius to 0 with Corner shape squircle: the lens becomes a rounded square with squircle corners; back to round, 50%, a circle.
- Tint: pick a colour, alpha slider; the lens and the Panels demo recolour. `--lg-rim-shine` 1 brightens the rim; `--lg-rim-lit` along vs edge changes the rim's light.
- `--lg-saturate` 0 and `--lg-gain` 0.5 darken and grey what's behind the lens.
- Size and Frost on the lens: size 80-240; frost above 0 blurs the text under it.
- Light/Dark: the lens and demos switch scheme; the rows show the other scheme's values.
- Every row: a slider moves its thumb and updates its number; a colour opens the native picker and the swatch matches; a select's thumb slides; a text field edits. Per-row Reset returns each (disabled when unchanged); Reset all clears all rows and empties Download.
- Keyboard: Tab through the rows; arrows on a slider and a segmented control; Enter/Space on Reset; arrows move the focused lens by 10px, Shift by 40px.
- Download with a change: the file has `:where(:root) { --lg-glass-bend ... }` and `--lg-saturate` etc. Load it after `liquidglass.min.css` on a blank page.
- Performance: Theming now has ~60 rows with library controls (~146 enhanced). Note the scroll and the first open of Theming; if it stutters, the rows' lazy enhancement is the next step.
- Dark mode: text on the sample stays legible; the swatches show the right colour in both schemes.

# Phase 7: Engine per-frame cost (2026-12-09, uncommitted)

Evidence: a Chrome trace of `docs/#/theming` (4.2s). Main thread busy 1831ms with 0 long tasks, but 77 of 434 frames dropped. 335ms of forced UpdateLayoutTree in 509 events inside script; `getBoundingClientRect` 383ms self; Layerize 375ms. The hot path was `refraction.ts`'s per-frame `ask()` loop: every registered `still()` read its glass's rect and walked every ancestor of its content (`getComputedStyle`, rect, offset size), each frame, for every glass on the page, on screen or not, and `findBackdrop` queried every ancestor.

Changed (`src/engine/refraction.ts`; `dist/` rebuilt; no other source touched):
1. **Per-frame read cache** (`Reads`, `cached`, `rectOf`, `styleOf`, `offsetOf`, `marksWithin`, around l.485–512). `ask` makes one `Reads` per frame; `visibleBox` (l.605), `upright` (l.582), `reach` (l.657) and `findBackdrop` (l.667) read through it, so each element is measured once per frame however many glass stand over it.
2. **Read-then-write frame** (`later`, l.699; `ask`, l.707). `still()` only reads. When it finds the content has changed (`standsWithin` differs), it queues `find` with `later`. `ask` runs every glass's `still()` first, drops the cache, then runs the queued `find`s. Writes from one glass no longer land between another's reads in the common frame.
3. **Glass off screen isn't asked** (`Watch`, l.685; `view`/`unview`/`shown`, l.732–770; `onMoved(element, still)`, l.771). One shared `IntersectionObserver` with `rootMargin: "100%"` (a screen either side) sets each watch's `visible`. Glass that comes back is `stale`: its next `still` runs with `stood` reset, so it re-checks. `ask` ends its rAF loop when no watch is visible; the observer restarts it. No `IntersectionObserver` (jsdom, old browsers): every glass is asked, as before.
4. **The lens follow loop obeys the same rule** (`Following`, `follow`, l.874–892). `follow()` was a second per-frame loop (`lens.update()` re-renders a content's surface) running for every filtered lens whatever the glass's position. Now it updates the first on-screen lens of each content and stops when none is on screen. Visibility change restarts it (`view`).
5. **Headless check** `tools/smoke/glass-watch.mjs`: stubs `IntersectionObserver` and `getBoundingClientRect` (`data-rect`) and counts reads and frames. Asserts: an ancestor is read once per frame for 3 glass (not 3×depth); off screen it's read 0 times and 0 frames are requested in 400ms; back on screen it's asked again within 3 frames. It fails on the pre-change bundle (no observer).

Bundle delta (min, `bun run build`, same tree except `refraction.ts`):

| file | before raw / gz | after raw / gz |
|---|---|---|
| `liquidglass.min.js` (full) | 160853 / 54428 | 162140 / 54920 (+1287 / +492) |
| `liquidglass.core.min.js` | 102797 / 36718 | 104084 / 37263 (+1287 / +545) |
| `liquidglass.iife.min.js` | 161448 / 54720 | 162735 / 55221 (+1287 / +501) |
| `liquidglass.core.iife.min.js` | 103392 / 37023 | 104679 / 37586 (+1287 / +563) |

Expected effect on the trace (not measured yet; re-record to confirm): UpdateLayoutTree and `getBoundingClientRect` inside script should drop sharply, since reads are shared per frame and off-screen glass costs nothing; script time per frame should fall with the number of glass off screen (on the Theming page, most of its ~146 enhanced controls); Layerize is not targeted directly, and may fall only if fewer writes invalidate layers.

Verified (main session): `bunx --bun tsc -p .` exit 0; `bun run build` exit 0; `node docs/build.mjs` 26 sections, 0 warnings, `docs/index.html` byte-identical to before; `bun tools/smoke.mjs` with all 16 modules (incl. `glass-watch`) PASS on `dist/liquidglass.iife.js` and `dist/liquidglass.iife.min.js`; `--examples` for all 23 slugs: 40/40 PASS on both full bundles; core modules (`segmented select stepper tab-bar rename`) PASS and core `--examples` 20 PASS / 20 SKIP (full-only) on both core bundles. `glass-watch` fails against the pre-change bundle.

Not verified: the curl 200 check (the static server was blocked by the permission classifier; files are on disk); the trace re-record; any browser behaviour, visual or timing. No browser was driven.

Risks:
- Glass is now polled from an IntersectionObserver callback, a frame behind a scroll. Fast scrolls may show a glass's rim or bend one frame late at the margin; the one-screen margin makes that unlikely.
- `follow()` no longer places an off-screen lens; it's placed when the glass nears the screen. A lens that was placed for an old position is stale until then (not visible).
- The read-then-write split is partial: `find` still reads what it writes, so a frame with many changed glass can still force layouts (see ponytail).

ponytail (in `refraction.ts`, not yet listed in README: README is uncommitted user work, so not touched):
- `find`'s own reads still interleave with other glass's writes; add when a frame with many changed glass shows forced layouts in a trace.
- Visibility is IntersectionObserver's, a frame late at the margin, not a per-frame rect test; add a wider margin when fast scrolls show glass late.
- An off-screen lens isn't re-placed until its glass nears the screen; add when a fast scroll shows one late.

Browser checks (user): re-record the same Theming trace (`docs/#/theming`, same 4.2s scroll/interaction as before, Chrome, DevTools Performance) and compare with `node /tmp/traceana/an.mjs <trace.json>`. Expected: forced layout inside script well below 335ms; `getBoundingClientRect` self well below 383ms; dropped frames well below 77/434. Also on `docs/index.html#/theming?errs` (`window.__errs` must be `[]`): the glass hero's lens moves under the pointer, and bends and splits the sample text while dragged; scroll the page and the rows under the lens stay bent; a Panels-demo glass in a scroll area updates its rim as its content scrolls under it; a dialog or menu with glass opens, and its glass is bent on open; with a glass scrolled out of the view and back, its bend is right at once (no stale rim or content); switch the Light/Dark theme and the glass repaints; Escape closes any open popover. Verify 0 long-task regressions and that nothing spins when the page is idle (DevTools: no animation frames requested with nothing on screen).

## Open questions (for the user)
Decided by the user (2026-12-09): all five at the plan defaults. Deviation found while building: `--lg-blur` is in the documented TOKENS rows but is declared per variant on component selectors, so decision 1 (exclude) wins and it's listed in `LEFT_OUT`, not the editor.
1. **Component-scoped knobs** (finding 3: per-variant blur, control sizes, tab and spinner sizes): leave out and document selectors (default), or add indirection names to the library (API growth)?
2. **Live preview scope**: page-wide `<style>` (default; tests the real file, also recolours the docs chrome) or confined to the editor preview?
3. **Persistence / import**: keep edits in `localStorage`, or paste an existing theme file back in? Default: neither in v1.
4. **Output specificity**: zero-specificity `:where()` mirror (default; must load after the library, user rules still win) or plain selectors that win regardless of order (`[data-theme]` 0,1,0 and `:root:not(...)` 0,2,0; would beat users' own root-level rules)?
5. **Scope of names**: v1 = 51 palette names + `TOKENS` hooks. Also expose undocumented sizing hooks (`--lg-dialog-width`, `--lg-sidebar-width`, `--lg-sheet-radius`, ...)?
