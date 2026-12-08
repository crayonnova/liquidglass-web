// From vendor/glisse/test/controls.test.tsx: a change says so, the form submits it, a reset puts it back and says so.
export default async (w, h) => {
  const root = await h.mount(`<form><span class="lg-glass lg-select"><select name="look" aria-label="Appearance">
    <option value="auto" disabled>Automatic</option><option value="light" selected>Light</option><option value="dark">Dark</option></select></span></form>`);
  const el = root.querySelector(".lg-select");
  const select = root.querySelector("select");
  const form = root.querySelector("form");
  h.assert(el.hasAttribute("data-lg-ready"), "select not set up");
  h.assert(el.querySelector(":scope > svg path"), "no chevron");
  h.assert(el.className.includes("lg-glass"), "class lost");
  const seen = [];
  el.addEventListener("lg:change", (e) => seen.push(e.detail));
  const body = () => Object.fromEntries(new w.FormData(form));
  h.assert(body().look === "light", "initial form value " + JSON.stringify(body()));

  select.value = "dark";
  h.fire(select, "change");
  h.assert(seen.join() === "dark", "lg:change " + seen);
  h.assert(body().look === "dark", "FormData " + JSON.stringify(body()));
  // a change event that changes nothing says nothing
  h.fire(select, "change");
  h.assert(seen.length === 1, "repeat change fired");

  form.reset();
  await h.wait(20);
  h.assert(select.value === "light", "reset value " + select.value);
  h.assert(seen.join() === "dark,light", "reset fired " + seen);
  h.assert(body().look === "light", "FormData after reset");
  // reset with nothing changed: no event
  form.reset();
  await h.wait(20);
  h.assert(seen.length === 2, "idle reset fired");
  select.disabled = true;
  await h.wait(0);
  h.assert(el.hasAttribute("data-disabled"), "data-disabled follows the select");
};
