# Glisse, vanilla

[Glisse](https://github.com/0kzh/glisse) (Apple's Liquid Glass, v1.0.2, MIT) without React: one CSS file, one JS file, plain HTML.

```html
<link rel="stylesheet" href="dist/glisse.css">
<script type="module" src="dist/glisse.js"></script>

<img data-glisse-backdrop src="photo.jpg" alt="">   <!-- what the glass bends -->
<button class="lg-glass lg-button" data-variant="filled">Save</button>
```
`glisse.js` sets up every `.lg-*` element on load and any added later (a MutationObserver). Classic script: `dist/glisse.iife.js` exposes `window.Glisse`.
Serve over http (not `file://`): the engine reads image pixels. Backdrop images must be same-origin or CORS-enabled.

**Live docs:** https://crayonnova.github.io/liquidglass-web/

## Markup (state lives in attributes; changes fire a bubbling `lg:change` event with `detail`)
| Component | Markup |
|---|---|
| Glass | `<div class="lg-glass" style="border-radius:24px">` (+ `data-interactive`, `data-variant="clear"`, `style="--lg-tint:#f0f"`) |
| Button | `<button class="lg-glass lg-button">` + `data-variant="filled"`, `data-destructive`, `data-loading`, `data-size="sm\|lg"`; icon-only: put an `<svg>` child |
| Switch | `<button class="lg-switch" role="switch" aria-checked="true" aria-label="…">` |
| Slider | `<div class="lg-slider"><input type="range" min max value aria-label></div>` (native `input`/`change`) |
| Segmented | `<div class="lg-segmented" data-value="b"><button data-value="a">A</button><button data-value="b">B</button></div>` (put it in a flex/inline parent, it is `inline-flex` with fixed 84px segments) |
| Tab Bar | `<div class="lg-tab-bar" data-value="home" aria-label="…"><button data-value="home"><svg…/>Home</button>…</div>`; tabs may be `<a href data-value>` (all links: `role="navigation"`, `aria-current`); the selection lifts into a lens while held |
| Select | `<span class="lg-glass lg-select" [data-size]><select name aria-label><option>…</option></select></span>`; `lg:change` fires on change and on form reset |
| Stepper | `<div class="lg-glass lg-stepper" data-value="0" [data-min] [data-max] [data-step] [data-name] [data-disabled] [data-size]></div>`; `lg:change` detail is a number; press and hold repeats |
| Toolbar | `<div class="lg-toolbar" aria-label="…">` holding `<div class="lg-glass lg-toolbar-group"><button class="lg-toolbar-item" aria-label="Back"><svg…/></button>…</div>`, `.lg-toolbar-title` (`.lg-toolbar-title-text`, `.lg-toolbar-subtitle`), `<span class="lg-toolbar-spacer">`, any field; arrows, Home and End move between buttons |
| Combobox | `<div class="lg-combobox" [data-value] [data-size] [data-empty="No results"]><input aria-label placeholder [name]><template><option value [disabled]>Label</option>…</template></div>`; the field, toggle and (for `name`) hidden input are made for you; `lg:change` (value or `null`) and `lg:open-change`; the list is a `popover` card in `<body>` (or the open dialog) |
| Sidebar | `<div class="lg-sidebar-wrapper" [data-state="collapsed"] [data-shortcut="b"|"false"] [data-breakpoint="768"]>` holding `<div class="lg-sidebar" aria-label="…" [data-collapsible="offcanvas|icon|none"] [data-side="start|end"] [data-value]>` (parts: `.lg-sidebar-header`/`-content`/`-footer`, `.lg-sidebar-group` [`data-collapsible`] with `-group-label`/`-group-action`/`-group-content`, `ul.lg-sidebar-menu` > `li.lg-sidebar-menu-item` [`data-collapsible`] > `.lg-sidebar-menu-button[data-value]` + `-menu-badge`/`-menu-action`/`ul.lg-sidebar-menu-sub`) and `<main class="lg-sidebar-inset">`; `<button class="lg-sidebar-trigger">`; state is the wrapper's `data-state` (fires `lg:open-change`), the open row is the sidebar's `data-value` (fires `lg:change`); Ctrl/⌘+B toggles; narrower than the breakpoint it lies over the content |
| Scroll Area | `<div class="lg-scroll-area" [data-bar="56"] [data-foot="40"] style="height:300px">…</div>` (number = px, or a CSS length). The content is moved into a child `.lg-scroll-view`, which is what scrolls (read `scrollTop` and add content there) |
| Menu | `<div class="lg-menu" aria-label="More" [data-align="start\|end"] [<svg> trigger icon]><template><button data-value="copy"><svg…/>Copy</button><hr><button data-value="del" data-destructive [disabled]>Delete</button></template></div>`; the trigger and the card are made for you; fires `lg:open-change` (boolean) and `lg:select` (the row's `data-value`, else its text) |
| Context Menu | `<div class="lg-context-menu" aria-label="…" [data-disabled]>…area…<template>…rows as Menu's…</template></div>`; opens on right-click, press and hold, or the Menu key; the card is a `popover` appended to `<body>` and removed on close; same events as Menu |
| Checkbox / Radio | `<input type="checkbox" class="lg-checkbox" [indeterminate]>`; `<label class="lg-radio"><input type="radio"><span>…</span></label>` in `<div class="lg-radio-group">` |
| Input / Search | `<div class="lg-glass lg-input"><input></div>`; add `lg-search` for the magnifier + clear button; `data-clearable` |
| Progress / Spinner | `<div class="lg-progress" aria-valuenow="0.4">` (max defaults 1; omit now = indeterminate); `<span class="lg-spinner">` |
| Dialog | `<dialog class="lg-dialog" [data-dismissible="false"]>` with `.lg-dialog-title`, `.lg-dialog-description`, `.lg-dialog-actions`; `el.showModal()` / `el.close()` / `[data-close]` buttons; fires `lg:open-change`; closed, what's inside waits out of the page and comes in as it opens; its first opening is drawn ahead |
| Modal | `<dialog class="lg-modal" [data-title] [data-close-button="false"] [data-size] [data-dismissible="false"]>`; the bar is made from `data-title`, a close button and a `.lg-sheet-action` child; `.lg-modal-body` and `.lg-modal-footer` are optional parts; `showModal()` / `close()` / `[data-close]`; fires `lg:open-change`. `data-size` reaches the controls inside through CSS |
| Sheet | `<dialog class="lg-sheet" [data-snap-points="0.4 1"] [data-snap] [data-full-width] [data-handle="false"] [data-dismissible="false"] [data-fade-from-index] [data-title] [data-close-button]>`; `data-snap` is the resting point (write it to move the sheet); fires `lg:change` (the point) and `lg:open-change`; drag between heights, down to close |

Theme with the `--lg-*` variables and `data-theme="light|dark"` exactly as in Glisse's docs (theming.md in `vendor/glisse/skills/glisse/`). Browsers: Chromium bends the live page; elsewhere only `data-glisse-backdrop` content is bent, other glass just frosts.

## Dev
`./build.sh` (needs bun) → `dist/`. Demo: serve this folder (e.g. `npx http-server -c-1 .`) and open `/demo/index.html`.
`src/engine/` is Glisse's DOM engine with React removed (`useRefraction`→`refract`, `usePress`→`press`); `src/components/` are the ports; `vendor/glisse` is the untouched v1.0.2 source.

## Not yet supported
All 23 components are ported. What was skipped is marked `// ponytail:` in `src/` (`grep -rn "ponytail:" src`); add each when its trigger comes up:
- **Button** `data-loading`: no width-morph or spring.
- **Menu, Context Menu, Combobox**: no first-open pre-draw ("ahead"); the very first open may hitch.
- **Combobox**: no custom `filter`; no `inputValue` / async items (the field's `input` event still bubbles, and the `<template>` is read live).
- **Sheet**: the grabber's kind and `data-handle` are read as it opens, not changed while open.
- **Modal**: `data-title`, `data-close-button` and its parts are read as it opens; an `open` set from script after setup isn't heard.
- **Scroll Area**: `aria-label` / `tabindex` aren't forwarded to its view.
- **Tab Bar, Segmented**: tabs are fixed at setup; rebuild the element (`Glisse.destroy` + `enhance`) to change them.
- **Sidebar**: `data-collapsible`, `data-side` and `data-breakpoint` are read at setup; `data-tooltip` is text only.
- **Slider**: setting `input.value` from script fires no event; dispatch `input` or call `Glisse.refit(root)`.
- **Setup**: one global MutationObserver; filter by class first if it ever shows in a profile.

Different by design, not a gap: arrays of items (Toolbar, Menu, Context Menu) are child markup or a `<template>`, callbacks are `lg:*` events, and there is no `render` prop (write the `<a>` or `<button>` with the class).

## CI
`.github/workflows/pages.yml` runs on every push to `main` (or manually): it clones Glisse v1.0.2 into `vendor/`, runs `./build.sh`, typechecks, runs `node docs/build.mjs`, assembles `_site/` and deploys it to GitHub Pages. The smoke tests in `tools/smoke` need `/tmp/glisse-ref` (from `tools/setup.sh`) and are left out of CI.

## Docs site
`docs/` is a static replica of the Glisse docs using only `dist/`: open `docs/index.html` over http (e.g. `npx http-server -c-1 .` then `/docs/index.html`).
Edit `docs/examples.mjs` (demo markup) and `docs/build.mjs` (pages), then `node docs/build.mjs`. The page's own sidebar, toolbar and nav list are the ported Sidebar, Toolbar and Scroll Area (static markup from `build.mjs`; `site.js` adds the filter, theme and title reveal). Backdrops in `docs/backdrops/` are generated, not Apple's pictures.
