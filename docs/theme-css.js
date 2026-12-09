// The theme editor's vocabulary and the theme file it writes: which --lg-* names a reader can change, in which groups,
// and the CSS that sets them. No DOM here: docs/site.js runs the editor, tools/theme-css.check.mjs checks this file.

// kind: "color" (a colour, edited with a colour input and an alpha slider), "number" (a range), "select", "text".
// themed: written per scheme, as the library's palette is (light and dark); false: one value for both.
// fallback: a --lg- name the library reads when this one isn't declared; the editor shows its value as the default.
// default: the value when nothing declares it (the library's own fallback, or its engine's default).
const color = (name, extra = {}) => ({ name, kind: "color", ...extra });
const number = (name, min, max, step, extra = {}) => ({ name, kind: "number", min, max, step, ...extra });
const select = (name, options, extra = {}) => ({ name, kind: "select", options, ...extra });
const text = (name, extra = {}) => ({ name, kind: "text", ...extra });

// lens: shown beside the editor's lens (the Glass section's hero), not in the rows below it.
export const GROUPS = [
  {
    label: "Glass",
    hint: "The lens beside these shows them: its tint, finish, corners, bend, dispersion, depth, zoom and rim. Panels, menus, dialogs and the sidebar are set below it.",
    hero: true,
    vars: [
      color("--lg-glass", { lens: true }),
      number("--lg-saturate", 0, 3, 0.05, { themed: false, default: "1.5", lens: true }),
      number("--lg-gain", 0, 2, 0.05, { themed: false, default: "1", lens: true }),
      select("--lg-corner-shape", ["round", "squircle"], { themed: false, default: "round", lens: true }),
      number("--lg-glass-bend", -1, 3, 0.05, { themed: false, default: "2", lens: true }),
      number("--lg-glass-dispersion", 0, 3, 0.05, { themed: false, default: "0.6", lens: true }),
      // The engine's bevel is 0.3 of the glass's shorter side: 0.6 of half of it.
      number("--lg-glass-depth", 0.05, 1, 0.01, { themed: false, default: "0.6", lens: true }),
      number("--lg-glass-zoom", 1, 2, 0.01, { themed: false, default: "1", lens: true }),
      number("--lg-rim-shine", 0, 1, 0.01, { lens: true }),
      select("--lg-rim-lit", ["edge", "along"], { themed: false, default: "edge", lens: true }),
      color("--lg-edge", { lens: true }),
      color("--lg-glass-active"), color("--lg-glass-clear"), color("--lg-glass-clear-active"),
      color("--lg-sidebar-glass"), color("--lg-surface"), color("--lg-surface-edge"),
      color("--lg-drop"), color("--lg-shadow"),
      select("--lg-press-stretch", ["normal", "none"], { themed: false, default: "normal" }),
    ],
  },
  { label: "Text", hint: "Text and icons on glass.", vars: [color("--lg-foreground"), color("--lg-muted")] },
  {
    label: "Controls",
    hint: "Buttons, inputs, selects and toolbars take their glass from --lg-field-*, not --lg-glass.",
    vars: [
      color("--lg-field-glass"), color("--lg-field-glass-active"),
      number("--lg-field-saturate", 0, 3, 0.05), number("--lg-field-gain", 0, 2, 0.05), number("--lg-field-shine", 0, 1, 0.01),
      color("--lg-field-outline"), color("--lg-field-shade"), color("--lg-field-inner"),
      color("--lg-placeholder"), color("--lg-input-clear"),
      color("--lg-vibrant"), text("--lg-vibrant-blend"), number("--lg-vibrant-icon", 0, 1, 0.01),
    ],
  },
  {
    label: "Accents",
    hint: "The colours of filled buttons, switches, sliders and destructive actions.",
    vars: [
      color("--lg-fill"), color("--lg-on"), color("--lg-off", { fallback: "--lg-track" }), color("--lg-destructive"),
      color("--lg-ring"), color("--lg-track"), color("--lg-rail"),
    ],
  },
  {
    label: "Selection and states",
    hint: "Selected tabs and segments, lenses, hover, separators, and the actions of dialogs.",
    vars: [
      color("--lg-selection"), color("--lg-tab-selection"), color("--lg-tab-well"), text("--lg-tab-vivid"),
      color("--lg-lens"), color("--lg-lens-drop"), number("--lg-lens-shine", -2, 2, 0.05),
      color("--lg-segment-track"), color("--lg-segment-thumb"), color("--lg-segment-label"), color("--lg-segment-lens"),
      color("--lg-highlight"), color("--lg-hover"), color("--lg-separator"),
      color("--lg-within"), color("--lg-within-active"), color("--lg-dialog-action"), color("--lg-dialog-action-active"),
    ],
  },
  {
    label: "Motion",
    hint: "The easing of the glass's fades and slides.",
    vars: [text("--lg-ease", { themed: false })],
  },
];

// Names the editor leaves out, with the reason. They are declared on component classes, where a value on :root never reaches.
export const LEFT_OUT = {
  "--lg-blur": "declared per variant on component selectors (.lg-glass[data-variant]); a root value reaches only the default variant",
};

/** Every editable name, in the order the groups list them. */
export const NAMES = GROUPS.flatMap((g) => g.vars.map((v) => v.name));

/** A colour as the library writes it: #rrggbb when opaque, else rgb(r g b / a). */
export function colour(r, g, b, a = 1) {
  if (a >= 1) return "#" + [r, g, b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${+a.toFixed(3)})`;
}

/** Reads a colour as a browser reports it (canvas: #rrggbb or rgba(r, g, b, a)) or as written (rgb(... / a)). null if not one. */
export function parseColour(value) {
  const s = String(value).trim();
  let m = s.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (m) return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16), a: 1 };
  m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (!m) return null;
  const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return { r: +m[1], g: +m[2], b: +m[3], a };
}

/**
 * The theme file. `any`: theme-independent names and their values. `light` and `dark`: the themed names changed in each
 * scheme. `defaults.light` and `defaults.dark`: every editable name's value in that scheme. A themed name changed in either
 * scheme is written in both, so the unchanged side carries its default. Returns "" when nothing changed.
 * Zero specificity (:where), so the page's own rules still win; it must load after liquidglass(.min).css.
 */
export function themeCss({ any = {}, light = {}, dark = {} } = {}, defaults) {
  const anyNames = Object.keys(any);
  const names = NAMES.filter((n) => n in light || n in dark);
  if (!anyNames.length && !names.length) return "";
  const decls = (pairs) => pairs.map(([n, v]) => `  ${n}: ${v};`).join("\n");
  const blocks = [];
  blocks.push("/* Liquidglass-web theme. Load after liquidglass(.min).css. Zero specificity: your own rules still win. */");
  if (anyNames.length) blocks.push(`:where(:root) {\n${decls(anyNames.map((n) => [n, any[n]]))}\n}`);
  if (names.length) {
    const lightPairs = names.map((n) => [n, light[n] ?? defaults.light[n]]);
    const darkPairs = names.map((n) => [n, dark[n] ?? defaults.dark[n]]);
    blocks.push(`:where(:root, [data-theme="light"]) {\n${decls(lightPairs)}\n}`);
    blocks.push(`:where([data-theme="dark"]) {\n${decls(darkPairs)}\n}`);
    blocks.push(`@media (prefers-color-scheme: dark) {\n  :where(:root:not([data-theme="light"])) {\n${decls(darkPairs).replace(/^/gm, "  ")}\n  }\n}`);
  }
  return blocks.join("\n\n") + "\n";
}
