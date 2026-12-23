/* Pointing at TAIWO or PHILIP floats that whole word; the tagline, title and headline float letter by letter around the pointer, one line at a time. Untouched, a slow light drifts across them.
   Reduced motion: still text with a soft glow. Without JavaScript: plain text. */
(async () => {
  const stage = document.querySelector(".li-stage"), name = document.querySelector("#hero-name"), promise = document.querySelector(".hero-promise");
  const tagline = document.querySelector(".hero-tagline"), role = document.querySelector(".hero-role");
  if (!stage || !name || !promise) return;
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);

  // Split a line into letters, keeping words whole and the typeface's own spacing between letters.
  const split = (box) => {
    const text = box.textContent, node = box.firstChild, range = document.createRange(), size = parseFloat(getComputedStyle(box).fontSize);
    const lefts = [...text].map((_, i) => { range.setStart(node, i); range.setEnd(node, i + 1); return range.getBoundingClientRect().left; });
    const letters = []; let at = 0;
    box.replaceChildren(...text.split(/( )/).map((part) => {
      if (part === " ") { at++; return " "; }
      const word = document.createElement("span"); word.className = "hero-word";
      [...part].forEach((char) => { const el = document.createElement("span"); el.className = "hero-letter"; el.textContent = char; word.append(el); letters.push({ el, i: at++, first: !word.children[1] }); });
      return word;
    }));
    const now = letters.map((l) => l.el.getBoundingClientRect().left);
    letters.forEach((l, k) => { if (!l.first) l.el.style.marginLeft = `${(((lefts[l.i] - lefts[l.i - 1]) - (now[k] - now[k - 1])) / size).toFixed(4)}em`; });
    return letters;
  };

  name.setAttribute("aria-label", name.textContent.trim());
  const rows = [...name.children].map((row) => { const letters = split(row); row.setAttribute("aria-hidden", "true"); return letters; });
  const line = (box) => { // screen readers get the plain sentence, not loose letters
    const spoken = document.createElement("span"), shown = document.createElement("span");
    spoken.className = "li-sr"; spoken.textContent = shown.textContent = box.textContent; shown.setAttribute("aria-hidden", "true");
    box.replaceChildren(spoken, shown);
    return split(shown);
  };
  const groups = [
    { box: name, words: [...name.children], letters: rows.flatMap((row, w) => row.map((l) => ({ ...l, w }))), lift: .075, sway: .035, tilt: 5, grow: .035, reach: 1 },
    { box: promise, letters: line(promise), lift: .26, sway: .1, tilt: 10, grow: .1, reach: 2.6 },
    ...(role ? [{ box: role, letters: line(role), lift: .3, sway: .1, tilt: 9, grow: .08, reach: 2.6 }] : []),
    ...(tagline ? [{ box: tagline, letters: line(tagline), lift: .36, sway: .12, tilt: 9, grow: .08, reach: 3 }] : []),
  ];

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const pause = document.querySelector("[data-li-pause]");
  const pointer = { x: 0, y: 0, on: 0, until: 0 };
  let seen = true, frame = 0, last = 0, clock = 0;

  const measure = () => groups.forEach((g) => {
    g.size = parseFloat(getComputedStyle(g.box).fontSize); g.width = g.box.offsetWidth;
    g.letters.forEach((l) => { l.x = l.el.offsetLeft + l.el.offsetWidth / 2; l.y = l.el.offsetTop + l.el.offsetHeight / 2; l.up ??= 0; l.turn ??= 0; l.glow ??= 0; });
  });

  const draw = (now) => {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const idle = pause?.dataset.paused !== "true";
    if (idle) clock += dt;
    if (pointer.until && now > pointer.until) { pointer.on = 0; pointer.until = 0; }
    let active = null, gap = Infinity; // only the line nearest the pointer floats
    groups.forEach((g) => { g.at = g.box.getBoundingClientRect(); const far = Math.max(g.at.top - pointer.y, pointer.y - g.at.bottom, 0); if (far < gap) { gap = far; active = g; } });
    groups.forEach((g, n) => {
      const at = g.at, reach = g.size * g.reach;
      const follow = 1 - Math.exp(-dt * (g.words ? 5 : 9)); // a whole word rises more gently than a single letter
      const held = g.words && pointer.on ? g.words.findIndex((word) => { const b = word.getBoundingClientRect(); return pointer.x >= b.left && pointer.x <= b.right && pointer.y >= b.top && pointer.y < b.bottom; }) : -1;
      const sweep = ((clock / 5.5 + [0, .82, .9, .1][n]) % 1) * 1.7 - .35; // the drifting light, with a rest between passes
      g.letters.forEach((l, i) => {
        const dx = pointer.x - at.left - l.x, dy = pointer.y - at.top - l.y;
        const near = g.words ? +(l.w === held) : (g === active) * pointer.on * Math.exp(-(dx * dx + dy * dy) / (reach * reach));
        const light = idle ? Math.exp(-(((l.x + l.y * .35) / g.width - sweep) ** 2) / .012) : 0;
        const wave = g.words ? Math.sin(now / 620 + i * .55) : Math.sin(now / 420 + i * .8);
        l.up += (-g.size * (near * (g.lift + g.sway * wave) + light * .025) - l.up) * follow;
        l.turn += (near * g.tilt * (g.words ? Math.cos(now / 620 + i * .55) * .35 : Math.max(-1, Math.min(1, -dx / reach)) + wave * .35) - l.turn) * follow;
        l.glow += (Math.min(1, near + light * .6) - l.glow) * follow;
        const move = Math.abs(l.up) < .05 && Math.abs(l.turn) < .05 ? "none" : `translate3d(0, ${l.up.toFixed(2)}px, 0) rotate(${l.turn.toFixed(2)}deg) scale(${(1 + g.grow * Math.min(1, -l.up / (g.size * g.lift))).toFixed(3)})`;
        const glow = (Math.round(l.glow * 25) / 25).toFixed(2);
        if (move !== l.move) l.el.style.transform = l.move = move;
        if (glow !== l.shine) l.el.style.setProperty("--glow", l.shine = glow);
      });
    });
  };
  const run = () => {
    const should = seen && !document.hidden && !calm.matches;
    if (should && !frame) { last = performance.now(); frame = requestAnimationFrame(draw); }
    if (!should && frame) { cancelAnimationFrame(frame); frame = 0; }
    if (calm.matches) groups.forEach((g) => g.letters.forEach((l) => { l.el.style.transform = l.move = "none"; l.el.style.setProperty("--glow", l.shine = "0"); }));
  };

  const point = (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.on = 1; pointer.until = e.pointerType === "touch" ? performance.now() + 1400 : 0; };
  stage.addEventListener("pointermove", point, { passive: true });
  stage.addEventListener("pointerdown", point, { passive: true });
  stage.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") pointer.on = 0; });
  document.addEventListener("visibilitychange", run);
  calm.addEventListener("change", run);
  new ResizeObserver(measure).observe(name.parentElement);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(name);
  measure(); run();
})();
