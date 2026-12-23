/* Soft glide for the mouse wheel and trackpad: the page eases to where you scrolled instead of jumping there.
   Touch screens keep their own scrolling, and so do keys, links, zooming and anything with its own scroll bar. */
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), PACE = 6.5;
  let goal = 0, at = 0, raf = 0, last = 0;
  const end = () => document.documentElement.scrollHeight - innerHeight;
  const own = (el, dy) => { // something inside the page that can still scroll this way itself
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY) && (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)) return true;
    }
    return false;
  };
  const step = (t) => {
    const dt = Math.max(.004, Math.min(.05, (t - last) / 1000)); last = t; // never backwards: the first frame can be stamped before the wheel turned
    if (Math.abs(scrollY - at) > 3) { raf = 0; return; } // something else moved the page: let it
    at += (goal - at) * (1 - Math.exp(-dt * PACE));
    if (Math.abs(goal - at) < .5) at = goal;
    scrollTo({ top: at, behavior: "instant" });
    if (at !== goal) raf = requestAnimationFrame(step); else raf = 0;
  };
  addEventListener("wheel", (e) => {
    if (calm.matches || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY || own(e.target, e.deltaY)) return;
    e.preventDefault();
    const dy = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1);
    if (!raf) { goal = at = scrollY; last = performance.now(); }
    goal = Math.max(0, Math.min(end(), goal + dy));
    if (!raf) raf = requestAnimationFrame(step);
  }, { passive: false });
})();
