/* Short scroll scene for "How I work" on work.html. Stage text and clicks stay in way-i-work.js. */
(() => {
  const section = document.querySelector("[data-work-process]");
  const experience = section?.querySelector("[data-way-work]");
  const track = section?.querySelector("[data-work-track]");
  if (!experience || !track) return;

  const art = section.querySelector(".studio-art"), selectors = section.querySelector(".stage-selectors");
  const lit = section.querySelectorAll(".stage-route-lit");
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), wide = matchMedia("(min-width: 1200px)");
  const stages = [["understand", 0], ["build", .36], ["refine", .7]]; // where each stage opens along the hold
  let on = false, stage = -1, frame = 0, line = "", desk = "";

  const ease = (from, to, v) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };
  const draw = () => {
    frame = 0;
    if (!on) return;
    const top = track.getBoundingClientRect().top, p = Math.min(1, Math.max(0, -top / (track.offsetHeight - innerHeight)));
    const size = (.86 + .14 * ease(.75, 0, top / innerHeight)).toFixed(3);
    if (size !== desk) art.style.setProperty("--desk", desk = size);

    // The line reaches each box as its stage opens: Build sits 72% of the way along the wide layout, halfway on phones.
    const middle = wide.matches ? .72 : .5;
    const along = (middle * ease(.1, .36, p) + (1 - middle) * ease(.44, .7, p)).toFixed(3);
    if (along !== line) {
      line = along;
      lit.forEach((el) => { el.style.strokeDashoffset = (1 - along).toFixed(3); });
      selectors.style.setProperty("--route", along);
    }
    // Only when a boundary is crossed, so a visitor's own click or close is respected in between.
    const next = stages.findLastIndex(([, start]) => p >= start);
    if (next !== stage) {
      stage = next;
      experience.dispatchEvent(new CustomEvent("way-work:set", { detail: { stage: stages[next][0], open: true } }));
    }
  };
  const wake = () => { if (on && !frame) frame = requestAnimationFrame(draw); };

  const setup = () => {
    on = !calm.matches && innerWidth >= 350 && innerHeight >= (wide.matches ? 640 : 740);
    section.classList.toggle("is-immersive", on);
    stage = -1; line = desk = "";
    if (on) return draw();
    art.style.removeProperty("--desk"); selectors.style.removeProperty("--route");
    lit.forEach((el) => el.removeAttribute("style"));
    experience.dispatchEvent(new CustomEvent("way-work:set", { detail: { stage: "understand", open: true } }));
  };

  new IntersectionObserver(([entry]) => section.classList.toggle("is-near", entry.isIntersecting)).observe(section);
  addEventListener("load", () => section.querySelectorAll("img").forEach((img) => { img.loading = "eager"; img.decode?.().catch(() => {}); }), { once: true });
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", setup);
  calm.addEventListener("change", setup);
  setup();
})();
