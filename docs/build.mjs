// Generates the docs: one page, docs/index.html, holding a <template> per section; docs/site.js routes between them (#/<section>). Run: node docs/build.mjs  (outputs are committed; nothing here ships to users)
import fs from "node:fs";
import { EXAMPLES } from "./examples.mjs";

const COMP = JSON.parse(fs.readFileSync(new URL("./data/components.json", import.meta.url), "utf8"));
const OUT = new URL("./", import.meta.url).pathname;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const code = (s) => `<div class="code"><pre><code>${esc(s.trim())}</code></pre></div>`;
const A = (name, type, def, text) => ({ name, type, default: def, description: text });
const CDN = "https://cdn.jsdelivr.net/gh/crayonnova/liquidglass-web@0/dist";
const LENIS = "https://cdn.jsdelivr.net/npm/lenis@1.3.30/dist"; // pinned: smooth wheel scrolling; site.js starts it
const TAGS = `<link rel="stylesheet" href="${CDN}/liquidglass.min.css">\n<script type="module" src="${CDN}/liquidglass.min.js"></script>`;

// What each ported page's usage and attributes are, in the vanilla API.
const USAGE = {
  glass: `${TAGS}\n\n<div class="lg-glass" style="border-radius: 24px; padding: 16px">…</div>`,
  button: `${TAGS}\n\n<button class="lg-glass lg-button" data-variant="filled">Continue</button>`,
  switch: `${TAGS}\n\n<button class="lg-switch" role="switch" aria-checked="true" aria-label="Wi-Fi"></button>\n\n<script>\n  document.addEventListener("lg:change", (e) => console.log(e.detail)); // true / false\n</script>`,
  slider: `${TAGS}\n\n<div class="lg-slider"><input type="range" min="0" max="100" value="40" aria-label="Volume"></div>`,
  "segmented-control": `${TAGS}\n\n<div class="lg-segmented" data-value="week" aria-label="Range">\n  <button data-value="day">Day</button>\n  <button data-value="week">Week</button>\n</div>`,
  dialog: `${TAGS}\n\n<dialog class="lg-dialog">\n  <h2 class="lg-dialog-title">Delete “Notes”?</h2>\n  <div class="lg-dialog-actions">\n    <button class="lg-glass lg-button" data-close>Cancel</button>\n    <button class="lg-glass lg-button" data-destructive data-close value="delete">Delete</button>\n  </div>\n</dialog>\n\n<script>document.querySelector("dialog").showModal();</script>`,
  modal: `${TAGS}\n\n<dialog class="lg-modal" data-title="New project">\n  <div class="lg-glass lg-input"><input aria-label="Name" placeholder="Name"></div>\n  <div class="lg-modal-footer">\n    <button class="lg-glass lg-button" data-close>Cancel</button>\n    <button class="lg-glass lg-button" data-variant="filled" data-close value="create">Create</button>\n  </div>\n</dialog>\n\n<script>document.querySelector("dialog").showModal();</script>`,
  sheet: `${TAGS}\n\n<dialog class="lg-sheet" aria-label="Share" data-snap-points="0.4 1">\n  <h3>Share album</h3>\n  <button class="lg-glass lg-button" data-close>Done</button>\n</dialog>\n\n<script>\n  const sheet = document.querySelector("dialog");\n  sheet.showModal();\n  sheet.addEventListener("lg:change", (e) => console.log(e.detail)); // 0.4 / 1\n</script>`,
  input: `${TAGS}\n\n<div class="lg-glass lg-input"><input aria-label="Name" placeholder="Name"></div>`,
  "search-field": `${TAGS}\n\n<div class="lg-glass lg-input lg-search"><input aria-label="Search"></div>`,
  checkbox: `${TAGS}\n\n<label><input type="checkbox" class="lg-checkbox" checked> Show hidden files</label>`,
  "radio-group": `${TAGS}\n\n<div class="lg-radio-group" role="radiogroup" aria-label="Appearance">\n  <label class="lg-radio"><input type="radio" name="a" value="auto" checked><span>Automatic</span></label>\n</div>`,
  progress: `${TAGS}\n\n<div class="lg-progress" aria-label="Uploading" aria-valuenow="0.4"></div>`,
  spinner: `${TAGS}\n\n<span class="lg-spinner" aria-label="Loading messages"></span>`,
  "tab-bar": `${TAGS}\n\n<div class="lg-tab-bar" data-value="home" aria-label="Sections">\n  <button data-value="home"><svg viewBox="0 0 24 24" …></svg>Home</button>\n  <button data-value="search"><svg viewBox="0 0 24 24" …></svg>Search</button>\n</div>\n\n<script>\n  document.addEventListener("lg:change", (e) => console.log(e.detail)); // "home" / "search"\n</script>`,
  toolbar: `${TAGS}\n\n<div class="lg-toolbar" aria-label="Library">\n  <div class="lg-glass lg-toolbar-group">\n    <button class="lg-toolbar-item" aria-label="Back"><svg viewBox="0 0 18 18" …></svg></button>\n  </div>\n  <div class="lg-toolbar-title">\n    <span class="lg-toolbar-title-text">Library</span>\n    <span class="lg-toolbar-subtitle">24 albums</span>\n  </div>\n  <span class="lg-toolbar-spacer"></span>\n  <div class="lg-glass lg-input lg-search"><input aria-label="Search"></div>\n</div>`,
  sidebar: `${TAGS}

<div class="lg-sidebar-wrapper">
  <div class="lg-sidebar" aria-label="Mail" data-value="inbox">
    <div class="lg-sidebar-header">
      <button class="lg-sidebar-trigger"></button>
    </div>
    <div class="lg-sidebar-content">
      <div class="lg-sidebar-group">
        <div class="lg-sidebar-group-label">Mailboxes</div>
        <div class="lg-sidebar-group-content">
          <ul class="lg-sidebar-menu">
            <li class="lg-sidebar-menu-item">
              <button class="lg-sidebar-menu-button" data-value="inbox"><svg viewBox="0 0 18 18" …></svg><span>Inbox</span></button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
  <main class="lg-sidebar-inset">…</main>
</div>

<script>
  document.addEventListener("lg:change", (e) => console.log(e.detail)); // the chosen row's data-value
  document.addEventListener("lg:open-change", (e) => console.log(e.detail)); // true / false
</script>`,
  select: `${TAGS}\n\n<span class="lg-glass lg-select">\n  <select name="look" aria-label="Appearance">\n    <option value="auto" selected>Automatic</option>\n    <option value="light">Light</option>\n  </select>\n</span>`,
  combobox: `${TAGS}

<div class="lg-combobox" data-value="Lisbon">
  <input aria-label="City" placeholder="Choose a city" name="city">
  <template>
    <option value="Lisbon">Lisbon</option>
    <option value="Oslo" disabled>Oslo</option>
    <option value="Paris">Paris</option>
  </template>
</div>

<script>
  document.addEventListener("lg:change", (e) => console.log(e.detail)); // "Paris", or null once emptied
</script>`,
  stepper: `${TAGS}\n\n<div class="lg-glass lg-stepper" aria-label="Copies" data-value="1" data-min="1" data-max="10"></div>\n\n<script>\n  document.addEventListener("lg:change", (e) => console.log(e.detail)); // a number\n</script>`,
  "scroll-area": `${TAGS}

<div style="position: relative; display: flex; flex-direction: column; height: 400px">
  <div class="lg-toolbar" aria-label="Notes" style="position: absolute; inset: 0 0 auto; z-index: 1">…</div>
  <div class="lg-scroll-area" data-bar="52">…</div>
</div>`,
  menu: `${TAGS}

<div class="lg-menu" aria-label="More">
  <template>
    <button data-value="rename">Rename</button>
    <hr>
    <button data-value="delete" data-destructive>Delete</button>
  </template>
</div>

<script>
  document.addEventListener("lg:select", (e) => console.log(e.detail)); // "rename" / "delete"
</script>`,
  "context-menu": `${TAGS}

<div class="lg-context-menu" aria-label="Photo">
  <img src="photo.jpg" alt="">
  <template>
    <button data-value="rename">Rename</button>
    <hr>
    <button data-value="trash" data-destructive>Move to Trash</button>
  </template>
</div>`,
};
const SIZE = A("data-size", `"sm" | "md" | "lg"`, "", "Its height: 28, 32 or 40 px. With none, its own, or the size of the Modal it's in.");
const CHANGE = (what) => A("lg:change", "CustomEvent", "", `Bubbles from the element when ${what}; \`event.detail\` is the new value.`);
const ATTRS = {
  glass: [
    A("data-variant", `"regular" | "clear"`, "", "Which of Apple's two glasses it is. Left out, it's the glass every Liquidglass-web control is made of."),
    A("data-interactive", "boolean attribute", "off", "Whether it answers a press: lit under the pointer, grown, and flexed after a drag."),
    A("--lg-tint", "CSS colour (in style)", "", "A colour that tints the glass."),
  ],
  button: [
    A("data-variant", `"filled"`, "glass", "Clear glass, or filled with the accent colour."),
    A("<svg> child", "element", "", "An icon shown before the label. On its own, the button is a circle: give it an aria-label."),
    A("data-destructive", "boolean attribute", "off", "Marks an action that deletes or can't be undone."),
    A("--lg-tint", "CSS colour (in style)", "", "The label of a glass button, the fill of a filled one."),
    A("data-loading", "boolean attribute", "off", "Busy with what it was pressed for: a spinner takes its icon's place, and it takes no presses."),
    SIZE,
  ],
  switch: [
    A("aria-checked", `"true" | "false"`, `"false"`, "Whether it's on. Set it from script to move the switch."),
    CHANGE("it's toggled or dragged over"),
    A("disabled", "boolean attribute", "off", "Takes no presses."),
  ],
  slider: [
    A("min / max / step / value", "native attributes of the input", "0 / 100 / 1 / min", "The range and the value, on the `<input type=\"range\">` inside."),
    A("input, change", "native events", "", "Fired by the input as the value changes. Set `input.value` from script, then dispatch `input`."),
    A("disabled", "boolean attribute", "off", "On the input."),
  ],
  "segmented-control": [
    A("data-value", "string", "", "The selected segment's value, on the root. Set it from script to move the thumb."),
    A("child <button data-value>", "elements", "", "The segments, in order. Their content is the label."),
    CHANGE("a segment is chosen"),
    SIZE,
  ],
  dialog: [
    A("showModal() / close()", "methods", "", "Open and close it, with the animation. `close(value)` sets `returnValue`."),
    A("[data-close]", "attribute on a button inside", "", "Closes the dialog when pressed; its `value` becomes `returnValue`."),
    A("data-dismissible", `"false"`, "true", "An alert that needs an answer: Escape and a press outside don't close it."),
    A("close", "native event", "", "Fired once it has closed."),
    A("lg:open-change", "CustomEvent", "", "Bubbles from the dialog as it opens and closes, whichever way (`showModal()`, `close()`, Escape, a press outside, a button); `event.detail` is a boolean."),
    A("what it holds", "markup", "", "Closed, it holds nothing in the page: what's written inside waits, and comes into the card as the dialog opens (and is set up then). Its first opening is drawn ahead while the page is idle, so it doesn't hitch."),
  ],
  modal: [
    A("showModal() / close()", "methods", "", "Open and close it, with the animation. `close(value)` sets `returnValue`. An `open` attribute in the markup opens it at load."),
    A("[data-close]", "attribute on a button inside", "", "Closes the modal when pressed; its `value` becomes `returnValue`. The close button in the bar closes it too, even when it isn't dismissible."),
    A("data-title", "string", "", "What it's for, in the bar along its top. Names the modal, unless it has an `aria-label`."),
    A("data-close-button", `"false"`, "on", "Leave it as is for a close button in the bar's far corner (the near one when there's an action); `\"false\"` leaves it out."),
    A(".lg-sheet-action", "child element", "", "What sits in the bar's far corner, as a Done button does. It's moved into the bar."),
    A(".lg-modal-footer", "child element", "", "The buttons along its bottom edge, the one to press last."),
    A(".lg-modal-body", "child element", "", "What it holds, which scrolls under the bar. Left out, everything else you wrote inside is its body."),
    A(".lg-sheet-bar.lg-modal-bar", "child element", "", "A bar of your own, in place of the one `data-title` makes: it holds an `h2.lg-sheet-title`, a `.lg-sheet-action` and a `.lg-glass.lg-button.lg-sheet-close`."),
    A("data-dismissible", `"false"`, "true", "Whether Escape or a press outside closes it. Its close button always does."),
    SIZE,
    A("--lg-modal-width, --lg-modal-height, --lg-modal-radius", "CSS lengths (in style)", "520px, 100%, 16px", "Its width, its tallest height and its corners."),
    A("lg:open-change", "CustomEvent", "", "Bubbles from the modal as it opens and closes; `event.detail` is a boolean."),
  ],
  sheet: [
    A("showModal() / close()", "methods", "", "Open and close it: it slides up, and slides away. An `open` attribute in the markup opens it at load."),
    A("[data-close]", "attribute on a button inside", "", "Closes the sheet when pressed."),
    A("data-snap-points", "space-separated list", "", "The heights it rests at, least first: a number is a fraction of the window (`0.4`), anything else a length in pixels (`355px`). Without any, it's as tall as what it holds."),
    A("data-snap", "string", "the first point", "The snap point it rests at. Written from script it moves the sheet; a drag or the grabber leaves it at another."),
    A("lg:change", "CustomEvent", "", "Bubbles from the sheet when a drag or the grabber leaves it at another snap point; `event.detail` is the point (a number or a string)."),
    A("lg:open-change", "CustomEvent", "", "Bubbles from the sheet as it opens and closes, a drag down included; `event.detail` is a boolean."),
    A("data-dismissible", `"false"`, "true", "Whether a drag down, Escape or a press outside closes it. Its close button always does."),
    A("data-fade-from-index", "number", "the tallest", "The snap point, by its place in the list, from which the page behind dims. Below it the page stays clear; 0 dims it at every height."),
    A("data-handle", `"false"`, "on", "Whether it shows a grabber along its top edge. With two or more snap points the grabber is a button that steps through them."),
    A("data-title", "string", "", "Its name, centred in a bar along its top. It labels the sheet, unless an `aria-label` does."),
    A("data-close-button", "boolean attribute", "off", "A button in the bar to close it: at the far corner, or the near one when there's an action."),
    A(".lg-sheet-action", "child element", "", "What sits at the bar's far corner, such as a Done button."),
    A("data-full-width", "boolean attribute", "off", "Whether it spans the window's bottom edge, instead of floating a little in from the edges."),
  ],
  input: [
    A("<input>", "native element", "", "Everything on the inner input works as usual: value, placeholder, type, disabled, events."),
    A(".lg-input-icon / .lg-input-trailing", "elements", "", "A span before or after the input, for an icon, a unit or a key."),
    A("data-clearable", "boolean attribute", "off", "Adds the button that empties it, once it has text. `lg-search` has it on."),
    SIZE,
  ],
  "search-field": [
    A("class lg-search", "class on `.lg-input`", "", "Adds the magnifier, a “Search” placeholder, `type=\"search\"` and the clear button."),
    A(".lg-input-trailing", "element", "", "After the text, such as a `<kbd>` for a shortcut."),
    SIZE,
  ],
  checkbox: [
    A("checked / disabled", "native attributes", "", "It's the browser's own checkbox, so it labels and submits as one."),
    A("indeterminate", "boolean attribute", "off", "Neither on nor off: some of what it stands for is on."),
  ],
  "radio-group": [
    A("<input type=\"radio\"> in .lg-radio", "native elements", "", "The browser's own radios: arrows move the choice and a form submits it."),
    A("data-orientation", `"vertical" | "horizontal"`, `"vertical"`, "Whether the items run down the page or across it."),
  ],
  progress: [
    A("aria-valuenow", "number", "", "How far along it is, from 0 to `aria-valuemax`. Left out, it isn't known, and the bar keeps moving."),
    A("aria-valuemax", "number", "1", "`aria-valuenow=\"0.4\"` is 40%; for a percentage set `aria-valuemax=\"100\"`."),
  ],
  spinner: [A("data-size", `"sm" | "md" | "lg"`, `"md"`, "How wide it is: 16, 20 or 32 px."), A("aria-label", "string", `"Loading"`, "What it's waiting on, for a screen reader.")],
  "tab-bar": [
    A("data-value", "string", "", "The selected tab's value, on the root. Set it from script to move the selection. With none, no tab is selected."),
    A("child <button data-value>", "elements", "", "The tabs, in order. An `<svg>` before the label is the tab's icon, drawn above it. The value defaults to the label."),
    A("child <a href data-value>", "elements", "", "A tab that's a link. When every tab is, the bar is `navigation` and the selected one is `aria-current=\"page\"`; clicking it still navigates."),
    CHANGE("a tab is chosen, by a press, a drag or the arrow keys"),
    A("--lg-tab-bend / --lg-tab-dispersion", "CSS number (in style)", "", "How far the held lens bends its labels, and how far it splits their colours."),
  ],
  toolbar: [
    A(".lg-toolbar-group", "class on a `.lg-glass` div", "", "Buttons that share one piece of glass, pressed together. Its children are `.lg-toolbar-item`: a `<button>` or an `<a href>`."),
    A(".lg-toolbar-item", "class on a button or link", "", "An icon-only item takes its `title` from its `aria-label`. `aria-pressed` marks one that's switched on; `disabled` turns it off."),
    A(".lg-toolbar-title", "element", "", "A window's title: a `.lg-toolbar-title-text` line, and a `.lg-toolbar-subtitle` under it if there's more to say."),
    A(".lg-toolbar-spacer", "element", "", "Pushes what follows to the far end."),
    A("anything else", "element", "", "A field, a segmented control or a title is put in a `.lg-toolbar-slot`, at the buttons' height."),
    A("arrow keys, Home, End", "keyboard", "", "Move between its buttons, past disabled ones; the arrows follow the page's direction. Fields keep their own arrows."),
  ],
  sidebar: [
    A("data-state", `"expanded" | "collapsed"`, `"expanded"`, "On the `.lg-sidebar-wrapper`: whether the sidebar is open. Write `collapsed` to start closed; set it from script to open or close it. Below the breakpoint the overlay's own state is separate (the trigger, the shortcut and Escape work it)."),
    A("data-shortcut", `a key | "false"`, `"b"`, "On the wrapper: the key that, held with ⌘ or Ctrl, shows and hides it. `\"false\"` for none."),
    A("data-breakpoint", "number", "768", "On the wrapper: narrower than this many px (its own width, not the window's) the sidebar lies over the content, closed, rather than beside it. 0 never does."),
    A("data-collapsible", `"offcanvas" | "icon" | "none"`, `"offcanvas"`, "On the `.lg-sidebar`: how it collapses: off the edge, down to a rail of its icons, or not at all. Outside a wrapper it's always `none`. Read as it's set up."),
    A("data-side", `"start" | "end"`, `"start"`, "On the `.lg-sidebar`: the edge of the content it's on. Put it after the content for `end`."),
    A("data-value", "string", "", "On the `.lg-sidebar`: the open row's `data-value`. Set it from script to move the mark."),
    CHANGE("a row is pressed that isn't the open one (from the `.lg-sidebar`, with its `data-value` as the detail)"),
    A("lg:open-change", "CustomEvent", "", "Bubbles from the wrapper as the sidebar is shown or hidden (the overlay too); `event.detail` is a boolean. A group or row that opens and closes fires it too, from itself: check `event.target`."),
    A("data-value (on a row)", "string", "", "On a `.lg-sidebar-menu-button` or `.lg-sidebar-menu-sub-button`: what the row is known by. It's open when it's the sidebar's `data-value`, and a press on it sets that."),
    A("data-active", "boolean attribute", "", "On a row with no `data-value`: marks it open yourself. `aria-current=\"page\"` follows it."),
    A("data-size", `"sm" | "lg"`, "", "On a menu button: `lg` is a taller row that holds anything: a picture beside two lines."),
    A("data-tooltip", "string", "", "On a menu button: its label, shown beside it once the sidebar is down to its icons."),
    A("data-collapsible", "boolean attribute", "", "On a `.lg-sidebar-group`: its label (made a button) shows and hides its content. On a `.lg-sidebar-menu-item`: it gets a chevron that shows and hides the `.lg-sidebar-menu-sub` under it."),
    A("data-default-open", `"false"`, "true", "On a collapsible group or row: starts it closed. After setup `data-open` is the state: set or remove it from script."),
    A("data-hover", "boolean attribute", "", "On a `.lg-sidebar-menu-action`: shows it only while the pointer or the keyboard is on its row."),
    A("--lg-sidebar-width, --lg-sidebar-width-icon, --lg-sidebar-width-mobile, --lg-sidebar-glass, --lg-sidebar-selection", "CSS (in style)", "240px, 50px, 280px", "The panel's width open, down to its icons and over the content, its colour, and the open row's."),
    A("arrow keys, Home, End", "keyboard", "", "Move between rows, across groups, past closed ones. → opens and ← closes a row that holds others; ← from one of those goes back to it. ⌘B or Ctrl+B shows and hides it; Escape closes the overlay."),
  ],
  select: [
    A("<select>", "native element", "", "Everything on the inner select works as usual: `name`, `value`, `disabled`, `<option disabled>`, a form's submit."),
    A("selected", "attribute on an `<option>`", "first", "The choice it starts with, and the one a form's reset puts back."),
    CHANGE("another choice is made, or a form's reset puts it back"),
    SIZE,
  ],
  combobox: [
    A("<input>", "child element", "", "The field. Its `aria-label`, `placeholder`, `disabled` and `name` are used: the `name` moves to a hidden input that submits the chosen value, as a form's submit and reset expect."),
    A("<template>", "child element", "", "What can be chosen: `<option value>label</option>`, with `disabled` for one that can't be. Read as the list opens and as it's typed in. The label is what the field reads as; with no `value`, it is the value too."),
    A("data-value", "string", "none", "The chosen option's value, on the root. Set it from script and the field reads as the choice; remove it for none."),
    A("data-empty", "string", "No results", "What the list says when nothing matches."),
    A("data-size", `"sm" | "md" | "lg"`, "", "The field's height: 28, 32 or 40 px. With none, its own, or the `data-size` of the Modal it's in."),
    CHANGE("another option is chosen, or the field is emptied (the detail is then `null`), or a form's reset puts it back"),
    A("lg:open-change", "CustomEvent", "", "Bubbles from the root as the list opens and closes; `event.detail` is a boolean."),
    A("arrow keys, Enter, Escape, Tab", "keyboard", "", "The arrows open the list and move through the options, past disabled ones and round its ends; Enter chooses the lit one. Escape closes the list and keeps to itself. Tab (or leaving the field) closes it and puts the field back to its choice."),
    A("the list", "element", "", "A card appended to `<body>` as a `popover`, so it draws over everything (to the dialog instead, if the combobox is inside one). It's removed when the list closes, and when the combobox is destroyed."),
  ],
  stepper: [
    A("data-value", "number", "0", "Its number. Set it from script to change it."),
    A("data-min / data-max", "number", "none", "The least it goes down to and the most it goes up to. At either, its button is marked `aria-disabled`, not turned off."),
    A("data-step", "number", "1", "How much a press adds or takes away. Held, a button repeats after a pause, ten times a second."),
    A("data-name", "string", "", "The name its value is submitted under in a form, by a hidden input it adds. A form's reset puts it back."),
    A("data-disabled", "boolean attribute", "off", "Turns both buttons off."),
    CHANGE("a button steps the number; `event.detail` is a number"),
    SIZE,
  ],
  "scroll-area": [
    A("data-bar", "number | CSS length", "", "How deep the bar that lies over its top is: a number is px, anything else a CSS length (`calc(44px + 1rem)`). What it holds starts under the bar and softens as it scrolls up behind it. Written bare, it takes the stylesheet's 24px. With no `data-bar`, it softens at its top edge alone."),
    A("data-foot", "number | CSS length", "", "How deep what lies over its bottom is, such as a sidebar's footer. What it holds ends above it, and softens as it scrolls down behind it."),
    A(".lg-scroll-view", "element made by the setup", "", "What scrolls. The element you write is the frame that you size (give it a `height`, or let it flex); its content is moved into this child. Read `scrollTop` and listen for `scroll` on it, and add content to it, not to the frame. React forwards the ref and the props to it; here nothing is forwarded."),
  ],
  menu: [
    A("aria-label", "string", "", "Names the trigger and the menu. It's moved from the root onto both."),
    A("<template>", "child element", "", "The actions, in order: a `<button data-value>` is a row, an `<hr>` a separator. A leading `<svg>` in a button is its icon; where any row has one, every label lines up past the icons' column. `data-destructive` marks a row that deletes; `disabled` turns it off. The template is read each time the menu opens."),
    A("<svg> child", "element", "ellipsis", "A direct `<svg>` of the root is the trigger's icon."),
    A("data-align", `"start" | "end"`, `"end"`, "The trigger edge the menu lines up with as it opens across it: its end is the right edge, and the left where text runs right to left."),
    A("lg:select", "CustomEvent", "", "Bubbles from the root when a row is chosen, by a press, a drag let go over it, or Enter. `event.detail` is the row's `data-value`, else its text."),
    A("lg:open-change", "CustomEvent", "", "Bubbles from the root as the menu opens and closes; `event.detail` is a boolean."),
    A("arrow keys, Home, End, a typed name", "keyboard", "", "Move between rows, past disabled ones. Escape closes it and gives the focus back to the trigger; Tab closes it."),
  ],
  "context-menu": [
    A("aria-label", "string", "", "Names the menu. It's moved from the area onto the menu."),
    A("<template>", "child element", "", "The actions, as a Menu's: `<button data-value>` rows with an optional leading `<svg>` icon, `<hr>` separators, `data-destructive` and `disabled`."),
    A("data-disabled", "boolean attribute", "off", "Leaves the area with the browser's own menu."),
    A("lg:select", "CustomEvent", "", "Bubbles from the area when a row is chosen. `event.detail` is the row's `data-value`, else its text."),
    A("lg:open-change", "CustomEvent", "", "Bubbles from the area as the menu opens and closes; `event.detail` is a boolean."),
    A("opens on", "right-click, press and hold, keyboard", "", "A right click, a finger resting for half a second, or the Menu key or Shift F10 (which opens on what has the focus, with its first row lit)."),
    A("the card", "element", "", "Appended to `<body>` as a `popover`, so it draws over everything with no `z-index` (to the dialog instead, if the area is inside one: a dialog holds the page). It's removed when the menu closes, and when the area is destroyed or leaves the page."),
  ],
};
// What the React page's `notes` say, rewritten for the markup (build.mjs used to drop `notes`).
const NOTES = {
  "scroll-area": `<p>Lay your bar over the area's top and give its depth as <code>data-bar</code>. A <code>data-foot</code> does the same at the bottom.</p>
<h2>Which element scrolls</h2>
<p>The element you write is the frame: size it with a <code>height</code>, or let it flex inside a column as above. Its content is moved into a child, <code>.lg-scroll-view</code>, which is what scrolls. Read <code>scrollTop</code> from it, listen for <code>scroll</code> on it, and add content to it later.</p>${code(`const view = document.querySelector(".lg-scroll-area > .lg-scroll-view");\nview.scrollTo({ top: 0 });`)}
<h2>In a sidebar</h2>
<p>In a Sidebar, wrap <code>.lg-sidebar-content</code> in the area and give <code>data-bar</code> the header's depth (102 in the Sidebar's examples; <code>data-foot</code> likewise for a footer), as in the <a href="#/sidebar">Sidebar's</a> examples.</p>`,
};
NOTES.sidebar = `<h2>Parts</h2>
<div class="props"><table><thead><tr><th>Class</th><th>What it is</th></tr></thead><tbody>
<tr><td><code>.lg-sidebar-wrapper</code></td><td>Holds the sidebar and the content beside it, and whether the sidebar is open (<code>data-state</code>). The page sizes it: it's as tall as the window unless told otherwise.</td></tr>
<tr><td><code>.lg-sidebar</code></td><td>The sidebar. Setup gives it a <code>.lg-sidebar-bar</code> (where a trigger written in the header rides) and a glass <code>nav.lg-sidebar-panel</code>, which takes your children and your <code>id</code>, <code>style</code> and <code>aria-label</code>. Put it after <code>.lg-sidebar-inset</code> with <code>data-side="end"</code> for the other edge.</td></tr>
<tr><td><code>.lg-sidebar-inset</code></td><td>The content beside the sidebar (a <code>&lt;main&gt;</code>), which takes the room it leaves.</td></tr>
<tr><td><code>.lg-sidebar-trigger</code></td><td>A button that shows and hides the sidebar; it's made a glass button with an icon and the label “Toggle Sidebar”. In the sidebar's header it rides the panel's corner as that slides away; in the content's toolbar it stays where it is.</td></tr>
<tr><td><code>.lg-sidebar-header</code>, <code>-content</code>, <code>-footer</code></td><td>The panel's top and foot, and the groups that scroll between them. Wrap the content in a <code>.lg-scroll-area</code> with <code>data-bar</code> set to the header's depth for the rows to pass up behind it.</td></tr>
<tr><td><code>.lg-sidebar-separator</code></td><td>An <code>&lt;hr&gt;</code>: a line between two parts.</td></tr>
<tr><td><code>.lg-sidebar-group</code></td><td>A section: a <code>.lg-sidebar-group-label</code>, a <code>.lg-sidebar-group-action</code> (a small button at the label's far end; give it an <code>aria-label</code>) and a <code>.lg-sidebar-group-content</code>. With <code>data-collapsible</code>, the label shows and hides the content.</td></tr>
<tr><td><code>.lg-sidebar-menu</code></td><td>A <code>&lt;ul&gt;</code> of rows.</td></tr>
<tr><td><code>.lg-sidebar-menu-item</code></td><td>An <code>&lt;li&gt;</code>: a <code>.lg-sidebar-menu-button</code> and beside it a <code>.lg-sidebar-menu-badge</code> (a count) or a <code>.lg-sidebar-menu-action</code> (a button apart from the row's own). With <code>data-collapsible</code> it gets a chevron that shows and hides the <code>.lg-sidebar-menu-sub</code> under it.</td></tr>
<tr><td><code>.lg-sidebar-menu-button</code></td><td>A row: write it as a <code>&lt;button&gt;</code> or an <code>&lt;a href&gt;</code> yourself (there's no <code>render</code> prop). An icon and a <code>&lt;span&gt;</code> label, or anything else.</td></tr>
<tr><td><code>.lg-sidebar-menu-sub</code>, <code>-sub-item</code>, <code>-sub-button</code></td><td>The rows under a row, set in from it: a <code>&lt;ul&gt;</code>, its <code>&lt;li&gt;</code>s and their buttons.</td></tr>
</tbody></table></div>
<p>The sidebar's <code>data-value</code> is the open row and <code>.lg-sidebar-wrapper</code>'s <code>data-state</code> is whether it's open: read or set them from script. The React <code>useSidebar()</code> is those two attributes and the <code>lg:open-change</code> event; <code>toggleSidebar()</code> is a click on a trigger.</p>
<p><code>--lg-sidebar-width</code> (240px), <code>--lg-sidebar-width-icon</code> (50px) and <code>--lg-sidebar-glass</code> set its width and colour.</p>`;
NOTES.modal = `<h2>Parts</h2>
<ul>
<li><code>data-title</code> and the close button make the bar; <code>.lg-sheet-action</code> sits in its far corner (the close button then takes the near one).</li>
<li>A <code>[data-close]</code> button closes it: the cross in the bar is one made for you, a button in the footer is any <code>.lg-button</code>.</li>
<li><code>.lg-modal-body</code> scrolls under the bar; <code>.lg-modal-footer</code> holds the buttons. Written bare, whatever else is inside is the body.</li>
</ul>
<p>Write the parts of the bar yourself (<code>.lg-sheet-bar.lg-modal-bar</code> holding an <code>h2.lg-sheet-title</code>, a <code>.lg-sheet-action</code> and a <code>.lg-sheet-close</code> button) when the generated one isn't what you want, as the React <code>Modal.Header</code> does.</p>
<h2>Size</h2>
<p>A <code>data-size</code> on the modal gives every Button, Input, Select, Stepper and Segmented Control inside that sets none its height. It reaches them through CSS (<code>--lg-control-size</code>), so a control's own <code>data-size</code> wins, and one you add later gets it too.</p>`;
// The React page's example captions that components.json holds as element trees, rewritten for the markup.
const EXTEXT = {
  "sheet-close": "`data-close-button`, `data-title` and a `.lg-sheet-action` put a bar across the sheet's top.",
  "sheet-full-width": "`data-full-width` spans the bottom edge.",
  "input-trailing": "A `.lg-input-trailing` puts a unit, a key or a button after the text; `data-clearable` adds the button that empties it.",
  "search-field-shortcut": "A kbd in `.lg-input-trailing` shows the key until there's text, when the clear button takes its place.",
  "sidebar-icon": "With `data-collapsible=\"icon\"` it closes to a rail of its icons, and a row's `data-tooltip` names it there. It starts closed here (`data-state=\"collapsed\"` on the wrapper).",
  "sidebar-rows": "A `data-size=\"lg\"` row holds anything, as a conversation in Messages or a city in Weather. The selection takes the accent colour from `--lg-sidebar-selection`, as in Settings.",
  "sidebar-scroll": "Wrap `.lg-sidebar-content` in a `.lg-scroll-area` and give it the header's depth as `data-bar`. The header then lies over the list, and the rows blur and fade as they pass up behind it, as under a window's toolbar.",
};
const NOT_YET = {
  button: ["`icon` as a prop (use an `<svg>` child)", "width animation when the label changes"],
  modal: ["\"open\" set from script after setup (call `showModal()`)", "changing `data-title`, `data-close-button` or the parts while it's open (they're read as it opens)"],
  sheet: ["changing `data-handle`, or how many snap points there are, while it's open (read as it opens)", "a bar of your own (use `data-title`, `data-close-button` and `.lg-sheet-action`)"],
  "tab-bar": ["changing the tabs after setup (rebuild the element: `Liquidglass.destroy`, then `Liquidglass.enhance`)"],
  "segmented-control": ["changing the segments after setup (rebuild the element: `Liquidglass.destroy`, then `Liquidglass.enhance`)"],
  "scroll-area": ["forwarding `aria-label`, `tabindex` and the like to the view (the React component passes its props to it)"],
  menu: ["drawing the first opening ahead of time (the very first open may hitch)", "an `items` array and `onSelect` callbacks (write the rows as a `<template>`, listen for `lg:select`)", "changing the `<template>` while open (it's read as the menu opens)"],
  "context-menu": ["drawing the first opening ahead of time (the very first open may hitch)", "an `items` array and `onSelect`/`onOpenChange` callbacks (a `<template>` and the `lg:select` / `lg:open-change` events)"],
  combobox: ["drawing the first opening ahead of time (the very first open may hitch)", "a custom `filter` (an option is listed when its label holds what's typed, in either case)", "`inputValue` / `onInputValueChange` and `icon` (listen for the field's own `input` event; the field's text isn't re-read when only the `<template>` changes)"],
  toolbar: ["an `items` array (write the groups as markup)"],
  sidebar: [
    "the overlay stays in place under the wrapper (the React one does too) rather than moving to `<body>`; it sizes by the wrapper's own width, not `matchMedia`",
    "`data-collapsible`, `data-side` and `data-breakpoint` changed after setup (read as it's set up; `data-breakpoint` is read on every resize)",
    "a row's `tooltip` as markup (`data-tooltip` is text)",
    "a `render` prop (write the `<a>` or `<button>` with the class)",
    "a row's click listener cancelling its selection with `preventDefault()` (ours runs first)",
    "a collapsible label written as a `<div>` is replaced by a `<button>` that setup makes (it isn't put back)",
  ],
};

