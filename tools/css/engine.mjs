// The lightningcss settings (the ones upstream Glisse used), shared by build.ts and check.mjs.
// lightningcss runs from its WASM build: the native CLI won't start on NixOS outside Nix, and it's the same version.
import { Features, transform } from "lightningcss-wasm";

// The targets keep -webkit-backdrop-filter, which Safari needed until 18. Without them lightningcss drops it.
export const targets = { safari: 16 << 16, chrome: 111 << 16, firefox: 113 << 16 };

/** Parses and prints a stylesheet. Only minifies: no lowering beyond the targets, :dir() kept as written. */
export function css(filename, code, minify) {
  const { code: out, warnings } = transform({ filename, code, minify, targets, exclude: Features.DirSelector });
  return { out: out.toString(), warnings };
}
