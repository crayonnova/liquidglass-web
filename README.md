# Liquidglass-web

Liquidglass-web is inspired by and forked from [Glisse](https://github.com/0kzh/glisse) by Kelvin Zhang (MIT), Apple's Liquid Glass as React components. This project ports it to plain CSS and JavaScript: one stylesheet, one script, no React.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/crayonnova/liquidglass-web@0/dist/liquidglass.min.css">
<script type="module" src="https://cdn.jsdelivr.net/gh/crayonnova/liquidglass-web@0/dist/liquidglass.min.js"></script>

<img data-liquidglass-backdrop src="photo.jpg" alt="">   <!-- what the glass bends -->
<button class="lg-glass lg-button" data-variant="filled">Save</button>
```
`liquidglass.min.js` sets up every `.lg-*` element on load and any added later (a MutationObserver). Classic script: `https://cdn.jsdelivr.net/gh/crayonnova/liquidglass-web@0/dist/liquidglass.iife.min.js` exposes `window.Liquidglass`.

`@0` follows the latest 0.x release. To pin an exact version, use a tag, e.g. `@v0.4.0`. Releases are cut by pushing a `v*` tag; the workflow attaches the ten `dist/` files to a GitHub Release and purges the jsDelivr cache.

Use the `.min` files on a site. `dist/` in the repo also has the readable `liquidglass.js`, `liquidglass.iife.js`, `liquidglass.core.js`, `liquidglass.core.iife.js` and `liquidglass.css`: the same code with whitespace and names kept, for debugging.

## Tiers
Two JS bundles share one stylesheet (`liquidglass.min.css`). Each tier is standalone: no shared chunks, so each file works alone.

| Tier | ESM (min) | Classic (min) | Min | Min + gzip |
|---|---|---|---|---|
| full | `liquidglass.min.js` | `liquidglass.iife.min.js` | 160,853 B | 54,428 B |
| core | `liquidglass.core.min.js` | `liquidglass.core.iife.min.js` | 102,797 B | 36,718 B |

Classic min sizes: full 161,448 B (54,720 B gz), core 103,392 B (37,023 B gz). Stylesheet: 71,575 B (12,875 B gz). Sizes are `gzip -9` of the build output.

- **Full** has every component.
- **Core** has segmented control, tab bar, select, stepper, slider, switch, button, input, spinner, progress, checkbox and glass. It has no dialog, modal, sheet, menu, context menu, combobox, toolbar, scroll area or sidebar.

**Load one tier per page, never both.** The engine keeps page-wide state (the WebGL stage, press listeners, the scroll-lock counter), and a second copy would overwrite `window.Liquidglass`. The docs use the full tier.

CDN, the same `@0` pattern as above:
```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/crayonnova/liquidglass-web@0/dist/liquidglass.min.css">
<script type="module" src="https://cdn.jsdelivr.net/gh/crayonnova/liquidglass-web@0/dist/liquidglass.core.min.js"></script>
<!-- or classic: -->
<script src="https://cdn.jsdelivr.net/gh/crayonnova/liquidglass-web@0/dist/liquidglass.core.iife.min.js"></script>
```
How a page picks its tier (manual import or an auto-loader) is not decided yet; for now the page chooses by its script tag.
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

Theme with the `--lg-*` variables and `data-theme="light|dark"` (see the docs' Theming page). A downloaded theme file (the docs' Theme editor, `liquidglass-theme.css`) loads after `liquidglass.min.css`; its rules have zero specificity, so your own still win. Browsers: Chromium bends the live page; elsewhere only `data-liquidglass-backdrop` content is bent, other glass just frosts.

## Dev
`dist/` has ten files. Full tier: `liquidglass.js` and `liquidglass.min.js` (ESM), `liquidglass.iife.js` and `liquidglass.iife.min.js` (classic script, `window.Liquidglass`). Core tier: the same four names with `.core` added (`liquidglass.core.js`, `liquidglass.core.min.js`, `liquidglass.core.iife.js`, `liquidglass.core.iife.min.js`). Both tiers use `liquidglass.css` and `liquidglass.min.css`. Tier sources: `src/index.ts` (full) and `src/core.ts` (core); `src/auto.ts` is the shared engine. The stylesheet's minified copy comes from lightningcss, the engine upstream uses, and `tools/css/check.mjs` checks it against the readable one on every build (rules, custom properties, class names, prefixes, declarations).

**With Nix** (flakes on): `nix develop` gives bun, node 26, typescript, act and the rest, and runs `bun install` on first entry. The flake is only a dev environment; `nix fmt` formats it.

**Without Nix**: `bun install` and `bun run build` (`build.ts`), `bunx --bun tsc -p .` and `node docs/build.mjs`.

Smoke tests (jsdom): `bun tools/smoke.mjs <module>` or `--examples <slug>`. `LG_IIFE=dist/liquidglass.iife.min.js` tests the minified bundle instead of the readable one. A core bundle (`LG_IIFE=dist/liquidglass.core.iife.min.js`) checks the core registry, runs the core modules (`segmented select stepper tab-bar rename`) and skips the examples that need the full tier.

Demo: serve this folder (e.g. `npx http-server -c-1 .`) and open `/demo/index.html`.
`src/engine/` is Glisse's DOM engine with React removed (`useRefraction`→`refract`, `usePress`→`press`); `src/components/` are the ports; `src/styles.css` started as Glisse v1.0.2's stylesheet. The project no longer reads anything from upstream: `src/` is the source.

## Not yet supported
All 23 components are ported. What was skipped is marked `// ponytail:` in `src/` (`grep -rn "ponytail:" src`); add each when its trigger comes up:
- **Button** `data-loading`: no width-morph or spring.
- **Menu, Context Menu, Combobox**: no first-open pre-draw ("ahead"); the very first open may hitch.
- **Combobox**: no custom `filter`; no `inputValue` / async items (the field's `input` event still bubbles, and the `<template>` is read live).
- **Sheet**: the grabber's kind and `data-handle` are read as it opens, not changed while open.
- **Modal**: `data-title`, `data-close-button` and its parts are read as it opens; an `open` set from script after setup isn't heard.
- **Scroll Area**: `aria-label` / `tabindex` aren't forwarded to its view.
- **Tab Bar, Segmented**: tabs are fixed at setup; rebuild the element (`Liquidglass.destroy` + `Liquidglass.enhance`) to change them.
- **Sidebar**: `data-collapsible`, `data-side` and `data-breakpoint` are read at setup; `data-tooltip` is text only.
- **Slider**: setting `input.value` from script fires no event; dispatch `input` or call `Liquidglass.refit(root)`.
- **Setup**: one global MutationObserver; filter by class first if it ever shows in a profile.
- **Theme editor** (docs only): no saved or imported themes; edits stay page-wide until Theming is reopened; blur, control, tab and spinner sizes are not in it (set them on their component's selector).
- **Theme editor, lens and rows** (docs only): the lens's size, radius and frost are its own, not theme names; no stepper or switch (no whole-number or on/off value); the rows' own glass isn't refitted per change, so their rims can lag a shine or edge change.

Different by design, not a gap: arrays of items (Toolbar, Menu, Context Menu) are child markup or a `<template>`, callbacks are `lg:*` events, and there is no `render` prop (write the `<a>` or `<button>` with the class).

## CI
`.github/workflows/pages.yml` runs on every push and pull request, inside `nix develop`: `tsc -p .`, `bun run build`, `node docs/build.mjs` (fails on a warning), then the smoke suite in `tools/smoke` against both full classic bundles (readable and minified) and both core ones. A push to `main` also assembles `_site/` and deploys it to GitHub Pages.

## Docs site
`docs/` is a static replica of the Glisse docs using only `dist/`: open `docs/index.html` over http (e.g. `npx http-server -c-1 .` then `/docs/index.html`). It is one page with a hash router: each section is `#/<section>` (e.g. `#/button`), and a heading inside it is `#/<section>/<heading id>`; the old `#id` links still open their section.
Edit `docs/examples.mjs` (demo markup) and `docs/build.mjs` (pages), then `node docs/build.mjs`. The page's own sidebar, toolbar and nav list are the ported Sidebar, Toolbar and Scroll Area (static markup from `build.mjs`; `site.js` adds the filter, theme and title reveal). Backdrops in `docs/backdrops/` are third-party wallpapers used for demonstration only; not covered by this repo's licence.