// ---- page chrome
const PAGES = [
  { section: "Getting started", title: "Introduction", id: "introduction" },
  { section: "Getting started", title: "Installation", id: "installation" },
  { section: "Getting started", title: "Theming", id: "theming" },
  ...Object.entries(COMP).map(([slug, d]) => ({ section: "Components", title: d.title, id: slug })),
];

const svg = (d, extra = "") => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"${extra}>${d}</svg>`;
const GITHUB = "M6 13c-3 1-3-1.500-4-2m8 4v-2.500c0-.800.100-1.300-.400-1.800 1.800-.200 3.700-.900 3.700-4 0-.800-.300-1.600-.900-2.200.100-.600.100-1.500-.200-2.200 0 0-.700-.200-2.300.900a7.800 7.800 0 0 0-4 0C4.300 1.600 3.600 1.800 3.600 1.800c-.300.700-.300 1.600-.200 2.200A3.300 3.300 0 0 0 2.500 6.200c0 3.100 1.900 3.800 3.700 4-.400.400-.400 1-.300 1.800V15";

// One 18×18 stroke icon per nav row, drawn for its component (the sidebar sizes and colours the svg). Keyed by PAGES id.
const icon = (d) => `<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  introduction: `<path d="M9 5.250C7.500 4.200 5.500 3.900 3 4.200v9.300c2.500-.3 4.500 0 6 1.050 1.500-1.050 3.500-1.350 6-1.050V4.200c-2.500-.3-4.500 0-6 1.050zM9 5.250v9.300"></path>`,
  installation: `<path d="M9 2.500v8.500M5.500 7.500 9 11l3.500-3.500"/><path d="M3 11.500v2.500a1.500 1.500 0 0 0 1.500 1.500h9a1.500 1.500 0 0 0 1.500-1.500v-2.500"/>`,
  theming: `<circle cx="9" cy="9" r="6.500"/><path d="M9 2.500a6.500 6.500 0 0 0 0 13z" fill="currentColor"/>`,
  glass: `<rect x="2.500" y="4.500" width="13" height="9" rx="3"/><path d="M5.500 7.500h3.500"/>`,
  button: `<rect x="2" y="5.500" width="14" height="7" rx="3.500"/><path d="M6.500 9h5"/>`,
  switch: `<rect x="1.500" y="5" width="15" height="8" rx="4"/><circle cx="12.500" cy="9" r="2.500"/>`,
  slider: `<path d="M2.500 9h13"/><circle cx="11" cy="9" r="2.250" fill="currentColor"/>`,
  "segmented-control": `<rect x="2" y="5" width="14" height="8" rx="2.500"/><path d="M6.500 5v8M11.500 5v8"/>`,
  "tab-bar": `<rect x="2" y="11" width="14" height="4.500" rx="2.250"/><path d="M5.500 4.500h7"/><circle cx="6" cy="13.250" r=".900" fill="currentColor"/><circle cx="9" cy="13.250" r=".900" fill="currentColor"/><circle cx="12" cy="13.250" r=".900" fill="currentColor"/>`,
  menu: `<circle cx="9" cy="9" r="6.500"/><circle cx="5.500" cy="9" r=".900" fill="currentColor"/><circle cx="9" cy="9" r=".900" fill="currentColor"/><circle cx="12.500" cy="9" r=".900" fill="currentColor"/>`,
  "context-menu": `<path d="M4 2.500 8.500 14.500l1.800-4.700 4.700-1.800z"/>`,
  sheet: `<rect x="2.500" y="6" width="13" height="9.500" rx="3"/><path d="M7 3.500h4"/>`,
  dialog: `<rect x="2.500" y="3" width="13" height="12" rx="2.500"/><path d="M5.500 7h7M6 12h2.500M9.500 12h2.500"/>`,
  modal: `<rect x="2.500" y="3" width="13" height="12" rx="2.500"/><path d="M2.500 6.500h13M5 9.500h8M5 12h5"/>`,
  sidebar: `<rect x="2.500" y="3" width="13" height="12" rx="2.500"/><path d="M7 3v12"/>`,
  toolbar: `<rect x="2" y="3" width="14" height="4" rx="2"/><circle cx="5" cy="5" r=".800" fill="currentColor"/><path d="M8 5h5M4 12.500h10"/>`,
  "scroll-area": `<path d="M4.500 5.500h6M4.500 9h6M4.500 12.500h6"/><path d="M14 4v5"/>`,
  input: `<rect x="2" y="4.500" width="14" height="9" rx="2.500"/><path d="M6 7v4"/>`,
  "search-field": `<circle cx="8" cy="8" r="5"/><path d="M12 12l3.500 3.500"/>`,
  checkbox: `<rect x="2.500" y="2.500" width="13" height="13" rx="3.500"/><path d="M5.500 9.250 8 11.750l4.500-5"/>`,
  combobox: `<rect x="2" y="4.500" width="14" height="9" rx="2.500"/><path d="M5 9h5"/><path d="M11.500 7.500 13 9l1.500-1.500"/>`,
  "radio-group": `<circle cx="9" cy="9" r="6.500"/><circle cx="9" cy="9" r="2.500" fill="currentColor"/>`,
  stepper: `<path d="M3.500 9h3.500M11.500 9h3.500M13.250 7.250v3.500"/>`,
  select: `<rect x="2" y="5" width="14" height="8" rx="4"/><path d="M7 7.500 9 5.500l2 2M7 10.500l2 2 2-2"/>`,
  progress: `<rect x="2" y="7.500" width="14" height="3" rx="1.500"/><path d="M3.500 9h6"/>`,
  spinner: `<path d="M9 2.500a6.500 6.500 0 1 0 6.500 6.500"/>`,
};

// The site is built from its own components: a Sidebar of links (static, so it is there before any script runs),
// a Toolbar over the page, a Scroll Area for the list. docs/site.js adds the filter, the theme and the title reveal.
function nav() {
  const groups = [...new Set(PAGES.map((p) => p.section))]
    .map(
      (section) => `
          <div class="lg-sidebar-group">
            <div class="lg-sidebar-group-label">${section}</div>
            <div class="lg-sidebar-group-content"><ul class="lg-sidebar-menu">${PAGES.filter((p) => p.section === section)
              .map((p) => {
                if (!ICONS[p.id]) throw new Error(`docs/build.mjs: no nav icon for "${p.id}"`);
                return `
              <li class="lg-sidebar-menu-item"><a class="lg-sidebar-menu-button" href="#/${p.id}" data-value="${p.id}">${icon(ICONS[p.id])}<span>${esc(p.title)}</span></a></li>`;
              })
              .join("")}
            </ul></div>
          </div>`,
    )
    .join("");
  return `<div class="lg-sidebar-wrapper site" data-breakpoint="860" data-shortcut="/">
  <div class="lg-sidebar" aria-label="Documentation">
    <div class="lg-sidebar-header">
      <div class="site-brand"><a class="brand" href="#/introduction">Liquidglass-web</a><button class="lg-sidebar-trigger"></button></div>
      <div class="lg-glass lg-input lg-search site-search"><input type="search" aria-label="Find a section" aria-keyshortcuts="/" placeholder="Search"><span class="lg-input-trailing"><kbd aria-hidden="true">/</kbd></span></div>
    </div>
    <div class="lg-scroll-area site-list" data-lenis-prevent data-bar="var(--site-list-bar)" data-foot="var(--site-list-foot)">
      <div class="lg-sidebar-content">${groups}
        <p class="site-none" hidden>No section by that name.</p>
      </div>
    </div>
    <div class="lg-sidebar-footer"><a class="site-credit" href="https://github.com/0kzh/glisse" target="_blank" rel="noopener">Liquidglass-web · forked from Glisse by Kelvin Zhang</a></div>
  </div>
  <div class="lg-sidebar-inset">
    <div class="lg-toolbar site-bar" id="bar" aria-label="Site">
      <div class="lg-toolbar-title site-title" aria-hidden="true"><span class="lg-toolbar-title-text"></span></div>
      <span class="lg-toolbar-spacer"></span>
      <div class="lg-glass lg-toolbar-group">
        <a class="lg-toolbar-item" href="https://github.com/crayonnova/liquidglass-web" target="_blank" rel="noreferrer" aria-label="GitHub">${svg(`<path d="${GITHUB}"/>`)}</a>
        <button class="lg-toolbar-item" id="theme" aria-label="Toggle theme">${svg('<circle cx="8" cy="8" r="6"/><path d="M8 2a6 6 0 0 0 0 12z" fill="currentColor"/>')}</button>
      </div>
    </div>
    <main class="site-page"></main>
  </div>
