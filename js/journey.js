/* Scroll journey: the doorway, the ring of work, the tunnel and the standing title.
   Each scene is pinned by CSS and drawn from its scroll position; scenes off screen do nothing. */
(() => {
  const root = document.documentElement, ring = document.querySelector("[data-ring]"), flight = document.querySelector("[data-flight]"), hero = document.querySelector("[data-opening] .hero");
  if (!ring || !flight || !hero || !CSS.supports("transform-style", "preserve-3d")) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const $ = (q, el = ring) => el.querySelector(q);
  let on = false, W = 0, H = 0, card = 0;

  /* A line-drawn room. Lines run away from you, frames cross them, and small currents travel along the lines. */
  const makeRoom = (canvas) => {
    const c = canvas.getContext("2d"), ACROSS = 10, DOWN = 6, edge = [];
    for (let i = 0; i <= ACROSS; i++) edge.push([i / ACROSS * 2 - 1, -1], [i / ACROSS * 2 - 1, 1]);
    for (let i = 1; i < DOWN; i++) edge.push([-1, i / DOWN * 2 - 1], [1, i / DOWN * 2 - 1]);
    const sparks = Array.from({ length: 16 }, (_, i) => ({ line: (i * 11 + 3) % edge.length, at: (i * .37) % 1, speed: .16 + (i % 5) * .05 }));
    let k = 1;
    return {
      size() { k = Math.min(devicePixelRatio || 1, 1.5); canvas.width = W * k; canvas.height = H * k; },
      draw(t, { travel, far, wall, lift = 0, glow = 1, reach = .5 }) {
        const cx = W / 2, cy = H * (.5 - lift), hw = W * reach, hh = H * reach;
        const px = (p, z) => cx + p[0] * hw / z, py = (p, z) => cy + p[1] * hh / z + lift * H / z;
        c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); c.lineWidth = 1;
        const near = .5;
        const g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(W, H) * .6); g.addColorStop(0, "rgb(211 189 138 / .05)"); g.addColorStop(.25, "rgb(211 189 138 / .2)"); g.addColorStop(1, "rgb(211 189 138 / .34)");
        c.strokeStyle = g; c.beginPath();
        for (const p of edge) { c.moveTo(px(p, near), py(p, near)); c.lineTo(px(p, far), py(p, far)); }
        c.stroke();
        const gap = .7, shift = ((travel % gap) + gap) % gap;
        for (let z = far; z > near; z -= gap) {
          const d = z - shift; if (d <= near) continue;
          c.strokeStyle = `rgb(211 189 138 / ${(.34 * (1 - (d - near) / (far - near)) + .03).toFixed(3)})`;
          c.strokeRect(px([-1], d), py([0, -1], d), 2 * hw / d, 2 * hh / d);
        }
        if (wall) {
          c.strokeStyle = "rgb(211 189 138 / .12)"; c.beginPath();
          for (let i = 0; i <= ACROSS; i++) { const x = i / ACROSS * 2 - 1; c.moveTo(px([x], far), py([0, -1], far)); c.lineTo(px([x], far), py([0, 1], far)); }
          for (let i = 0; i <= DOWN; i++) { const y = i / DOWN * 2 - 1; c.moveTo(px([-1], far), py([0, y], far)); c.lineTo(px([1], far), py([0, y], far)); }
          c.stroke();
        }
        c.lineCap = "round";
        for (const s of sparks) {
          const a = (s.at + t * s.speed * .5 + travel * .05) % 1, u = a < 0 ? a + 1 : a, z = mix(far, near, u * u), z2 = Math.min(far, z + .28 + z * .06), p = edge[s.line];
          c.strokeStyle = `rgb(255 160 86 / ${(glow * Math.sin(u * Math.PI) * .85).toFixed(3)})`; c.lineWidth = Math.min(3, 1.1 + 1.1 / z);
          c.beginPath(); c.moveTo(px(p, z2), py(p, z2)); c.lineTo(px(p, z), py(p, z)); c.stroke();
        }
      },
    };
  };

  /* Scene 1: doorway and ring */
  const stage = $("[data-stage]"), scene = $("[data-scene]"), edge = $("[data-edge]"), title = $("[data-ring-title]"), world = $("[data-world]"), core = $("[data-core]"), bar = $("[data-ring-bar]");
  const items = [...ring.querySelectorAll(".ring-cards li")], links = items.map((li) => $("a", li)), N = items.length, START = 1.2, STEP = .55;
  const count = $("[data-count]"), named = $("[data-now]"), prev = $("[data-prev]"), next = $("[data-next]"), ringRoom = makeRoom($("[data-room]"));
  for (let i = 0; i < 12; i++) { const el = document.createElement("i"); el.className = i === 0 || i === 11 ? "c-face" : "c-side"; el.style.transform = `translateZ(${(i - 5.5) * 2.4}px)`; core.append(el); }
  let active = -1;

  const drawRing = (s, t) => {
    const tall = ease(0, .3, s), wide = ease(.16, .98, s), open = s >= .98;
    ring.classList.toggle("is-open", open); root.classList.toggle("is-past-hero", open);
    hero.style.setProperty("--veil", (.72 * wide).toFixed(3));
    if (!open) {
      const x = Math.max(0, W / 2 * (1 - wide) - 1), y = H / 2 * (1 - tall);
      scene.style.clipPath = `inset(${y.toFixed(1)}px ${x.toFixed(1)}px)`; edge.style.inset = `${y.toFixed(1)}px ${x.toFixed(1)}px`;
      edge.style.opacity = (ease(0, .04, s) * (1 - ease(.8, .98, s))).toFixed(3);
    } else { scene.style.clipPath = ""; edge.style.opacity = 0; }
    const last = START + STEP * (N - 1), leave = ease(last + .15, last + 1.15, s);
    const words = ease(.3, .7, s) * (1 - ease(.95, 1.35, s));
    title.style.opacity = words.toFixed(3); title.style.transform = `scale(${(.7 + .34 * clamp(s / 1.35) + .5 * ease(.95, 1.35, s)).toFixed(4)})`; title.style.visibility = words ? "" : "hidden";

    // Each card lingers at the front for a moment before the next one takes its place.
    const raw = (s - START) / STEP, whole = Math.floor(raw), part = raw - whole, cur = raw < 0 ? raw * 1.5 : whole + mix(part, part * part * (3 - 2 * part), .75);
    const phone = W < 800, R = phone ? W * .74 : Math.min(W * .34, 560), rise = H * (phone ? .2 : .19), TURN = phone ? 58 : 47, arrive = ease(.55, 1.3, s);
    world.style.transform = `translate3d(0, ${(-H * .015).toFixed(1)}px, ${(-R + mix(-1500, 0, arrive) - 700 * leave).toFixed(1)}px) rotateX(${(-3 + 4 * leave).toFixed(2)}deg)`;
    items.forEach((li, i) => {
      const d = i - cur, a = d * TURN, r = a * Math.PI / 180, seen = Math.abs(a) < 200;
      li.style.visibility = seen ? "" : "hidden"; if (!seen) return;
      li.style.transform = `translate3d(${(Math.sin(r) * R).toFixed(1)}px, ${(d * rise).toFixed(1)}px, ${(Math.cos(r) * R).toFixed(1)}px) rotateY(${a.toFixed(2)}deg)`;
      li.style.setProperty("--far", (clamp(.62 * (1 - Math.cos(r)) - .02, 0, .8)).toFixed(3));
      links[i].style.pointerEvents = Math.abs(a) < 70 ? "" : "none";
    });
    core.style.transform = `translate3d(0, ${(Math.sin(t * 1.1) * 8).toFixed(1)}px, 0) rotateY(${(cur * -38 + Math.sin(t * .6) * 9).toFixed(2)}deg)`;
    core.style.opacity = ease(.98, 1.3, s).toFixed(3); // after the words have gone
    bar.style.opacity = ease(1.1, 1.4, s).toFixed(3); bar.style.visibility = s > 1.1 ? "" : "hidden";
    const at = clamp(Math.round(cur), 0, N - 1);
    if (at !== active) { active = at; count.textContent = `${at + 1} / ${N}`; named.textContent = links[at].dataset.name; prev.disabled = at === 0; next.disabled = at === N - 1; }
    ringRoom.draw(t, { travel: s * 1.1, far: 5.2, wall: true, reach: .56, glow: arrive });
  };
  const goTo = (i, behavior = "smooth") => scrollTo({ top: ring.getBoundingClientRect().top + scrollY + (START + STEP * clamp(i, 0, N - 1)) * H, behavior });
  prev.addEventListener("click", () => goTo(active - 1)); next.addEventListener("click", () => goTo(active + 1));
  links.forEach((a, i) => a.addEventListener("focus", () => { if (on && a.matches(":focus-visible")) goTo(i, "instant"); }));

  /* Scene 2: tunnel and title */
  const things = $("[data-things]", flight), words = $("[data-words]", flight), tunnel = makeRoom($("[data-room]", flight));
  const fly = [4, -1, 1, 3, -1, 7, 5, -1, 6].map((n, i) => {
    let el;
    if (n < 0) { el = document.createElement("div"); el.className = "f-mark"; }
    else { el = document.createElement("div"); el.className = links[n].className; el.append(links[n].firstElementChild.cloneNode(true)); }
    things.append(el);
    const a = [-.35, .15, 3.5, .55, 1.6, 2.65, -.95, -1.6, 3.05][i] ;
    return { el, x: Math.cos(a), y: Math.sin(a), z: -1500 - i * 760, tilt: (i % 2 ? 1 : -1) * (38 + i * 5), spin: (i % 3 - 1) * 24 };
  });
  const drawFlight = (s, t) => { // s runs from -1 (coming into view) to 3.8
    const go = s + 1, travel = go * 2600 + Math.max(0, go - 1) * 700, reach = Math.max(W * .42, 230);
    for (const f of fly) {
      const z = f.z + travel, show = z > -5200 && z < 860;
      f.el.style.visibility = show ? "" : "hidden"; if (!show) continue;
      f.el.style.opacity = Math.min(ease(-5200, -3600, z), 1 - ease(640, 860, z)).toFixed(3);
      f.el.style.transform = `translate3d(${(f.x * reach).toFixed(1)}px, ${(f.y * H * .4).toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${(f.tilt * (1 + z / 5200)).toFixed(2)}deg) rotateZ(${(f.spin * (z / 4200)).toFixed(2)}deg)`;
    }
    const up = ease(.7, 2.3, s), away = ease(2.8, 3.8, s);
    words.style.visibility = up ? "" : "hidden";
    words.style.opacity = (ease(.7, 1, s) * (1 - .75 * away)).toFixed(3);
    words.style.transform = `translate3d(0, ${(mix(24, 0, up) - 10 * away).toFixed(2)}vh, ${(-140 * away).toFixed(1)}px) rotateX(${(mix(79, 0, up)).toFixed(2)}deg) scale(${mix(1.25, 1, up).toFixed(4)}, ${mix(1.7, 1, up).toFixed(4)})`;
    tunnel.draw(t, { travel: go * 5, far: 26, wall: false, lift: .06, reach: .62 });
  };

  /* One loop for both, running only while a scene is on screen */
  const parts = [{ el: ring, stage, draw: drawRing, now: 0 }, { el: flight, stage: $("[data-stage]", flight), draw: drawFlight, now: 0 }];
  let raf = 0, before = 0;
  const loop = (ms) => {
    const dt = Math.max(.004, Math.min(.05, (ms - before) / 1000)); before = ms; raf = 0;
    if (!on) return;
    let any = false;
    for (const p of parts) if (p.live) {
      any = true;
      const goal = -p.el.getBoundingClientRect().top / H;
      p.now = Math.abs(goal - p.now) > 2 ? goal : p.now + (goal - p.now) * (1 - Math.exp(-dt * 18)); // evens out touch scrolling
      if (Math.abs(goal - p.now) < .0005) p.now = goal;
      p.draw(p.now, ms / 1000);
    }
    if (any) raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (on && !raf && parts.some((p) => p.live)) { before = performance.now(); raf = requestAnimationFrame(loop); } };
  const see = new IntersectionObserver((list) => { for (const e of list) { const p = parts.find((x) => x.el === e.target); if (e.isIntersecting && !p.live) p.now = -p.el.getBoundingClientRect().top / (H || 1); p.live = e.isIntersecting; } wake(); });
  parts.forEach((p) => see.observe(p.el));

  const setup = () => {
    // The hero has a "scroll" mode of its own that makes it taller, and very short screens cannot hold the scenes.
    on = !calm.matches && innerHeight >= 560 && innerWidth >= 300 && !$(".li-track.is-scroll", hero);
    root.classList.toggle("is-journey", on);
    if (!on) { root.classList.remove("is-past-hero"); hero.style.removeProperty("--veil"); [scene, edge, title, world, core, bar, ...items, ...links].forEach((el) => el.removeAttribute("style")); return; }
    const w = stage.clientWidth, h = stage.clientHeight;
    if (w !== W || h !== H) {
      W = w; H = h; card = Math.round(W < 800 ? Math.min(W * .6, H * .36) : Math.min(H * .44, W * .27));
      root.style.setProperty("--card", card + "px"); root.style.setProperty("--core", Math.round(Math.min(W * (W < 800 ? .56 : .24), 340)) + "px");
      ringRoom.size(); tunnel.size();
    }
    parts.forEach((p) => { p.now = -p.el.getBoundingClientRect().top / H; p.draw(p.now, performance.now() / 1000); });
    wake();
  };
  setup();
  addEventListener("resize", setup); calm.addEventListener("change", setup);
  new MutationObserver(setup).observe($(".li-track", hero), { attributes: true, attributeFilter: ["class"] });
})();
