// The core tier: segmented, tab bar, select, stepper, slider, switch, button, input, spinner, progress, checkbox and glass.
// Same order and same generic-glass selector as src/index.ts. A page loads one tier, never both (see src/auto.ts).
import { slider } from "./components/slider";
import { segmented, tabBar } from "./components/segments";
import { select } from "./components/select";
import { stepper } from "./components/stepper";
import { lgSwitch } from "./components/switch";
import { button, checkbox, glass, input, progress, spinner, type Enhance } from "./components/simple";
import { install } from "./auto";
import { refract } from "./engine/refraction";
import { press } from "./engine/press";

// First match wins, so the generic glass goes last. Internal glass (made by the components) is excluded.
const REGISTRY: [string, Enhance][] = [
  [".lg-segmented", segmented],
  [".lg-tab-bar", tabBar],
  [".lg-select", select],
  [".lg-stepper", stepper],
  [".lg-slider", slider],
  [".lg-switch", lgSwitch],
  [".lg-button", button],
  [".lg-input", input],
  [".lg-spinner", spinner],
  [".lg-progress", progress],
  ["input.lg-checkbox", checkbox],
  [".lg-glass:not(.lg-tab-bar-glass):not(.lg-tab-lens):not(.lg-dialog-card):not(.lg-sheet-panel):not(.lg-menu-surface):not(.lg-sidebar-panel):not(.lg-sidebar-tooltip)", glass],
];

/** The engine's public API, core tier. window.Liquidglass gets enhance, destroy and refit (see src/auto.ts). */
export const { enhance, destroy, refit } = install(REGISTRY);

export { refract, press };
