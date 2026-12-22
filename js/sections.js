/* Services, Selected work, About and the case study: reveal once, run drawings only on screen, grow the timeline with scrolling.
   Without this file everything is simply visible and still. */
(() => {
  const root = document.documentElement, rises = document.querySelectorAll(".pf-rise");
  if (!rises.length || !("IntersectionObserver" in window)) return;
  root.classList.add("pf-js");
  const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add("is-in"); seen.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  rises.forEach((el) => { seen.observe(el); el.addEventListener("focusin", () => el.classList.add("is-in")); });
  const live = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle("pf-live", e.isIntersecting)));
  document.querySelectorAll(".pf-art, .pf-arch").forEach((el) => live.observe(el));

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const quote = document.querySelector("[data-pf-words]");
  if (quote) {
    const words = quote.textContent.trim().split(/\s+/).map((w) => { const s = document.createElement("span"); s.textContent = w; return s; });
    quote.replaceChildren(...words.flatMap((w, i) => (i ? [" ", w] : [w])));
    let on = false, wait = false;
    const light = () => { wait = false; const r = quote.getBoundingClientRect(), n = (innerHeight * .86 - r.top) / (r.height + innerHeight * .22) * words.length; words.forEach((w, i) => w.classList.toggle("is-lit", i < n)); };
    new IntersectionObserver(([e]) => { on = e.isIntersecting; light(); }).observe(quote);
    addEventListener("scroll", () => { if (on && !wait) { wait = true; requestAnimationFrame(light); } }, { passive: true });
  }

  const time = document.querySelector("[data-pf-time]");
  if (!time) return;
  let queued = false, near = false;
  const draw = () => { queued = false; const r = time.getBoundingClientRect(); time.style.setProperty("--far", Math.min(1, Math.max(0, (innerHeight * .72 - r.top) / r.height)).toFixed(3)); };
  const ask = () => { if (near && !queued) { queued = true; requestAnimationFrame(draw); } };
  new IntersectionObserver(([e]) => { near = e.isIntersecting; draw(); }).observe(time);
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
})();