</div>`;
}

// One section, as a <template>: site.js clones it into <main> when its route (#/<id>) is opened, so nothing renders until then.
// Each section is a page of its own, so its title is the h1 and the headings inside it move down one level.
const sections = [];
function section({ id, title, lead, body }) {
  // the page's own headings only: an example's markup (in a <template>) is shown as written
  const demote = (html) => html.replace(/<(\/?)h3\b/g, "<$1h4").replace(/<(\/?)h2\b/g, "<$1h3");
  body = body.split(/(<template[\s\S]*?<\/template>)/).map((part, i) => (i % 2 ? part : demote(part))).join("");
  sections.push(`<template data-route="${id}" data-title="${esc(title)}">
<section class="page" id="${id}">
        <header><h1 class="section-title" tabindex="-1">${esc(title)}</h1><p class="lead">${lead}</p></header>
${body}
      </section>
</template>`);
}

function shell() {
  const page = sections.join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Liquidglass-web</title>
<script>try{var t=localStorage.getItem("liquidglass-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}</script>
<script>if(/[?&]errs/.test(location.search)){window.__errs=[];addEventListener("error",function(e){__errs.push(e.message)})}</script>
<style>
${fs.readFileSync(new URL("../dist/liquidglass.min.css", import.meta.url), "utf8").trim()}
</style>
<style>
${fs.readFileSync(new URL("./site.css", import.meta.url), "utf8").trim()}
</style>
<link rel="preload" as="image" href="backdrops/glow.webp" fetchpriority="high"><!-- the first preview's backdrop: site.js sets it late, so the browser would find it late -->
<link rel="stylesheet" href="${LENIS}/lenis.css">
<script src="${LENIS}/lenis.min.js" defer></script>
<script src="site.js" defer></script>
<script type="module" src="https://cdn.jsdelivr.net/gh/crayonnova/liquidglass-web@0/dist/liquidglass.min.js"></script>
</head>
<body>
${nav()}
<div class="sr-only" id="announce" aria-live="polite"></div>
${page}
</body>
</html>
`;
}
// A ported page whose example isn't written yet shows a placeholder, and the build says so.
const missing = new Set();
const ex = (name, o = {}) => {
  if (!(name in EXAMPLES)) {
    missing.add(name);
    console.warn(`WARNING: no example "${name}" in docs/examples.mjs: its page shows a WIP placeholder`);
  }
  const html = name in EXAMPLES ? EXAMPLES[name].replace("PHOTO", "__BACKDROP__") : `<div class="wip-stage"><span class="wip">WIP</span> needs ${esc(name)}</div>`;
  const attrs = Object.entries({ scene: o.scene ?? "prism", height: o.height ?? 260, without: (o.without ?? []).join(" "), bleed: o.bleed ? "" : undefined })
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => (v === "" && k === "bleed" ? `data-bleed` : `data-${k}="${v}"`))
    .join(" ");
  return `<template class="example" ${attrs} style="--h:${o.height ?? 260}px">\n${html}\n</template>`;
};
const table = (rows, head = ["Attribute", "Type", "Default"]) =>
  `<div class="props"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr><td><code>${esc(r.name)}</code><p>${md(r.description)}</p></td><td><code>${esc(r.type)}</code></td><td>${r.default ? `<code>${esc(r.default)}</code>` : "—"}</td></tr>`)
    .join("")}</tbody></table></div>`;
const tokens = () => `<div class="props"><table><thead><tr><th>Property</th><th>What it sets</th></tr></thead><tbody>${TOKENS.map(([n, t]) => `<tr><td><code>${n}</code></td><td>${esc(t)}</td></tr>`).join("")}</tbody></table></div>`;
const md = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
const write = (rel, text) => (fs.mkdirSync(new URL(rel, import.meta.url).pathname.replace(/[^/]*$/, ""), { recursive: true }), fs.writeFileSync(OUT + rel, text));

// ---- component sections (written after Getting started, below)
const components = [];
for (const [slug, d] of Object.entries(COMP)) {
  let body = "";
  d.examples.forEach((e, i) => {
    if (e.title) body += `<h2>${esc(e.title)}</h2>\n`;
    if (e.text) body += `<p>${EXTEXT[e.name] ? md(EXTEXT[e.name]) : e.text}</p>\n`;
    body += e.name === "glass-lens" ? `<div data-widget="lens" data-height="${e.height ?? 360}"></div>\n` : ex(e.name, e) + "\n";
    if (i === 0) body += `<h2>Usage</h2>\n${code(USAGE[slug])}\n`;
  });
  if (NOTES[slug]) body += NOTES[slug] + "\n";
  body += `<h2>Attributes</h2>\n${table(ATTRS[slug])}\n`;
  if (NOT_YET[slug]) body += `<h3>Not yet supported</h3><ul>${NOT_YET[slug].map((x) => `<li>${md(x)}</li>`).join("")}</ul>\n`;
  if (slug === "glass") {
    body += `<h2 id="backdrops">Backdrops</h2>
