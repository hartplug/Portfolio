/* FAQ: smooth opening and closing for native <details>. Without this file every question still opens. */
(() => {
  const faq = document.getElementById("faq");
  if (!faq) return;
  new IntersectionObserver(([entry]) => faq.classList.toggle("is-near", entry.isIntersecting)).observe(faq);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  faq.querySelectorAll("details").forEach((item) => {
    const answer = item.querySelector(".answer");
    let motion = null;
    item.querySelector("summary").addEventListener("click", (event) => {
      if (calm.matches || !answer.animate) return; // the browser opens it at once
      event.preventDefault();
      const opening = !item.open || item.classList.contains("is-closing");
      const from = item.open ? answer.offsetHeight : 0;
      motion?.cancel();
      item.open = true; item.classList.toggle("is-closing", !opening);
      const to = opening ? answer.offsetHeight : 0;
      motion = answer.animate({ height: [`${from}px`, `${to}px`], opacity: opening ? [from ? 1 : 0, 1] : [1, 0] }, { duration: opening ? 380 : 280, easing: "cubic-bezier(.22,.61,.36,1)" });
      motion.onfinish = () => { motion = null; if (!opening) { item.open = false; item.classList.remove("is-closing"); } };
    });
  });
})();
