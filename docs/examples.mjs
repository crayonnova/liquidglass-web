// Vanilla markup for each docs demo (first translated from glisse's site/src/examples/*.tsx).
// Each demo sits in one wrapper <div> so inline scripts can find their parts with document.currentScript.parentElement.
const row = 'style="display:flex;flex-wrap:wrap;justify-content:center;gap:12px"';
const card = (extra = "") => `border-radius:24px;padding:16px 18px;width:${extra || 132}px;text-align:start`;
const glyph = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const tool = (d) => `<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const plus = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>`;

const glyph18 = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const NOTES = [
  "Glass that's held in the bar bends what scrolls under it.",
  "What passes behind the bar goes out of focus, and fades by more than half.",
  "It ends in a line at the bar's foot, which shows once anything has passed under.",
  "The scroller starts below the bar, so it's never softened with the rest.",
];
const notes = Array.from({ length: 24 }, (_, i) => `<p style="margin:0;padding:10px 0;border-bottom:1px solid color-mix(in srgb, currentColor 10%, transparent)"><strong style="display:block;font-weight:600">Note ${i + 1}</strong><span style="opacity:0.6">${NOTES[i % NOTES.length].replace("'", "&#39;")}</span></p>`).join("\n      ");

export const EXAMPLES = {
  glass: `<div ${row}>
  <div class="lg-glass" data-variant="regular" data-interactive style="${card()}"><strong>Regular</strong><div style="margin-top:2px;font-size:12px;opacity:.7">Frosted</div></div>
  <div class="lg-glass" data-variant="clear" data-interactive style="${card()}"><strong>Clear</strong><div style="margin-top:2px;font-size:12px;opacity:.7">See-through</div></div>
  <div class="lg-glass" data-interactive style="${card()}"><strong>Default</strong><div style="margin-top:2px;font-size:12px;opacity:.7">For controls</div></div>
</div>`,
  "glass-tint": `<div ${row}>
  <div class="lg-glass" data-variant="regular" data-interactive style="--lg-tint:#0088ff;color:#fff;${card(150)}"><strong>Regular, blue</strong></div>
  <div class="lg-glass" data-variant="clear" data-interactive style="--lg-tint:#0088ff;color:#fff;${card(150)}"><strong>Clear, blue</strong></div>
  <div class="lg-glass" data-variant="clear" data-interactive style="--lg-tint:#ff375f;color:#fff;${card(150)}"><strong>Clear, pink</strong></div>
</div>`,
  "glass-lens": `<div class="lg-glass" aria-hidden="true" style="width:150px;height:150px;border-radius:50%"></div>`,
  backdrop: `<div style="position:relative;width:min(420px,100%);aspect-ratio:16/10;border-radius:20px;overflow:hidden">
  <!-- The picture behind the glass. -->
  <img data-liquidglass-backdrop src="PHOTO" alt="" style="display:block;width:100%;height:100%;object-fit:cover">
  <div class="lg-glass" style="position:absolute;inset:auto 16px 16px;padding:12px 16px;border-radius:22px">
    <strong>Over a picture</strong>
    <div style="margin-top:2px;font-size:12px;opacity:.7">Bends in every browser</div>
  </div>
</div>`,
  button: `<div ${row}>
  <button class="lg-glass lg-button">Cancel</button>
  <button class="lg-glass lg-button" data-variant="filled">Continue</button>
  <button class="lg-glass lg-button" data-destructive>Delete</button>
  <button class="lg-glass lg-button" data-variant="filled" style="--lg-tint:#ff9500">Remind me</button>
</div>`,
  "button-icon": `<div style="display:flex;gap:12px">
  <button class="lg-glass lg-button" aria-label="Add">${plus}</button>
  <button class="lg-glass lg-button">${plus}New note</button>
</div>`,
  switch: `<div>
  <button class="lg-switch" role="switch" aria-checked="true" aria-label="Wi-Fi"></button>
</div>`,
  slider: `<div>
  <div class="lg-slider" style="width:260px"><input type="range" min="0" max="100" value="40" aria-label="Volume"></div>
</div>`,
  "segmented-control": `<div>
  <div class="lg-segmented" data-value="week" aria-label="Range">
    <button data-value="day">Day</button>
    <button data-value="week">Week</button>
    <button data-value="month">Month</button>
  </div>
</div>`,
  "tab-bar": `<div class="lg-tab-bar" data-value="home" aria-label="Sections">
  <button data-value="home">${glyph("M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z")}Home</button>
  <button data-value="search">${glyph("M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zm5-2 4 4")}Search</button>
  <button data-value="library">${glyph("m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5")}Library</button>
</div>`,
  toolbar: `<div class="lg-toolbar" aria-label="Library" style="width:min(100%, 560px)">
  <div class="lg-glass lg-toolbar-group">
    <button class="lg-toolbar-item" aria-label="Back">${tool("M11 4 6 9l5 5")}</button>
    <button class="lg-toolbar-item" aria-label="Forward" disabled>${tool("m7 4 5 5-5 5")}</button>
  </div>
  <div class="lg-toolbar-title"><span class="lg-toolbar-title-text">Library</span><span class="lg-toolbar-subtitle">24 albums</span></div>
  <span class="lg-toolbar-spacer"></span>
  <div class="lg-glass lg-toolbar-group" data-views>
    <button class="lg-toolbar-item" aria-label="Grid" aria-pressed="true">${tool("M3.5 3.5h4v4h-4zM10.5 3.5h4v4h-4zM3.5 10.5h4v4h-4zM10.5 10.5h4v4h-4z")}</button>
    <button class="lg-toolbar-item" aria-label="List" aria-pressed="false">${tool("M6.5 5h8M6.5 9h8M6.5 13h8M3.5 5h.01M3.5 9h.01M3.5 13h.01")}</button>
  </div>
  <div class="lg-glass lg-toolbar-group">
    <button class="lg-toolbar-item" aria-label="Share">${tool("M9 11V2.5M6 5l3-3 3 3M4.5 8.5v6h9v-6")}</button>
    <button class="lg-toolbar-item" aria-label="Add">${tool("M9 3.5v11M3.5 9h11")}</button>
  </div>
  <div class="lg-glass lg-input lg-search" style="width:150px"><input aria-label="Search" placeholder="Search"></div>
  <script>
    // A pressed button is one that's switched on: here, the view that's showing.
    const views = document.currentScript.parentElement.querySelector("[data-views]");
    views.addEventListener("click", (e) => {
      const pick = e.target.closest("button");
      if (pick) views.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === pick)));
    });
  </script>
</div>`,
  select: `<div>
  <span class="lg-glass lg-select">
    <select aria-label="Appearance">
      <option value="auto" selected>Automatic</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>
  </span>
</div>`,
  stepper: `<div style="display:flex;align-items:center;gap:12px">
  <span>Copies: <span id="copies">3</span></span>
  <div class="lg-glass lg-stepper" aria-label="Copies" data-value="3" data-min="1" data-max="10"></div>
  <script>
    const box = document.currentScript.parentElement;
    box.addEventListener("lg:change", (e) => (box.querySelector("#copies").textContent = e.detail));
  </script>
</div>`,
  dialog: `<div>
  <button class="lg-glass lg-button" data-destructive>Delete…</button>
  <dialog class="lg-dialog">
    <h2 class="lg-dialog-title">Delete “Notes”?</h2>
    <p class="lg-dialog-description">This item will be deleted immediately. You can’t undo this action.</p>
    <div class="lg-dialog-actions">
      <button class="lg-glass lg-button" data-close>Cancel</button>
      <button class="lg-glass lg-button" data-destructive data-close value="delete">Delete</button>
    </div>
  </dialog>
  <script>
    const box = document.currentScript.parentElement;
    box.querySelector("button").onclick = () => box.querySelector("dialog").showModal();
  </script>
</div>`,
  modal: `<div>
  <button class="lg-glass lg-button">New project…</button>
  <dialog class="lg-modal" data-title="New project">
    <div style="display:grid;gap:12px">
      <div class="lg-glass lg-input" style="max-width:none"><input aria-label="Name" placeholder="Name"></div>
      <div class="lg-glass lg-input" style="max-width:none"><input aria-label="Description" placeholder="Description"></div>
      <label style="display:flex;align-items:center;justify-content:space-between;gap:12px">Share with my team <button class="lg-switch" role="switch" aria-checked="true" aria-label="Share with my team"></button></label>
    </div>
    <div class="lg-modal-footer">
      <button class="lg-glass lg-button" data-close>Cancel</button>
      <button class="lg-glass lg-button" data-variant="filled" data-close>Create</button>
    </div>
  </dialog>
  <script>
    const box = document.currentScript.parentElement;
    box.querySelector("button").onclick = () => box.querySelector("dialog").showModal();
  </script>
</div>`,
  "modal-scroll": `<div>
  <button class="lg-glass lg-button">Release notes…</button>
  <dialog class="lg-modal" data-title="Release notes" style="--lg-modal-width:440px;--lg-modal-height:420px">
    <div class="lg-sheet-action"><button class="lg-glass lg-button" data-close>Done</button></div>
    <p style="margin:0 0 12px">Version 1.12: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
    <p style="margin:0 0 12px">Version 1.11: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
    <p style="margin:0 0 12px">Version 1.10: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
    <p style="margin:0 0 12px">Version 1.9: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
    <p style="margin:0 0 12px">Version 1.8: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
    <p style="margin:0 0 12px">Version 1.7: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
    <p style="margin:0 0 12px">Version 1.6: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
    <p style="margin:0 0 12px">Version 1.5: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
    <p style="margin:0 0 12px">Version 1.4: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
    <p style="margin:0 0 12px">Version 1.3: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
    <p style="margin:0 0 12px">Version 1.2: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
    <p style="margin:0 0 12px">Version 1.1: glass that bends what’s behind it, a lens that lifts as it’s held, and springs that take up where a drag lets go.</p>
  </dialog>
  <script>
    const box = document.currentScript.parentElement;
    box.querySelector("button").onclick = () => box.querySelector("dialog").showModal();
  </script>
</div>`,
  "modal-compact": `<div>
  <button class="lg-glass lg-button">Print…</button>
  <dialog class="lg-modal" data-size="sm" data-title="Print" data-close-button="false">
    <div class="lg-modal-body" style="font-size:13px">
      <label style="display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:36px">Printer
        <span class="lg-glass lg-select"><select aria-label="Printer"><option value="studio" selected>Studio LaserJet</option><option value="office">Office Colour</option></select></span>
      </label>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:36px">Copies
        <span style="display:flex;align-items:center;gap:10px"><span id="copies">1</span><div class="lg-glass lg-stepper" aria-label="Copies" data-value="1" data-min="1" data-max="99"></div></span>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:36px;align-items:flex-start;padding-block:8px">Pages
        <div class="lg-radio-group" role="radiogroup" aria-label="Pages" data-orientation="vertical">
          <label class="lg-radio"><input type="radio" name="pages" value="all" checked><span>All 12 pages</span></label>
          <label class="lg-radio"><input type="radio" name="pages" value="current"><span>This page</span></label>
        </div>
      </div>
      <label style="display:flex;align-items:center;gap:12px;min-height:36px"><input type="checkbox" class="lg-checkbox" checked> Print in colour</label>
    </div>
    <div class="lg-modal-footer">
      <div class="lg-menu" aria-label="PDF" data-align="start" style="margin-inline-end:auto">
        <template>
          <button data-value="preview">Open in Preview</button>
          <button data-value="pdf">Save as PDF…</button>
          <hr>
          <button data-value="mail">Send in Mail</button>
        </template>
      </div>
      <button class="lg-glass lg-button" data-close>Cancel</button>
      <button class="lg-glass lg-button" data-variant="filled" data-close>Print</button>
    </div>
  </dialog>
  <script>
    const box = document.currentScript.parentElement;
    box.querySelector("button").onclick = () => box.querySelector("dialog").showModal();
    box.addEventListener("lg:change", (e) => { const n = box.querySelector("#copies"); if (n && e.target.classList.contains("lg-stepper")) n.textContent = e.detail; });
  </script>
</div>`,
  sheet: `<div>
  <button class="lg-glass lg-button">Open sheet</button>
  <dialog class="lg-sheet" aria-label="Share">
    <h3 style="margin:4px 0 6px;font-size:17px">Share album</h3>
    <p style="margin:0 0 16px;opacity:.7">Anyone with the link can see these photos.</p>
    <label style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">Allow comments <button class="lg-switch" role="switch" aria-checked="true" aria-label="Allow comments"></button></label>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="lg-glass lg-button" data-close>Cancel</button>
      <button class="lg-glass lg-button" data-variant="filled" data-close>Copy link</button>
    </div>
  </dialog>
  <script>
    const box = document.currentScript.parentElement;
    box.querySelector("button").onclick = () => box.querySelector("dialog").showModal();
  </script>
</div>`,
  "sheet-close": `<div>
  <button class="lg-glass lg-button">Open sheet</button>
  <dialog class="lg-sheet" data-title="Share album" data-close-button>
    <div class="lg-sheet-action"><button class="lg-glass lg-button" data-variant="filled" data-close>Done</button></div>
    <p style="margin:0 0 16px;opacity:.7">Anyone with the link can see these photos.</p>
    <label style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">Allow comments <button class="lg-switch" role="switch" aria-checked="true" aria-label="Allow comments"></button></label>
  </dialog>
  <script>
    const box = document.currentScript.parentElement;
    box.querySelector("button").onclick = () => box.querySelector("dialog").showModal();
  </script>
</div>`,
  "sheet-snap": `<div>
  <button class="lg-glass lg-button">Open sheet</button>
  <dialog class="lg-sheet" aria-label="Places" data-snap-points="148px 355px 0.95">
    <h3 style="margin:4px 0 12px;font-size:17px">Places</h3>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 1</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 2</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 3</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 4</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 5</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 6</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 7</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 8</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 9</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 10</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 11</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 12</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 13</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 14</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 15</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 16</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 17</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 18</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 19</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 20</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 21</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 22</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 23</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 24</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 25</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 26</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 27</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 28</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 29</p>
    <p style="margin:0;padding:10px 0;border-top:0.5px solid var(--lg-separator)">Place 30</p>
  </dialog>
  <script>
    const box = document.currentScript.parentElement;
    box.querySelector("button").onclick = () => box.querySelector("dialog").showModal();
  </script>
</div>`,
  "sheet-full-width": `<div>
  <button class="lg-glass lg-button">Open sheet</button>
  <dialog class="lg-sheet" aria-label="Share" data-full-width>
    <h3 style="margin:4px 0 6px;font-size:17px">Share album</h3>
    <p style="margin:0 0 16px;opacity:.7">Anyone with the link can see these photos.</p>
    <label style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">Allow comments <button class="lg-switch" role="switch" aria-checked="true" aria-label="Allow comments"></button></label>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="lg-glass lg-button" data-close>Cancel</button>
      <button class="lg-glass lg-button" data-variant="filled" data-close>Copy link</button>
    </div>
  </dialog>
  <script>
    const box = document.currentScript.parentElement;
    box.querySelector("button").onclick = () => box.querySelector("dialog").showModal();
  </script>
</div>`,
  input: `<div>
  <div class="lg-glass lg-input" style="width:240px"><input aria-label="Name" placeholder="Name"></div>
</div>`,
  "input-trailing": `<div style="display:grid;gap:12px;width:240px">
  <div class="lg-glass lg-input"><input aria-label="Width" value="240" inputmode="numeric"><span class="lg-input-trailing">px</span></div>
  <div class="lg-glass lg-input" data-clearable><input aria-label="Name" value="Kelvin"></div>
</div>`,
  "search-field": `<div>
  <div class="lg-glass lg-input lg-search" style="width:260px"><input aria-label="Search"></div>
</div>`,
  "search-field-shortcut": `<div>
  <div class="lg-glass lg-input lg-search" style="width:260px">
    <input aria-label="Search" aria-keyshortcuts="Meta+K"><span class="lg-input-trailing"><kbd>⌘K</kbd></span>
  </div>
  <script>
    const box = document.currentScript.parentElement, field = box.querySelector("input"), hint = box.querySelector(".lg-input-trailing");
    field.addEventListener("input", () => (hint.hidden = !!field.value));
    document.addEventListener("keydown", (e) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); field.focus(); }
    });
  </script>
</div>`,
  checkbox: `<div style="display:grid;gap:12px">
  <label style="display:flex;align-items:center;gap:8px"><input type="checkbox" class="lg-checkbox" checked> Show hidden files</label>
  <label style="display:flex;align-items:center;gap:8px"><input type="checkbox" class="lg-checkbox"> Keep folders on top</label>
  <label style="display:flex;align-items:center;gap:8px"><input type="checkbox" class="lg-checkbox" indeterminate> Sync all albums</label>
</div>`,
  "radio-group": `<div class="lg-radio-group" role="radiogroup" aria-label="Appearance" data-orientation="vertical">
  <label class="lg-radio"><input type="radio" name="appearance" value="light"><span>Light</span></label>
  <label class="lg-radio"><input type="radio" name="appearance" value="dark"><span>Dark</span></label>
  <label class="lg-radio"><input type="radio" name="appearance" value="auto" checked><span>Automatic</span></label>
</div>`,
  progress: `<div style="display:grid;gap:20px;width:280px">
  <div class="lg-progress" aria-label="Uploading" aria-valuenow="0.4"></div>
  <div class="lg-progress" aria-label="Connecting"></div>
</div>`,
  spinner: `<div style="display:flex;align-items:center;gap:28px">
  <span class="lg-spinner" data-size="sm"></span>
  <span class="lg-spinner"></span>
  <span class="lg-spinner" data-size="lg"></span>
</div>`,
  "spinner-button": `<div>
  <button class="lg-glass lg-button" data-variant="filled">Save</button>
  <script>
    const b = document.currentScript.parentElement.querySelector("button");
    b.onclick = () => {
      b.toggleAttribute("data-loading", true); b.lastChild.textContent = "Saving…";
      setTimeout(() => { b.removeAttribute("data-loading"); b.lastChild.textContent = "Save"; }, 2000);
    };
  </script>
</div>`,
  "scroll-area": `<div style="position:relative;display:flex;flex-direction:column;width:420px;max-width:100%;height:320px;border-radius:14px;overflow:hidden;background:var(--bg);color:var(--fg);border:1px solid var(--line);box-shadow:0 12px 40px rgb(0 0 0 / 0.12);font-size:14px;text-align:start">
  <div class="lg-toolbar" aria-label="Notes" style="position:absolute;inset:0 0 auto;z-index:1;padding:12px 12px 8px">
    <div class="lg-toolbar-title"><span class="lg-toolbar-title-text">Notes</span><span class="lg-toolbar-subtitle">24 notes</span></div>
    <span class="lg-toolbar-spacer"></span>
    <div class="lg-glass lg-toolbar-group"><button class="lg-toolbar-item" aria-label="New Note">${tool("M9 3.5v11M3.5 9h11")}</button></div>
  </div>
  <div class="lg-scroll-area" data-bar="56">
    <div style="padding:4px 16px 16px">
      ${notes}
    </div>
  </div>
</div>`,
  menu: `<div>
  <div class="lg-menu" aria-label="More">
    <template>
      <button data-value="rename">Rename</button>
      <button data-value="duplicate">Duplicate</button>
      <hr>
      <button data-value="delete" data-destructive>Delete</button>
    </template>
  </div>
</div>`,
  "menu-icons": `<div>
  <div class="lg-menu" aria-label="More">
    <template>
      <button data-value="rename">${glyph18("M4 20l1-4.5L16.5 4a2.12 2.12 0 0 1 3 3L8 18.5zM14.5 6l3 3")}Rename</button>
      <button data-value="duplicate">${glyph18("M9 9h9a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM4 15V6a2 2 0 0 1 2-2h9")}Duplicate</button>
      <button data-value="share">${glyph18("M12 15V3.5M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a1 1 0 0 0-1-1h-1")}Share…</button>
      <button data-value="select-all">Select All</button>
      <hr>
      <button data-value="delete" data-destructive>${glyph18("M4 6.5h16M9.5 6.5v-2h5v2M6 6.5l1 13a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5l1-13M10 10.5v6M14 10.5v6")}Delete</button>
    </template>
  </div>
</div>`,
  "context-menu": `<div>
  <div class="lg-context-menu context-area" aria-label="Photo">
    Right-click here
    <template>
      <button data-value="open">Open</button>
      <button data-value="info">Get Info</button>
      <button data-value="rename">Rename</button>
      <hr>
      <button data-value="duplicate">Duplicate</button>
      <button data-value="share" disabled>Share…</button>
      <hr>
      <button data-value="trash" data-destructive>Move to Trash</button>
    </template>
  </div>
</div>`,
  combobox: `<div>
  <div class="lg-combobox" data-value="Lisbon" style="max-width:260px">
    <input aria-label="City" placeholder="Choose a city">
    <template>
      <option value="Amsterdam">Amsterdam</option>
      <option value="Berlin">Berlin</option>
      <option value="Copenhagen">Copenhagen</option>
      <option value="Dublin">Dublin</option>
      <option value="Helsinki">Helsinki</option>
      <option value="Lisbon">Lisbon</option>
      <option value="London">London</option>
      <option value="Madrid">Madrid</option>
      <option value="Oslo" disabled>Oslo</option>
      <option value="Paris">Paris</option>
      <option value="Prague">Prague</option>
      <option value="Rome">Rome</option>
      <option value="Stockholm">Stockholm</option>
      <option value="Vienna">Vienna</option>
      <option value="Zurich">Zurich</option>
    </template>
  </div>
</div>`,
  "combobox-modal": `<div>
  <button class="lg-glass lg-button">New event…</button>
  <dialog class="lg-modal" data-title="New event">
    <div style="display:grid;gap:12px">
      <div class="lg-glass lg-input" style="max-width:none"><input aria-label="Title" placeholder="Title"></div>
      <div class="lg-combobox" data-value="utc" style="max-width:none">
        <input aria-label="Time zone" placeholder="Time zone">
        <template>
        <option value="utc-8">Pacific Time (UTC−8)</option>
        <option value="utc-5">Eastern Time (UTC−5)</option>
        <option value="utc">Greenwich Mean Time (UTC)</option>
        <option value="utc+1">Central European Time (UTC+1)</option>
        <option value="utc+5.5">India Standard Time (UTC+5:30)</option>
        <option value="utc+8">China Standard Time (UTC+8)</option>
        <option value="utc+9">Japan Standard Time (UTC+9)</option>
        <option value="utc+10">Australian Eastern Time (UTC+10)</option>
        </template>
      </div>
    </div>
    <div class="lg-modal-footer">
      <button class="lg-glass lg-button" data-close>Cancel</button>
      <button class="lg-glass lg-button" data-variant="filled" data-close>Add</button>
    </div>
  </dialog>
  <script>
    const box = document.currentScript.parentElement;
    box.querySelector("button").onclick = () => box.querySelector("dialog").showModal();
  </script>
</div>`,
  press: `<div ${row}>
  <button class="lg-glass lg-button">Normal</button>
  <button class="lg-glass lg-button" style="--lg-press-stretch:none">None</button>
</div>`,
  refraction: `<div data-liquidglass-refraction="on" style="display:grid;justify-items:center;gap:20px">
  <div class="lg-glass" data-variant="clear" aria-hidden="true" style="width:240px;height:120px;border-radius:36px"></div>
  <div class="lg-segmented" data-value="on" aria-label="Refraction"><button data-value="on">On</button><button data-value="off">Off</button></div>
  <script>
    const box = document.currentScript.parentElement;
    box.addEventListener("lg:change", (e) => { box.dataset.liquidglassRefraction = e.detail; });
  </script>
</div>`,
};
// Corners / lens: built by site.js widgets (they need sliders), shown with static markup in their Code tab.