<p>Chrome bends whatever is behind the glass. For Safari and Firefox, add <code>data-liquidglass-backdrop</code> to the image, video or container behind it.</p>
${ex("backdrop", { scene: "plain", height: 320 })}
<p>Without it, the glass still frosts there but doesn't bend. Images from another site need CORS headers and <code>crossorigin="anonymous"</code>.</p>`;
  }
  components.push({ id: slug, title: d.title, lead: esc(d.lead), body });
}

// ---- getting started
const TOKENS = [
  ["--lg-glass", "The glass's tint."], ["--lg-blur", "How far glass frosts its backdrop, in px."],
  ["--lg-glass-bend", "How far the rim bends, as a share of the bevel's width. Below 0 it bends the other way, squeezing the picture at the rim as a magnifying glass does."],
  ["--lg-glass-depth", "Over a picture, the bevel's width as a share of half the glass's shorter side. At 1 the glass is a dome: a lens. Glass only; the controls' lenses are tuned."],
  ["--lg-glass-dispersion", "How far the rim splits colours. 0 turns it off."],
  ["--lg-glass-zoom", "Over a picture, how much the glass magnifies it about its centre. 1 by default. Glass only."],
  ["--lg-rim-shine", "How bright the light on the rim is, from 0 to 1."],
  ["--lg-rim-lit", "How a panel's rim is lit: along lights it along its edge, as the controls' are; the default, edge, draws the --lg-edge line instead. Controls keep their own."],
  ["--lg-saturate", "How much more saturated what's behind panels and lenses looks, 1.5 by default. Controls take theirs from --lg-field-saturate."],
  ["--lg-gain", "How much brighter what's behind panels and lenses looks, 1 by default. Controls take theirs from --lg-field-gain."],
  ["--lg-press-stretch", "Whether a drag stretches and squashes pressed glass: normal, the default, or none."],
  ["--lg-corner-shape", "The shape of every corner: round, the default, or squircle."],
  ["--lg-fill", "The accent colour of filled buttons and sliders."], ["--lg-on", "A switch's track when on."], ["--lg-off", "A switch's track when off."],
  ["--lg-destructive", "The colour of destructive actions."], ["--lg-foreground", "Text and icons on glass."],
];
section({
  id: "introduction", title: "Introduction",
  lead: "Liquidglass-web is Apple's Liquid Glass for the web: plain CSS and JavaScript whose glass bends, frosts and lights what's behind it, in Chrome and Safari. One stylesheet, one script, no React.",
  body: `<p>Liquidglass-web is inspired by and forked from <a href="https://github.com/0kzh/glisse" target="_blank" rel="noreferrer">Glisse</a> by <a href="https://kelvinzhang.com" target="_blank" rel="noreferrer">Kelvin Zhang</a> (MIT), Apple's Liquid Glass as React components. This project ports it to plain CSS and JavaScript: one stylesheet, one script, no React.</p>
${ex("tab-bar", { scene: "glow", height: 300 })}\n<div data-widget="lens" data-height="420"></div>`,
});
section({
  id: "installation", title: "Installation",
  lead: "Copy two files and add two tags. The glass is set up by itself, including elements you add later.",
  body: `${code(TAGS)}
${code(`<img data-liquidglass-backdrop src="photo.jpg" alt="">\n\n<button class="lg-switch" role="switch" aria-checked="true" aria-label="Wi-Fi"></button>\n<button class="lg-glass lg-button" data-variant="filled">Continue</button>`)}
<p>No React, no bundler. Serve the page over http: the engine reads backdrop pixels, which a <code>file://</code> page can't. A classic script is there too: <code>${CDN}/liquidglass.iife.min.js</code> exposes <code>window.Liquidglass</code> (<code>enhance</code>, <code>destroy</code>, <code>refit</code>).</p>
<p>The site ships the <code>.min</code> files. The readable ones (<code>liquidglass.js</code>, <code>liquidglass.iife.js</code>, <code>liquidglass.css</code>) are the same code with whitespace and names kept, for debugging.</p>
<h2>Dark mode</h2>
<p>Glass follows the system's appearance. To set it yourself, put <code>data-theme="light"</code> or <code>data-theme="dark"</code> on any ancestor.</p>
${code(`<html data-theme="dark">`)}`,
});
section({
  id: "theming", title: "Theming",
  lead: "Every colour and every property of the glass is a CSS custom property. Set them on any ancestor.",
  body: `<h2 id="theme-editor">Theme editor</h2>
<p>Change a value and the page changes at once. The Glass section's lens shows glass over a picture as you change it; each other section's demo shows its own group. Download the result as a <code>.css</code> file and load it <em>after</em> the library's stylesheet. Light and dark are both written, so a change to one scheme leaves the other at its default.</p>
${code(`<link rel="stylesheet" href="liquidglass.min.css">\n<link rel="stylesheet" href="liquidglass-theme.css">`)}
<p>The file's rules have zero specificity, so your own rules still win over it. Controls take their glass from <code>--lg-field-*</code>, and the palette's <code>--lg-glass</code> is for panels. Blur, control and tab sizes, and the spinner's size are set per component, not on <code>:root</code>: target the component's selector, as in <code>${esc('.lg-glass[data-variant="regular"] { --lg-blur: 20px; }')}</code>. The editor leaves those out.</p>
<div data-widget="theme"></div>
${code(`.toolbar {\n  --lg-fill: #ff2d55;\n  --lg-glass: rgb(255 255 255 / 0.2);\n  --lg-glass-dispersion: 1;\n}`)}
${tokens()}
<p>Glass turns opaque under <code>prefers-reduced-transparency</code> and <code>prefers-contrast: more</code>, and its springs settle at once under <code>prefers-reduced-motion</code>.</p>
<h2 id="stretch-and-squash">Stretch and squash</h2>
<p>Pressed and dragged, glass stretches along the drag, squashes across it and follows the pointer a little. To turn that off, set <code>--lg-press-stretch</code> to <code>none</code>: on <code>:root</code> for the whole app. The glass still lights up and grows under the press.</p>
${code(`:root {\n  --lg-press-stretch: none;\n}`)}
<p><code>normal</code>, the default, turns it back on for what's inside. Press each of these, and drag.</p>
${ex("press", { height: 240 })}
<h2 id="corners">Corners</h2>
<p>Corners are round. For squircles, set <code>--lg-corner-shape</code> to <code>squircle</code>: on <code>:root</code> for the whole app.</p>
${code(`:root {\n  --lg-corner-shape: squircle;\n}`)}
<div data-widget="corners" data-height="400"></div>
<p>For one piece of glass, set CSS's <a href="https://developer.mozilla.org/en-US/docs/Web/CSS/corner-shape" target="_blank" rel="noreferrer"><code>corner-shape</code></a> on it instead. It works in Chrome and Edge 139 and Safari 27.3. Other browsers keep corners round.</p>
<h2 id="refraction">Refraction</h2>
<p>Glass bends what's behind it. To turn that off, put <code>data-liquidglass-refraction="off"</code> on any ancestor: <code>&lt;html&gt;</code> for the whole page. The glass keeps its frost, its tint and the light on its rim.</p>
${code(`<html data-liquidglass-refraction="off">`)}
<p>Remove it, or set it to <code>"on"</code>, to turn bending back on. The nearest one above the glass decides, so a part of the page can differ from the rest, and it can change at any time.</p>
${ex("refraction", { scene: "ribbons", height: 320 })}
<p>In Chrome, bending is most of what glass costs. A page with a lot of large glass runs smoother without it.</p>`,
});

if (missing.size) console.warn(`missing examples: ${[...missing].join(", ")}`);
components.forEach(section);
write("index.html", shell());
console.log("sections:", sections.length);
