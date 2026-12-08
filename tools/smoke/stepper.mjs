// From vendor/glisse/test/controls.test.tsx: steps in whole steps, clamps with aria-disabled, holds repeat, a form's reset restores.
export default async (w, h) => {
  const root = await h.mount(`<form>
    <div class="lg-glass lg-stepper" id="z" aria-label="Zoom" data-value="0.1" data-min="0" data-max="0.3" data-step="0.1" data-name="zoom"></div>
    <div class="lg-glass lg-stepper" id="c" aria-label="Copies" data-value="1" data-max="5"></div></form>`);
  const form = root.querySelector("form");
  const z = root.querySelector("#z");
  h.assert(z.hasAttribute("data-lg-ready") && z.getAttribute("role") === "group", "stepper not set up");
  const btn = (el, name) => el.querySelector(`button[aria-label=${name}]`);
  const out = (el) => el.querySelector("output.lg-stepper-value");
  const body = () => Object.fromEntries(new w.FormData(form));
  h.assert(out(z).textContent === "0.1" && out(z).getAttribute("aria-live") === "polite", "output");
  h.assert(z.querySelectorAll("button").length === 2 && z.querySelector("button[aria-label=Decrease]") === z.firstElementChild, "buttons");
  h.assert(body().zoom === "0.1", "hidden input " + JSON.stringify(body()));

  const seen = [];
  z.addEventListener("lg:change", (e) => seen.push(e.detail));
  const up = btn(z, "Increase");
  const down = btn(z, "Decrease");
  // from the keyboard, a click with no press before it (detail 0)
  for (let i = 0; i < 3; i++) h.fire(up, "click", { detail: 0 });
  h.assert(JSON.stringify(seen) === "[0.2,0.3]", "steps " + JSON.stringify(seen));
  h.assert(z.dataset.value === "0.3" && out(z).textContent === "0.3", "state " + z.dataset.value);
  h.assert(up.getAttribute("aria-disabled") === "true" && !up.disabled, "marked off, not disabled");
  h.assert(!down.hasAttribute("aria-disabled"), "down is live");
  h.assert(body().zoom === "0.3", "form " + JSON.stringify(body()));
  // a mouse click (detail 1) follows its press and doesn't step again
  h.fire(down, "click", { detail: 1 });
  h.assert(seen.length === 2, "pointer click stepped");
  for (let i = 0; i < 4; i++) h.fire(down, "click", { detail: 0 });
  h.assert(down.getAttribute("aria-disabled") === "true" && body().zoom === "0", "min " + JSON.stringify(body()));

  // reset puts it back to what it started as, and says so
  form.reset();
  h.assert(z.dataset.value === "0.1" && body().zoom === "0.1", "reset " + z.dataset.value);
  h.assert(seen.at(-1) === 0.1, "reset fired " + seen.at(-1));
  h.assert(!down.hasAttribute("aria-disabled") && !up.hasAttribute("aria-disabled"), "bounds redrawn");

  // press and hold: steps on press, then after a pause every 100ms
  const c = root.querySelector("#c");
  const cs = [];
  c.addEventListener("lg:change", (e) => cs.push(e.detail));
  const cup = btn(c, "Increase");
  h.fire(cup, "pointerdown", { button: 0 });
  h.assert(cs.join() === "2", "press steps once: " + cs);
  h.fire(cup, "pointerup");
  h.fire(cup, "click", { detail: 1 });
  h.assert(cs.length === 1, "click after press stepped");
  await h.wait(300);
  h.assert(cs.length === 1, "repeated before the pause");
  h.fire(cup, "pointerdown", { button: 0 });
  await h.wait(450 + 100 * 6);
  h.fire(cup, "pointerup");
  h.assert(c.dataset.value === "5" && cup.getAttribute("aria-disabled") === "true", "held to max: " + c.dataset.value);
  const n = cs.length;
  await h.wait(350);
  h.assert(cs.length === n, "kept firing after release");
  // a spent button takes no press
  h.fire(cup, "pointerdown", { button: 0 });
  h.fire(cup, "pointerup");
  h.assert(cs.length === n, "spent press stepped");

  // data-disabled turns both off; data-value from script redraws
  c.setAttribute("data-disabled", "");
  c.dataset.value = "3";
  await h.wait(0);
  h.assert(btn(c, "Decrease").disabled && cup.disabled && out(c).textContent === "3", "disabled / script value");
  h.assert(!c.querySelector("input"), "hidden input without data-name");
};
