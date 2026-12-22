/* The footer's studio mark in 3D. Without this script, or with reduced motion, footer.css shows it as a still picture. */
(() => {
  const mark = document.querySelector(".foot-mark"), seal = mark?.closest(".foot-seal"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (!mark || !CSS.supports("transform-style", "preserve-3d")) return;
  const LAYERS = 16, STEP = .5; // thickness of the metal: layers x pixels
  const LINES = ["M325 427.5H394L430 463H486", "M361 463H391L408 481H488", "M406 390.5V425L434 453H473", "M361 508.5H391L408 490.5H488", "M325 544H394L430 508.5H486", "M406 581V546.5L434 518.5H473"];
  const words = [...seal.querySelectorAll(".foot-by, .foot-name, .foot-tag")]; // the three lines float too, softer and a beat behind the symbol
  let body, shadow, shine, raf = 0, last = 0, live = false, touchTimer = 0;
  const now = { x: 0, y: 0, lift: 0 }, speed = { x: 0, y: 0, lift: 0 }, goal = { x: 0, y: 0, lift: 0 };

  const build = () => {
    const el = (name) => { const i = document.createElement("i"); i.className = name; return i; };
    shadow = el("fm-shadow"); body = el("fm-body"); shine = el("fm-shine");
    for (let n = LAYERS; n > 0; n--) { const d = el("fm-depth"); d.style.transform = `translateZ(${-n * STEP}px)`; body.append(d); }
    body.append(el("fm-face"), el("fm-sweep"), shine);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("class", "fm-pulse"); svg.setAttribute("viewBox", "313 358 580 248");
    svg.innerHTML = ["", ' transform="matrix(-1 0 0 1 1206 0)"'].map((side, s) => `<g${side}>${LINES.map((d, i) => `<path d="${d}" pathLength="100" style="--n:${i * 2 + s}"/>`).join("")}</g>`).join("");
    mark.append(svg, shadow, body); mark.classList.add("is-3d");
  };

  const draw = (t) => {
    const dt = Math.min(.032, (t - last) / 1000 || .016); last = t;
    let moving = live;
    for (const k in now) { // a soft spring, so it has weight and settles
      speed[k] += ((goal[k] - now[k]) * 70 - speed[k] * 11) * dt; now[k] += speed[k] * dt;
      if (Math.abs(goal[k] - now[k]) > .002 || Math.abs(speed[k]) > .002) moving = true;
    }
    const s = t / 1000, up = now.lift, bob = Math.sin(s * 1.9) * 4 * up, sway = Math.sin(s * 1.25 + 1) * up;
    const rx = now.x + Math.sin(s * 1.5) * 2.2 * up, ry = now.y + sway * 3.4;
    body.style.transform = `translate3d(0, ${(-7 * up + bob).toFixed(2)}px, ${(26 * up).toFixed(2)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${(sway * .7).toFixed(2)}deg)`;
    shadow.style.transform = `translate(${(-ry * .55).toFixed(2)}px, ${(6 + 10 * up - bob * .5 + rx * .3).toFixed(2)}px) scale(${(1 + .035 * up).toFixed(3)})`;
    shadow.style.opacity = (.62 - .2 * up + bob * .012).toFixed(3);
    shine.style.opacity = up.toFixed(3); shine.style.setProperty("--sx", `${(52 + ry * 1.7).toFixed(1)}%`); shine.style.setProperty("--sy", `${(42 - rx * 1.8).toFixed(1)}%`);
    words.forEach((line, i) => { line.style.transform = `translate3d(${(ry * (.09 + i * .03)).toFixed(2)}px, ${((-2.5 + Math.sin(s * 1.9 - .55 * (i + 1)) * 2.4) * up).toFixed(2)}px, 0)`; });
    if (moving) raf = requestAnimationFrame(draw); else { raf = 0; for (const e of [body, shadow, shine, ...words]) e.removeAttribute("style"); mark.classList.remove("is-live"); }
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw); } };
  const aim = (event) => { const b = mark.getBoundingClientRect(), c = (v) => Math.max(-1, Math.min(1, v)); goal.y = c((event.clientX - b.left - b.width / 2) / (b.width / 2)) * 24; goal.x = c((event.clientY - b.top - b.height / 2) / (b.height / 2)) * -17; };
  const start = (event) => { if (calm.matches) return; live = true; goal.lift = 1; mark.classList.add("is-live"); aim(event); wake(); };
  const stop = () => { live = false; goal.x = goal.y = goal.lift = 0; if (body && mark.classList.contains("is-live")) wake(); };

  build();
  seal.addEventListener("pointerenter", (event) => { if (event.pointerType !== "touch") start(event); });
  seal.addEventListener("pointermove", (event) => { if (live && event.pointerType !== "touch") aim(event); }, { passive: true });
  seal.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch") stop(); });
  seal.addEventListener("click", (event) => { if (event.pointerType !== "touch") return; start(event); clearTimeout(touchTimer); touchTimer = setTimeout(stop, 4500); }); // a tap on a phone: floats for a few seconds
  calm.addEventListener("change", stop);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
})();
