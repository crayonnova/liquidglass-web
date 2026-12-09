import { combobox } from "./components/combobox";
import { contextMenu } from "./components/context-menu";
import { dialog } from "./components/dialog";
import { menu } from "./components/menu";
import { modal } from "./components/modal";
import { scrollArea } from "./components/scroll-area";
import { sheet } from "./components/sheet";
import { slider } from "./components/slider";
import { segmented, tabBar } from "./components/segments";
import { sidebar, sidebarGroup, sidebarItem, sidebarMenuButton, sidebarProvider, sidebarSubButton, sidebarTrigger } from "./components/sidebar";
import { select } from "./components/select";
import { stepper } from "./components/stepper";
import { toolbar, toolbarGroup } from "./components/toolbar";
import { lgSwitch } from "./components/switch";
import { button, checkbox, glass, input, progress, spinner, type Enhance } from "./components/simple";
import { install } from "./auto";
import { refract } from "./engine/refraction";
import { press } from "./engine/press";

// The full tier: every component. src/core.ts is the same list minus dialogs, menus, toolbars, sidebars, scroll areas and combobox.
// First match wins, so the generic glass goes last. Internal glass (made by the components) is excluded.
const REGISTRY: [string, Enhance][] = [
  // Modal is a dialog.lg-dialog too: it goes first.
  ["dialog.lg-modal", modal],
  ["dialog.lg-sheet", sheet],
  ["dialog.lg-dialog", dialog],
  [".lg-segmented", segmented],
  [".lg-tab-bar", tabBar],
  [".lg-select", select],
  [".lg-stepper", stepper],
  [".lg-toolbar", toolbar],
  [".lg-toolbar-group", toolbarGroup],
  [".lg-scroll-area", scrollArea],
  [".lg-menu", menu],
  [".lg-context-menu", contextMenu],
  [".lg-sidebar-wrapper", sidebarProvider],
  [".lg-sidebar", sidebar],
  [".lg-sidebar-trigger", sidebarTrigger],
  [".lg-sidebar-group", sidebarGroup],
  [".lg-sidebar-menu-item", sidebarItem],
  [".lg-sidebar-menu-button", sidebarMenuButton],
  [".lg-sidebar-menu-sub-button", sidebarSubButton],
  [".lg-slider", slider],
  [".lg-switch", lgSwitch],
  [".lg-button", button],
  [".lg-combobox", combobox],
  [".lg-input", input],
  [".lg-spinner", spinner],
  [".lg-progress", progress],
  ["input.lg-checkbox", checkbox],
  [".lg-glass:not(.lg-tab-bar-glass):not(.lg-tab-lens):not(.lg-dialog-card):not(.lg-sheet-panel):not(.lg-menu-surface):not(.lg-sidebar-panel):not(.lg-sidebar-tooltip)", glass],
];

/** The engine's public API. window.Liquidglass gets enhance, destroy and refit (see src/auto.ts). */
export const { enhance, destroy, refit } = install(REGISTRY);

export { refract, press };
