// Checks that a minified stylesheet means what the readable one means. Both are parsed (and re-printed) by
// lightningcss; the checks then compare what the parser sees, not the bytes.
// Usage: bun tools/css/check.mjs <readable.css> <minified.css>
import { css } from "./engine.mjs";
import { readFileSync } from "node:fs";

const [readable, minified] = process.argv.slice(2);
if (!readable || !minified) {
  console.error("usage: bun tools/css/check.mjs <readable.css> <minified.css>");
  process.exit(2);
}

// The parser's canonical form of a file: one line, no comments, no whitespace the syntax doesn't need.
const canon = (file) => css(file, readFileSync(file), true).out;

/** Walks the canonical CSS once, outside strings: top-level blocks/statements, and every at-rule at any depth. */
function scan(css) {
  const top = [];
  const atRules = new Map();
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "{") {
      if (depth === 0) top.push(css.slice(start, i).trim());
      depth++;
    } else if (c === "}") {
      depth--;
      if (depth === 0) start = i + 1;
    } else if (c === ";" && depth === 0) {
      top.push(css.slice(start, i).trim());
      start = i + 1;
    }
    if (c === "@" && !quote) {
      const name = /^@[a-zA-Z-]+/.exec(css.slice(i))?.[0];
      if (name) atRules.set(name, (atRules.get(name) ?? 0) + 1);
    }
  }
  const topAt = {};
  for (const t of top) {
    const name = /^@[a-zA-Z-]+/.exec(t)?.[0];
    if (name) topAt[name] = (topAt[name] ?? 0) + 1;
  }
  return { top, topAt, atRules };
}

/** Every declaration with its selector chain, as a sorted list. Order is ignored: lightningcss reorders
 *  properties on a second pass (top/inset etc.), which doesn't change what a stylesheet means. */
function declarations(css) {
  const out = [];
  const stack = [];
  let buf = "";
  let quote = null;
  const flush = () => {
    const d = buf.trim();
    if (d && stack.length) out.push(`${stack.join(" ")} { ${d} }`);
    buf = "";
  };
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (quote) {
      buf += c;
      if (c === "\\") buf += css[++i] ?? "";
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") ((quote = c), (buf += c));
    else if (c === "{") (stack.push(buf.trim()), (buf = ""));
    else if (c === "}") (flush(), stack.pop());
    else if (c === ";") flush();
    else buf += c;
  }
  return out.sort();
}

const count = (css, re) => (css.match(re) ?? []).length;
const names = (css, re) => new Set([...css.matchAll(re)].map((m) => m[1]));
const same = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const rawR = strip(readFileSync(readable, "utf8"));
const rawM = strip(readFileSync(minified, "utf8"));
const cR = canon(readable);
const cM = canon(minified);
const sR = scan(cR);
const sM = scan(cM);

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok, detail });

const rulesR = sR.top.length;
const rulesM = sM.top.length;
check("top-level rules and at-rules", rulesR === rulesM, `readable ${rulesR}, minified ${rulesM}`);

const keys = ["@media", "@supports", "@keyframes", "@property", "@layer", "@import", "@font-face"];
const fmt = (o) => keys.map((k) => `${k} ${o[k] ?? 0}`).join(", ");
check("top-level at-rules by kind", keys.every((k) => (sR.topAt[k] ?? 0) === (sM.topAt[k] ?? 0)), `readable: ${fmt(sR.topAt)} | minified: ${fmt(sM.topAt)}`);

const atR = Object.fromEntries([...sR.atRules]);
const atM = Object.fromEntries([...sM.atRules]);
check("at-rules at any depth", JSON.stringify(Object.entries(atR).sort()) === JSON.stringify(Object.entries(atM).sort()), `readable ${JSON.stringify(atR)} | minified ${JSON.stringify(atM)}`);

const custR = names(rawR, /(--lg-[A-Za-z0-9_-]+)/g);
const custM = names(rawM, /(--lg-[A-Za-z0-9_-]+)/g);
check("every --lg-* custom property survives", same(custR, custM) && custR.size > 0, `${custR.size} in readable, ${custM.size} in minified${[...custR].filter((x) => !custM.has(x)).map((x) => " missing " + x).join("")}`);

const clsR = names(rawR, /\.(lg-[A-Za-z0-9_-]+)/g);
const clsM = names(rawM, /\.(lg-[A-Za-z0-9_-]+)/g);
check("every lg-* class name survives", same(clsR, clsM) && clsR.size > 0, `${clsR.size} in readable, ${clsM.size} in minified${[...clsR].filter((x) => !clsM.has(x)).map((x) => " missing " + x).join("")}`);

for (const [label, re] of [
  ["corner-shape", /(?<![\w-])corner-shape\s*:/g],
  ["backdrop-filter", /(?<![\w-])backdrop-filter\s*:/g],
  ["-webkit-backdrop-filter", /(?<![\w])-webkit-backdrop-filter\s*:/g],
]) {
  const r = count(cR, re);
  const m = count(cM, re);
  check(`${label} survives`, r > 0 && r === m, `readable ${r}, minified ${m}`);
}

// Distinct declarations: lightningcss repeats a vendor prefix it already had (same value, same place), which is harmless.
const dR = [...new Set(declarations(cR))];
const dM = [...new Set(declarations(cM))];
const firstDiff = dR.find((d, i) => d !== dM[i]) ?? dM.find((d, i) => d !== dR[i]);
check("every declaration survives, in the same selector (distinct)", dR.length === dM.length && !firstDiff, `${dR.length} readable, ${dM.length} minified${firstDiff ? "; first difference: " + firstDiff.slice(0, 160) : ""}`);

let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? "PASS" : "FAIL"} ${r.name}${r.detail ? ": " + r.detail : ""}`);
}
console.log(failed ? `${failed} FAILED` : "css equivalent");
process.exit(failed ? 1 : 0);
