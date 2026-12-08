// From vendor/glisse/test/scroll-area.test.tsx and /tmp/glisse-ref/markup/scroll-area.html:
// the view, the edge(s) and the scroller; a scroll event updates the edges; destroy takes it all away again.
export default async (w, h) => {
  const root = await h.mount(`<div class="lg-scroll-area pane" id="a" data-bar="52" style="height:300px"><p>Text</p><template><p>not content</p></template></div>`);
  const area = root.querySelector("#a");
  const kids = (el) => [...el.children].map((c) => c.className);
  h.assert(area.hasAttribute("data-lg-ready"), "not set up");
  h.assert(area.className === "lg-scroll-area pane lg-scroll", "class " + area.className);
  h.assert(area.style.height === "300px", "height");
  h.assert(area.style.getPropertyValue("--lg-edge-top-size") === "52px", "bar var " + area.style.getPropertyValue("--lg-edge-top-size"));
  // reference: .lg-scroll.lg-scroll-area[data-bar] > .lg-scroll-view, .lg-scroll-edge[data-bar][aria-hidden], .lg-scroller[aria-hidden][tabindex=-1] > i
  h.assert(JSON.stringify(kids(area)) === JSON.stringify(["lg-scroll-view", "lg-scroll-edge", "lg-scroller", ""]), "children " + kids(area));
  h.assert(area.lastElementChild.localName === "template", "the template stays out of the view");
  const view = area.firstElementChild;
  h.assert(view.textContent === "Text", "content moves into the view: " + view.textContent);
  const edge = area.querySelector(".lg-scroll-edge");
  h.assert(edge.hasAttribute("data-bar") && edge.getAttribute("aria-hidden") === "true" && edge.children.length === 4, "edge");
  const scroller = area.querySelector(".lg-scroller");
  h.assert(scroller.getAttribute("aria-hidden") === "true" && scroller.tabIndex === -1 && scroller.firstElementChild.localName === "i", "scroller");

  // the line at the bar's foot comes once anything is under it
  h.assert(area.dataset.under === undefined, "under before scrolling");
  view.scrollTop = 40;
  h.fire(view, "scroll", { bubbles: false });
  h.assert(area.dataset.under === "", "under after scrolling");
  view.scrollTop = 0;
  h.fire(view, "scroll", { bubbles: false });
  h.assert(area.dataset.under === undefined, "under gone again");

  // a bar's depth can be any length; set again from script, the edges are made over
  area.setAttribute("data-bar", "calc(44px + 1rem)");
  await h.wait(0);
  h.assert(area.style.getPropertyValue("--lg-edge-top-size") === "calc(44px + 1rem)", "css length");
  h.assert(area.querySelectorAll(".lg-scroll-edge").length === 1 && area.querySelectorAll(".lg-scroller").length === 1, "edges made over, not doubled");
  area.removeAttribute("data-bar");
  await h.wait(0);
  h.assert(area.style.getPropertyValue("--lg-edge-top-size") === "" && !area.querySelector(".lg-scroll-edge").hasAttribute("data-bar"), "no bar: the soft edge alone");

  // with a foot there's an edge at its bottom too
  area.setAttribute("data-bar", "52");
  area.setAttribute("data-foot", "40");
  await h.wait(0);
  h.assert(area.style.getPropertyValue("--lg-edge-bottom-size") === "40px", "foot var");
  h.assert(JSON.stringify(kids(area).slice(0, 4)) === JSON.stringify(["lg-scroll-view", "lg-scroll-edge", "lg-scroll-edge", "lg-scroller"]), "foot children " + kids(area));
  h.assert(area.children[2].hasAttribute("data-foot"), "foot edge");
  area.removeAttribute("data-foot");
  await h.wait(0);
  h.assert(area.querySelectorAll(".lg-scroll-edge").length === 1 && area.style.getPropertyValue("--lg-edge-bottom-size") === "", "foot removed");

  // stop: everything it made is gone, and the content is back where it was
  w.Glisse.destroy(area);
  h.assert(!area.querySelector(".lg-scroll-view, .lg-scroll-edge, .lg-scroller"), "parts left behind");
  h.assert(!area.classList.contains("lg-scroll") && area.firstElementChild.localName === "p", "content restored");
  h.assert(!area.hasAttribute("data-soften") && !area.hasAttribute("data-under") && !area.style.filter, "state left behind");
  h.assert(!w.document.querySelector('filter[id^="lg-scroll-"]'), "filter left behind");
};
