// From vendor/glisse/test/tab-bar.test.tsx: click and arrows select once, links make it navigation, icons are copied.
const glyph = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${d}"/></svg>`;
export default async (w, h) => {
  const root = await h.mount(`
    <div class="lg-tab-bar" id="a" data-value="week" aria-label="Range"><button data-value="day">Day</button><button data-value="week">Week</button><button data-value="month">Month</button></div>
    <div class="lg-tab-bar" id="b" data-value="/blog" aria-label="Main"><a href="/" data-value="/">Home</a><a href="/blog" data-value="/blog">Blog</a></div>
    <div class="lg-tab-bar" id="c" data-value="sports" aria-label="Sections"><button data-value="today">${glyph("M1 1")}Today</button><button data-value="sports">${glyph("M2 2")}Sports</button></div>`);
  const bar = root.querySelector("#a");
  h.assert(bar.hasAttribute("data-lg-ready"), "tab bar not set up");
  h.assert(bar.getAttribute("role") === "tablist", "role " + bar.getAttribute("role"));
  h.assert(!bar.hasAttribute("data-icons"), "data-icons without icons");
  h.assert(!bar.querySelector(".lg-segmented-thumb"), "a tab bar has no thumb");
  h.assert(bar.querySelector(".lg-tab-text") && !bar.querySelector(".lg-tab-icon"), "plain tabs are .lg-tab-text");
  for (const part of [":scope > .lg-glass.lg-tab-bar-glass", ":scope > .lg-tab-labels[role=none]", ":scope > .lg-tab-lensed", ":scope > .lg-tab-tint > .lg-tab-row", ":scope > .lg-glass.lg-tab-lens > .lg-tab-rim"])
    h.assert(bar.querySelector(part), "missing " + part);
  const tabs = () => [...bar.querySelectorAll(".lg-tab")];
  const tab = (name) => tabs().find((t) => t.textContent.trim() === name);
  h.assert(tabs().length === 3, "tabs: " + tabs().length);
  h.assert(tabs().map((t) => t.tabIndex).join() === "-1,0,-1", "tab order " + tabs().map((t) => t.tabIndex));
  h.assert(tab("Week").getAttribute("aria-selected") === "true" && tab("Week").hasAttribute("data-selected"), "initial selection");
  h.assert(bar.style.getPropertyValue("--lg-tabs") === "3" && bar.style.getPropertyValue("--lg-index") === "1", "--lg-index/--lg-tabs");

  // a click selects, once
  const seen = [];
  bar.addEventListener("lg:change", (e) => seen.push(e.detail));
  h.fire(tab("Month"), "click");
  await h.frames(2);
  h.assert(bar.dataset.value === "month", "data-value " + bar.dataset.value);
  h.assert(tab("Month").getAttribute("aria-selected") === "true" && tab("Week").getAttribute("aria-selected") === "false", "aria-selected after click");
  h.assert(seen.length === 1 && seen[0] === "month", "lg:change " + JSON.stringify(seen));
  // clicking the selected tab says nothing
  h.fire(tab("Month"), "click");
  h.assert(seen.length === 1, "re-click fired lg:change");

  // arrows and Home move the selection and the focus
  tab("Month").focus();
  h.fire(tab("Month"), "keydown", { key: "ArrowRight" });
  await h.frames(1);
  h.assert(bar.dataset.value === "day", "ArrowRight wraps to day: " + bar.dataset.value);
  h.assert(w.document.activeElement === tab("Day"), "focus follows");
  h.fire(tab("Day"), "keydown", { key: "End" });
  await h.frames(1);
  h.assert(bar.dataset.value === "month", "End: " + bar.dataset.value);
  h.fire(tab("Month"), "keydown", { key: "Home" });
  await h.frames(1);
  h.assert(bar.dataset.value === "day", "Home: " + bar.dataset.value);
  h.assert(seen.join() === "month,day,month,day", "events " + seen);
  // data-value from script moves the selection, silently
  bar.dataset.value = "week";
  await h.frames(1);
  h.assert(tab("Week").getAttribute("aria-selected") === "true" && seen.length === 4, "script-set value");

  // links: navigation, aria-current
  const nav = root.querySelector("#b");
  h.assert(nav.getAttribute("role") === "navigation", "role " + nav.getAttribute("role"));
  const links = [...nav.querySelectorAll("a.lg-tab")];
  h.assert(links.length === 2 && links[0].getAttribute("href") === "/", "links kept");
  h.assert(links[1].getAttribute("aria-current") === "page" && !links[0].hasAttribute("aria-current"), "aria-current");
  const linked = [];
  nav.addEventListener("lg:change", (e) => linked.push(e.detail));
  links[0].addEventListener("click", (e) => e.preventDefault());
  h.fire(links[0], "click");
  await h.frames(1);
  h.assert(links[0].getAttribute("aria-current") === "page" && !links[1].hasAttribute("aria-current"), "aria-current moves");
  h.assert(linked.join() === "/", "link lg:change " + linked);
  // a modified click is left to the browser
  h.fire(links[1], "click", { metaKey: true });
  h.assert(linked.length === 1, "modified click selected");

  // icons: above the label, copied for the tint and the lens
  const icons = root.querySelector("#c");
  h.assert(icons.hasAttribute("data-icons"), "data-icons");
  const sports = [...icons.querySelectorAll(".lg-tab")].find((t) => t.textContent.trim() === "Sports");
  h.assert(sports.querySelector(".lg-tab-icon[aria-hidden=true] svg") && sports.querySelector(".lg-tab-label"), "icon + label");
  h.assert(icons.querySelectorAll(".lg-tab-copy .lg-tab-icon").length === 4, "copies of the icons");
};
