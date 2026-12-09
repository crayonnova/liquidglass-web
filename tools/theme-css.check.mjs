// Checks the theme editor's theme file (docs/theme-css.js) against the library's stylesheet. Usage: node tools/theme-css.check.mjs
// Exits 1 on any failure. Defaults come from src/styles.css itself, so the output is tested with the real values.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { css } from "./css/engine.mjs";
import { GROUPS, LEFT_OUT, NAMES, colour, parseColour, themeCss } from "../docs/theme-css.js";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(REPO, rel), "utf8");
const styles = read("src/styles.css");

// ---- the library's palette blocks, as text (src/styles.css:1-176)
const LIGHT = ':where(:root, [data-theme="light"]) {';
const DARK = ':where([data-theme="dark"]) {';
const OS_DARK = ':where(:root:not([data-theme="light"])) {';
function block(selector) {
  const start = styles.indexOf(selector);
  assert.ok(start >= 0, `no block ${selector} in src/styles.css`);
  return styles.slice(start, styles.indexOf("\n}", start));
}
const declared = (text) => new Map([...text.matchAll(/(--lg-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const lightDecl = declared([...styles.matchAll(/:where\(:root, \[data-theme="light"\]\) \{([\s\S]*?)\n\s*\}/g)].map((m) => m[1]).join("\n"));
const darkDecl = declared(block(DARK));
const osDecl = declared(block(OS_DARK));

// Defaults per scheme, as the page reads them: the palette's value, the fallback, then the group's default.
const defaults = { light: {}, dark: {} };
const all = GROUPS.flatMap((g) => g.vars);
for (const v of all) {
  const pick = (decl) => decl.get(v.name) ?? (v.fallback && decl.get(v.fallback)) ?? v.default;
  defaults.light[v.name] = pick(lightDecl) ?? "";
  defaults.dark[v.name] = pick(darkDecl) ?? "";
}
// The library's own OS-dark block must carry the same dark defaults as the data-theme block (the editor relies on it).
for (const [n, v] of darkDecl) assert.equal(osDecl.get(n), v, `${n}: OS-dark block differs from data-theme dark block`);

// ---- tiny runner: every check runs, failures are listed, exit 1 at the end
const results = [];
function test(name, fn) {
  try {
    fn();
    results.push([true, name]);
  } catch (err) {
    results.push([false, `${name}\n      ${String(err.message).split("\n").join("\n      ")}`]);
  }
}

// ---- the file
test("no changes gives an empty file", () => {
  assert.equal(themeCss({}, defaults), "");
  assert.equal(themeCss({ any: {}, light: {}, dark: {} }, defaults), "");
});

test("a light-only change writes all three themed blocks, dark ones with the dark default", () => {
  const out = themeCss({ light: { "--lg-fill": "#ff2d55" } }, defaults);
  assert.ok(out.includes(':where(:root, [data-theme="light"]) {'), out);
  assert.ok(out.includes(':where([data-theme="dark"]) {'), out);
  assert.ok(out.includes(':where(:root:not([data-theme="light"])) {'), out);
  const lightBlock = out.split(':where([data-theme="dark"]) {')[0];
  assert.match(lightBlock, /--lg-fill: #ff2d55;/);
  const darkBlocks = out.split(':where([data-theme="dark"]) {')[1];
  assert.match(darkBlocks, new RegExp(`--lg-fill: ${defaults.dark["--lg-fill"]};`));
  assert.match(darkBlocks.split(':where(:root:not')[1], new RegExp(`--lg-fill: ${defaults.dark["--lg-fill"]};`));
  assert.doesNotMatch(out, /:where\(:root\) \{/, "no theme-independent block for a themed change");
});

test("a dark-only change writes the light default on the light side", () => {
  const out = themeCss({ dark: { "--lg-fill": "#123456" } }, defaults);
  assert.match(out.split(':where([data-theme="dark"]) {')[0], new RegExp(`--lg-fill: ${defaults.light["--lg-fill"]};`));
  assert.match(out, /--lg-fill: #123456;/);
});

test("a theme-independent change alone writes only the :where(:root) block", () => {
  const out = themeCss({ any: { "--lg-corner-shape": "squircle" } }, defaults);
  assert.match(out, /:where\(:root\) \{\n  --lg-corner-shape: squircle;\n\}/);
  assert.doesNotMatch(out, /data-theme/);
  assert.doesNotMatch(out, /prefers-color-scheme/);
});

test("the output parses with lightningcss without errors or warnings", () => {
  const out = themeCss({
    any: { "--lg-corner-shape": "squircle", "--lg-glass-bend": "2.5" },
    light: { "--lg-fill": "#ff2d55", "--lg-glass": colour(255, 255, 255, 0.2), "--lg-lens-shine": "-1" },
    dark: { "--lg-glass": "rgb(10 10 10 / 0.5)" },
  }, defaults);
  const { warnings } = css("liquidglass-theme.css", Buffer.from(out), false); // engine takes bytes, as check.mjs reads them
  assert.deepEqual(warnings.map((w) => w.message), []);
});

test("the file's values come out as the library writes them (#rrggbb opaque, rgb(... / a) otherwise)", () => {
  assert.equal(colour(255, 45, 85), "#ff2d55");
  assert.equal(colour(255, 255, 255, 0.6), "rgb(255 255 255 / 0.6)");
  assert.deepEqual(parseColour("rgba(0, 0, 0, 0.1)"), { r: 0, g: 0, b: 0, a: 0.1 });
  assert.deepEqual(parseColour("#0091ff"), { r: 0, g: 145, b: 255, a: 1 });
  assert.deepEqual(parseColour("rgb(59 59 66 / 30%)"), { r: 59, g: 59, b: 66, a: 0.3 });
  assert.equal(parseColour("var(--lg-fill)"), null);
});

// ---- drift: the names the editor lists against the library
const srcFiles = (d) => readdirSync(d).flatMap((e) => (statSync(join(d, e)).isDirectory() ? srcFiles(join(d, e)) : [join(d, e)]));
const srcText = srcFiles(join(REPO, "src")).map((f) => readFileSync(f, "utf8")).join("\n");
const mentions = (name) => new RegExp(`${name}(?![\\w-])`).test(srcText);
const buildText = read("docs/build.mjs");
const tokensStart = buildText.indexOf("const TOKENS = [");
const TOKENS = [...buildText.slice(tokensStart, buildText.indexOf("\nsection({", tokensStart)).matchAll(/\["(--lg-[\w-]+)",/g)].map((m) => m[1]);
const palette = new Set([...lightDecl.keys()]);

test("the 51 palette names are all editable", () => {
  assert.equal(palette.size, 51, `palette has ${palette.size} names`);
  for (const n of palette) assert.ok(NAMES.includes(n), `${n} is not in GROUPS`);
});

test("every editable name is in the palette or in the documented TOKENS, and every TOKENS row is editable or left out", () => {
  assert.ok(TOKENS.length >= 10, `read ${TOKENS.length} TOKENS rows`);
  for (const n of NAMES) assert.ok(palette.has(n) || TOKENS.includes(n), `${n} is neither a palette name nor a TOKENS row`);
  for (const n of TOKENS) assert.ok(NAMES.includes(n) || n in LEFT_OUT, `TOKENS row ${n} is neither editable nor in LEFT_OUT`);
});

test("every editable name is used by src/ (declared, or read by var() or a property name)", () => {
  for (const n of NAMES) assert.ok(mentions(n), `${n} is not in src/`);
});

test("every themed name without a fallback is declared in the light, dark and OS-dark blocks", () => {
  for (const v of all) {
    if (v.themed === false || v.fallback) continue;
    for (const [label, decl] of [["light", lightDecl], ["dark", darkDecl], ["OS dark", osDecl]])
      assert.ok(decl.has(v.name), `${v.name} is not declared in the ${label} block`);
  }
});

test("a left-out name is declared on a component, not on the palette", () => {
  for (const n of Object.keys(LEFT_OUT)) assert.ok(!palette.has(n), `${n} is a palette name; editable?`);
});

const failed = results.filter(([ok]) => !ok);
for (const [ok, name] of results) console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
console.log(`${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
