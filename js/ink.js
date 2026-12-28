/* The black/green switch, as spilled ink: the new colour bursts out of the switch, small drops fly ahead, and the ink runs over them until the page is covered.
   It wraps the existing switch and does not replace it. With reduced motion, or in a browser without view transitions, the switch works as it always did. */
(() => {
  const TIME = 1150, POINTS = 340, DROPS = 30, TAU = Math.PI * 2, root = document.documentElement;
  if (!document.startViewTransition) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), sheet = document.createElement("style");
  sheet.textContent = `html.ink::view-transition-old(root) { animation: none; } html.ink::view-transition-new(root) { animation: ink-hold ${TIME + 80}ms linear both; mix-blend-mode: normal; } html.ink::view-transition-new(ink-edge) { animation: none; } @keyframes ink-hold { from { opacity: 1; } to { opacity: 1; } }
    .ink-edge { position: fixed; z-index: 2147483000; inset: 0; width: 100vw; height: 100vh; pointer-events: none; view-transition-name: ink-edge; } html.ink::view-transition-new(root) { clip-path: path("M0 0"); }`;
  document.head.append(sheet); const rule = [...sheet.sheet.cssRules].at(-1);
  const smooth = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)), n1 = (v) => v.toFixed(1);
  let replay = false, live = 0;

  function spill(x, y) { // one spill: where every drop goes, and the outline of the ink at a given moment (0 to 1)
    const w = innerWidth, h = innerHeight, far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 150, size = Math.min(1, .55 + w / 2600), wave = [3, 5, 8, 11].map((k, i) => [k, Math.random() * TAU, [.42, .34, .2, .1][i], (Math.random() - .5) * 2]);
    const drops = Array.from({ length: DROPS }, (_, i) => { const reach = .1 + .8 * Math.pow((i + Math.random()) / DROPS, 1.25); let a = 0; for (let n = 0; n < 12; n++) { a = Math.random() * TAU; const px = x + Math.cos(a) * reach * far, py = y + Math.sin(a) * reach * far; if (px > -30 && px < w + 30 && py > -30 && py < h + 30) break; } return { a, reach: reach * far, r: (6 + 24 * Math.pow(Math.random(), 1.8)) * size, late: Math.random() * .1 }; });
    return (t) => {
      const R = far * (t < .16 ? .07 * smooth(t / .16) : .07 + .93 * Math.pow((t - .16) / .84, 1.75)), amp = Math.min(R * .2, 46 * size), rad = new Float32Array(POINTS), band = new Float32Array(POINTS), rough = Math.min(R * .13, 52 * size); let d = "";
      for (let i = 0; i < POINTS; i++) { const a = i / POINTS * TAU; let v = 0; for (const [k, p, s, m] of wave) v += s * Math.sin(k * a + p + m * t * 2); const bulb = (k, p) => Math.pow(.5 + .5 * Math.cos(k * a + p + Math.sin(3 * a + p) * 1.6), .7), lobe = bulb(19, wave[0][1]) * (.55 + .45 * Math.sin(4 * a + wave[1][1])) + .35 * bulb(33, wave[2][1]); rad[i] = R + v * amp + rough * lobe; band[i] = Math.min(R * .45, (19 + 7 * Math.sin(6 * a + wave[2][1])) * size); }
      for (const o of drops) { const go = smooth((t - o.late) / .42), at = o.reach * (1 - Math.pow(1 - go, 1.7)), gap = at - R, r = o.r * smooth((t - o.late) / .14) * smooth(1 + (gap + o.r * .4) / (o.r * 1.6)); if (r < .6) continue;
        d += `M${n1(x + Math.cos(o.a) * at - r)} ${n1(y + Math.sin(o.a) * at)}a${n1(r)} ${n1(r)} 0 1 1 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 1 ${n1(-2 * r)} 0Z`;
        const pull = smooth(1 - gap / (70 * size + r * 2)); if (pull <= 0) continue; const wide = Math.max(r * 1.7, R * TAU / POINTS * 2) / Math.max(20, R), tip = Math.max(0, gap + r * .4) * pull; // the ink reaches out to a drop just before it swallows it
        for (let i = 0; i < POINTS; i++) { const q = turn(i / POINTS * TAU - o.a) / wide; if (Math.abs(q) < 3) rad[i] += tip * Math.exp(-q * q); } }
      const ring = (inset, back) => { const P = (i) => { const k = (i + POINTS) % POINTS, a = k / POINTS * TAU, q = Math.max(0, rad[k] - band[k] * inset); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }, mid = (i) => { const a = P(i), b = P(i + 1); return `${n1((a[0] + b[0]) / 2)} ${n1((a[1] + b[1]) / 2)}`; }, at = (i) => { const p = P(i); return `Q${n1(p[0])} ${n1(p[1])} `; };
        let m = `M${mid(-1)}`; if (back) for (let i = POINTS - 1; i >= 0; i--) m += at(i) + mid(i - 1); else for (let i = 0; i < POINTS; i++) m += at(i) + mid(i); return m + "Z"; };
      return { page: ring(.5), paint: ring(0) + ring(1, true), drops: d }; // the new page shows inside; the paint is the wet edge around it
    };
  }

  document.addEventListener("click", (e) => {
    const button = e.target.closest?.("[data-theme-switch], [data-theme-toggle]"); if (!button || replay || calm.matches || document.hidden) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const b = (button.querySelector(".theme-swatches") || button).getBoundingClientRect(), shape = spill(b.x + b.width / 2, b.y + b.height / 2), me = ++live, color = root.dataset.theme === "forest" ? "#d3bd8a" : "#7fb56b"; // the colour being poured
    document.querySelector(".ink-edge")?.remove(); const edge = document.createElementNS("http://www.w3.org/2000/svg", "svg"); edge.setAttribute("class", "ink-edge"); edge.setAttribute("aria-hidden", "true");
edge.innerHTML = `<g fill="${color}"><path/><path/></g>`; const [paint, drops] = edge.querySelectorAll("path");
    root.classList.add("ink"); rule.style.clipPath = 'path("M0 0")';
    const change = document.startViewTransition(() => { replay = true; document.startViewTransition = undefined; try { button.click(); } finally { delete document.startViewTransition; replay = false; } document.body.append(edge); });
    change.ready.then(() => { const from = performance.now(), box = new DOMMatrix(getComputedStyle(root, "::view-transition-group(ink-edge)").transform), move = box.f || box.e; // on phones the picture of the page can start above the page, behind the address bar
      const step = (now) => { if (me !== live) return; const t = Math.min(1, Math.max(0, now - from) / TIME), d = shape(t); paint.setAttribute("d", d.paint); drops.setAttribute("d", d.drops); rule.style.clipPath = `path("${move ? shift(d.page, box.e, box.f) : d.page}")`; if (t < 1) requestAnimationFrame(step); }; step(from); }).catch(() => {});
    change.finished.finally(() => { edge.remove(); if (me === live) root.classList.remove("ink"); });
  }, true);
  const shift = (d, dx, dy) => d.replace(/([MQ])([^MQaZ]+)/g, (_, c, nums) => c + nums.trim().split(/\s+/).map((v, i) => n1(+v + (i % 2 ? dy : dx))).join(" "));
})();
