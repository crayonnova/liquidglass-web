// Renders upstream glisse's real examples to static HTML: /tmp/glisse-ref/markup/<name>.html
import { mkdirSync, writeFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { Modal, ModalAction, ModalBody, ModalClose, ModalFooter, ModalHeader, ModalTitle, Sheet, Dialog, Button } from "glisse";

const here = import.meta.dir;
const out = `${here}/markup`;
mkdirSync(out, { recursive: true });

const NAMES = "tab-bar toolbar window select stepper scroll-area menu menu-icons context-menu modal modal-scroll modal-compact sheet sheet-close sheet-snap sheet-full-width combobox combobox-modal sidebar sidebar-icon sidebar-rows sidebar-scroll".split(" ");

const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
/** One tag (or text run) per line, indented by depth. */
function pretty(html: string): string {
  const lines: string[] = [];
  let depth = 0;
  for (const tok of html.replace(/></g, ">\n<").split("\n")) {
    // split text from tags too
    for (const part of tok.split(/(?=<)|(?<=>)/).filter((s) => s.length)) {
      const close = /^<\//.test(part);
      if (close) depth = Math.max(0, depth - 1);
      lines.push("  ".repeat(depth) + part);
      const open = /^<[a-zA-Z]/.test(part) && !part.endsWith("/>");
      const name = /^<([a-zA-Z0-9-]+)/.exec(part)?.[1]?.toLowerCase();
      if (open && name && !VOID.has(name) && !part.includes(`</${name}>`)) depth++;
    }
  }
  return lines.join("\n") + "\n";
}

const written: string[] = [];
const skipped: string[] = [];
const save = (name: string, html: string) => (writeFileSync(`${out}/${name}.html`, pretty(html)), written.push(name + ".html"));

for (const name of NAMES) {
  try {
    const mod = await import(`${here}/examples/${name}.tsx`);
    save(name, renderToStaticMarkup(createElement(mod.default)));
  } catch (e) {
    skipped.push(`${name}: ${(e as Error).message.split("\n")[0]}`);
  }
}

const open: Record<string, () => any> = {
  "modal-open": () =>
    createElement(
      Modal,
      { defaultOpen: true, title: "Title", action: createElement(Button, null, "Action"), footer: createElement(Button, null, "Done"), closeButton: true } as any,
      createElement(ModalBody, null, "Body"),
    ),
  "modal-parts-open": () =>
    createElement(
      Modal,
      { defaultOpen: true } as any,
      createElement(ModalHeader, null, createElement(ModalTitle, null, "Title"), createElement(ModalAction, null, createElement(Button, null, "Action")), createElement(ModalClose, null)),
      createElement(ModalBody, null, "Body"),
      createElement(ModalFooter, null, createElement(Button, null, "Done")),
    ),
  "sheet-open": () => createElement(Sheet, { defaultOpen: true, snapPoints: [0.4, 1], title: "Title", closeButton: true } as any, "Body"),
  "dialog-open": () => createElement(Dialog, { defaultOpen: true, open: true, title: "Delete?", description: "You can't undo this.", actions: createElement(Button, null, "Delete") } as any),
};
for (const [name, el] of Object.entries(open)) {
  try {
    save(name, renderToStaticMarkup(el()));
  } catch (e) {
    skipped.push(`${name}: ${(e as Error).message.split("\n")[0]}`);
  }
}

const notes: Record<string, string> = {
  menu: `Menu card (portal, only while open): vendor/glisse/src/menu.tsx lines ~275-330 (<div className="lg-menu">, <div role="menu" className="lg-menu-card">, lg-menu-glyph, lg-menu-content, rows ".lg-menu-item").
Tests: vendor/glisse/test/menu.test.tsx (querySelector(".lg-menu-item"), getByRole("menu"), getAllByRole("menuitem")).`,
  "context-menu": `Context menu card (createPortal at context-menu.tsx ~331-360): <div role="menu" class="lg-menu-card lg-context-menu-card"> > <div role="none" class="lg-menu-content"> > rows ".lg-menu-item"; row click handler line ~296.
Tests: vendor/glisse/test/context-menu.test.tsx.`,
  combobox: `Combobox listbox (createPortal at combobox.tsx ~466-500): role="listbox" card, <span class="lg-menu-plate" aria-hidden>, options role="option"; the input is role="combobox" (line ~415); glass surface span ".lg-glass.lg-menu-surface" (line ~82).
Tests: vendor/glisse/test/combobox.test.tsx.`,
};
for (const [name, text] of Object.entries(notes)) {
  writeFileSync(`${out}/${name}-open.NOTE.txt`, text + "\nStatic render can't show it: createPortal is unsupported by renderToStaticMarkup, and the card only mounts after a click.\n");
  written.push(`${name}-open.NOTE.txt`);
}
console.log("wrote", written.length, "files to", out);
console.log(written.join("\n"));
if (skipped.length) console.log("SKIPPED:\n" + skipped.join("\n"));
