# Ephemeral dev environment for Liquidglass-web. Nothing is built through Nix.
#   nix develop      bun, node, tsc, act and friends; runs bun install
#   nix fmt          formats this file
# The plain path (bun and node run directly, see README) works without Nix.
{
  description = "Liquidglass-web: Apple's Liquid Glass as plain CSS and JS";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs =
    {
      nixpkgs,
      ...
    }:
    let
      forAll = nixpkgs.lib.genAttrs [
        "x86_64-linux"
        "aarch64-linux"
        "x86_64-darwin"
        "aarch64-darwin"
      ];
    in
    {
      devShells = forAll (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
        in
        {
          default = pkgs.mkShell {
            packages = with pkgs; [
              bun
              nodejs_22
              typescript
              git
              gh
              jq
              lsof
              imagemagick # docs backdrops
              act # runs .github/workflows locally
            ];
            shellHook = ''
              [ -d node_modules ] || bun install --frozen-lockfile
              echo "build: bun run build     typecheck: tsc -p .     docs: node docs/build.mjs"
              echo "smoke: bun tools/smoke.mjs <module> (or --examples <slug>)"
            '';
          };
        }
      );

      formatter = forAll (system: nixpkgs.legacyPackages.${system}.nixfmt-tree);
    };
}
