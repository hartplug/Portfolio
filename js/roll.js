/* Rolling numbers, like a distance counter in a car. roll(element, "4.8 h") shows the text; when it changes, each digit rolls to its new place,
   up when the amount grows and down when it falls. The real text is always in the page for screen readers; the rolling digits are only a picture of it.
   With reduced motion the digits change at once. */
const calm = matchMedia("(prefers-reduced-motion: reduce)"), busy = new Set();
let raf = 0, last = 0;
const place = (c) => { c.strip.style.transform = `translateY(${-(((c.at % 10) + 10) % 10) * 1.1}em)`; };
function frame(t) {
  const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
  for (const c of busy) { const gap = c.to - c.at, move = gap * (1 - Math.exp(-dt * c.pull)); c.at += move; const done = Math.abs(gap) < .012 || !c.box.isConnected; if (done) { c.to = c.at = ((c.to % 10) + 10) % 10; busy.delete(c); }
    const fast = done ? 0 : Math.min(1.5, Math.abs(move / dt) * .07); c.strip.style.filter = fast > .25 ? `blur(${fast.toFixed(1)}px)` : ""; place(c); }
  raf = busy.size ? requestAnimationFrame(frame) : 0;
}
const amount = (s) => { let v = 0; for (const [, n, u] of s.matchAll(/([\d.,]+)\s*(h|min)?/g)) v += parseFloat(n.replace(/,/g, "")) * (u === "min" ? 1 / 60 : 1); return v || 0; };
function parts(text) { // every digit is known by its place (units, tens, tenths), so 9.8 to 10.2 keeps its columns
  const out = []; text.split(/([\d,]*\d(?:\.\d+)?)/).forEach((bit, g) => { if (!bit) return; if (g % 2 === 0) return out.push({ key: `t${g}`, sign: bit });
    const [whole, part = ""] = bit.split("."); let left = whole.replace(/,/g, "").length; for (const ch of whole) out.push(ch === "," ? { key: `c${g}.${left}`, sign: ch } : { key: `d${g}.${--left}`, digit: +ch }); if (part) { out.push({ key: `p${g}`, sign: "." }); [...part].forEach((ch, i) => out.push({ key: `f${g}.${i}`, digit: +ch })); } });
  return out;
}
export function roll(el, text) {
  let r = el.roll; if (r?.text === text) return;
  if (!r) { el.textContent = ""; const say = document.createElement("roll-say"), view = document.createElement("roll-view"); view.setAttribute("aria-hidden", "true"); el.append(say, view); r = el.roll = { say, view, cols: new Map(), text: null }; }
  const first = r.text === null, up = first || amount(text) >= amount(r.text), list = parts(text), keep = new Set(list.map((p) => p.key)); r.text = text; r.say.textContent = text;
  for (const [k, c] of r.cols) if (!keep.has(k)) { c.box.remove(); busy.delete(c); r.cols.delete(k); }
  list.forEach((p, i) => {
    let c = r.cols.get(p.key);
    if (!c) { c = { box: document.createElement(p.sign ? "roll-sign" : "roll-digit"), at: 0, to: 0 }; if (!p.sign) { c.strip = document.createElement("roll-strip"); c.box.append(c.strip); if (!first) c.box.className = "is-new"; } r.cols.set(p.key, c); }
    if (r.view.children[i] !== c.box) r.view.insertBefore(c.box, r.view.children[i] || null);
    if (p.sign) { c.box.dataset.sign = p.sign; return; }
    const from = ((c.to % 10) + 10) % 10; c.to += up ? (p.digit - from + 10) % 10 : -((from - p.digit + 10) % 10); c.pull = Math.max(5, 11 - i * 1.6); // the digits on the right settle last
    if (first || calm.matches) { c.at = c.to; c.strip.style.filter = ""; busy.delete(c); place(c); } else if (c.at !== c.to) busy.add(c);
  });
  if (busy.size && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
}
