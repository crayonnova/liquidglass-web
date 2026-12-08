// From vendor/glisse/test/segmented-control.test.tsx: a click picks a segment, once.
export default async (w, h) => {
  const root = await h.mount(`<div class="lg-segmented" data-value="week" aria-label="Range">
    <button data-value="day">Day</button><button data-value="week">Week</button><button data-value="month">Month</button></div>`);
  const control = root.querySelector(".lg-segmented");
  h.assert(control.hasAttribute("data-lg-ready"), "segmented not set up");
  const tabs = [...control.querySelectorAll(".lg-tab")];
  h.assert(tabs.length === 3, `expected 3 .lg-tab, got ${tabs.length}`);
  h.assert(control.querySelector(".lg-segmented-thumb"), "no thumb");
  h.assert(control.querySelector(":scope > .lg-glass.lg-tab-bar-glass"), "no tab-bar glass");
  h.assert(control.dataset.value === "week", "initial value " + control.dataset.value);

  const seen = [];
  control.addEventListener("lg:change", (e) => seen.push(e.detail));
  const month = tabs.find((t) => t.textContent.trim() === "Month");
  h.fire(month, "click");
  await h.frames(2);
  h.assert(control.dataset.value === "month", "data-value after click: " + control.dataset.value);
  h.assert(seen.length === 1, `lg:change fired ${seen.length} times`);
  console.log("  lg:change detail:", JSON.stringify(seen[0]));
};
