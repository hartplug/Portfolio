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

  footer.querySelectorAll(".footer-line").forEach((line, row) => {
    let i = row * 6;
    line.replaceChildren(...[...line.textContent].map((char) => {
      const el = document.createElement("i");
      el.textContent = char; el.style.setProperty("--i", i++);
      return el;
    }));
  });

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

  const arm = () => footer.classList.toggle("is-armed", !calm.matches);
  arm(); calm.addEventListener("change", arm);
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && entry.intersectionRatio >= .18) footer.classList.add("is-in");
    else if (!entry.isIntersecting) footer.classList.remove("is-in"); // plays again next time
  }, { threshold: [0, .18] }).observe(footer);

  let width = 0;
  const draw = () => { if (!seen || !hands[0].clientWidth || hands[0].clientWidth === width) return; width = hands[0].clientWidth; build(); };
  picture.addEventListener("load", () => { (document.fonts?.ready ?? Promise.resolve()).then(() => { seen = true; draw(); }); });
  picture.src = "images/hand-left.jpg";
  addEventListener("resize", draw);
})();
