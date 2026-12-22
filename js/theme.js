/* Theme switch. The saved choice is applied by a tiny script in <head>, before the page is first painted. */
(() => {
  const KEY = "hartplug-theme", root = document.documentElement;
  const button = document.querySelector("[data-theme-switch]");
  if (!button) return;
  const label = button.querySelector("[data-theme-name]");
  const current = () => (root.dataset.theme === "forest" ? "forest" : "obsidian");

  const show = () => {
    const forest = current() === "forest", name = forest ? "Forest" : "Obsidian";
    label.textContent = name;
    button.setAttribute("aria-label", `${name} theme. Switch to ${forest ? "Obsidian" : "Forest"}`);
    const token = (name) => getComputedStyle(root).getPropertyValue(name).trim().split(/\s+/).map(Number);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", `rgb(${token("--base").join(", ")})`);
    dispatchEvent(new CustomEvent("hartplug:theme", { detail: { canvas: token("--canvas") } }));
  };
  const set = (theme) => { root.dataset.theme = theme; show(); };

  button.addEventListener("click", () => {
    const next = current() === "forest" ? "obsidian" : "forest";
    try { localStorage.setItem(KEY, next); } catch { /* private mode: the theme still changes for this visit */ }
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(() => set(next));
    else set(next);
  });
  addEventListener("storage", (event) => { if (event.key === KEY) set(event.newValue === "forest" ? "forest" : "obsidian"); });
  show();
})();
