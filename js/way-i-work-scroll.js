/* Scroll scene for "Inside the way I work": the section holds still while scrolling moves the visitor into the studio.
   Timing follows the owner's screen recording. Stage content and controls stay in way-i-work.js. */
(() => {
  const section = document.querySelector("#way-of-work");
  const experience = section?.querySelector("[data-way-work]");
  const stage = section?.querySelector("[data-work-stage]");
  const intro = section?.querySelector("[data-work-intro]");
  const portal = section?.querySelector("#connection-portal");
  const card = portal?.querySelector("[data-portal]");
  if (!experience || !intro || !card) return;

  const layers = [...section.querySelectorAll("[data-depth]")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const wide = matchMedia("(min-width: 1200px)");
  const zones = [["understand", 0, false], ["understand", .17, true], ["build", .42, true], ["refine", .67, true], ["refine", .92, false]];
  let on = false, zone = -1, now = 0, frame = 0, last = 0, route = "";
  const lit = section.querySelectorAll(".stage-route-lit"), selectors = section.querySelector(".stage-selectors");

  // The studio picture fills the screen throughout. The camera starts beside the desk, glides to the monitors, then moves slowly closer.
  const full = section.querySelector("[data-studio-full]"), fullIn = section.querySelector("[data-studio-in]"), dim = section.querySelector("[data-studio-dim]");
  const showPicture = (at, p, rise) => {
    const side = 1 - ease(0, .19, p), big = wide.matches;
    full.style.transform = big ? "none" : `scale(${(1 + .42 * side).toFixed(4)})`; // on phones it also covers the space the text panel needs later
    fullIn.style.transform = `translate3d(${((big ? 1.5 + 8 * side : 0) + (.5 - at) * 1.4).toFixed(3)}%, 0, 0) scale(${(1.06 + (big ? .14 : 0) * side + .035 * ease(.17, 1, p)).toFixed(4)})`;
    dim.style.opacity = (.62 * rise).toFixed(3);
  };

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (from, to, v) => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };
  const track = () => section.offsetHeight - stage.offsetHeight; // steady while a phone browser's address bar slides
  const target = () => clamp(-section.getBoundingClientRect().top / track());

  const SCENE = .76; // share of the scroll spent in the studio; the rest belongs to the portal
  const goTo = (share, behavior = "smooth") => scrollTo({ top: section.getBoundingClientRect().top + scrollY + track() * share, behavior });

  const draw = (progress) => {
    const p = clamp(progress / SCENE), rise = ease(.74, .88, progress);
    card.style.opacity = rise.toFixed(3);
    card.style.transform = rise === 1 ? "none" : `perspective(1100px) translate3d(0, ${(70 * (1 - rise)).toFixed(1)}px, ${(-420 * (1 - rise)).toFixed(1)}px) rotateX(${(-16 * (1 - rise)).toFixed(2)}deg)`;
    section.classList.toggle("is-portal", rise > .5);
    if (full) showPicture(progress, p, rise);

    const arrive = ease(.01, .16, p), travel = ease(.12, .92, p), leave = ease(.92, 1, p);
    const near = wide.matches ? 1 : .55; // smaller movement where there is less room
    const turn = (ease(.17, .42, p) - .5) * 5 * arrive - ease(.6, .8, p) * 5; // slow look from one side to the other
    const z = {
      wall: -520 + 130 * arrive + 190 * travel - 160 * leave,
      far: -300 + 260 * p,
      grid: -170 + 110 * arrive + 60 * travel - 60 * leave,
      art: -900 * (1 - arrive) + (95 * travel - 150 * leave) * near,
      monitors: -900 * (1 - arrive) + (24 * arrive + 95 * travel - 156 * leave) * near,
      nodes: wide.matches ? -70 + 40 * arrive + 30 * travel : 0,
      near: -200 + 760 * p,
    };
    const cards = ease(.09, .17, p); // the three stage cards and their line arrive after the title
    const shown = { wall: .25 * arrive + .75 * travel, art: arrive, monitors: arrive, nodes: wide.matches ? cards : cards * (1 - rise) };
    section.classList.toggle("is-title", cards < .5);
    const lift = wide.matches ? -.075 * innerHeight * rise : 0; // keeps the monitors above the portal
    layers.forEach((el) => {
      const k = el.dataset.depth, flat = k === "nodes" || k === "far" || k === "near";
      const shift = wide.matches && (k === "art" || k === "monitors") ? 24 * travel : 0;
      el.style.transform = `translate3d(${shift}px, ${(k === "far" || k === "near" ? 0 : lift).toFixed(1)}px, ${z[k].toFixed(1)}px)` + (flat ? "" : ` rotateY(${(turn * near).toFixed(2)}deg)`);
      if (k in shown) el.style.opacity = shown[k].toFixed(3);
    });
    const gone = ease(.07, .13, p);
    intro.style.opacity = (1 - gone).toFixed(3);
    intro.style.transform = `translateY(${(-18 * gone).toFixed(1)}px)`;
    intro.style.visibility = gone === 1 ? "hidden" : "";

    // The line reaches each box as its stage opens: Build sits 72% of the way along the wide layout, halfway on phones.
    const middle = wide.matches ? .72 : .5;
    const along = (middle * ease(.17, .42, p) + (1 - middle) * ease(.42, .67, p)).toFixed(3);
    if (along !== route) { // set only on the line itself, so the rest of the scene is not restyled on every frame
      route = along;
      if (wide.matches) lit.forEach((el) => { el.style.strokeDashoffset = (1 - along).toFixed(3); });
      else selectors.style.setProperty("--route", along);
    }

    // Only speak up when a boundary is crossed, so a visitor's own click or close is respected in between.
    const next = zones.findLastIndex(([, start]) => p >= start);
    if (next !== zone) {
      zone = next;
      experience.dispatchEvent(new CustomEvent("way-work:set", { detail: { stage: zones[next][0], open: zones[next][2] } }));
    }
  };

  const tick = (time) => {
    const goal = target(), dt = Math.min(.05, last ? (time - last) / 1000 : 1 / 60); last = time;
    now += (goal - now) * (1 - Math.exp(-dt * 20)); // follows the scroll closely, at the same pace on any screen
    if (Math.abs(goal - now) < .0004) now = goal;
    draw(now);
    frame = now === goal ? (last = 0) : requestAnimationFrame(tick);
  };
  const wake = () => { if (on && !frame) frame = requestAnimationFrame(tick); };

  const stars = () => section.querySelectorAll(".studio-stars").forEach((el) => {
    const close = el.dataset.depth === "near";
    let seed = close ? 7 : 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const dots = Array.from({ length: close ? 16 : 130 }, () =>
      `<circle cx="${(rnd() * 1600).toFixed()}" cy="${(rnd() * 1000).toFixed()}" r="${(close ? 1.4 + rnd() : .5 + rnd() * .8).toFixed(1)}" opacity="${(.3 + rnd() * .5).toFixed(2)}"/>`).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" fill="${close ? "#d3bd8a" : "#f0ece5"}">${dots}</svg>`;
    el.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  });

  const setup = () => {
    route = "";
    const should = !calm.matches && innerWidth >= 350 && innerHeight >= (wide.matches ? 640 : 600);
    if (!should) section.querySelectorAll("[data-still]").forEach((img) => { img.src = img.dataset.still; img.removeAttribute("data-still"); }); // the small desk, only when the section stands still
    if (should !== on) {
      on = should;
      section.classList.toggle("is-immersive", on);
      if (on) { stars(); zone = -1; now = target(); draw(now); }
      else {
        cancelAnimationFrame(frame); frame = 0;
        section.classList.remove("is-portal", "is-title");
        route = "";
        [...layers, intro, card, ...lit, ...(full ? [full, fullIn, dim] : [])].forEach((el) => el.removeAttribute("style"));
        experience.dispatchEvent(new CustomEvent("way-work:set", { detail: { stage: "build", open: true } }));
      }
    }
    if (on && !frame) draw(now);
    wake();
  };

  section.querySelector("[data-work-enter]").addEventListener("click", () => {
    goTo(.29 * SCENE);
    experience.querySelector('[data-stage-trigger="understand"]').focus({ preventScroll: true });
  });
  // The portal only exists at the end of the scene, so links and keyboard focus have to travel there.
  document.querySelectorAll('a[href="#connection-portal"]').forEach((link) => link.addEventListener("click", (event) => {
    if (!on || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    history.pushState(null, "", link.hash);
    goTo(.95);
    portal.focus({ preventScroll: true });
  }));
  portal.addEventListener("focusin", () => { if (on && target() < .88) goTo(.95); });
  experience.querySelectorAll("[data-stage-trigger]").forEach((control) => control.addEventListener("focus", () => {
    const stop = { understand: .29, build: .54, refine: .79 }[control.dataset.stageTrigger];
    if (on && (section.classList.contains("is-portal") || section.classList.contains("is-title")) && control.matches(":focus-visible")) goTo(stop * SCENE);
  }));
  const land = () => { if (on && location.hash === "#connection-portal") { goTo(.95, "instant"); now = target(); draw(now); } };
  // Unpack the drawing before the visitor gets here, and only run the moving dot while the section is close.
  addEventListener("load", () => section.querySelectorAll(on && full ? ".studio-shot" : ".desk-shot").forEach((img) => { img.loading = "eager"; img.decode?.().catch(() => {}); }), { once: true });
  new IntersectionObserver(([entry]) => section.classList.toggle("is-near", entry.isIntersecting)).observe(section);
  addEventListener("popstate", land);
  if (document.readyState === "complete") land(); else addEventListener("load", () => setTimeout(land), { once: true });
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", setup);
  calm.addEventListener("change", setup);
  wide.addEventListener("change", setup);
  setup();
})();
