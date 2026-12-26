/* Footer hands and arrival. The hands are drawn as characters from one small picture, the way the owner's earlier
   footer did it (js/shared.js in the portfolio repository): same character ramp, same idea of hover sparks. */
(() => {
  const footer = document.querySelector("[data-footer]");
  if (!footer) return;
  const CHARS = "........:::=+xX#0369", SKIP = CHARS.lastIndexOf("."), INK = "#c9531c", SPARK = "#ff7a2b";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const hover = matchMedia("(hover: hover) and (pointer: fine)");
  const hands = [...footer.querySelectorAll("[data-footer-hand]")];
  const picture = new Image();
  let views = [], raf = 0, seen = false;

  // The big line: each letter floats on its own when the pointer touches it, then settles back.
  const letters = [];
  footer.querySelectorAll(".footer-line").forEach((line, row) => {
    line.replaceChildren(...[...line.textContent].map((char, n) => {
      const el = document.createElement("i");
      el.textContent = char; el.style.setProperty("--n", n + row * 7); // the order in which they rise
      if (char.trim()) letters.push({ el, lift: 0, until: 0, beat: letters.length * 1.7 });
      return el;
    }));
  });
  let floating = 0, last = 0, under = null; // under: the letter the mouse is resting on
  const float = (now) => {
    const step = Math.min(now - last, 50); last = now;
    let busy = false;
    letters.forEach((l) => {
      const held = l === under || l.until > now;
      if (!held && !l.lift) return;
      l.lift += ((held ? 1 : 0) - l.lift) * (1 - Math.exp(-step / (held ? 130 : 420)));
      if (!held && l.lift < .004) { l.lift = 0; l.el.style.transform = ""; return; }
      busy = true;
      const sway = now / 1000 * 2.6 + l.beat;
      l.el.style.transform = `translate(${(Math.cos(sway * .8) * .012 * l.lift).toFixed(4)}em, ${(-(.12 + Math.sin(sway) * .04) * l.lift).toFixed(4)}em) rotate(${(Math.sin(sway * .7) * 3.2 * l.lift).toFixed(2)}deg)`;
    });
    floating = busy ? requestAnimationFrame(float) : 0;
  };
  const touch = (event) => {
    if (calm.matches) return;
    const { clientX: x, clientY: y } = event, now = performance.now();
    under = null;
    letters.forEach((l) => { // measured where the letter rests, so it cannot float away from under the pointer
      const line = l.el.parentElement, box = line.getBoundingClientRect(), left = box.left + l.el.offsetLeft - line.offsetLeft;
      if (x >= left && x < left + l.el.offsetWidth && y >= box.top && y < box.bottom) { l.until = now + (event.pointerType === "mouse" ? 500 : 1100); if (event.pointerType === "mouse") under = l; }
    });
    if (!floating && letters.some((l) => l.until > now)) { last = now; floating = requestAnimationFrame(float); }
  };
  const title = footer.querySelector("h2");
  title?.addEventListener("pointermove", touch, { passive: true });
  title?.addEventListener("pointerdown", touch, { passive: true });
  title?.addEventListener("pointerleave", () => { under = null; });

  const build = () => {
    views = hands.map((wrap, side) => {
      const canvas = wrap.firstElementChild, w = wrap.clientWidth, h = wrap.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      const cols = Math.round(w / Math.max(6, Math.min(9, w / 60))), cw = w / cols, rows = Math.round(h / cw), ch = h / rows;
      const small = document.createElement("canvas"); small.width = cols; small.height = rows;
      const sample = small.getContext("2d", { willReadFrequently: true });
      if (!side) { // the picture has its thumb on the left, so the left hand is the mirrored one: thumbs face each other
        sample.translate(cols, 0); sample.scale(-1, 1); }
      sample.drawImage(picture, 0, 0, cols, rows);
      const px = sample.getImageData(0, 0, cols, rows).data, cells = new Map();
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `500 ${(ch * .95).toFixed(1)}px "DM Mono", monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = INK;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const k = (y * cols + x) * 4, light = (px[k] + px[k + 1] + px[k + 2]) / 765;
        const index = Math.min(CHARS.length - 1, Math.floor((1 - light) * CHARS.length));
        if (index <= SKIP) continue;
        cells.set(y * cols + x, { x, y, char: CHARS[index], until: 0 });
        ctx.fillText(CHARS[index], (x + .5) * cw, (y + .5) * ch);
      }
      return { canvas, ctx, cells, cols, rows, cw, ch, lit: new Set() };
    });
  };

  const paint = (v, c, on) => {
    v.ctx.clearRect(c.x * v.cw, c.y * v.ch, v.cw, v.ch);
    if (on) { v.ctx.fillStyle = SPARK; v.ctx.fillRect(c.x * v.cw, c.y * v.ch, v.cw, v.ch); }
    v.ctx.fillStyle = on ? "#140a05" : INK;
    v.ctx.fillText(c.char, (c.x + .5) * v.cw, (c.y + .5) * v.ch);
  };
  const cool = (t) => {
    raf = 0; let busy = false;
    views.forEach((v) => v.lit.forEach((c) => { if (c.until <= t) { paint(v, c, false); v.lit.delete(c); } else busy = true; }));
    if (busy) raf = requestAnimationFrame(cool);
  };
  footer.addEventListener("pointermove", (event) => {
    if (calm.matches || !hover.matches) return;
    const box = footer.getBoundingClientRect(), t = performance.now();
    hands.forEach((hand) => { hand.style.setProperty("--dx", `${((event.clientX - box.left) / box.width - .5) * 14}px`); hand.style.setProperty("--dy", `${((event.clientY - box.top) / box.height - .5) * 10 + 5}px`); });
    views.forEach((v) => {
      const r = v.canvas.getBoundingClientRect();
      let x = Math.floor((event.clientX - r.left) / v.cw), y = Math.floor((event.clientY - r.top) / v.ch);
      if (x < 0 || y < 0 || x >= v.cols || y >= v.rows) return;
      for (let step = 0; step < 10; step++) { // a spark wanders through neighbouring characters
        const c = x >= 0 && x < v.cols && v.cells.get(y * v.cols + x);
        if (c) { c.until = t + 320 + step * 14; if (!v.lit.has(c)) { v.lit.add(c); paint(v, c, true); } }
        x += Math.floor(Math.random() * 3) - 1; y += Math.floor(Math.random() * 3) - 1;
      }
    });
    if (!raf) raf = requestAnimationFrame(cool);
  }, { passive: true });

  /* The big line comes up out of the ground once it is really in view, and again on every new visit to it. The rise uses `translate`, the floating uses `transform`, so they never disturb each other. */
  if (title) new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && entry.intersectionRatio >= .45) title.classList.add("is-up");
    else if (!entry.isIntersecting) title.classList.remove("is-up", "is-settled");
  }, { threshold: [0, .45] }).observe(title);
  title?.addEventListener("transitionend", (event) => { if (event.propertyName === "translate" && event.target === letters[letters.length - 1].el && title.classList.contains("is-up")) title.classList.add("is-settled"); }); // from here a floating letter may lean below its line

  const arm = () => footer.classList.toggle("is-armed", !calm.matches);
  arm(); calm.addEventListener("change", arm);
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && entry.intersectionRatio >= .18) footer.classList.add("is-in");
    else if (!entry.isIntersecting) footer.classList.remove("is-in"); // plays again next time
  }, { threshold: [0, .18] }).observe(footer);

  let width = 0;
  const draw = () => { if (!seen || !hands[0].clientWidth || hands[0].clientWidth === width) return; width = hands[0].clientWidth; build(); };
  picture.addEventListener("load", () => { (document.fonts?.ready ?? Promise.resolve()).then(() => { seen = true; draw(); }); });
  const near = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) return; near.disconnect(); picture.src = "images/hand-left.jpg"; }, { rootMargin: "1200px" }); near.observe(footer); // only fetched on the way down
  addEventListener("resize", draw);
})();

/* The next page is fetched as soon as the pointer rests on its link (or a finger touches it), so it opens without the wait. Only pages of this site; nothing on a data-saving connection. */
(() => {
  if (top !== self || navigator.connection?.saveData) return;
  const done = new Set([location.pathname]);
  const fetchPage = (event) => {
    const a = event.target.closest?.("a[href]"); if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    const u = new URL(a.href); if (u.origin !== location.origin || done.has(u.pathname) || !/(\/|\.html)$/.test(u.pathname)) return;
    done.add(u.pathname); const l = document.createElement("link"); l.rel = "prefetch"; l.href = u.pathname + u.search; document.head.append(l);
  };
  for (const type of ["pointerover", "touchstart", "focusin"]) document.addEventListener(type, fetchPage, { passive: true });
})();
