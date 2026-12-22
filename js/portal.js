/* Connection Portal: opens and closes the direct line. No form, no tracking, nothing is sent from the page. */
(() => {
  const card = document.querySelector("[data-portal]");
  if (!card) return;
  const toggle = card.querySelector("[data-portal-toggle]");
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    card.classList.toggle("is-closed", !open);
    card.querySelector("[data-portal-body]").hidden = !open;
    card.querySelector("[data-portal-status]").textContent = open ? "PORTAL OPEN" : "PORTAL CLOSED";
    toggle.querySelector("[data-portal-label]").textContent = open ? "Close portal" : "Open portal";
  });
})();
