// Builds dist/ from src/index.ts (full tier), src/core.ts (core tier) and src/styles.css. Run: bun run build
// Ten files: each tier as ESM and classic (IIFE) script, readable and minified, plus the stylesheet (shared by both tiers) and its minified copy.
// Each script is standalone (no shared chunks). window.Liquidglass is set by the engine itself, so the IIFE needs no global name.
import { $ } from "bun";
import { rmSync, copyFileSync, writeFileSync } from "node:fs";
import { css } from "./tools/css/engine.mjs";

rmSync("dist", { recursive: true, force: true }); // no file from an older layout survives

// The tiers: full (every component) and core (the common controls). A page loads one of them, never both.
for (const [base, entry] of [["liquidglass", "src/index.ts"], ["liquidglass.core", "src/core.ts"]] as const)
  for (const format of ["esm", "iife"] as const)
    for (const minify of [false, true]) {
      const name = `${base}${format === "iife" ? ".iife" : ""}${minify ? ".min" : ""}.js`;
      const r = await Bun.build({ entrypoints: [entry], target: "browser", format, minify });
      if (!r.success) throw new AggregateError(r.logs, `${name} failed`);
      await Bun.write(`dist/${name}`, r.outputs[0]);
    }

// Stylesheet: as written, and minified. The check fails the build if the minified sheet means something else.
copyFileSync("src/styles.css", "dist/liquidglass.css");
const { out, warnings } = css("dist/liquidglass.css", await Bun.file("dist/liquidglass.css").bytes(), true);
if (warnings.length) throw new Error(warnings.map((w) => `${w.message} (line ${w.loc?.line})`).join("\n"));
writeFileSync("dist/liquidglass.min.css", out);
await $`bun tools/css/check.mjs dist/liquidglass.css dist/liquidglass.min.css`;

console.log((await $`ls dist`.text()).trim());
