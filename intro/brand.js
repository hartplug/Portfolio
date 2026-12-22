/* The HARTPLUG symbol and wordmark, redrawn as vectors by tracing the owner's brand sheet (a small screenshot of it).
   If the original logo file turns up, replace the shapes here and every use follows. */
export const TAGLINE = "IDEAS PLUGGED INTO REALITY";

const curve = (p, n = 10) => { // a smooth line through the points
  const out = [];
  for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    for (let k = 0; k < n; k++) { const t = k / n, u = t * t, v = u * t; out.push([0, 1].map((j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v))); } }
  out.push(p[p.length - 1]); return out;
};
const bend = (a, c, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [0, 1].map((j) => (1 - t) ** 2 * a[j] + 2 * t * (1 - t) * c[j] + t * t * b[j]); }); // a rounded corner
const ring = (x, y, r) => Array.from({ length: 40 }, (_, i) => [x + Math.cos(i * Math.PI / 20) * r, y + Math.sin(i * Math.PI / 20) * r]);

/* Symbol: units run 0 to 958 across and 0 to 578 down. Each piece is an outline and its holes. */
const at = (pts) => pts.map(([x, y]) => [x - 45, y - 60]);
const piece = (outline, ...holes) => ({ outline: at(outline), holes: holes.map(at) });
export const MARK = { w: 958, h: 578, pieces: [
  piece([[198, 60], [340, 60], ...curve([[340, 361], [306, 380], [270, 408], [234, 437], [198, 457]])]),
  piece([[198, 638], ...curve([[198, 541], [234, 536], [270, 526], [306, 510], [340, 490]]), [340, 638]]),
  piece([[620, 60], [762, 60], ...curve([[762, 199], [728, 192], [696, 192], [660, 203], [620, 226]])]),
  piece([[620, 638], ...curve([[620, 385], [650, 414], [680, 448], [712, 484], [740, 509], [762, 521]]), [762, 638]]),
  piece([...curve([[45, 418], [82, 453], [130, 474], [190, 480], [250, 464], [320, 424], [390, 370], [460, 318], [530, 278], [580, 262], [612, 262], [630, 272]]), ...curve([[638, 262], [664, 246], [700, 237], [750, 232], [822, 230]]), ...bend([822, 230], [858, 229], [859, 264]), ...bend([861, 456], [861, 500], [812, 502]), ...curve([[812, 502], [788, 501], [756, 491], [722, 466], [690, 430], [660, 396], [628, 369], [594, 355], [560, 352], [520, 361], [470, 386], [400, 432], [320, 481], [250, 508], [185, 516], [130, 506], [85, 475], [45, 418]])]),
  ...[303, 420].flatMap((y) => [piece([[850, y - 11], [932, y - 11], [932, y + 11], [850, y + 11]]), piece(ring(963, y, 40), ring(963, y, 19))]),
] };
const line = (g, pts) => { pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
export function drawMark(g, x, y, h, fill) { // x is the middle, y the top
  const s = h / MARK.h; g.save(); g.translate(x - MARK.w * s / 2, y); g.scale(s, s); g.fillStyle = fill;
  for (const p of MARK.pieces) { g.beginPath(); line(g, p.outline); p.holes.forEach((q) => line(g, q)); g.fill("evenodd"); } g.restore();
}

/* Wordmark: 1870 wide, 154 tall, with the brand's open A and gold triangle. */
const LETTERS = ["M0 0H40V60H157V0H198V154H157V92H40V154H0Z", "M250 154L352 9Q359 0 370 0H384Q395 0 402 9L502 154H455L377 42L297 154Z",
  "M550 0H696Q749 0 749 51Q749 92 706 100L749 154H699L655 102H590V154H550ZM590 32V70H690Q711 70 711 51Q711 32 690 32Z", "M790 0H982V32H904V154H864V32H790Z",
  "M1022 0H1160Q1214 0 1214 52Q1214 104 1160 104H1062V154H1022ZM1062 32V72H1156Q1176 72 1176 52Q1176 32 1156 32Z", "M1252 0H1294V120H1404V154H1252Z",
  "M1434 0H1474V84Q1474 120 1512 120H1550Q1587 120 1587 84V0H1628V88Q1628 154 1560 154H1502Q1434 154 1434 88Z",
  "M1868 0L1849 32H1762Q1710 32 1710 77Q1710 122 1762 122H1832V94H1770L1786 67H1870V154H1754Q1670 154 1670 77Q1670 0 1754 0Z"];
export function drawWord(g, x, y, w, fill, accent) {
  const s = w / 1870; g.save(); g.translate(x - w / 2, y); g.scale(s, s); g.fillStyle = fill; LETTERS.forEach((d) => g.fill(new Path2D(d), "evenodd"));
  g.fillStyle = accent; g.fill(new Path2D("M377 90L420 154H330Z")); g.restore(); return 154 * s;
}

/* Studio mark: the copper symbol, circuit lines and lettering used in the footer, so the office matches it.
   Sizes follow the owner's scene, where the symbol is 210 units tall and its picture has a 12-unit margin. */
const load = (src) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
export const loadStudio = async () => { const [symbol, circuit] = await Promise.all([load("../images/studio-symbol.webp"), load("../images/studio-circuit.svg")]); return { symbol, circuit }; };
export const PICTURE = { w: 373 / 210, h: 237 / 210, x: .5 / 210, top: -12 / 210 }; // the symbol's picture, in symbol heights
export function drawCircuit(g, art, x, y, h, strength = 1) { const u = h / 210; if (art.circuit) for (let i = 0; i < strength; i++) g.drawImage(art.circuit, x - 290 * u, y - 18 * u, 580 * u, 248 * u); }
export function drawSymbol(g, art, x, y, h) { if (art.symbol) g.drawImage(art.symbol, x + (PICTURE.x - PICTURE.w / 2) * h, y + PICTURE.top * h, PICTURE.w * h, PICTURE.h * h); else drawMark(g, x, y, h, "#d59a6c"); }
export function drawName(g, x, y, w) { // y is the top of the capitals; returns their height
  const text = "HARTPLUG"; g.save(); g.textAlign = "left"; g.textBaseline = "alphabetic"; g.font = '700 100px Montserrat, "Space Grotesk", sans-serif'; g.letterSpacing = "11px";
  const size = 100 * w / (g.measureText(text).width - 11), cap = size * .7, fill = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  [[0, "#c98a62"], [.28, "#dda276"], [.52, "#f8c795"], [.76, "#d99a70"], [1, "#c5865f"]].forEach(([t, c]) => fill.addColorStop(t, c));
  g.font = `700 ${size}px Montserrat, "Space Grotesk", sans-serif`; g.letterSpacing = `${size * .11}px`; g.fillStyle = fill; g.fillText(text, x - w / 2, y + cap); g.restore(); return cap;
}
export function drawTag(g, x, y, w, fill) {
  g.save(); g.textAlign = "left"; g.textBaseline = "alphabetic"; g.font = '500 100px Montserrat, "Space Grotesk", sans-serif'; g.letterSpacing = "13px"; const size = 100 * w / (g.measureText(TAGLINE).width - 13);
  g.font = `500 ${size}px Montserrat, "Space Grotesk", sans-serif`; g.letterSpacing = `${size * .13}px`; g.fillStyle = fill; g.fillText(TAGLINE, x - w / 2, y + size * .7); g.restore(); return size * .7;
}