// ---- Sidebar (from site/src/examples/sidebar*.tsx and window.tsx). The four sidebar examples are whole windows (`bleed`).
const ic = (d) => `<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ellipsis = `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="13" cy="8" r="1.4"/></svg>`;
const searchField = (label) => `<div class="lg-glass lg-input lg-search"><input aria-label="${label}" placeholder="Search"></div>`;
const item = (d, label, value, extra = "", tip = "") => `<li class="lg-sidebar-menu-item"><button class="lg-sidebar-menu-button" data-value="${value}"${tip ? ` data-tooltip="${tip}"` : ""}>${ic(d)}<span>${label}</span></button>${extra}</li>`;
const badge = (n) => `<div class="lg-sidebar-menu-badge">${n}</div>`;
const titleBlock = (title, subtitle) => `<div class="lg-toolbar-title"><span class="lg-toolbar-title-text">${title}</span>${subtitle ? `<span class="lg-toolbar-subtitle">${subtitle}</span>` : ""}</div>`;
const group = (items) => `<div class="lg-toolbar-group">${items.join("")}</div>`;
const titem = (label, d, extra = "") => `<button class="lg-toolbar-item" aria-label="${label}"${extra}>${ic(d)}</button>`;
const back = group([titem("Back", "M11 4 6 9l5 5"), titem("Forward", "m7 4 5 5-5 5", " disabled")]);
const sidebarScript = (titles) => `<script>
    const box = document.currentScript.parentElement;
    const titles = ${JSON.stringify(titles)};
    box.addEventListener("lg:change", (e) => {
      if (e.target.classList.contains("lg-sidebar")) box.querySelector(".lg-toolbar-title-text").textContent = titles[e.detail] ?? e.detail;
    });
    box.querySelectorAll("[aria-pressed]").forEach((b) => b.addEventListener("click", () => b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true")));
  </script>`;

const library = [
  ["recent", "Recently Added", "M9 3a6 6 0 1 0 0 12A6 6 0 0 0 9 3zM9 6v3l2 1.5"],
  ["artists", "Artists", "M9 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 15c.6-2.6 2.8-4 5.5-4s4.900 1.400 5.500 4"],
  ["albums", "Albums", "M3.500 3.500h11v11h-11zM9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", 128],
  ["songs", "Songs", "M7 13.500V4.500l7-1.500v9M7 13.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0z", 1204],
];
const albums = [
  ["Blue Hour", "Nils Aster", "linear-gradient(160deg, #0a84ff, #5ac8fa)"],
  ["Paper Suns", "Mira Vale", "linear-gradient(160deg, #ff9f0a, #ffd60a)"],
  ["Low Tide", "The Quiet Hours", "linear-gradient(160deg, #30b0c7, #34c759)"],
  ["Night Bus", "Okonkwo", "linear-gradient(160deg, #1c1c1e, #5e5ce6)"],
  ["Field Notes", "Ansel Reed", "linear-gradient(160deg, #34c759, #a2845e)"],
  ["Ember", "Saoirse Lund", "linear-gradient(160deg, #ff453a, #ff9f0a)"],
  ["Glasshouse", "Io Park", "linear-gradient(160deg, #64d2ff, #bf5af2)"],
  ["Slow Motion", "Calder", "linear-gradient(160deg, #ff375f, #ffd60a)"],
];
const musicTitles = { home: "Home", radio: "Radio", recent: "Recently Added", artists: "Artists", albums: "Albums", songs: "Songs", all: "All Playlists" };

const places = [
  ["recents", "Recents", "M9 3a6 6 0 1 0 0 12A6 6 0 0 0 9 3zM9 6v3l2 1.5"],
  ["desktop", "Desktop", "M2.5 4h13v8h-13zM6.5 15h5M9 12v3"],
  ["documents", "Documents", "M5 2.5h5.5L14 6v9.5H5zM10.5 2.5V6H14"],
  ["downloads", "Downloads", "M9 3a6 6 0 1 0 0 12A6 6 0 0 0 9 3zM9 6v6M6.5 9.5 9 12l2.5-2.5"],
];
const folder = "M2.500 5.500a1 1 0 0 1 1-1h3.500l1.500 1.500h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z";
const sheetIcon = "M5 2.500h5.500L14 6v9.500H5zM10.500 2.500V6H14";
const files = [
  ["Projects", "Today, 9:41", "--", 1], ["Screenshots", "Yesterday, 18:02", "--", 1],
  ["Invoice 2041.pdf", "Yesterday, 11:15", "184 KB", 0, "PDF Document"], ["Keynote Draft.key", "21 Nov 2026", "12.4 MB", 0, "Keynote"],
  ["Budget.numbers", "19 Nov 2026", "412 KB", 0, "Numbers"], ["Trip Notes.txt", "14 Nov 2026", "3 KB", 0, "Plain Text"],
  ["Floor Plan.png", "9 Nov 2026", "2.1 MB", 0, "PNG Image"], ["Recipe Book.pages", "2 Nov 2026", "880 KB", 0, "Pages"],
  ["Lease Agreement.pdf", "28 Oct 2026", "96 KB", 0, "PDF Document"], ["Harbour at Dusk.heic", "24 Oct 2026", "3.8 MB", 0, "HEIF Image"],
  ["Reading List.txt", "17 Oct 2026", "1 KB", 0, "Plain Text"], ["Workshop Slides.key", "11 Oct 2026", "28.6 MB", 0, "Keynote"],
  ["Expenses Q3.numbers", "2 Oct 2026", "256 KB", 0, "Numbers"], ["Cover Letter.pages", "26 Sep 2026", "140 KB", 0, "Pages"],
  ["Boarding Pass.pdf", "19 Sep 2026", "72 KB", 0, "PDF Document"], ["Garden Sketch.png", "8 Sep 2026", "1.2 MB", 0, "PNG Image"],
];

const people = [
  ["Ada Lovelace", "The engine is running at last.", "9:41", "#5e5ce6"], ["Grace Hopper", "Found the bug. It was a moth.", "Yesterday", "#30b0c7"],
  ["Alan Turing", "Can you prove you are not a machine?", "Tuesday", "#ff9f0a"], ["Katherine Johnson", "The numbers check out.", "Monday", "#34c759"],
  ["Margaret Hamilton", "Priority displays held. We landed.", "Sunday", "#ff375f"], ["Edsger Dijkstra", "Shortest path, as promised.", "Saturday", "#bf5af2"],
  ["Barbara Liskov", "It substitutes cleanly.", "Friday", "#0a84ff"], ["Donald Knuth", "Only proved it correct, not tried it.", "21 Nov", "#ff9f0a"],
  ["Hedy Lamarr", "Hopping frequencies again.", "20 Nov", "#30b0c7"], ["Claude Shannon", "One bit at a time.", "18 Nov", "#34c759"],
];
const lines = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap";

const folders = [
  ["iCloud", ["All iCloud", "Notes", "Recipes", "Travel", "Reading", "Work", "Garden", "House"]],
  ["On My Mac", ["Drafts", "Receipts", "Sketches", "Meeting Notes", "Lists", "Journal", "Archive"]],
  ["Shared", ["Family", "Book Club", "Allotment", "Road Trip"]],
];

const row2 = "display:flex;align-items:center;gap:12px;flex-wrap:wrap";
const radio = (v, l, on) => `<label class="lg-radio"><input type="radio" name="radio" value="${v}"${on ? " checked" : ""}><span>${l}</span></label>`;
const winIcon = (d) => `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const winItems = (xs) => xs.map(([v, l, d]) => `<li class="lg-sidebar-menu-item"><button class="lg-sidebar-menu-button" data-value="${v}">${winIcon(d)}<span>${l}</span></button></li>`).join("\n          ");

Object.assign(EXAMPLES, {
  sidebar: `<div class="lg-sidebar-wrapper" data-breakpoint="480" data-shortcut="false">
  <div class="lg-sidebar" aria-label="Music" data-value="home">
    <div class="lg-sidebar-header">
      <button class="lg-sidebar-trigger"></button>
      ${searchField("Search")}
    </div>
    <!-- The header is 102px deep. -->
    <div class="lg-scroll-area" data-bar="102">
      <div class="lg-sidebar-content">
        <div class="lg-sidebar-group"><div class="lg-sidebar-group-content"><ul class="lg-sidebar-menu">
          ${item("M3 8.500 9 3.500l6 5v6h-4v-4H7v4H3z", "Home", "home")}
          ${item("M9 10.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM5.500 12.500a5 5 0 0 1 0-7M12.500 5.500a5 5 0 0 1 0 7M3.500 14.500a8 8 0 0 1 0-11M14.500 3.500a8 8 0 0 1 0 11", "Radio", "radio")}
        </ul></div></div>
        <div class="lg-sidebar-group" data-collapsible>
          <div class="lg-sidebar-group-label">Library</div>
          <div class="lg-sidebar-group-content"><ul class="lg-sidebar-menu">
            ${library.map(([v, l, d, n]) => item(d, l, v, n ? badge(n) : "")).join("\n            ")}
          </ul></div>
        </div>
        <div class="lg-sidebar-group" data-collapsible>
          <div class="lg-sidebar-group-label">Playlists</div>
          <button class="lg-sidebar-group-action" aria-label="New Playlist">${ic("M9 4v10M4 9h10")}</button>
          <div class="lg-sidebar-group-content"><ul class="lg-sidebar-menu">
            ${item("M3.500 3.500h4v4h-4zM10.500 3.500h4v4h-4zM3.500 10.500h4v4h-4zM10.500 10.500h4v4h-4z", "All Playlists", "all")}
            <li class="lg-sidebar-menu-item" data-collapsible data-default-open="false">
              <button class="lg-sidebar-menu-button">${ic(folder)}<span>Focus</span></button>
              <ul class="lg-sidebar-menu-sub">
                ${["Deep Work", "Late Night", "Rainy Day"].map((n) => `<li class="lg-sidebar-menu-sub-item"><button class="lg-sidebar-menu-sub-button" data-value="${n}">${n}</button></li>`).join("\n                ")}
              </ul>
            </li>
          </ul></div>
        </div>
      </div>
    </div>
    <div class="lg-sidebar-footer"><ul class="lg-sidebar-menu"><li class="lg-sidebar-menu-item">
      <button class="lg-sidebar-menu-button" data-size="lg"><span style="flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:15px;background:#ff375f;color:#fff;font-weight:600">K</span><span>Kelvin</span></button>
    </li></ul></div>
  </div>
  <main class="lg-sidebar-inset demo-window">
    <div class="demo">
      <div class="lg-toolbar demo-bar" aria-label="Music">
        ${back}
        ${titleBlock("Home")}
        <span class="lg-toolbar-spacer"></span>
        ${group([titem("Shuffle", "M2.5 5h2.500c3 0 4 8 7 8h3.500M13.500 11l2 2-2 2M2.5 13h2.500c1 0 1.800-.9 2.500-2M10.500 7c.5-1.100 1.100-2 2-2h3M13.500 3l2 2-2 2", ' aria-pressed="false"'), titem("Play", "M5.500 3.500v11l9-5.500z")])}
        ${group([`<button class="lg-toolbar-item" aria-label="More">${ellipsis}</button>`])}
      </div>
      <div class="lg-scroll-area" data-bar="60">
        <div class="demo-scroll">
          <div class="demo-hero" style="background:linear-gradient(135deg, #ff375f, #bf5af2 55%, #5e5ce6)"><span>Made for You</span><strong>Morning Mix</strong></div>
          <h4>Recently Played</h4>
          <div class="demo-shelf">
            ${albums.map(([t, a, art]) => `<figure><div style="background:${art}"></div><figcaption>${t}<span class="demo-muted">${a}</span></figcaption></figure>`).join("\n            ")}
          </div>
        </div>
      </div>
    </div>
  </main>
  ${sidebarScript(musicTitles)}
</div>`,

  "sidebar-icon": `<div class="lg-sidebar-wrapper" data-state="collapsed" data-shortcut="false" data-breakpoint="0">
  <div class="lg-sidebar" aria-label="Places" data-collapsible="icon" data-value="desktop">
    <div class="lg-sidebar-header"><button class="lg-sidebar-trigger"></button></div>
    <!-- The header is 54px deep. -->
    <div class="lg-scroll-area" data-bar="54">
      <div class="lg-sidebar-content">
        <div class="lg-sidebar-group">
          <div class="lg-sidebar-group-label">Favourites</div>
          <div class="lg-sidebar-group-content"><ul class="lg-sidebar-menu">
            ${places.map(([v, l, d]) => item(d, l, v, "", l)).join("\n            ")}
          </ul></div>
        </div>
      </div>
    </div>
  </div>
  <main class="lg-sidebar-inset demo-window">
    <div class="demo">
      <div class="lg-toolbar demo-bar" aria-label="Folder">
        ${back}
        ${titleBlock("Desktop", "16 items")}
        <span class="lg-toolbar-spacer"></span>
        ${group([
          titem("Icons", "M3.500 3.500h4v4h-4zM10.500 3.500h4v4h-4zM3.500 10.500h4v4h-4zM10.500 10.500h4v4h-4z", ' aria-pressed="false" data-view'),
          titem("List", "M6.500 5h8M6.500 9h8M6.500 13h8M3.500 5h.01M3.500 9h.01M3.500 13h.01", ' aria-pressed="true" data-view'),
          titem("Columns", "M3 3.500h12v11H3zM7 3.500v11M11 3.500v11", ' aria-pressed="false" data-view'),
        ])}
        ${group([titem("Share", "M9 11V2.500M6 5l3-3 3 3M4.500 8.500v6h9v-6"), titem("Search", "M8 13A5 5 0 1 0 8 3a5 5 0 0 0 0 10zM11.500 11.500 15 15")])}
      </div>
      <div class="lg-scroll-area" data-bar="60">
        <div class="demo-scroll">
          <table class="demo-files">
            <thead><tr><th>Name</th><th>Date Modified</th><th>Size</th><th>Kind</th></tr></thead>
            <tbody>
              ${files.map(([n, at, size, dir, kind]) => `<tr><td>${ic(dir ? folder : sheetIcon)}${n}</td><td>${at}</td><td>${size}</td><td>${dir ? "Folder" : kind}</td></tr>`).join("\n              ")}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </main>
  <script>
    const box = document.currentScript.parentElement;
    const names = ${JSON.stringify(Object.fromEntries(places.map(([v, l]) => [v, l])))};
    box.addEventListener("lg:change", (e) => {
      if (e.target.classList.contains("lg-sidebar")) box.querySelector(".lg-toolbar-title-text").textContent = names[e.detail];
    });
    box.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => box.querySelectorAll("[data-view]").forEach((o) => o.setAttribute("aria-pressed", o === b))));
  </script>
</div>`,

  "sidebar-rows": `<div class="lg-sidebar-wrapper demo-messages" data-shortcut="false" data-breakpoint="480" style="--lg-sidebar-width:270px;--lg-sidebar-selection:var(--lg-fill);--lg-sidebar-selection-foreground:#fff">
  <div class="lg-sidebar" aria-label="Conversations" data-value="Ada Lovelace">
    <div class="lg-sidebar-header">
      <button class="lg-sidebar-trigger"></button>
      ${searchField("Search")}
    </div>
    <!-- The header is 102px deep. -->
    <div class="lg-scroll-area" data-bar="102">
      <div class="lg-sidebar-content">
        <ul class="lg-sidebar-menu">
          ${people
            .map(
              ([n, says, at, tint]) => `<li class="lg-sidebar-menu-item"><button class="lg-sidebar-menu-button" data-size="lg" data-value="${n}">
            <span style="flex:none;display:grid;place-items:center;width:36px;height:36px;border-radius:18px;background:${tint};color:#fff;font-weight:600">${n[0]}</span>
            <span style="display:grid;gap:1px"><span style="display:flex;gap:8px;justify-content:space-between"><span style="${lines};font-weight:600">${n}</span><span style="flex:none;opacity:.6;font-weight:400">${at}</span></span><span style="${lines};opacity:.6;font-weight:400">${says}</span></span>
          </button></li>`,
            )
            .join("\n          ")}
        </ul>
      </div>
    </div>
  </div>
  <main class="lg-sidebar-inset demo-window">
    <div class="demo">
      <div class="lg-toolbar demo-bar" aria-label="Conversation">
        ${titleBlock("Ada Lovelace")}
        <span class="lg-toolbar-spacer"></span>
        ${group([titem("Video Call", "M2.500 5.500a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1zM11.500 8l4-2.500v7l-4-2.500")])}
        ${group([titem("Details", "M9 15.500a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM9 8.500v4M9 5.500h.01")])}
      </div>
      <div class="lg-scroll-area" data-bar="60">
        <div class="demo-scroll demo-thread">
          <time>Yesterday 18:12</time>
          <p>Did the cards arrive?</p>
          <p data-from="me">All four boxes. Two got wet on the way, so I am copying those out again tonight.</p>
          <p>Leave the copying to me. You should check the gearing on the mill before anything runs through it.</p>
          <p data-from="me">Already done. The third column was sticking.</p>
          <p data-from="me">A drop of oil and it carries cleanly now.</p>
          <p>Then tomorrow we find out whether any of this works.</p>
          <p data-from="me">It will work.</p>
          <time>Today 9:38</time>
          <p>Are you still at the workshop?</p>
          <p data-from="me">Yes. We fed it the first set of cards an hour ago.</p>
          <p data-from="me">It has not stopped since.</p>
          <p data-says>${people[0][1]}</p>
          <p data-from="me">I will be there in ten minutes.</p>
        </div>
      </div>
      <footer class="demo-compose"><div class="lg-glass lg-input"><input aria-label="Message" placeholder="Message"></div></footer>
    </div>
  </main>
  <script>
    const box = document.currentScript.parentElement;
    const says = ${JSON.stringify(Object.fromEntries(people.map(([n, s]) => [n, s])))};
    box.addEventListener("lg:change", (e) => {
      if (!e.target.classList.contains("lg-sidebar")) return;
      box.querySelector(".lg-toolbar-title-text").textContent = e.detail;
      box.querySelector("[data-says]").textContent = says[e.detail];
    });
  </script>
</div>`,

  "sidebar-scroll": `<div class="lg-sidebar-wrapper" data-breakpoint="480" data-shortcut="false">
  <div class="lg-sidebar" aria-label="Folders" data-value="Notes">
    <div class="lg-sidebar-header">
      <button class="lg-sidebar-trigger"></button>
      <div class="lg-glass lg-input lg-search"><input aria-label="Find a folder" placeholder="Search" data-find></div>
    </div>
    <!-- The header is 102px deep. -->
    <div class="lg-scroll-area" data-bar="102">
      <div class="lg-sidebar-content">
        ${folders
          .map(
            ([title, names]) => `<div class="lg-sidebar-group" data-folders>
          <div class="lg-sidebar-group-label">${title}</div>
          <div class="lg-sidebar-group-content"><ul class="lg-sidebar-menu">
            ${names.map((n, i) => item(folder, n, n, badge(3 + ((i * 7 + n.length) % 24))).replace("<li ", "<li data-name ")).join("\n            ")}
          </ul></div>
        </div>`,
          )
          .join("\n        ")}
      </div>
    </div>
  </div>
  <main class="lg-sidebar-inset demo-window">
    <div class="demo">
      <div class="lg-toolbar demo-bar" aria-label="Folder">
        ${titleBlock("Notes", "iCloud")}
        <span class="lg-toolbar-spacer"></span>
        ${group([titem("New Note", "M9 3.500v11M3.500 9h11")])}
      </div>
      <div class="lg-scroll-area" data-bar="60">
        <div class="demo-scroll"><p class="demo-muted">Scroll the folders: they pass up behind the search field and go out of focus there.</p></div>
      </div>
    </div>
  </main>
  <script>
    const box = document.currentScript.parentElement;
    box.addEventListener("lg:change", (e) => {
      if (e.target.classList.contains("lg-sidebar")) box.querySelector(".lg-toolbar-title-text").textContent = e.detail;
    });
    // Find a folder: hide the rows that don't match, and a group left with none.
    box.querySelector("[data-find]").addEventListener("input", (e) => {
      const sought = e.target.value.trim().toLowerCase();
      box.querySelectorAll("[data-name]").forEach((li) => (li.hidden = !li.textContent.toLowerCase().includes(sought)));
      box.querySelectorAll("[data-folders]").forEach((g) => (g.hidden = !g.querySelector("[data-name]:not([hidden])")));
    });
  </script>
</div>`,

  window: `<div style="display:flex;gap:12px;width:min(100%, 680px);height:480px;text-align:start">
  <div class="lg-sidebar" aria-label="Library" style="width:180px" data-value="controls">
    <div class="lg-sidebar-content">
      <div class="lg-sidebar-group">
        <div class="lg-sidebar-group-label">Library</div>
        <div class="lg-sidebar-group-content"><ul class="lg-sidebar-menu">
          ${winItems([["controls", "Controls", "M3 6h6M13 6h2M3 12h2M9 12h6M11 4v4M7 10v4"], ["sheet", "Sheet", "M3 4.5h12v9H3zM3 10.5h12"], ["dialog", "Dialog", "M3 4h12v8H8l-3 2.5V12H3zM9 6.5v2.5M9 10.2v.1"]])}
        </ul></div>
      </div>
      <div class="lg-sidebar-group">
        <div class="lg-sidebar-group-label">Favourites</div>
        <div class="lg-sidebar-group-content"><ul class="lg-sidebar-menu">
          ${winItems([["recents", "Recents", "M9 3a6 6 0 1 0 0 12A6 6 0 0 0 9 3zM9 6v3l2 1.5"], ["trash", "Trash", "M4 5.500h10M7 5.500V4h4v1.500M5.500 5.500l.5 9h6l.5-9"]])}
        </ul></div>
      </div>
    </div>
  </div>
  <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:16px">
    <div class="lg-toolbar" aria-label="Controls">
      ${back}
      <span class="lg-toolbar-spacer"></span>
      ${group([titem("Grid", "M3.500 3.500h4v4h-4zM10.500 3.500h4v4h-4zM3.500 10.500h4v4h-4zM10.500 10.500h4v4h-4z", ' aria-pressed="true" data-view'), titem("List", "M6.500 5h8M6.500 9h8M6.500 13h8M3.500 5h.01M3.500 9h.01M3.500 13h.01", ' aria-pressed="false" data-view')])}
      ${group([titem("Add", "M9 3.500v11M3.500 9h11", " data-add")])}
      <div class="lg-glass lg-input lg-search" style="width:130px"><input aria-label="Search" placeholder="Search"></div>
    </div>
    <div class="lg-glass" style="border-radius:24px;padding:20px;display:grid;gap:16px;font-size:14px">
      <div style="${row2}">
        <label style="${row2}">Switch <button class="lg-switch" role="switch" aria-checked="true" aria-label="Switch"></button></label>
        <label style="${row2};gap:8px"><input type="checkbox" class="lg-checkbox" checked> Checkbox</label>
        <span style="${row2};gap:8px">Count <span data-count>3</span> <div class="lg-glass lg-stepper" aria-label="Count" data-value="3" data-min="0" data-max="9"></div></span>
      </div>
      <div class="lg-radio-group" role="radiogroup" aria-label="Radio" data-orientation="horizontal">
        ${radio("one", "One")}${radio("two", "Two", true)}${radio("three", "Three")}
      </div>
      <div style="${row2}">
        <span class="lg-glass lg-select"><select aria-label="Pop-up"><option value="auto" selected>Automatic</option><option value="light">Light</option><option value="dark">Dark</option></select></span>
        <div class="lg-segmented" data-value="day" aria-label="Range"><button data-value="day">Day</button><button data-value="week">Week</button><button data-value="month">Month</button></div>
      </div>
      <div class="lg-slider"><input type="range" min="0" max="100" value="40" aria-label="Volume"></div>
      <div class="lg-progress" aria-label="Progress" aria-valuenow="0.4" style="max-width:none"></div>
      <div style="${row2}">
        <button class="lg-glass lg-button" data-add>Show Sheet</button>
        <button class="lg-glass lg-button" data-alert>Show Alert</button>
        <button class="lg-glass lg-button" data-variant="filled">Prominent</button>
      </div>
    </div>
  </div>
  <dialog class="lg-sheet" aria-label="New folder">
    <h3 style="margin:0 0 4px">New Folder</h3>
    <p style="margin:0 0 16px;opacity:.7">Drag it down, or press Escape, to close it.</p>
    <div style="${row2};justify-content:flex-end">
      <button class="lg-glass lg-button" data-close>Cancel</button>
      <button class="lg-glass lg-button" data-variant="filled" data-close>Create</button>
    </div>
  </dialog>
  <dialog class="lg-dialog">
    <h2 class="lg-dialog-title">Delete “Notes”?</h2>
    <p class="lg-dialog-description">This item will be deleted immediately. You can’t undo this action.</p>
    <div class="lg-dialog-actions">
      <button class="lg-glass lg-button" data-close>Cancel</button>
      <button class="lg-glass lg-button" data-destructive data-close value="delete">Delete</button>
    </div>
  </dialog>
  <script>
    const box = document.currentScript.parentElement;
    const open = (dialog) => () => dialog.showModal();
    box.querySelectorAll("[data-add]").forEach((b) => (b.onclick = open(box.querySelector("dialog.lg-sheet"))));
    box.querySelector("[data-alert]").onclick = open(box.querySelector("dialog.lg-dialog"));
    box.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => box.querySelectorAll("[data-view]").forEach((o) => o.setAttribute("aria-pressed", o === b))));
    box.addEventListener("lg:change", (e) => {
      if (e.target.classList.contains("lg-stepper")) box.querySelector("[data-count]").textContent = e.detail;
    });
  </script>
</div>`,
});
