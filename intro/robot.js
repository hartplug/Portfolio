/* The HARTPLUG robot. He lives on the desk, follows the pointer, and answers when he or something on the desk is clicked.
   Between times he finds something to do: types facing the monitor, sips from the mug, reads any of the three books, writes in the notebook, works the lamp.
   Click him and he stops and stands by; click again and he carries on. He wanders all over the desk, jokes at its edge and shows tricks with his rings.
   With nobody around he goes to his pad and charges, awake and looking about; pointing at him brings him back.
   The mug, books and some keys are cut out of the finished room while the page runs, so the room's own shapes stay as they are. */
import { RoundedBoxGeometry } from "./vendor/RoundedBoxGeometry.js";
import { makePortals } from "./portal.js?v=110";
import { makeWays, makeDock } from "./desk.js?v=110";

export function makeRobot(T, scene, { calm = false, touch = false, lamp = { on: true, ready: false, flip() {} }, gone = () => {}, enter = () => {}, turnTo = () => {}, sky = { hour: 21, night: true, bright: 0, strength: 0 } } = {}) {
  const DESK = .7575, MUG = [.5, DESK, -.02], PILE = [.77, .02], SIDE = [-.83, .2];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), any = (list) => list[Math.floor(Math.random() * list.length)];

  /* ---------- Things he can use ---------- */
  const room = scene.children.filter((m) => m.geometry?.attributes.aTint && m.geometry.index && !m.matrixAutoUpdate), KIND = { brass: 2, cloth: 4, plastic: 6, paper: 7, ceramic: 8, coffee: 9, leather: 5, black: 0 }; // in the order room.json lists them
  const cut = (kinds, wanted) => { // takes the triangles whose middle is wanted out of the room and returns them as a movable piece
    const out = [];
    for (const kind of kinds) {
      const mesh = room[KIND[kind]], g = mesh.geometry;
      const p = g.attributes.position, ink = g.attributes.aTint, ix = g.index.array, lo = mesh.position, s = mesh.scale, take = [], leave = [];
      for (let i = 0; i < ix.length; i += 3) {
        const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], mid = (get, l, k) => (get.call(p, a) + get.call(p, b) + get.call(p, c)) / 3 * k + l;
        (wanted(mid(p.getX, lo.x, s.x), mid(p.getY, lo.y, s.y), mid(p.getZ, lo.z, s.z), ink.getZ(a) > ink.getX(a)) ? take : leave).push(a, b, c);
      }
      if (!take.length) continue;
      const Kind = ix.constructor, piece = new T.BufferGeometry(); for (const n in g.attributes) piece.setAttribute(n, g.attributes[n]);
      piece.setIndex(new T.BufferAttribute(new Kind(take), 1)); g.setIndex(new T.BufferAttribute(new Kind(leave), 1));
      const m = new T.Mesh(piece, mesh.material); m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrix.copy(mesh.matrix); m.userData.home = mesh.matrix.clone(); scene.add(m); out.push(m);
    }
    return { parts: out, move(M) { for (const m of out) { m.matrix.multiplyMatrices(M, m.userData.home); m.matrixWorldNeedsUpdate = true; } } };
  };
  const mug = cut(["ceramic", "coffee"], (x, y, z) => Math.hypot(x - MUG[0], z - MUG[2]) < .085 && y > DESK - .002 && y < DESK + .11 && x < .6);
  const keys = [[4, 3], [6, 3], [8, 3], [10, 3], [5, 2], [7, 2], [9, 2], [11, 2]].map(([c, r]) => { const x = -.06 + (c - 7) * .0288, z = .2 + (r - 2) * .0268; return { x, z, down: 0, piece: cut(["plastic"], (a, y, b) => Math.abs(a - x) < .0135 && Math.abs(b - z) < .0125 && y > DESK + .0185 && y < DESK + .034) }; });
  const steam = scene.children.filter((o) => o.isSprite && o.userData.o !== undefined);

  const std = (color, roughness = .8, o = {}) => new T.MeshStandardMaterial({ color, roughness, emissive: color, emissiveIntensity: .12, envMapIntensity: .8, ...o });
  const badge = (color) => { const c = document.createElement("canvas"); c.width = c.height = 128; const q = c.getContext("2d"); q.fillStyle = q.strokeStyle = color; q.fillRect(30, 20, 20, 88); q.fillRect(78, 20, 20, 88); q.lineWidth = 15; q.lineCap = "round"; q.beginPath(); q.moveTo(16, 74); q.bezierCurveTo(50, 98, 70, 38, 112, 58); q.stroke(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); };
  /* The three books, bottom to top. Each has a double that can be carried and opened; on the first pile the room's own book is shown. */
  const books = [
    { long: .23, deep: .165, thick: .034, x: .77, y: .017, turn: .22, turn2: 1.7, cover: "#b4582d", mark: "#f3dfc2", from: -.001, to: .0341 },
    { long: .215, deep: .155, thick: .027, x: .775, y: .0477, turn: .08, turn2: 1.45, cover: "#2f6655", mark: "#e9c79b", from: .0341, to: .06125 },
    { long: .2, deep: .145, thick: .022, x: .77, y: .0723, turn: .3, turn2: 1.62, cover: "#dccba6", mark: "#a6512a", from: .06125, to: .09 },
  ];
  const page = (b, s) => { const c = document.createElement("canvas"); c.width = 256; c.height = 352; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; (b.pages ||= [])[s < 0 ? 0 : 1] = { q: c.getContext("2d"), t }; return t; };
  const bind = (b) => {
    const g = b.tome = new T.Group(); // spine along y, pages facing +z
    b.halves = [-1, 1].map((s) => {
      const h = new T.Group(), cover = new T.Mesh(new RoundedBoxGeometry(b.deep, b.long, .0026, 2, .001), std(b.cover, .75, { emissiveIntensity: .3 })), pages = new T.Mesh(new T.BoxGeometry(b.deep - .006, b.long - .008, b.thick / 2 - .0026), std("#efe6d2", .9, { emissiveIntensity: b.blank ? .42 : .12 }));
      cover.position.set(s * b.deep / 2, 0, -b.thick / 2 + .0013); pages.position.set(s * (b.deep - .006) / 2, 0, -b.thick / 4 + .0008); h.add(cover, pages);
      const print = new T.Mesh(new T.PlaneGeometry(b.deep - .012, b.long - .016), new T.MeshBasicMaterial({ map: page(b, s), transparent: true, opacity: .8, depthWrite: false })); print.position.set(s * b.deep / 2, 0, .0013); h.add(print);
      if (!b.blank) { const { q, t } = b.pages[s < 0 ? 0 : 1]; q.fillStyle = "#5b4a38"; for (let i = 0; i < 13; i++) q.fillRect(28, 32 + i * 23, i % 5 === 4 ? 112 : 200, 8); t.needsUpdate = true; }
      if (s < 0) { const m = new T.Mesh(new T.PlaneGeometry(.085, .085), badge(b.mark)); m.position.set(s * b.deep / 2, 0, -b.thick / 2 - .0006); m.rotation.y = Math.PI; h.add(m); }
      g.add(h); return h;
    });
    const back = new T.Mesh(new T.BoxGeometry(.0026, b.long, b.thick), std(b.cover, .75, { emissiveIntensity: .3 })); back.rotation.y = Math.PI / 2; b.back = back; g.add(back);
    b.leaf = new T.Group(); const sheet = new T.Mesh(new T.PlaneGeometry(b.deep - .01, b.long - .01), std("#f6eedd", .9, { side: T.DoubleSide })); sheet.position.x = b.deep / 2; b.leaf.add(sheet); b.leaf.visible = false; g.add(b.leaf); g.visible = false; b.lift = b.open = b.slot = 0; scene.add(g);
  };
  const fold = (b, w, flat = .2) => { b.halves.forEach((h, i) => { h.rotation.y = (i ? -1 : 1) * mix(Math.PI / 2, flat, w); }); b.back.visible = w < .05; };
  for (const b of books) { b.real = cut(["cloth", "paper", "brass"], (x, y, z) => y > DESK + b.from && y < DESK + b.to && Math.hypot(x - PILE[0], z - PILE[1]) < .16); b.on = "pile"; bind(b); }

  /* On the wall shelf: the last book always leans, and the one beside it can be pulled out */
  const BOARD = 1.295, inRow = (a, b) => cut(["cloth", "paper", "brass"], (x, y, z) => y > BOARD - .002 && y < 1.6 && z < -.95 && x > a && x < b), leaner = { body: calm ? null : inRow(-2.5205, -2.42), k: 0 }, pulled = { body: calm ? null : inRow(-2.5645, -2.5205), k: 0 };
  /* That one can also come to the desk: it has a double he carries and reads, like the three books */
  const tale = pulled.body?.parts.length ? (() => { const B = new T.Box3(), p = V(); for (const m of pulled.body.parts) { const a = m.geometry.attributes.position, ix = m.geometry.index.array; for (let i = 0; i < ix.length; i++) B.expandByPoint(p.fromBufferAttribute(a, ix[i]).applyMatrix4(m.matrix)); } const b = { long: B.max.y - B.min.y, deep: B.max.z - B.min.z, thick: B.max.x - B.min.x, turn2: 1.56, cover: "#a6512a", mark: "#f3dfc2", on: "shelf", real: pulled.body, spine: [(B.min.x + B.max.x) / 2, (B.min.y + B.max.y) / 2, B.max.z] }; bind(b); books.push(b); return b; })() : null;
  /* The notebook and its pen */
  const onNote = (x, z) => { const a = x - .62, b = z - .27; return Math.abs(a * Math.cos(.25) + b * Math.sin(.25)) < .09 && Math.abs(-a * Math.sin(.25) + b * Math.cos(.25)) < .125; };
  const note = { long: .22, deep: .16, thick: .012, cover: "#3d3a42", mark: "#ee8a4a", blank: true, lay: 0, show: 0, pen: "book" }; bind(note);
  const realNote = [cut(["leather"], (x, y, z, blue) => blue && y < DESK + .03 && onNote(x, z)), cut(["paper"], (x, y, z) => y < DESK + .03 && onNote(x, z)), cut(["cloth"], (x, y, z) => y > DESK + .0056 && y < DESK + .03 && onNote(x, z)), cut(["brass"], (x, y, z) => y > DESK + .0115 && y < DESK + .03 && onNote(x, z))].flatMap((c) => c.parts);
  const pen = new T.Group(); { const body = new T.Mesh(new T.CylinderGeometry(.0036, .0036, .118, 14), std("#d9a566", .35, { metalness: .6, emissiveIntensity: .3 })), nib = new T.Mesh(new T.ConeGeometry(.0036, .012, 14), std("#5a3a22", .4)); body.position.y = .071; nib.position.y = .006; nib.rotation.x = Math.PI; pen.add(body, nib); } pen.visible = false; scene.add(pen); // its tip is at the origin
  const HAND = '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive', PLANS = [["Today:", "1. Automate it", "2. Keep it simple", "3. Ship it!"], ["Ideas:", "less clicking,", "more thinking", "= happy client"], ["Remember:", "test it first,", "then test again", ":)"], ["Next:", "plug an idea", "into reality", "!!!"]];
  const jot = (lines, n) => { // n = lines written so far, with the last one part way
    const { q, t } = note.pages[1]; q.clearRect(0, 0, 256, 352); q.strokeStyle = "rgb(120 90 60 / .28)"; q.lineWidth = 2; for (let y = 88; y < 345; y += 62) { q.beginPath(); q.moveTo(14, y); q.lineTo(242, y); q.stroke(); }
    q.fillStyle = "#2a1d14"; lines.forEach((l, i) => { const k = clamp(n - i); if (!k) return; q.save(); q.beginPath(); q.rect(0, i * 62 + 20, 14 + 232 * k, 80); q.clip(); q.font = `700 ${i ? 32 : 38}px ${HAND}`; q.fillText(l, 16, 80 + i * 62, 228); q.restore(); }); t.needsUpdate = true;
  };
  const bulb = (k) => { // a little light bulb on the other page
    const { q, t } = note.pages[0]; q.clearRect(0, 0, 256, 352); if (k) { q.strokeStyle = "#c25a1e"; q.lineWidth = 9; q.lineCap = "round"; q.beginPath(); q.arc(128, 150, 58, Math.PI * .7, Math.PI * (.7 + 1.6 * Math.min(1, k * 1.6))); q.stroke(); if (k > .6) { q.beginPath(); q.moveTo(94, 197); q.lineTo(100, 232); q.lineTo(156, 232); q.lineTo(162, 197); q.moveTo(106, 252); q.lineTo(150, 252); q.stroke(); } if (k > .8) for (let i = 0; i < 7; i++) { const a = Math.PI + i / 6 * Math.PI; q.beginPath(); q.moveTo(128 + Math.cos(a) * 80, 150 + Math.sin(a) * 80); q.lineTo(128 + Math.cos(a) * 102, 150 + Math.sin(a) * 102); q.stroke(); } } t.needsUpdate = true;
  };
  const pileOf = (where) => books.filter((b) => b.on === where).sort((a, b) => a.slot - b.slot), topOf = (where) => pileOf(where).pop();
  // The stored light keeps a shadow under each book. While the one above is away, a cover is lit like the rest of it.
  const lids = [books[0], books[1]].map((b) => { const m = room[KIND.cloth], p = m.geometry.attributes.position, ids = []; for (let i = 0; i < p.count; i++) { const h = p.getY(i) * m.scale.y + m.position.y - DESK; if (h > b.to - .0027 && h < b.to && Math.hypot(p.getX(i) * m.scale.x + m.position.x - PILE[0], p.getZ(i) * m.scale.z + m.position.z - PILE[1]) < .16) ids.push(i); } return { ids, lit: false, saved: [] }; });
  const relight = (lid, lit) => {
    if (lid.lit === lit) return; lid.lit = lit; const g = room[KIND.cloth].geometry.attributes;
    if (!lit) { for (const [a, was] of lid.saved) { lid.ids.forEach((i, n) => { for (let c = 0; c < 3; c++) a.array[i * 4 + c] = was[n][c]; }); a.needsUpdate = true; } lid.saved = []; return; }
    for (const a of lamp.ready ? [g.aLight, g.aDark] : [g.aLight]) { const was = lid.ids.map((i) => [0, 1, 2].map((c) => a.array[i * 4 + c])), best = [0, 1, 2].map((c) => was.map((w) => w[c]).sort((x, y) => x - y)[Math.floor(was.length * .8)] || 0); lid.saved.push([a, was]); lid.ids.forEach((i, n) => { for (let c = 0; c < 3; c++) a.array[i * 4 + c] = Math.max(was[n][c], best[c]); }); a.needsUpdate = true; }
  };

  /* The computer mouse, and the arrow it moves on the monitor */
  const PUCK = [.32, .21], puck = { x: 0, z: 0, press: 0, body: cut(["black"], (x, y, z) => y > DESK - .001 && y < DESK + .045 && Math.hypot(x - PUCK[0], (z - PUCK[1]) * .7) < .045), wheel: cut(["brass"], (x, y, z) => y > DESK + .015 && y < DESK + .05 && Math.hypot(x - PUCK[0], z - .185) < .03) };
  const arrow = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const q = c.getContext("2d"); q.beginPath(); [[14, 6], [14, 50], [25, 40], [33, 58], [42, 54], [34, 37], [49, 36]].forEach(([a, b], i) => q[i ? "lineTo" : "moveTo"](a, b)); q.closePath(); q.fillStyle = "#fff6e8"; q.strokeStyle = "#17100a"; q.lineWidth = 5; q.lineJoin = "round"; q.stroke(); q.fill(); const m = new T.Mesh(new T.PlaneGeometry(.044, .044), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); m.position.set(0, 1.2, -.126); m.renderOrder = 5; m.visible = false; scene.add(m); const tap = new T.Mesh(new T.RingGeometry(.018, .022, 40), new T.MeshBasicMaterial({ color: "#ffb066", transparent: true, depthWrite: false, toneMapped: false })); tap.renderOrder = 5; tap.visible = false; tap.userData.life = 1; scene.add(tap); return { m, tap }; })();
  const rag = new T.Mesh(new RoundedBoxGeometry(.05, .034, .008, 3, .004), std("#e08a4c", .9)); rag.visible = false; scene.add(rag); // for wiping the monitor

  /* The lamp's pull chain */
  const chain = new T.Group(), BOB = .238, chainTop = 1.215; chain.position.set(-.6, chainTop, .02); scene.add(chain);
  { const gold = std("#d9a566", .35, { metalness: .7, emissiveIntensity: .3 }), n = 34, L = chainTop - DESK - BOB, beads = new T.InstancedMesh(new T.SphereGeometry(.0024, 8, 6), gold, n), m = new T.Matrix4(); for (let i = 0; i < n; i++) beads.setMatrixAt(i, m.makeTranslation(0, -i / n * L, 0)); chain.add(beads); const bob = new T.Mesh(new T.SphereGeometry(.0095, 20, 14), std("#e08a4c", .35, { metalness: .4, emissiveIntensity: .35 })); bob.position.y = -L; bob.scale.y = 1.25; chain.add(bob); }
  let tug = 0, swing = 0, swingT = 0; const bobAt = V(), findBob = () => bobAt.set(0, -(chainTop - DESK - BOB), 0).applyEuler(chain.rotation).add(chain.position);

  /* Little bits of code that float up while he types, and a ring where the desk was clicked */
  const signs = ["{ }", "</>", "=>", ";", "( )", "&&"].map((t) => { const c = document.createElement("canvas"); c.width = 128; c.height = 64; const q = c.getContext("2d"); q.font = '500 44px "DM Mono", monospace'; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = "#ffbf7d"; q.shadowColor = "#ff8a3a"; q.shadowBlur = 10; q.fillText(t, 64, 34); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); s.scale.set(.076, .038, 1); s.visible = false; s.userData.life = 1; scene.add(s); return s; });
  const pop = (x) => { const s = signs.find((o) => o.userData.life >= 1); if (s) { s.userData.life = 0; s.userData.x = x + (Math.random() - .5) * .02; s.position.set(x, DESK + .05, .2); } };
  const ring = new T.Mesh(new T.RingGeometry(.026, .031, 40), new T.MeshBasicMaterial({ color: "#ffb066", transparent: true, depthWrite: false, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.userData.life = 1; scene.add(ring);

  /* ---------- The robot ---------- */
  const vinyl = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: .42, metalness: 0, clearcoat: .55, clearcoatRoughness: .28, envMapIntensity: 1.15, emissive: color, emissiveIntensity: .24, ...o });
  const white = vinyl("#ffeed8"), dark = vinyl("#1b1c20", { roughness: .2, emissiveIntensity: .13 }), copper = new T.MeshStandardMaterial({ color: "#d98a52", roughness: .3, metalness: 1, envMapIntensity: 1.5, emissive: "#d98a52", emissiveIntensity: .24 }), light = new T.MeshBasicMaterial({ color: "#ffb066", toneMapped: false });
  const group = new T.Group(), rig = new T.Group(), head = new T.Group(); group.add(rig); rig.add(head); scene.add(group); group.visible = false;
  const add = (geo, mat, x = 0, y = 0, z = 0, to = rig) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; }, ball = (r) => new T.SphereGeometry(r, 32, 24);
  { const p = [], R = .2, H = .19, n = 2.7; for (let i = 0; i <= 40; i++) { const y = -Math.cos(i / 40 * Math.PI) * H; p.push(new T.Vector2(Math.max(.0001, R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y / H), n)), 1 / n)), y)); } add(new T.LatheGeometry(p, 48), white, 0, .255); }
  add(new T.PlaneGeometry(.15, .15), badge("#ee7f35"), 0, .265, .204); add(new T.CylinderGeometry(.075, .085, .06, 28), copper, 0, .445);
  const pack = add(new RoundedBoxGeometry(.2, .2, .08, 4, .03), copper, 0, .27, -.2); add(new RoundedBoxGeometry(.1, .025, .02, 2, .008), light, 0, .3, -.245); pack.renderOrder = 0;
  const feet = [-1, 1].map((s) => { const f = new T.Group(); group.add(f); f.userData.x = s * .1; add(new T.CapsuleGeometry(.062, .06, 6, 18), dark, 0, 0, .035, f).rotation.x = Math.PI / 2; return f; });
  head.position.y = .69; add(new RoundedBoxGeometry(.66, .48, .44, 8, .17), white, 0, 0, 0, head); add(new RoundedBoxGeometry(.54, .36, .06, 6, .028), dark, 0, -.005, .2, head);
  for (const s of [-1, 1]) add(new T.CylinderGeometry(.085, .085, .06, 32), copper, s * .335, 0, 0, head).rotation.z = Math.PI / 2;
  add(new T.CylinderGeometry(.011, .011, .14, 12), copper, 0, .3, 0, head); const tip = add(ball(.042), light, 0, .385, 0, head);

  const paper = document.createElement("canvas"); paper.width = paper.height = 384; const g = paper.getContext("2d"), skin = new T.CanvasTexture(paper); skin.colorSpace = T.SRGBColorSpace; g.scale(.75, .75);
  add(new T.PlaneGeometry(.45, .45), new T.MeshBasicMaterial({ map: skin, transparent: true, depthWrite: false, toneMapped: false }), 0, 0, .2335, head);
  let drawn = ""; const INK = "#ffb45e";
  const face = (shut, joy, talk, lx, ly, dizzy) => {
    const key = [shut, joy, talk, lx, ly, dizzy].map((v) => v.toFixed(1)).join(); if (key === drawn) return; drawn = key;
    g.clearRect(0, 0, 512, 512); g.lineCap = "round"; g.shadowColor = INK;
    for (const s of [-1, 1]) { const x = 256 + s * 158, r = g.createRadialGradient(x, 306, 4, x, 306, 52); g.shadowBlur = 0; r.addColorStop(0, `rgb(255 106 60 / ${.28 + .5 * joy})`); r.addColorStop(1, "rgb(255 106 60 / 0)"); g.fillStyle = r; g.beginPath(); g.ellipse(x, 306, 54, 38, 0, 0, 7); g.fill(); }
    for (const s of [-1, 1]) {
      const x = 256 + s * 98 + lx * 26, y = 226 + ly * 24; g.shadowBlur = 14; g.fillStyle = g.strokeStyle = INK;
      if (dizzy) { g.lineWidth = 9; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 13 * s + dizzy * 9, r = 5 + i * .95; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); continue; }
      if (joy) { g.lineWidth = 19; g.beginPath(); g.arc(x, y + 26, 41, Math.PI * 1.13, Math.PI * 1.87); g.stroke(); continue; }
      const o = Math.max(.08, 1 - shut); g.beginPath(); g.ellipse(x, y, 37, 51 * o, 0, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = "#fff3dc";
      if (o > .5) { g.beginPath(); g.ellipse(x + 12, y - 19 * o, 13, 15 * o, 0, 0, 7); g.ellipse(x - 13, y + 20 * o, 6, 7 * o, 0, 0, 7); g.fill(); }
    }
    g.shadowBlur = 14; g.fillStyle = g.strokeStyle = INK; const mx = 256 + lx * 18, my = 312 + ly * 14, w = 34 + 16 * joy, h = 14 + 50 * talk; g.beginPath();
    if (talk > .12) { g.moveTo(mx - w, my); g.quadraticCurveTo(mx, my - 6, mx + w, my); g.bezierCurveTo(mx + w, my + h * 1.15, mx - w, my + h * 1.15, mx - w, my); g.fill(); } else { g.lineWidth = 12; g.arc(mx, my - 16, 32, Math.PI * .17, Math.PI * .83); g.stroke(); }
    skin.needsUpdate = true;
  };

  // Arms: the hand is told where to go, the elbow follows, and the arm slides out a little for things further away
  const REACH = .135, UP = V(0, 1, 0), tmp = V(), d = V(), bend = V(), E = V(), P = V();
  const arms = [-1, 1].map((side) => {
    const up = add(new T.CapsuleGeometry(.032, REACH, 6, 14), copper), low = add(new T.CapsuleGeometry(.03, REACH, 6, 14), copper), hand = new T.Group(); rig.add(hand); add(ball(.066), white, 0, 0, 0, hand).scale.set(1, 1.08, .8);
    add(new T.CapsuleGeometry(.02, .036, 5, 10), white, -side * .056, .007, .01, hand).rotation.z = side * .85;
    const S = V(side * .185, .345, .02), lay = (m, a, b, k) => { m.position.copy(a).add(b).multiplyScalar(.5); d.subVectors(b, a).normalize(); m.quaternion.setFromUnitVectors(UP, d); m.scale.y = k; };
    return { side, S, now: S.clone(), goal: null, set() {
      d.subVectors(this.now, S); const L = Math.min(d.length(), REACH * (this.goal?.far ? 4.6 : 3)), seg = Math.max(REACH, L / 1.98); d.normalize(); P.copy(S).addScaledVector(d, L);
      bend.set(side, -.55, -.1); bend.addScaledVector(d, -bend.dot(d)).normalize(); E.copy(S).addScaledVector(d, L / 2).addScaledVector(bend, Math.sqrt(Math.max(0, seg * seg - L * L / 4)));
      lay(up, S, E, seg / REACH); lay(low, E, P, seg / REACH); hand.position.copy(P); hand.quaternion.copy(low.quaternion);
    } };
  });

  const sc = document.createElement("canvas"); sc.width = sc.height = 128; const q = sc.getContext("2d"), rg = q.createRadialGradient(64, 64, 4, 64, 64, 64); rg.addColorStop(0, "rgba(0,0,0,.72)"); rg.addColorStop(.5, "rgba(0,0,0,.34)"); rg.addColorStop(1, "rgba(0,0,0,0)"); q.fillStyle = rg; q.fillRect(0, 0, 128, 128);
  const shade = new T.Mesh(new T.PlaneGeometry(.8, .72), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = .008; shade.renderOrder = 1; group.add(shade);
  const pileShade = new T.Mesh(new T.PlaneGeometry(.36, .33), shade.material.clone()); pileShade.rotation.x = -Math.PI / 2; pileShade.position.set(SIDE[0] + .012, DESK + .0012, SIDE[1]); pileShade.visible = false; pileShade.renderOrder = 1; scene.add(pileShade);
  const hs = new T.Shape(); hs.moveTo(0, -.05); hs.bezierCurveTo(-.09, .012, -.05, .07, 0, .03); hs.bezierCurveTo(.05, .07, .09, .012, 0, -.05);
  const hearts = [-1, 0, 1].map((i) => { const m = add(new T.ExtrudeGeometry(hs, { depth: .016, bevelSize: .007, bevelThickness: .007, bevelSegments: 2, curveSegments: 10 }), vinyl("#ff6a4d", { emissiveIntensity: .5, transparent: true })); m.userData.i = i; m.visible = false; return m; });

  /* ---------- Getting about: spots on the desk and the ways between them, clear of everything standing there ---------- */
  const SPOT = { homeL: [-.5, .3], left: [-.42, .335], backL: [-.42, .06], keys: [-.06, .062], backR: [.2, .05], mug: [.385, -.02], mid: [.41, .1], book: [.585, .1], read: [.44, .255], right: [.415, .335], front: [.24, .335], type: [-.06, .322], edge: [-.15, .375], lamp: [-.481, .03], side: [-.61, .2], write: [-.54, .115], mouse: [.32, .328], wipeL: [-.25, .005], wipeR: [.235, .005] };
  const WAYS = "homeL-left left-backL backL-keys keys-backR backR-mug backR-mid mug-mid mid-book mid-read read-right mid-right right-mouse mouse-front wipeL-backL wipeL-keys wipeR-keys wipeR-backR front-type front-edge type-edge edge-left backL-lamp lamp-side side-homeL side-left write-side write-lamp write-backL".split(" ").map((w) => w.split("-"));
  const far = (a, b) => Math.hypot(SPOT[a][0] - SPOT[b][0], SPOT[a][1] - SPOT[b][1]);
  const route = (a, b) => { const cost = { [a]: 0 }, came = {}, todo = new Set(Object.keys(SPOT)); while (todo.size) { let n = null; for (const k of todo) if (cost[k] !== undefined && (n === null || cost[k] < cost[n])) n = k; if (n === null || n === b) break; todo.delete(n); for (const w of WAYS) if (w.includes(n)) { const o = w[0] === n ? w[1] : w[0], c = cost[n] + far(n, o); if (cost[o] === undefined || c < cost[o]) { cost[o] = c; came[o] = n; } } } const path = []; for (let n = b; n !== a; n = came[n]) path.unshift(n); return path; };
  const ways = makeWays(() => pileOf("side").length ? [[SIDE[0] - .115, SIDE[1] - .11, SIDE[0] + .115, SIDE[1] + .11, .07]] : []), spotOf = (n) => typeof n === "string" ? SPOT[n] : n; // a place is one of his named spots or any open point [x, z]
  const dock = makeDock(T, scene, { DESK, copper: copper.clone(), dark: dark.clone(), light: light.clone(), shadow: shade.material.clone() });
  const floor = (x, z) => { if (Math.hypot(x - dock.x, z - dock.z) < .08) return .0095; const a = x - .62, b = z - .27, u = a * Math.cos(.25) + b * Math.sin(.25), v = -a * Math.sin(.25) + b * Math.cos(.25); return Math.abs(u) < .085 && Math.abs(v) < .115 ? .0135 : x > -.49 && x < .53 && z > 0 && z < .4 ? .005 : 0; }; // the notebook and the mat are a small step up

  const portal = calm ? null : makePortals(T, scene, { touch }), clip = new T.Plane(V(0, 1, 0), 99), uCut = { value: new T.Vector4(0, 1, 0, 99) }; // he is cut off cleanly where the ring stands
  const cutHere = (shader) => { shader.uniforms.uCut = uCut; shader.vertexShader = shader.vertexShader.replace("void main() {", "varying vec3 vCut;\nvoid main() {").replace("#include <project_vertex>", "#include <project_vertex>\nvCut = (modelMatrix * vec4(transformed, 1.)).xyz;"); shader.fragmentShader = shader.fragmentShader.replace("void main() {", "varying vec3 vCut; uniform vec4 uCut;\nvoid main() { if (dot(vCut, uCut.xyz) + uCut.w < 0.) discard;"); };
  if (!calm) group.traverse((o) => { if (o.material) o.material.onBeforeCompile = cutHere; });
  let ground = DESK, away = "", crossing = false;
  let size = .28, tall = false, spot = "homeL", heading = "", x = -.5, z = .3, y = 0, dir = 0, gait = 0, pace = 0, words = "", polite = false, wordsLeft = 0, cheer = 0, love = -1, camera = null, clock = 0, alive = false, here = 0;
  let busy = false, hurry = false, air = 0, grip = null, roll = 0; // busy = holding something; grip = where the visitor's pointer is carrying him
  const pose = { joy: 0, talk: 0, lookX: 0, lookY: 0, nod: 0, tilt: 0, lean: 0, sit: 0, hop: 0, roll: 0, spin: 0, yaw: 0, twist: 0, shut: 0, dizzy: 0, squash: 0 }, eased = { ...pose };
  const calmDown = () => { for (const k in pose) pose[k] = 0; eased.dizzy = 0; arms[0].goal = arms[1].goal = null; };
  const out = V(), at = (f, l, h) => out.set(x + Math.sin(dir) * f + Math.cos(dir) * l, ground + y + h, z + Math.cos(dir) * f - Math.sin(dir) * l); // ahead, to his left, up
  const say = (t, sec = 2.2, greeting = false) => { words = t; wordsLeft = sec; polite = greeting; };
  const toCamera = () => away ? ZONES[away].yaw + (zoneSeen(away) ? clamp(near(Math.atan2(camera.position.x - x, camera.position.z - z) - ZONES[away].yaw), -.7, .7) : 0) : camera ? clamp(Math.atan2(camera.position.x - x, camera.position.z - z), -.8, .8) : 0;
  const hands = (l, r) => { arms[0].goal = l; arms[1].goal = r; }, own = (a, b, c) => ({ v: V(a, b, c) }), world = (v) => ({ v: v.clone(), world: true });

  /* The visitor's pointer */
  const point = { x: 0, y: 0, t: -99, over: "", since: -99, rub: 0 }, seen = { t: 0 }, eye = V(), present = () => clock - point.t < 25;
  const gaze = () => { // eyes and head follow the pointer; with nobody there, they wander
    if (clock - point.t > 7) { pose.lookX = Math.sin(clock * .7) * .6; pose.lookY = Math.sin(clock * .43) * .25; pose.yaw = pose.lookX * .35; pose.nod = 0; return; }
    rig.getWorldPosition(eye); eye.y += .69 * size; eye.project(camera); const dx = (point.x - eye.x) * camera.aspect, dy = point.y - eye.y, k = 1 / Math.max(.35, Math.hypot(dx, dy)); pose.lookX = clamp(dx * k * 1.1, -1, 1); pose.lookY = clamp(-dy * k, -1, 1); pose.yaw = pose.lookX * .5; pose.nod = pose.lookY * .16;
  };

  /* Showing visitors the way: what he offers, where he points, and the tour */
  let hosting = false, lead = "", asking = false, pointing = 0, tour = null, asked = 0, eyed = ""; const press = touch ? "Tap" : "Click";
  const toScreen = (t = 0) => { pointing = clock; arms[1].goal = { ...world(tmp.set(-.1 + Math.sin(t * 5) * .025, 1.2 + Math.sin(t * 5) * .02, -.08)), far: true }; }; // his long arm, at the monitor
  let resting = false; // told to stop, or nobody about: he just stands there until he is clicked
  const halt = () => resting || !!next;

  /* Steps: each is asked again every frame until it says it is finished */
  const hold = (sec, f) => { let t = 0; return (dt) => { t += dt; f?.(clamp(t / sec), t, dt); return t >= sec; }; };
  const both = (step, f) => (dt) => { f(); return step(dt); };
  const turn = (to) => (dt) => { const want = typeof to === "function" ? to() : to, e = near(want - dir), step = Math.min(Math.abs(e), dt * (hurry ? 6.5 : 4.2)) * Math.sign(e); dir += step; gait += Math.abs(step) * 4; pace = Math.min(1, Math.abs(e) * 3); return Math.abs(e) < .04; };
  const walk = (to, speed = .19) => { let path = null; return (dt) => {
    if (!path) { // between named spots by the known ways; to or from anywhere else he finds his own way round things
      const goal = spotOf(to); if (typeof to === "string" && spot) { const names = route(spot, to); if (names[0] !== heading && Math.hypot(SPOT[spot][0] - x, SPOT[spot][1] - z) > .015) names.unshift(spot); path = names.map((n) => [...SPOT[n], n]); } // called away half way: back to the last corner first, so he never cuts through things
      else { path = Math.hypot(goal[0] - x, goal[1] - z) < .012 ? [] : ways.path([x, z], goal); if (path.length) path[path.length - 1] = [...goal, typeof to === "string" ? to : ""]; else spot = typeof to === "string" ? to : ""; if (path.length) spot = ""; }
    }
    if (!path.length) { pace = 0; return true; } const [tx, tz, name = ""] = path[0]; heading = name; const dx = tx - x, dz = tz - z, L = Math.hypot(dx, dz), e = near(Math.atan2(dx, dz) - dir); if (L > .004) dir += clamp(e, -dt * 7, dt * 7);
    const go = Math.min(L, dt * speed * (hurry && !busy ? 1.75 : 1) * clamp(1.25 - Math.abs(e) * .9, .05, 1)); if (L > 1e-5) { x += dx / L * go; z += dz / L * go; } gait += go * 95; pace = 1;
    if (L < .012) { path.shift(); spot = name; if (!path.length) { pace = 0; heading = ""; return true; } } return false;
  }; };

  /* The mug, held in front in both hands */
  const cup = { held: 0, f: .108, h: .032, tip: 0, from: 0 }, M = new T.Matrix4(), N = new T.Matrix4(), cupAt = V();
  const setCup = () => {
    cupAt.set(...MUG).lerp(at(cup.f, 0, cup.h), cup.held); if (cup.held > 0 && cup.held < 1) cupAt.y += Math.sin(cup.held * Math.PI) * .008;
    const a = cup.held ? near(dir - cup.from) : 0; M.makeTranslation(cupAt.x, cupAt.y, cupAt.z).multiply(N.makeRotationY(cup.from + a)).multiply(N.makeRotationX(cup.tip)).multiply(N.makeRotationY(-cup.from)).multiply(N.makeTranslation(-MUG[0], -MUG[1], -MUG[2])); mug.move(M);
  };
  const onCup = () => { const grip = .046, h = .048; hands(world(tmp.set(cupAt.x - Math.cos(dir) * grip, cupAt.y + h, cupAt.z + Math.sin(dir) * grip)), world(tmp.set(cupAt.x + Math.cos(dir) * grip, cupAt.y + h, cupAt.z - Math.sin(dir) * grip))); };

  /* Books: lying on a pile, carried like a tray (one or all three), or open in front of him */
  const fw = V(), sd = V(), ax = V(), ay = V(), az = V(), rq = new T.Quaternion(), hq = new T.Quaternion(), oq = new T.Quaternion(), rp = V(), hp = V(), basis = (q, a, b, c) => q.setFromRotationMatrix(N.makeBasis(a, b, c));
  const under = (b) => pileOf(b.on).filter((o) => o.slot < b.slot).reduce((h, o) => h + o.thick, 0);
  const setBooks = () => {
    fw.set(Math.sin(dir), 0, Math.cos(dir)); basis(hq, UP, sd.crossVectors(fw, UP), fw); const inHand = books.filter((b) => b.lift > 0).sort((a, b) => a.slot - b.slot); let tall3 = 0, awayN = 0, sideN = 0;
    for (const b of books) {
      const home = b.on !== "side" && b.lift === 0; for (const m of b.real.parts) m.visible = home; b.tome.visible = !home; awayN += home || b === tale ? 0 : b.on === "pile" ? Math.min(1, b.lift * 3) : 1; if (b.on === "side") sideN += 1 - b.lift;
    }
    for (const b of inHand) { b.stack = tall3 + b.thick * .37; tall3 += b.thick * .74; }
    for (const b of books) if (b.tome.visible) {
      const t = b.on === "pile" ? b.turn : b.turn2, c = Math.cos(t), s = Math.sin(t), [cx, cz, cy] = b.on === "pile" ? [b.x, PILE[1], b.y] : [...SIDE, under(b) + b.thick / 2]; basis(rq, UP, ay.set(c, 0, -s), az.set(-s, 0, -c)); rp.set(cx + s * b.deep / 2, DESK + cy, cz + c * b.deep / 2); if (b.on === "shelf") { basis(rq, ax.set(-1, 0, 0), UP, az.set(0, 0, -1)); rp.set(b.spine[0], b.spine[1], b.spine[2] + ease(0, 1, pulled.k) * .052); }
      const many = inHand.length > 1, sway = many ? Math.sin(clock * 5 + b.stack * 30) * b.stack * .16 : 0, k = ease(0, 1, b.lift), o = ease(0, 1, b.open), g = b.tome; hp.copy(at(.066, sway, (many ? .058 : .077) + (b.stack || 0) + eased.hop * size));
      g.position.copy(rp).lerp(hp, k); g.position.y += Math.sin(k * Math.PI) * .035; if (b.on === "shelf") g.position.z += Math.sin(k * Math.PI) * .09; g.quaternion.copy(rq).slerp(hq, k);
      if (o) { const a = .62; az.copy(fw).multiplyScalar(-Math.cos(a)).addScaledVector(UP, Math.sin(a)); ay.copy(UP).multiplyScalar(Math.cos(a)).addScaledVector(fw, Math.sin(a)); basis(oq, ax.crossVectors(ay, az), ay, az); g.position.lerp(at(.128, 0, .069), o); g.quaternion.slerp(oq, o); }
      g.scale.setScalar(mix(1, .74, k)); const w = ease(.45, 1, b.open); fold(b, w);
    }
    const onPile = (b) => b.on === "pile" && b.lift < .12; relight(lids[0], onPile(books[0]) && !onPile(books[1])); relight(lids[1], onPile(books[1]) && !onPile(books[2]));
    pileShade.visible = sideN > .02; pileShade.material.opacity = Math.min(1, sideN) * .8; gone(ease(0, .5, cup.held), awayN < 2.99 ? Math.max(0, awayN - 1) * .3 : ease(0, 1, awayN - 2), ease(0, .3, note.lift)); setNote();
  };
  const deskQ = new T.Quaternion(), nib = V(), penUp = V(), nibGoal = { x: .02, y: .06, up: 0 };
  const setNote = () => { // lying in its place, carried, open on the desk (or in his lap on a phone), or held up to show
    const b = note, home = b.lift === 0, g = b.tome; for (const m of realNote) m.visible = home; g.visible = pen.visible = !home; if (home) return;
    const c = Math.cos(-1.8208), s = Math.sin(-1.8208), k = ease(0, 1, b.lift), l = ease(0, 1, b.lay), h = ease(0, 1, b.show); basis(rq, UP, ay.set(c, 0, -s), az.set(-s, 0, -c)); rp.set(.62 + s * b.deep / 2, DESK + .006, .27 + c * b.deep / 2); basis(hq, UP, sd.crossVectors(fw, UP), fw);
    g.position.copy(rp).lerp(at(.066, 0, .077), k); g.position.y += Math.sin(k * Math.PI) * .035; g.quaternion.copy(rq).slerp(hq, k);
    if (l) { const a = tall ? .62 : Math.PI / 2 - .05; az.copy(fw).multiplyScalar(-Math.cos(a)).addScaledVector(UP, Math.sin(a)); ay.copy(UP).multiplyScalar(Math.cos(a)).addScaledVector(fw, Math.sin(a)); basis(deskQ, ax.crossVectors(ay, az), ay, az); g.position.lerp(tall ? at(.12, 0, .066) : at(.142, 0, .009), l); g.quaternion.slerp(deskQ, l); }
    if (h) { basis(deskQ, ax.crossVectors(UP, fw), UP, fw); g.position.lerp(at(.105, 0, .082), h); g.quaternion.slerp(deskQ, h); }
    g.scale.setScalar(mix(1, .74, k)); fold(b, ease(.45, 1, b.lay), tall ? .2 : .05); g.updateMatrixWorld(true);
    if (b.pen === "book") { nib.set(b.thick / 2 + .0045, -.05, b.deep * .5); penUp.set(0, 1, 0).applyQuaternion(g.quaternion); g.localToWorld(nib); if (b.lay > .4) g.localToWorld(nib.set(0, -.08, .005)); } // rides on the cover
    else { g.localToWorld(nib.set(nibGoal.x, nibGoal.y, .003 + nibGoal.up)); penUp.copy(UP).addScaledVector(fw, -.55).addScaledVector(sd, .35).normalize(); }
    pen.position.lerp(nib, b.pen === "book" ? 1 : .5); pen.quaternion.setFromUnitVectors(UP, penUp); pen.scale.setScalar(mix(1, .74, k));
  };
  const onPen = () => { arms[0].goal = { ...world(tmp.copy(pen.position).addScaledVector(penUp, .036)), far: true }; }; // he is right-handed
  const onBook = (b) => { const o = b && b.open > .5, many = books.filter((q) => q.lift > .5).length > 1, f = o ? .118 : .11, l = o ? b.long * .5 : b ? b.long * .39 : .088, h = o ? .06 : many ? .062 : .08; hands(world(at(f, -l, h)), world(at(f, l, h))); };
  const reach = (where) => { const [cx, cz] = where === "pile" ? PILE : SIDE, h = pileOf(where).reduce((q, b) => q + b.thick, 0) - .005, a = Math.atan2(cx - x, cz - z), f = Math.hypot(cx - x, cz - z) - .06; tmp.set(x + Math.sin(a) * f, 0, z + Math.cos(a) * f); hands(world(out.set(tmp.x - Math.cos(a) * .06, DESK + Math.max(.02, h), tmp.z + Math.sin(a) * .06)), world(out.set(tmp.x + Math.cos(a) * .06, DESK + Math.max(.02, h), tmp.z - Math.sin(a) * .06))); };
  const facing = (where) => { const [cx, cz] = where === "pile" ? PILE : SIDE, s = SPOT[where === "pile" ? "book" : "side"]; return Math.atan2(cx - s[0], cz - s[1]); }, stand = (where) => where === "pile" ? "book" : "side";
  function* take(list) { yield walk(stand(list[0].on)); yield turn(facing(list[0].on)); busy = true; yield hold(.45, () => { pose.lean = .12; reach(list[0].on); }); yield hold(.8, (u) => { list.forEach((b) => { b.lift = Math.max(.001, u); }); pose.lean = .12 * (1 - u); onBook(list[0]); }); list.forEach((b) => { b.lift = 1; }); }
  function* put(list, where) { yield both(walk(stand(where), .15), () => onBook(list[0])); yield both(turn(facing(where)), () => onBook(list[0])); const n = pileOf(where).filter((b) => !list.includes(b)).length; list.forEach((b, i) => { b.on = where; b.slot = where === "pile" ? books.indexOf(b) : n + i; }); yield hold(.8, (u) => { list.forEach((b) => { b.lift = Math.max(.001, 1 - u); }); pose.lean = .1 * u; onBook(list[0]); }); list.forEach((b) => { b.lift = 0; }); busy = false; yield hold(.3, () => { reach(where); }); }
  books.forEach((b, i) => { b.slot = i; });

  const WAVE = (t) => own(.335 + Math.sin(t * 9.5) * .075, .58, .12), CHEEKS = (t) => hands(own(-.245, .52 + Math.sin(t * 6) * .006, .27), own(.245, .52 + Math.sin(t * 6) * .006, .27));
  const nice = (sec) => hold(sec, (u, t) => { pose.joy = 1; pose.talk = .6 + .25 * Math.sin(t * 8); pose.tilt = Math.sin(t * 2.6) * .1; pose.hop = Math.abs(Math.sin(t * 6)) * .035; CHEEKS(t); });
  const INSIGHTS = ["This is a very good insight.", "Oh, I’ve gained more insight!", "I didn’t know that!", "Now it makes sense.", "Wow, that’s clever.", "I should remember this.", "Interesting…", "One more page…", "This part is gold.", "So that’s how it works!", "I can use this.", "Learning every day."]; let left = [];
  const insight = () => { if (!left.length) left = [...INSIGHTS].sort(() => Math.random() - .5); return left.pop(); }; // none twice until all are used
  let here2 = false; // the camera has reached the desk
  const dim = () => sky.bright * sky.strength < .9, greeting = () => sky.hour < 4 ? "Hello, night owl!" : sky.hour < 12 ? "Good morning!" : sky.hour < 17 ? "Good afternoon!" : "Good evening!";
  const outlook = () => any({ rain: ["Rain! I’m glad we’re inside.", "Listen to that rain."], storm: ["Thunder! Hold my hand?", "What a storm!"], rainbow: ["A rainbow! Make a wish."], aurora: ["Northern lights! Wow.", "The sky is dancing!"], meteors: ["A shooting star! Make a wish.", "Did you see that one?"], fireworks: ["Fireworks! What are we celebrating?", "Ooh! Aah!"], birds: ["Where are they flying to?", "Hello, birds!"], }[sky.scene] || (sky.hour < 5 ? ["So quiet out there.", "The city is asleep."] : sky.hour < 7.5 ? ["Look, the sun is coming up!", "A new day!"] : sky.hour < 12 ? ["What a bright morning!", "Good day to build something.", "That’s Independence Avenue!"] : sky.hour < 16.5 ? ["The sun is out!", "Lovely afternoon.", "Look, Aso Rock!"] : sky.hour < 19.2 ? ["What a sunset!", "Look at those colours."] : ["Look at the city lights!", "Can you see the moon?", "I love the night view."]));
  let byVisitor = false; // the visitor's own choice of light is left alone, unless he needs to read
  function* pull(line) {
    hurry ||= !!line; if (line) say(line, 1.7); yield walk("lamp"); yield turn(0); yield hold(.4, (u) => { pose.lookX = -.9; pose.lookY = -.9; pose.nod = -.12; pose.tilt = .08; arms[0].goal = own(-.27, .66, .06); });
    yield hold(.34, (u) => { pose.hop = Math.sin(u * Math.PI / 2) * .16; arms[0].goal = world(findBob()); }); yield hold(.2, (u) => { tug = u; pose.hop = .16 * (1 - u * .7); arms[0].goal = world(findBob()); }); lamp.flip(); tug = 0; swing = .34; swingT = 0; pose.hop = 0; yield hold(.35, () => { arms[0].goal = own(-.27, .6, .08); }); calmDown();
  }
  /* Things for his other jobs: a glowing plan he checks step by step, and three small lights to juggle */
  const plan3 = (() => { const c = document.createElement("canvas"); c.width = 512; c.height = 300; const q = c.getContext("2d"), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(.29, .17), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false })); m.visible = false; m.renderOrder = 6; scene.add(m);
    return { m, draw(done, flow) { // done = steps ticked so far, with the running one part way
      q.clearRect(0, 0, 512, 300); q.fillStyle = "rgb(24 13 7 / .74)"; q.strokeStyle = "rgb(255 170 100 / .85)"; q.lineWidth = 3; q.beginPath(); q.roundRect(4, 4, 504, 292, 20); q.fill(); q.stroke(); q.textAlign = "center"; q.fillStyle = "#ffcf9a"; q.font = '500 27px "DM Mono", monospace'; q.fillText(done >= 3 ? "All steps work" : "Checking the steps", 256, 50);
      ["Collect", "Sort", "Send"].forEach((w, i) => { const x0 = 98 + i * 158, k = clamp(done - i), y0 = 150; if (i < 2) { q.strokeStyle = "rgb(255 170 100 / .4)"; q.lineWidth = 5; q.beginPath(); q.moveTo(x0 + 46, y0); q.lineTo(x0 + 112, y0); q.stroke(); if (done > i + 1) { q.fillStyle = "#ffe2b8"; q.beginPath(); q.arc(x0 + 46 + 66 * ((flow * 1.3 + i * .4) % 1), y0, 7, 0, 7); q.fill(); } }
        q.fillStyle = k >= 1 ? "#d9692a" : "rgb(255 150 80 / .16)"; q.strokeStyle = "#ffb066"; q.lineWidth = 5; q.beginPath(); q.arc(x0, y0, 41, 0, 7); q.fill(); q.beginPath(); q.arc(x0, y0, 41, -1.571, -1.571 + 6.283 * k); q.stroke(); if (k >= 1) { q.strokeStyle = "#fff4e4"; q.lineWidth = 8; q.lineCap = "round"; q.lineJoin = "round"; q.beginPath(); q.moveTo(x0 - 17, y0 + 1); q.lineTo(x0 - 4, y0 + 14); q.lineTo(x0 + 18, y0 - 13); q.stroke(); }
        q.fillStyle = "#ffe9cf"; q.font = '500 29px "DM Mono", monospace'; q.fillText(w, x0, 245); }); t.needsUpdate = true; } }; })();
  const orbs = calm ? [] : ["#ffb066", "#ff7a3c", "#ffe2b8"].map((c) => { const m = new T.Mesh(new T.SphereGeometry(.0125, 18, 14), new T.MeshBasicMaterial({ color: c, toneMapped: false })); m.visible = false; scene.add(m); return m; });
  /* ---------- The rings: he draws one, steps in, and steps out somewhere else ---------- */
  const ZONES = { // where he stands, which way he faces, the ring behind him, how the other ring looks at it (eye, look), and where the visitor is taken to watch (from, at)
    shelf: { ground: BOARD, x: -2.355, z: -1.07, yaw: 0, R: .185, ring: [-2.355, BOARD + .186, -1.172], eye: [-2.27, 1.56, -.22], look: [-2.41, 1.445, -1.08], from: [-1.72, 1.6, .5], at: [-2.38, 1.5, -1.08], press: [-2.92, 1.22, -1.2, -1.9, 1.68, -.93] },
    top: { ground: 1.735, x: -2.42, z: -1.07, yaw: 0, R: .2, ring: [-2.42, 1.937, -1.172], eye: [-2.3, 2, -.2], look: [-2.42, 1.89, -1.08], from: [-1.72, 1.85, .5], at: [-2.38, 1.84, -1.08], press: [-2.92, 1.68, -1.2, -1.9, 2.1, -.93] },
    sofa: { ground: .497, x: 2.6, z: 1.88, yaw: -Math.PI / 2, R: .21, ring: [2.74, .71, 1.88], eye: [1.62, .98, 1.8], look: [2.62, .66, 1.9], from: [.72, 1.3, 1.95], at: [2.6, .68, 2], press: [2.32, .12, 1.3, 3.28, .98, 3.3] },
    table: { ground: .4715, x: 1.955, z: 2.27, yaw: -Math.PI / 2, R: .19, ring: [2.07, .664, 2.27], eye: [1.1, .92, 2.2], look: [1.96, .62, 2.27], from: [.6, 1.2, 2.45], at: [1.96, .62, 2.27], press: [1.68, .3, 2, 2.28, .52, 2.58] },
    ledge: { ground: .815, x: -3.158, z: 1.1, yaw: Math.PI / 2, R: .2, ring: [-3.236, 1.017, 1.1], eye: [-2.2, 1.12, 1.16], look: [-3.2, .985, 1.1], from: [-1.3, 1.3, 1.3], at: [-3.2, 1.12, 1.1], press: [-3.34, .66, -.32, -3.06, .9, 2.52] },
    rack: { ground: 1.982, x: 2.4, z: -.68, yaw: -.5, R: .2, ring: [2.449, 2.184, -.77], eye: [1.95, 2.3, .2], look: [2.4, 2.13, -.7], from: [1.2, 1.95, 1.35], at: [2.4, 1.98, -.6], press: [2.06, 0, -1.12, 2.78, 2.06, -.36] },
    cabinet: { ground: .642, x: 3, z: .72, yaw: -Math.PI / 2, R: .19, ring: [3.1, .834, .72], eye: [2.2, 1.05, .75], look: [3, .8, .72], from: [1.75, 1.35, .2], at: [3, .8, .55], press: [2.82, .05, -.1, 3.29, .95, .95] },
  }, spotAt = V(), watch = { from: V(), at: V() }; let aimAt = "";
  for (const n in ZONES) { const o = ZONES[n], d = Math.atan2(o.x - .15, 1.62 - o.z) * 180 / Math.PI; o.turn = Math.sign(d) * Math.max(66, Math.abs(d)); }
  const zoneSeen = (n) => { if (!camera) return false; const o = ZONES[n]; spotAt.set(o.x, o.ground + .15, o.z).project(camera); return spotAt.z < 1 && Math.abs(spotAt.x) < .93 && Math.abs(spotAt.y) < .93; };
  const deskSeen = () => { spotAt.set(0, DESK + .2, .2).project(camera); return spotAt.z < 1 && Math.abs(spotAt.x) < .95; };
  const onDesk = (n) => { const [a, b] = spotOf(n), R = tall ? .172 : .2; return { ground: DESK, x: a, z: b, yaw: 0, R, ring: [a, DESK + R + .002, b - .16], eye: [a * .8, DESK + .4, b + .95], look: [a * .9, DESK + .17, b] }; };
  const cutAt = (p, on) => { if (on && p.flat) { clip.normal.set(0, p.flat, 0); clip.constant = -p.flat * p.ring[1]; uCut.value.set(0, p.flat, 0, clip.constant); return; } if (!on) { clip.normal.set(0, 1, 0); clip.constant = 99; uCut.value.set(0, 1, 0, 99); return; } clip.normal.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); clip.constant = -(clip.normal.x * p.ring[0] + clip.normal.z * p.ring[2]) - .002; uCut.value.set(clip.normal.x, 0, clip.normal.z, clip.constant); };
  function* cast(a, b, line) { // facing the visitor, his hand draws the circle that appears behind him
    yield turn(a.yaw); busy = true; portal.put(0, a); portal.put(1, b); if (line) say(line, 2); const circle = (t, u) => { const w = Math.PI / 2 - u * Math.PI * 4; arms[1].goal = own(.2 + Math.cos(w) * .17, .56 + Math.sin(w) * .2, .26); arms[0].goal = own(-.27, .44, .2); pose.lookX = Math.cos(w) * .5; pose.lookY = -Math.sin(w) * .4; };
    yield hold(1.5, (u, t) => { circle(t, u); pose.lean = -.05; portal.trace(0, u); portal.trace(1, u); }); portal.widen(0); portal.widen(1); yield hold(.55, (u) => { pose.joy = 1; pose.lookX = pose.lookY = 0; hands(own(-.36, .5 + .16 * u, .06), own(.36, .5 + .16 * u, .06)); }); calmDown();
  }
  function* cross(a, b, midway) { // in at a, out at b
    yield turn(a.yaw + Math.PI); crossing = true; const inward = [-Math.sin(a.yaw), -Math.cos(a.yaw)], deep = Math.abs((a.ring[0] - a.x) * inward[0] + (a.ring[2] - a.z) * inward[1]) + .1; cutAt(a, true);
    yield hold(.75, (u, t, dt) => { x = a.x + inward[0] * deep * u; z = a.z + inward[1] * deep * u; gait += dt * 17; pace = 1; pose.lean = .1; }); midway?.(); ground = b.ground; y = 0; dir = b.yaw; const o = [Math.sin(b.yaw), Math.cos(b.yaw)], back = Math.abs((b.x - b.ring[0]) * o[0] + (b.z - b.ring[2]) * o[1]) + .1; cutAt(b, true); x = b.x - o[0] * back; z = b.z - o[1] * back; group.position.set(x, ground, z); yield hold(midway ? .85 : .25); // time for the visitor to get there too
    yield hold(.75, (u, t, dt) => { x = b.x - o[0] * back * (1 - u); z = b.z - o[1] * back * (1 - u); gait += dt * 17; pace = 1; pose.lean = .06; }); cutAt(b, false); crossing = false; pose.lean = 0; pace = 0; x = b.x; z = b.z;
  }
  const seenAt = (p, m = .84) => { spotAt.set(p[0], DESK + .12, p[1]).project(camera); return spotAt.z < 1 && Math.abs(spotAt.x) < m; }, openAt = (px, pz) => ways.open(tall ? clamp(px, -.32, .32) : px, pz);
  const floorRing = (p) => ({ flat: 1, yaw: 0, R: tall ? .13 : .15, ring: [p[0], DESK + .019, p[1]], eye: [p[0], DESK + .75, p[1] + .34], look: [p[0], DESK + .05, p[1]] }), skyRing = (p) => ({ ...floorRing(p), flat: -1, ring: [p[0], DESK + .56, p[1]] });
  /* A ring opens under his feet. He hangs there for a moment, looks down, and drops out of another one above the desk */
  function* plunge(a, b, { laps = 0, line = "" } = {}) {
    yield walk(a); yield turn(toCamera); busy = true; portal.put(0, floorRing(a)); portal.put(1, skyRing(laps ? a : b)); if (line) say(line, 2);
    yield hold(1, (u, t) => { portal.trace(0, u); portal.trace(1, u); const w = -u * Math.PI * 4; pose.nod = .2; pose.lookY = .8; arms[1].goal = own(.24 + Math.cos(w) * .09, .24, .2 + Math.sin(w) * .09); arms[0].goal = own(-.3, .4, .1); }); portal.widen(0); portal.widen(1); crossing = true;
    yield hold(.95, (u, t) => { air = .012 + Math.sin(t * 9) * .003; pose.nod = u < .55 ? .3 : 0; pose.lookY = u < .55 ? 1 : 0; pose.talk = u > .55 ? .5 : 0; hands(own(-.36, .5 + Math.sin(t * 26) * .07, .04), u > .55 ? WAVE(t) : own(.36, .5 - Math.sin(t * 26) * .07, .04)); }); // nothing under his feet
    let v = 0; const cry = () => { pose.talk = .9; pose.lookY = 0; pose.nod = -.1; hands(own(-.32, .82, .02), own(.32, .82, .02)); };
    for (let n = 0; n <= laps; n++) {
      const to = laps ? a : b, last = n === laps; if (n === 1) say(any(["Wheeeee!", "Again! Again!"]), 2); cutAt(floorRing(a), true); yield (dt) => { v = Math.min(2.1, v + dt * 3.4); air -= v * dt; cry(); return air < -.4; };
      if (last) portal.close(0); [x, z] = to; y = floor(x, z); air = .56 + .02; cutAt(skyRing(to), true); group.position.set(x, ground + y + air, z); yield (dt) => { v = Math.min(2.1, v + dt * 3.4); air -= v * dt; cry(); if (last) return air <= 0; return air <= .012; };
    }
    air = 0; cutAt(null, false); portal.close(0); portal.close(1); crossing = false; heading = ""; spot = ""; calmDown(); yield hold(.45, (u) => { pose.squash = Math.sin(u * Math.PI) * .34; hands(own(-.36, .3, .05), own(.36, .3, .05)); }); calmDown(); busy = false;
  }
  const PERCH = () => tall ? ["edge", "front"] : ["homeL", "left", "edge", "front", "right"], nearest = (px, pz) => PERCH().sort((a, b) => Math.hypot(SPOT[a][0] - px, SPOT[a][1] - pz) - Math.hypot(SPOT[b][0] - px, SPOT[b][1] - pz))[0];
  const follow = (n) => { aimAt = n; turnTo(ZONES[n].turn, true); }; // the visitor's view goes where he goes
  function* brisk(job) { for (const s of job) { yield (dt) => !!next || s(dt); if (next) break; } if (pulled.k) { const k = pulled.k; yield hold(.2, (u) => { pulled.k = k * (1 - u); }); pulled.k = 0; } if (leaner.k % 1) leaner.k = 1; } // another place was pressed: he stops what he is doing there
  const row = () => { // the two books that move
    for (const [o, m] of [[pulled, () => M.makeTranslation(0, 0, ease(0, 1, pulled.k) * .052)], [leaner, () => { const k = ease(0, 1, leaner.k); return M.makeTranslation(-2.4685 - .0172 * k, BOARD, 0).multiply(N.makeRotationZ(.16 * k)).multiply(N.makeTranslation(2.4685, -BOARD, 0)); }]]) if (o.was !== o.k) { o.was = o.k; o.body.move(m()); }
  };
  const visit = {
    *shelf() {
      say(any(["Hello from the shelf!", "Up here!"]), 2); yield hold(2, (u, t) => { pose.joy = 1; pose.talk = t < 1.2 ? .5 : 0; arms[1].goal = WAVE(t); }); calmDown(); if (halt()) return;
      yield turn(-Math.PI / 2); const FRONT = -.985, touchBook = (bx, h, dz = 0) => hands(world(tmp.set(bx, BOARD + h, FRONT + dz)), { ...world(tmp.set(bx + .02, BOARD + h * .55, FRONT + dz)), far: true });
      const tidyRow = function* () {
        if (tale && tale.on !== "shelf") { say("One is missing… oh, it’s on the desk!", 2.2); yield hold(2.2, (u, t) => { pose.lookX = Math.sin(t * 4) * .6; pose.tilt = .12; arms[1].goal = own(.17, .5, .26); }); return; } // looks along the row, pulls one out, reads the back of it, slides it home
        say(any(["Let me see…", "Which one is this?"]), 1.6); yield hold(.8, (u) => { pose.lean = .12 * u; pose.lookY = -.2; pose.yaw = .25; touchBook(-2.5, .12); arms[0].goal.far = true; }); yield hold(.7, (u) => { pulled.k = u; pose.lean = .12; pose.yaw = .3; touchBook(-2.51, .12, .052 * u); arms[0].goal.far = true; }); pulled.k = 1;
        yield hold(1.5, (u, t) => { pose.lean = .14; pose.yaw = .3; pose.lookY = .3; pose.lookX = Math.sin(t * 4) * .5; pose.tilt = .12; touchBook(-2.51, .12 + Math.sin(t * 3) * .02, .055); arms[0].goal.far = true; }); say(any(["A classic. Back you go.", "Good one. Next time!"]), 1.8);
        yield hold(.6, (u) => { pulled.k = 1 - u; pose.lean = .16; pose.tilt = 0; pose.yaw = .3; touchBook(-2.51, .12, .055 * (1 - u)); arms[0].goal.far = true; }); pulled.k = 0;
      };
      yield* tidyRow(); calmDown();
      if (leaner.k > .5) { yield hold(.45, (u) => { leaner.k = 1 - u * u; pose.lean = -.1; pose.talk = .8; }); leaner.k = 0; say("Not you again!", 1.6); yield hold(.8, (u, t) => { pose.lean = -.08; pose.talk = .6; hands(own(-.34, .5, .06), own(.34, .5, .06)); }); calmDown(); } else say("This one always leans.", 1.8);
      const push = (u) => { const px = -2.425 - .034 * ease(0, 1, u); hands(world(tmp.set(px, BOARD + .13, -1.03)), world(tmp.set(px, BOARD + .07, -1.1))); pose.lean = .1 + .1 * u; }; yield hold(.6, () => push(0)); yield hold(.9, (u) => { leaner.k = u; push(u); }); leaner.k = 1;
      yield hold(1, (u, t) => { const k = Math.max(0, Math.sin(t * 13)); hands(world(tmp.set(-2.452, BOARD + .11, -1.03 + .0)), { ...world(tmp.set(-2.47, BOARD + .212 + k * .022, -1.06)), far: true }); pose.hop = .06; }); calmDown(); // two little pats on top
      yield turn(toCamera); say(any(["All tidy!", "Much better."]), 1.8); yield hold(1.8, (u, t) => { pose.joy = 1; pose.talk = t < 1 ? .5 : 0; pose.hop = Math.abs(Math.sin(t * 6)) * .05; hands(own(-.3, .5, .1), own(.3, .5, .1)); });
    },
    *sofa() {
      yield hold(.7, (u) => { pose.sit = 1; pose.hop = Math.sin(u * Math.PI) * .25; }); say(any(["Best seat in the house.", "Ooh, comfy!"]), 2.2); yield hold(2.4, (u, t) => { pose.sit = 1; pose.joy = 1; pose.hop = Math.abs(Math.sin(t * 6)) * .07 * (1 - u); pose.talk = t < 1.2 ? .5 : 0; hands(own(-.3, .22, .1), own(.3, .22, .1)); });
      if (halt()) return; say(any(["You should sit down too.", "This is where ideas land."]), 2.4); yield hold(2.8, (u, t) => { pose.sit = 1; pose.lean = -.12; pose.lookX = Math.sin(t * 1.4) * .5; pose.yaw = pose.lookX * .4; pose.talk = t < 1.5 ? .4 : 0; arms[1].goal = u > .5 ? WAVE(t) : null; }); pose.sit = pose.lean = 0; yield hold(.35);
    },
    *top() {
      say(any(["Top shelf!", "Ooh, nice and high."]), 2); yield hold(1.8, (u, t) => { pose.joy = 1; pose.talk = t < 1 ? .5 : 0; arms[1].goal = WAVE(t); }); calmDown(); yield turn(Math.PI / 2); say("This one needs a polish.", 1.9); // the copper shape
      yield hold(2.8, (u, t) => { pose.lean = .14; pose.lookY = .2; pose.hop = .02 + Math.abs(Math.sin(t * 6)) * .012; const w = t * 9; for (const [i, h] of [[0, .1], [1, .075]]) arms[i].goal = { ...world(tmp.set(-2.235, 1.735 + h + Math.sin(w + i * 3) * .022, -1.03 + Math.cos(w + i * 3) * .022 - i * .06)), far: true }; }); calmDown(); yield turn(toCamera); say(any(["Shiny!", "Now it sparkles."]), 1.7); yield hold(1.7, (u, t) => { pose.joy = 1; pose.talk = t < .9 ? .5 : 0; pose.hop = Math.abs(Math.sin(t * 6)) * .06; hands(own(-.3, .6, .1), own(.3, .6, .1)); });
    },
    *table() {
      yield hold(.5, (u) => { pose.hop = Math.sin(u * Math.PI) * .2; }); say(any(["These are good books.", "Standing on knowledge!"]), 2.2); yield hold(2, (u, t) => { pose.nod = .3; pose.lookY = 1; pose.lookX = Math.sin(t * 3) * .5; pose.talk = t < 1.2 ? .45 : 0; }); calmDown();
      yield hold(3, (u, t) => { pose.sit = 1; pose.joy = 1; pose.roll = Math.sin(t * 3) * .06; arms[1].goal = u > .3 ? WAVE(t) : null; }); pose.sit = 0; calmDown(); yield hold(.3);
    },
    *rack() {
      say(any(["Whoa, it’s warm up here!", "Hello from the servers!"]), 2.2); yield hold(2, (u, t) => { pose.joy = 1; pose.talk = t < 1.2 ? .5 : 0; arms[1].goal = WAVE(t); }); calmDown(); yield hold(2, (u, t) => { pose.lean = .24 * ease(0, .3, u); pose.nod = .35; pose.lookY = 1; pose.lookX = Math.sin(t * 5) * .5; pose.tilt = Math.sin(t * 2) * .05; }); calmDown();
      say(any(["Blink, blink, blink. I like it.", "So many little lights!"]), 2.2); yield hold(2.2, (u, t) => { pose.joy = 1; pose.talk = t < 1.3 ? .5 : 0; const b = Math.sin(t * 7); pose.roll = b * .08; hands(own(-.3, .5 + b * .1, .12), own(.3, .5 - b * .1, .12)); });
    },
    *cabinet() {
      say(any(["More books? I love it here.", "A quiet corner."]), 2.2); yield hold(2, (u, t) => { pose.joy = 1; pose.talk = t < 1.2 ? .5 : 0; arms[1].goal = WAVE(t); }); calmDown(); yield turn(Math.PI); // the books stand on his right
      yield hold(1.8, (u, t) => { pose.lean = .1; const h = .19 + Math.abs(Math.sin(t * 6)) * .03; hands({ ...world(tmp.set(2.98, .642 + h, .55)), far: true }, { ...world(tmp.set(3.05, .642 + h, .55)), far: true }); }); calmDown(); yield turn(toCamera); say("All in order.", 1.6); yield hold(1.7, (u, t) => { pose.joy = 1; pose.talk = t < .9 ? .5 : 0; pose.hop = Math.abs(Math.sin(t * 6)) * .05; });
    },
    *ledge() {
      yield turn(-Math.PI / 2 + .35); say(outlook(), 2.4); yield hold(2.8, (u, t) => { pose.nod = -.14; pose.lookY = -.3; pose.tilt = Math.sin(t * 2) * .07; hands(own(-.14, .52, .27), own(.14, .52, .27)); }); calmDown(); if (halt()) return;
      yield turn(toCamera); say(any(["What a view from here!", "I could watch this all day."]), 2.2); yield hold(2.6, (u, t) => { pose.sit = 1; pose.joy = 1; pose.talk = t < 1.4 ? .5 : 0; arms[1].goal = WAVE(t); pose.roll = Math.sin(t * 3) * .05; }); pose.sit = 0; yield hold(.35);
    },
  };
  let wantZone = "", wantSpot = "", tourDone = false;
  function* invite(line, sec = 24) { // points at the monitor and waits for an answer; anything the visitor does ends it
    asked = clock; asking = true; say(line, sec, true); let t = 0, was = "";
    yield (dt) => {
      t += dt; const beat = t % 7, show = eyed === "screen" || !eyed && beat < 4.2; if (eyed !== was) { was = eyed; if (eyed === "screen") { cheer = .7; words = `Yes, that’s the one! ${press} it.`; } else words = line; }
      if (show) { toScreen(t); pose.lookX = .7; pose.lookY = -.45; pose.yaw = .4; pose.joy = t % 7 < 2 ? 1 : 0; } else { arms[1].goal = eyed === "outside" ? null : own(.33, .5 + Math.sin(t * 5) * .03, .16); arms[0].goal = eyed === "outside" ? own(-.42, .62 + Math.sin(t * 6) * .03, .02) : eyed === "tour" ? own(-.33, .66, .08) : null; if (eyed === "outside") { pose.lookX = -.9; pose.yaw = -.5; } else gaze(); pose.joy = eyed ? 1 : 0; pose.hop = eyed === "tour" ? Math.abs(Math.sin(t * 7)) * .07 : 0; }
      pose.talk = t < 3.2 ? .5 * Math.abs(Math.sin(t * 9)) : 0; return !!next || resting || t > sec; };
    asking = false; words = ""; eyed = ""; asked = clock; calmDown();
  }
  const GUIDE = { // the stops of the tour, and what he tells there
    sofa: ["This is where ideas start.", "Tell us what costs you time. We love a challenge."], rack: ["Up here it’s all cloud and automation.", "Little lights, big jobs."], ledge: ["", `${press} the window any time to watch the sky.`],
  };
  function* guide(n) {
    const [a, b] = GUIDE[n]; yield turn(toCamera); say(a || outlook() || "Best view in the office!", 2.7); yield hold(2.6, (u, t) => { pose.joy = t < 1.4 ? 1 : 0; pose.talk = t < 1.8 ? .5 * Math.abs(Math.sin(t * 9)) : 0; arms[1].goal = WAVE(t); if (n === "ledge") arms[1].goal = null, arms[0].goal = own(-.3, .66, -.1); });
    calmDown(); if (halt()) return; say(b, 3.3); yield hold(3.2, (u, t) => { gaze(); pose.talk = t < 2.2 ? .5 * Math.abs(Math.sin(t * 9)) : 0; pose.sit = n === "sofa" ? 1 : 0; hands(own(-.32, .48 + Math.sin(t * 5) * .03, .14), own(.32, .48 - Math.sin(t * 5) * .03, .14)); }); pose.sit = 0; calmDown();
  }
  const shut = () => { portal.close(0); portal.close(1); }; // the rings close behind him
  const does = {
    *host() { // the visitor's view turns through the whole room; he stays at the desk and tells what is going by
      yield turn(toCamera); let t = 0; yield (dt) => { t += dt; pose.joy = 1; pose.talk = words ? .5 * Math.abs(Math.sin(t * 9)) : 0; pose.tilt = Math.sin(t * 2.4) * .06; hands(own(-.34, .5 + Math.sin(t * 4) * .04, .12), WAVE(t)); return !hosting || !!next; }; calmDown(); if (lead && !next) next = "invite";
    },
    *guide() { // the tour: from place to place through his rings
      say("Follow me!", 1.5); wantZone = tour?.shift() || "sofa"; yield* does.portal();
    },
    *invite() { yield walk(any(PERCH().filter((n) => n !== "right" && n !== "front" || tall))); yield turn(toCamera); const own1 = lead; lead = ""; yield* invite(own1 ? own1 : asked && tourDone ? `That’s my office! ${press} the screen to see the work, or any shelf and I’ll meet you there.` : any([`Still here? Lovely! ${press} the screen to see the work.`, "Where would you like to go next?", "Can I show you something?"]), tourDone ? 20 : 14); tourDone = false; },
    *portal() { // only when a place is pressed: through the ring, and the visitor's view goes along
      let to = wantZone || "shelf"; wantZone = ""; if (!deskSeen()) follow(to); const from = nearest(x, z), a = onDesk(from); yield walk(from); yield* cast(a, ZONES[to], any(["Watch this!", "Shortcut!", "Come with me!"])); yield* cross(a, ZONES[to], () => follow(to)); shut();
      for (;;) {
        away = to; hurry = false; yield* brisk(tour ? guide(to) : visit[to]()); calmDown(); pose.sit = 0;
        if (tour && !next) { const n = tour.shift(); if (n) { next = "portal"; wantZone = n; } else { tour = null; tourDone = true; break; } }
        for (let i = 0; i < 2 && !next && zoneSeen(to); i++) { yield* brisk((function* () { yield turn(toCamera); yield fidget(); calmDown(); yield hold(1.5, gaze); })()); calmDown(); } // no hurry to leave
        if (next !== "portal" || !wantZone || wantZone === to) break; const n = wantZone; next = wantZone = ""; yield hold(.2); if (!zoneSeen(to)) follow(n); yield* cast(ZONES[to], ZONES[n], any(["Next stop!", "On we go!", "Hold on!"])); yield* cross(ZONES[to], ZONES[n], () => { away = n; follow(n); }); shut(); to = n; // straight on to the next place
      }
      if (next === "portal") next = ""; calmDown(); yield* cast(ZONES[to], a, next ? "" : any(["Back to work!", "Time to go."]));
      yield* cross(ZONES[to], a, () => { away = aimAt = ""; }); spot = from; heading = ""; portal.close(1); yield hold(.25); portal.close(0); busy = false; if (tourDone && !next) next = "invite"; if (next) return; say(any(["Did you miss me?", "Ta-da!", "Home again!"]), 1.7); yield hold(1.7, (u, t) => { pose.joy = 1; pose.talk = .6; pose.hop = Math.abs(Math.sin(t * 6)) * .1; hands(own(-.32, .68, .08), own(.32, .68, .08)); });
    },
    *hop() { // the far end of the desk was pressed
      const p = nearest(x, z), q = wantSpot || (p === "right" || p === "front" ? PERCH()[0] : PERCH().at(-1)); wantSpot = ""; yield walk(p); const a = onDesk(p), b = onDesk(q); yield* cast(a, b, any(["Why walk?", "Now you see me…"])); yield* cross(a, b); spot = typeof q === "string" ? q : ""; heading = ""; portal.close(0); yield hold(.3); portal.close(1); busy = false; if (next) return; say(any(["Over here!", "Here I am!", "Too slow!"]), 1.7); yield hold(1.7, (u, t) => { pose.joy = 1; pose.talk = .6; arms[1].goal = WAVE(t); });
    },
    *welcome() { // already on the desk when Start is pressed, waving while the camera flies in
      let t = 0, second = false; say(`${greeting()} Welcome!`, 2.8, true); yield (dt) => {
        t += dt; const e = near(toCamera() - dir); dir += clamp(e, -dt * 3, dt * 3); const up = clamp((camera.position.y - 1.2) / 4); pose.nod = -.32 * up; pose.lookY = -.7 * up; pose.joy = t % 3.4 < 2.2 ? 1 : 0; pose.talk = .5; pose.hop = Math.abs(Math.sin(t * 5)) * .1; pose.tilt = Math.sin(t * 2.5) * .06;
        arms[1].goal = WAVE(t); arms[0].goal = t % 3.4 < 1.7 ? own(-.335 - Math.sin(t * 9.5) * .075, .58, .12) : null; if (t > 3 && !second) { second = true; say("Come in, come in!", 2.4); } return here2; };
      calmDown(); love = 0; say("It’s my pleasure having you in my space.", 3.1, true); yield nice(3); calmDown(); if (halt()) return; if (outlook()) { yield turn(-Math.PI / 2 + .5); say(outlook(), 2.3); yield hold(2.2, (u, t) => { pose.nod = -.14; pose.lookY = -.3; pose.talk = t < 1.4 ? .5 : 0; pose.tilt = Math.sin(t * 2) * .06; arms[0].goal = null; arms[1].goal = own(.3, .6, .22); }); calmDown(); } if (halt()) return; yield turn(toCamera); yield* invite(`See that screen? ${press} it to go in and see the work. Or shall I show you around first?`);
    },
    *back() { yield hold(.7, (u, t) => { here = ease(0, .4, t); pose.hop = Math.sin(clamp(t / .5) * Math.PI) * .4; }); here = 1; say("Welcome back!", 2, true); yield hold(2.2, (u, t) => { arms[1].goal = WAVE(t); pose.joy = 1; pose.talk = .5; }); },
    *type() {
      yield walk("type"); yield turn(Math.PI); if (Math.random() < .6) say(any(["Let me just finish this…", "Quick bit of code…", "Automating something…"]), 1.9);
      let n = 0, wait = 0, hand = 0; const typing = (sec) => hold(sec, (u, t, dt) => {
        pose.lean = .16; pose.nod = u > .75 ? -.14 : .16; pose.tilt = Math.sin(t * 1.7) * .05; pose.hop = Math.abs(Math.sin(t * 5)) * .012; wait -= dt;
        if (!arms[0].goal) hands(world(tmp.set(keys[2].x, DESK + .055, keys[2].z)), world(tmp.set(keys[1].x, DESK + .055, keys[1].z)));
        if (wait <= 0) { wait = .13 + Math.random() * .09; hand = 1 - hand; const mine = keys.filter((k) => hand ? k.x <= -.06 : k.x > -.06), k = mine[n++ % mine.length]; k.down = 1; if (n % 4 === 0) pop(k.x + (hand ? -.12 : .12)); arms[hand].goal = world(tmp.set(k.x, DESK + .036, k.z)); if (arms[1 - hand].goal) arms[1 - hand].goal.v.y = DESK + .058; }
      });
      yield typing(3.2); calmDown(); if (present()) yield hold(1.4, (u, t) => { pose.yaw = 2.15 * Math.min(1, ease(0, .25, u) * 1) * (1 - ease(.8, 1, u)); pose.twist = pose.yaw * .22; pose.joy = 1; }); calmDown(); // a look back over his shoulder
      yield typing(2.6); yield hold(.35, () => { arms[0].goal = own(-.3, .6, .12); }); const last = keys[3]; yield hold(.22, () => { arms[0].goal = world(tmp.set(last.x, DESK + .034, last.z)); }); last.down = 1; enter(); pop(.05); pop(-.2); calmDown(); yield hold(.7, () => { pose.nod = -.2; }); yield turn(toCamera); say(any(["Done!", "Shipped!", "It works!"]), 1.3); yield hold(1.3, (u, t) => { pose.joy = 1; pose.talk = .7; pose.hop = Math.abs(Math.sin(t * 7)) * .09; hands(own(-.3, .66, .08), own(.3, .66, .08)); });
    },
    *mug() {
      yield walk("mug"); yield turn(Math.PI / 2); busy = true; cup.from = dir; cup.f = MUG[0] - x; cup.held = 0; yield hold(.5, () => { pose.lean = .1; pose.lookY = .5; setCup(); onCup(); });
      yield hold(.7, (u) => { cup.held = Math.max(.001, ease(0, 1, u)); pose.lean = .1 * (1 - u); onCup(); }); cup.f = .115; cup.held = 1; yield both(turn(toCamera), onCup);
      if (Math.random() < .5) yield hold(1.1, (u, t) => { cup.h = mix(.032, .06, ease(0, .4, u)); pose.nod = .12; pose.talk = .3; pose.lookY = .8; onCup(); }); const h0 = cup.h; // blows on it first
      yield hold(.6, (u) => { cup.h = mix(h0, .09, ease(0, 1, u)); cup.tip = -.12 * u; onCup(); pose.talk = 0; pose.lookY = .5; });
      yield hold(1.5, (u) => { cup.h = .09; cup.tip = -.12 - Math.sin(u * Math.PI) * .42; pose.nod = -Math.sin(u * Math.PI) * .2; onCup(); }); say(any(["Mmm, that’s good.", "Best part of the day.", "Still hot!"]), 2);
      yield hold(1.8, (u, t) => { cup.h = mix(.09, .032, ease(0, .4, u)); cup.tip = -.12 * (1 - ease(0, .4, u)); pose.joy = 1; pose.talk = .4; pose.tilt = Math.sin(t * 4) * .1; onCup(); });
      pose.joy = pose.talk = pose.tilt = 0; yield both(turn(Math.PI / 2), onCup); const f = cup.f, to = MUG[0] - x; yield hold(.75, (u) => { cup.f = mix(f, to, u); cup.held = 1 - ease(0, 1, u); pose.lean = .1; onCup(); }); cup.held = 0; busy = false; yield hold(.25, () => onCup());
    },
    *read() {
      if (lamp.ready && !lamp.on && dim()) { yield* pull("It’s too dark to read."); yield hold(.4); }
      if (!pileOf("pile").length) { yield* does.tidy(); calmDown(); }
      const b = topOf("pile"), first = b === books[2]; yield* take([b]); calmDown(); yield* enjoy(b, any(first ? ["This is a good one.", "Where was I?"] : b === books[1] ? ["Ooh, the green one.", "Chapter two…"] : ["The big one!", "This one’s heavy."])); yield* put([b], Math.random() < .6 ? "side" : "pile"); if (!halt() && Math.random() < .35) next = "write"; // sometimes he notes it down. Read books go to a second pile by the lamp
    },
    *tidy() { say("Let me put these back.", 1.8); while (pileOf("side").length) { const b = topOf("side"); if (b === tale) { yield* bringBack(); calmDown(); if (next) return; continue; } yield* take([b]); calmDown(); yield* put([b], "pile"); calmDown(); if (next) return; } },
    *stack() { // all three at once
      if (pileOf("side").length) { yield* does.tidy(); calmDown(); if (pileOf("side").length) return; }
      const all = books.slice(0, 3); yield walk("book"); yield turn(facing("pile")); say(any(["All three? Watch this!", "I can carry all three!"]), 2); yield* take(all); calmDown(); const wobble = () => { onBook(); pose.roll = Math.sin(clock * 5) * .06; pose.tilt = -Math.sin(clock * 5) * .08; pose.talk = .35; };
      yield both(walk(tall ? "front" : "right", .13), wobble); yield both(turn(0), wobble); say("Whoa… whoa…", 1.4); yield hold(1.6, (u, t) => { wobble(); pose.roll = Math.sin(t * 7) * .12; pose.lookX = Math.sin(t * 7) * .8; }); say("Ta-da!", 1.5); yield hold(1.5, () => { onBook(); calmFace(); pose.joy = 1; pose.talk = .7; }); pose.joy = pose.talk = 0; yield* put(all, "pile"); calmDown(); say("Phew.", 1.2); yield hold(1.1, () => { pose.nod = .15; pose.lean = .08; });
    },
    *lamp() { const off = lamp.on; yield* pull(byVisitor ? "I’ll get it!" : ""); yield turn(toCamera); say(off ? any(["Ahh, cosy.", "Night mode.", "Mood lighting."]) : any(["Let there be light!", "That’s better."]), 1.7); yield hold(1.6, (u, t) => { pose.joy = 1; pose.talk = .4; pose.tilt = Math.sin(t * 3) * .08; }); },
    *write() {
      if (lamp.ready && !lamp.on && dim()) { yield* pull("I need some light to write."); yield hold(.3); }
      yield walk("read"); yield turn(Math.PI / 2); busy = true; note.pen = "book"; bulb(0); jot([], 0); yield hold(.45, () => { pose.lean = .16; hands(world(tmp.set(.545, DESK + .012, .19)), world(tmp.set(.545, DESK + .012, .33))); });
      const carry = () => onBook(note); yield hold(.8, (u) => { note.lift = Math.max(.001, u); pose.lean = .16 * (1 - u); carry(); }); note.lift = 1; say(any(["Let me write this down.", "I have an idea!", "Note to self…"]), 2); calmDown();
      yield both(walk(tall ? "front" : "write", .17), carry); yield both(turn(0), carry); const sides = () => hands(world(at(.1, -.125, tall ? .055 : .014)), world(at(.1, .125, tall ? .055 : .014)));
      yield hold(1, (u) => { note.lay = u; if (tall) pose.sit = 1; else pose.lean = .3 * u; pose.nod = .1; pose.lookY = .7; u < .5 ? carry() : sides(); }); note.lay = 1;
      const pose1 = () => { if (tall) pose.sit = 1; else pose.lean = .3; pose.nod = .2; pose.lookY = .9; arms[1].goal = world(at(.09, .1, tall ? .05 : .014)); onPen(); }, W = note.deep - .012, H = note.long - .016, spotOn = (px, py) => { nibGoal.x = .006 + px / 256 * W; nibGoal.y = H / 2 - py / 352 * H; };
      note.pen = "hand"; spotOn(20, 80); nibGoal.up = .03; yield hold(.35, pose1); const lines = any(PLANS);
      for (let i = 0; i < lines.length && !halt(); i++) {
        yield hold(.25, () => { nibGoal.up = .014; spotOn(18, 78 + i * 62); pose1(); }); const wide = Math.min(228, lines[i].length * 17);
        yield hold(.5 + lines[i].length * .075, (u, t) => { nibGoal.up = 0; const px = 16 + wide * u; spotOn(px, 70 + i * 62 + Math.sin(t * 34) * 9); jot(lines, i + Math.min(.999, px / 246)); pose.lookX = .5 - u; pose1(); }); jot(lines, i + 1);
        if (i === 1 && !halt()) { say(any(["Hmm…", "What else…"]), 1.3); yield hold(1.2, () => { nibGoal.up = .045; pose1(); pose.nod = -.06; pose.lookY = -.8; pose.lookX = .6; pose.tilt = .12; }); pose.tilt = 0; }
      }
      if (!halt()) { note.pages[0].q.clearRect(0, 0, 256, 352); yield hold(1.5, (u) => { nibGoal.up = 0; const a = Math.PI * (.7 + 1.6 * u); nibGoal.x = -.006 - (1 - (128 + Math.cos(a) * 58) / 256) * W; nibGoal.y = H / 2 - (150 + Math.sin(a) * 58) / 352 * H; bulb(u); pose1(); }); }
      note.pen = "book"; yield hold(.5, () => { sides(); pose.nod = 0; });
      if (!halt()) { say(any(["Look, my plan!", "What do you think?", "Good idea, right?"]), 2.6); yield hold(3, (u) => { note.show = ease(0, .2, u) * (1 - ease(.85, 1, u)); pose.sit = 0; pose.lean = 0; pose.joy = 1; pose.talk = u < .5 ? .6 : 0; pose.lookY = 0; hands(world(at(.1, -.118, mix(.02, .082, note.show))), world(at(.1, .118, mix(.02, .082, note.show)))); }); note.show = 0; }
      calmDown(); yield hold(.9, (u) => { note.lay = 1 - u; u > .5 ? carry() : sides(); }); note.lay = 0; yield both(walk("read", .17), carry); yield both(turn(Math.PI / 2), carry); yield hold(.8, (u) => { note.lift = Math.max(.001, 1 - u); pose.lean = .16 * u; carry(); }); note.lift = 0; busy = false; yield hold(.3);
    },
    *mouse() { // both hands on it, watching the arrow on the monitor
      yield walk("mouse"); yield turn(Math.PI); const hold2 = () => { pose.lean = .2; hands(world(tmp.set(PUCK[0] + puck.x + .03, DESK + .026, PUCK[1] + puck.z + .02)), world(tmp.set(PUCK[0] + puck.x - .03, DESK + .026, PUCK[1] + puck.z + .02))); }; yield hold(.5, hold2); arrow.m.visible = true;
      const move2 = (x1, z1, sec) => { let x0, z0; return hold(sec, (u) => { x0 ??= puck.x; z0 ??= puck.z; const k = ease(0, 1, u); puck.x = mix(x0, x1, k); puck.z = mix(z0, z1, k); hold2(); pose.nod = -.2 + puck.z * 2; pose.yaw = -puck.x * 5; }); }, press = () => hold(.32, (u) => { hold2(); puck.press = Math.sin(u * Math.PI); if (u > .45 && arrow.tap.userData.life >= 1 && !press.done) { press.done = true; arrow.tap.userData.life = 0; } });
      if (Math.random() < .6) say(any(["Scroll, scroll…", "Click, click…", "Where was that button?"]), 1.8); yield move2(-.024, -.014, .7); yield move2(.022, .004, .8); yield move2(-.006, .016, .6); press.done = false; yield press(); yield move2(.026, .017, .7); press.done = false; yield press(); enter(); yield hold(.9, () => { hold2(); pose.nod = -.22; });
      yield move2(0, 0, .5); arrow.m.visible = false; calmDown(); yield turn(toCamera); say(any(["Got it!", "One click, done.", "That’s automation!"]), 1.5); yield hold(1.4, () => { pose.joy = 1; pose.talk = .5; });
    },
    *wipe() { // keeps the monitor clean
      const s = any(["wipeL", "wipeR"]); yield walk(s); yield turn(Math.PI); say(any(["A little dusty here…", "Let me clean this."]), 1.8); rag.visible = true; yield hold(3.2, (u, t) => { pose.hop = .1 + Math.sin(t * 3) * .03; pose.nod = -.15; pose.roll = Math.sin(t * 6) * .05; const hx = x + Math.sin(t * 6) * .05, hy = DESK + .2 + Math.sin(t * 3) * .018; rag.position.set(hx, hy, -.122); arms[0].goal = { ...world(tmp.set(hx, hy, -.112)), far: true }; }); rag.visible = false; calmDown(); yield turn(toCamera); say(any(["Squeaky clean!", "Now it shines."]), 1.5); yield hold(1.4, () => { pose.joy = 1; pose.talk = .5; });
    },
    *flow() { // opens a glowing plan beside him and checks it, step by step
      yield walk(tall ? "front" : "left"); const s = tall ? -1 : 1; yield turn(0); say(any(["Let me check the steps.", "Is everything running?"]), 1.9); const m = plan3.m, px = x + s * .235, py = DESK + .235; m.position.set(px, py, z + .02); m.rotation.y = -s * .12; plan3.draw(0, 0); m.scale.setScalar(.001); m.visible = true;
      yield hold(.6, (u) => { const k = ease(0, 1, u); m.scale.set(k, Math.max(.001, ease(.3, 1, u)), 1); hands(own(-.2 - .12 * u, .5, .2), own(.2 + .12 * u, .5, .2)); pose.yaw = s * .5 * u; }); calmDown(); yield turn(s * .8); let t0 = 0;
      const arm = s > 0 ? 0 : 1, look3 = (i) => { pose.yaw = s * .35; pose.nod = -.04; pose.lookX = s * (.1 + i * .3); }; // the hand nearest to the panel
      for (let i = 0; i < 3 && !halt(); i++) { const at2 = s > 0 ? i : 2 - i; yield hold(1.05, (u, t, dt) => { t0 += dt; plan3.draw(i + ease(.25, .9, u), t0); look3(at2); arms[s > 0 ? 1 : 0].goal = { ...world(tmp.set(px + (i - 1) * .089, py - .004 + Math.sin(t * 9) * .003, z + .045)), far: true }; pose.lean = .06 * i; }); }
      calmDown(); if (!halt()) { yield turn(toCamera); say(any(["Everything works!", "All three, done."]), 1.8); yield hold(2, (u, t, dt) => { t0 += dt; plan3.draw(3, t0); pose.joy = 1; pose.talk = t < 1 ? .5 : 0; pose.hop = Math.abs(Math.sin(t * 6)) * .06; arms[arm ? 1 : 0].goal = own(arm ? .33 : -.33, .55, .12); }); }
      calmDown(); yield hold(.35, (u) => { m.scale.set(1, Math.max(.001, 1 - u), 1); }); m.visible = false;
    },
    *juggle() { // three little lights
      yield walk(tall ? "front" : any(["homeL", "right"])); yield turn(toCamera); say(any(["Three at once. Watch!", "Look, no hands… well, two."]), 1.9); const T0 = .95, drop3 = Math.random() < .35; let caught = 0;
      yield hold(5.2, (u, t) => { const grow = ease(0, .08, u) * (1 - ease(.95, 1, u)); orbs.forEach((o, i) => { const c = t / T0 + i / 1.5, n = Math.floor(c), f = c - n, d = n % 2 ? 1 : -1, w = (f * 2 - 1) * d; o.visible = true; o.scale.setScalar(Math.max(.001, grow)); o.position.copy(at(.07, -w * .108, .125 + Math.sin(f * Math.PI) * .235)); if (f < .1 || f > .9) caught = d; });
        pose.nod = -.16; pose.lookY = -.6; pose.lookX = Math.sin(t * 5) * .4; pose.talk = .25; pose.roll = Math.sin(t * 6.6) * .03; const b = Math.sin(t * Math.PI / T0 * 1.5) * .035; hands(own(-.37, .4 + b, .24), own(.37, .4 - b, .24)); });
      orbs.forEach((o) => { o.visible = false; }); calmDown(); say(drop3 ? "Phew, that was close!" : any(["Ta-da!", "Easy!"]), 1.6); yield hold(1.5, (u, t) => { pose.joy = 1; pose.talk = .5; hands(own(-.33, .62, .08), own(.33, .62, .08)); });
    },
    *exercise() { // a short break: star jumps, then side stretches
      yield walk(tall ? "front" : any(["homeL", "right"])); yield turn(toCamera); say(any(["Quick stretch!", "Time to move!"]), 1.7); yield hold(3.4, (u, t) => { const k = Math.abs(Math.sin(t * 4.6)); pose.hop = k * .13; pose.joy = 1; hands(own(-.3 + .06 * k, .28 + .5 * k, .06), own(.3 - .06 * k, .28 + .5 * k, .06)); }); calmDown();
      yield hold(3, (u, t) => { const b = Math.sin(t * 2.1); pose.roll = b * .2; pose.tilt = b * .1; hands(b > 0 ? own(-.1, .84, .06) : own(-.27, .3, .1), b > 0 ? own(.27, .3, .1) : own(.1, .84, .06)); }); calmDown(); say("Batteries feel great!", 1.6); yield hold(1.4, (u, t) => { pose.joy = 1; pose.talk = .5; pose.hop = Math.abs(Math.sin(t * 6)) * .05; });
    },
    *window() { yield walk(tall ? "edge" : "homeL"); yield turn(-1.05); yield hold(1.2, (u) => { pose.nod = -.1; pose.lookY = -.3; pose.yaw = -.35 * ease(0, .4, u); pose.lookX = -.6; arms[0].goal = u > .3 ? own(-.36, .5, .14) : null; }); say(outlook(), 2.4); yield hold(2.4, (u, t) => { pose.nod = -.1; pose.yaw = -.35; pose.lookX = -.5; pose.joy = 1; pose.talk = t < 1.4 ? .45 : 0; pose.tilt = Math.sin(t * 2) * .06; }); calmDown(); yield turn(toCamera); },
    *edge() { // to the rim, for a joke: he can't jump that far, but he has another way down
      const rim = ways.any((p) => seenAt(p, .8), [x, z], true) || SPOT.edge; yield walk(rim, .21); yield turn(0); yield hold(1.8, (u, t) => { pose.lean = .34 * ease(0, .3, u); pose.nod = .3; pose.lookY = 1; pose.roll = Math.sin(t * 5) * .05; hands(own(-.3, .42, -.1), own(.3, .42, -.1)); }); if (halt()) return;
      say("Whoa, that’s high!", 1.7); yield hold(1.5, (u, t) => { pose.lean = -.14; pose.nod = 0; pose.lookY = 0; pose.talk = .8; hands(own(-.36, .47 + Math.sin(t * 22) * .07, .03), own(.36, .47 - Math.sin(t * 22) * .07, .03)); }); calmDown(); if (halt()) return;
      if (Math.random() < .3) { say(any(["Nice seat, though.", "Best place on the desk."]), 2.2); yield hold(3.6, (u, t) => { pose.sit = 1; pose.lookX = Math.sin(t * 1.3) * .6; pose.yaw = pose.lookX * .4; pose.tilt = Math.sin(t * 2.2) * .07; pose.talk = t < 1.4 ? .4 : 0; hands(own(-.26, .2, .02), own(.26, .2, .02)); }); calmDown(); yield hold(.3); return; }
      yield turn(toCamera); say(any(["Do you want me to jump?", "Should I jump? I could jump."]), 2.4); yield hold(2.4, (u, t) => { gaze(); pose.talk = t < 1.3 ? .5 : 0; pose.tilt = .14 * Math.sin(u * Math.PI); arms[1].goal = own(.3, .3 - Math.sin(t * 6) * .04, .24); }); calmDown(); if (halt()) return;
      yield turn(0); yield hold(1.5, (u, t) => { const k = Math.sin(clamp(u * 1.6) * Math.PI * 3); pose.squash = Math.max(0, k) * .22; pose.lean = .12; hands(own(-.3, .45 - k * .2, -.12), own(.3, .45 - k * .2, -.12)); }); calmDown(); // winding up… and then not
      yield turn(toCamera); say(any(["Okay, I can’t jump. Look at these legs!", "Nope. My legs are far too short."]), 2.5); yield hold(2.4, (u, t) => { pose.nod = u < .5 ? .25 : 0; pose.lookY = u < .5 ? 1 : 0; pose.talk = t < 1.5 ? .5 : 0; hands(own(-.36, .52, .12), own(.36, .52, .12)); }); calmDown(); if (halt()) return;
      const a = openAt(x, .35), b = far1(a); yield* plunge(a, b, { line: any(["But I can do this!", "Why jump when you can fall?"]) }); if (next) return; yield turn(toCamera); say(any(["Ta-da! Safer than jumping.", "And… landed! Perfect ten.", "See? No jumping needed."]), 2.2); yield hold(2, (u, t) => { gaze(); pose.joy = 1; pose.talk = t < 1.2 ? .6 : 0; pose.hop = Math.abs(Math.sin(t * 6)) * .07; hands(own(-.32, .68, .08), own(.32, .68, .08)); });
    },
    *library() { if (!tale) return; if (tale.on === "side") yield* does.tidy(); else yield* fetch(); },
    *trip() { // a short visit somewhere in the room; the visitor can watch through the ring, or press it to come along
      const to = any(["sofa", "table", "ledge", "rack", "cabinet", "top"].filter((n) => n !== lastTrip)); lastTrip = to; yield* solo(to, { sofa: "I need a little sit-down.", table: "Back in a minute!", ledge: "Let me check the weather.", rack: "Time to check the servers.", cabinet: "Did I leave it over there?", top: "Something up there needs dusting." }[to], function* () { yield* brisk(visit[to]()); }); busy = false;
      if (next) return; yield turn(toCamera); say(any(["Home again!", "Did you see me in there?", "Quickest walk ever."]), 1.8); yield hold(1.7, (u, t) => { gaze(); pose.joy = 1; pose.talk = t < 1 ? .5 : 0; arms[1].goal = WAVE(t); });
    },
    *football() { // he shoots at a ring… and the ball comes back from above
      const s = tall ? 1 : any([-1, 1]), p = openAt(tall ? -.12 : -s * .16, .35); yield walk(p); yield turn(s * .9); busy = true; const gx = p[0] + s * (tall ? .3 : .36), gz = p[1] - .05; kick.at(p[0] + s * .085, 0, p[1] + .03); say(any(["Watch this shot!", "He lines it up…"]), 2);
      portal.put(0, { yaw: -s * .55, R: .115, ring: [gx, DESK + .122, gz], eye: [gx - s * .5, DESK + .3, gz + .5], look: [gx, DESK + .1, gz] }); portal.put(1, { ...skyRing(p), R: .11 }); yield hold(1.3, (u, t) => { portal.trace(0, u); pose.lookX = .4; pose.hop = Math.abs(Math.sin(t * 7)) * .03; hands(own(-.3, .42, .06), own(.3, .42, .06)); }); portal.widen(0);
      yield hold(.5, (u) => { pose.lean = -.12 * u; pose.roll = -.08 * u; }); yield hold(.16, (u) => { pose.lean = .18 * u; pose.hop = .06; }); const from = [p[0] + s * .085, p[1] + .03]; yield hold(.42, (u, t, dt) => { kick.at(mix(from[0], gx, u), Math.sin(u * Math.PI) * .05 + .06 * u, mix(from[1], gz, u), s * dt * 22); pose.lean = .18 * (1 - u); arms[1].goal = own(.34, .6, .1); arms[0].goal = own(-.34, .5, -.1); }); kick.off();
      say("Goal!", 1.3); portal.trace(1, .4); yield hold(1.1, (u, t) => { portal.trace(1, .4 + .6 * u); pose.joy = 1; pose.talk = .7; pose.hop = Math.abs(Math.sin(t * 8)) * .12; hands(own(-.3, .72, .08), own(.3, .72, .08)); }); portal.widen(1); calmDown(); yield turn(toCamera); yield hold(.5, (u) => { pose.tilt = .14 * u; });
      const crown = size * .93; yield hold(.34, (u) => { kick.at(p[0], mix(.54, crown, u * u), p[1]); pose.lookY = -.9; }); say("Ouch!", 1.4); const land = p[0] - s * .13; yield hold(.62, (u, t, dt) => { kick.at(mix(p[0], land, u), Math.max(0, crown + .32 * u - (crown + .32) * u * u), mix(p[1], Math.min(.41, p[1] + .05), u), -s * dt * 12); pose.squash = Math.max(0, .3 * (1 - u * 2.5)); pose.shut = u < .45 ? 1 : 0; hands(own(-.13, .86, .05), own(.13, .86, .05)); });
      yield hold(1.5, (u, t) => { kick.at(land, Math.abs(Math.sin(u * Math.PI * 3)) * .035 * (1 - u), Math.min(.41, p[1] + .05)); pose.roll = Math.sin(t * 5) * .07; pose.lookY = .5; pose.lookX = -s * .5; arms[1].goal = own(.13, .84, .06); }); calmDown(); portal.close(0); portal.close(1); say(any(["Does it still count?", "The ring wants a rematch."]), 2.1); yield hold(1.8, (u, t) => { gaze(); pose.joy = 1; pose.talk = t < 1.1 ? .5 : 0; hands(own(-.36, .5, .12), own(.36, .5, .12)); }); yield hold(.3, (u) => { kick.m.scale.setScalar(Math.max(.001, 1 - u)); }); kick.off(); kick.m.scale.setScalar(1); calmDown(); busy = false;
    },
    *plane() { // folds a paper plane and sends it once round the monitor
      yield walk(tall ? "front" : "right"); yield turn(toCamera); say(any(["A paper plane. Fully automatic.", "Ready for take-off!"]), 2); const P = plane, palm = V(), face3 = V(); P.visible = true; yield hold(1.5, (u, t) => { P.scale.setScalar(Math.max(.001, ease(.1, .9, u))); P.position.copy(at(.1, 0, .115)); P.rotation.set(0, dir + Math.PI / 2, Math.sin(t * 9) * .5); pose.nod = .2; pose.lookY = .7; hands(own(-.14 + Math.sin(t * 12) * .02, .4, .3), own(.14 - Math.sin(t * 12) * .02, .4, .3)); }); calmDown();
      yield turn(.7); palm.copy(at(.03, -.085, .19)); yield hold(.6, (u) => { P.position.copy(at(.03 - .06 * u, -.085, .19)); P.rotation.set(0, dir, 0); arms[1].goal = world(P.position); pose.lean = -.1 * u; }); say("Off you go!", 1.6);
      const C = new T.CatmullRomCurve3(tall ? [P.position.clone(), V(.3, 1.02, .34), V(.2, 1.34, .2), V(-.14, 1.42, .16), V(-.3, 1.24, .22), V(-.14, 1.08, .3), V(.14, 1.2, .3), V(.24, 1.36, .24), V(.02, 1.4, .26), V(-.12, 1.2, .42), V(x - .02, DESK + .33, z + .12)] : [P.position.clone(), V(x + .2, 1.08, z + .1), V(.78, 1.3, .05), V(.72, 1.42, -.42), V(.2, 1.38, -.62), V(-.4, 1.4, -.6), V(-.76, 1.52, -.3), V(-.56, 1.46, .16), V(-.12, 1.2, .5), V(x - .02, DESK + .36, z + .14)], false, "centripetal"), dirT = V(), was = V(); let bank = 0;
      yield hold(6.2, (u, t, dt) => { C.getPointAt(u, P.position); C.getTangentAt(u, dirT); face3.copy(P.position).add(dirT); P.up.set(0, 1, 0); P.lookAt(face3); const turnBy = was.x * dirT.z - was.z * dirT.x; bank += (clamp(turnBy / Math.max(dt, .004) * .5, -.8, .8) - bank) * Math.min(1, dt * 5); was.copy(dirT); P.rotateZ(bank); rig.getWorldPosition(face3); const dx = P.position.x - face3.x, dz = P.position.z - face3.z; const e = near(clamp(Math.atan2(dx, dz), -2.4, 2.4) - dir); dir += clamp(e, -dt * 2.2, dt * 2.2); gait += Math.abs(e) > .1 ? dt * 6 : 0; pose.lookX = clamp(e * 1.5, -1, 1); pose.yaw = clamp(e, -.5, .5); pose.lookY = -.6; pose.nod = -.16; pose.joy = u > .15 && u < .3 ? 1 : 0; if (u > .82) hands(own(-.16, .8, .2), own(.16, .8, .2)); });
      yield hold(.3, (u) => { P.position.lerp(at(.125, 0, .085), u); P.rotation.set(0, dir, 0); hands(own(-.15, .27, .36), own(.15, .27, .36)); }); yield both(turn(toCamera), () => { P.position.copy(at(.125, 0, .085)); P.rotation.set(0, dir, 0); hands(own(-.15, .27, .36), own(.15, .27, .36)); }); say(any(["A perfect landing!", "It always finds its way home."]), 2.1); yield hold(1.9, (u, t) => { P.position.copy(at(.125, 0, .085)); pose.joy = 1; pose.talk = t < 1.1 ? .5 : 0; hands(own(-.15, .27, .36), own(.15, .27, .36)); }); yield hold(.3, (u) => { P.scale.setScalar(Math.max(.001, 1 - u)); }); P.visible = false;
    },
    *cool() { // tricks with the rings, a different one each time
      yield turn(toCamera); say(any(["Want to see something cool?", "Watch closely. Ready?", "Let me show you a trick!"]), 2.2); yield hold(2.1, (u, t) => { gaze(); pose.joy = 1; pose.talk = t < 1.2 ? .5 : 0; hands(own(-.14, .42 + Math.sin(t * 16) * .02, .27), own(.14, .42 - Math.sin(t * 16) * .02, .27)); }); calmDown(); if (halt()) return;
      if (!tricks.length) tricks = (tall ? ["loop", "drop", "blink"] : ["loop", "boomerang", "drop", "blink"]).sort(() => Math.random() - .5); yield* TRICK[tricks.pop()](); if (next) return;
      say(any(["Ta-da!", "Thank you, thank you!", "I practised that one!"]), 1.9); yield turn(toCamera); yield hold(1.9, (u, t) => { pose.lean = .32 * Math.sin(u * Math.PI); pose.joy = 1; arms[0].goal = own(-.36, .5, .04); arms[1].goal = own(.08, .34, .24); }); // a bow
    },
    *roam() { // a stroll to wherever he likes, looking at what is there
      if (Math.random() < .6) say(any(["Time for a walk.", "Let me stretch my legs.", "What’s over there?"]), 1.8);
      for (let n = 0, stops = 2 + Math.floor(Math.random() * 3); n < stops && !halt(); n++) {
        const p = ways.any((q) => seenAt(q), [x, z], Math.random() < .4); if (!p) return; yield walk(p, .2 + Math.random() * .05); if (halt()) return; const [t0, line] = nearby(); yield turn(t0); if (n && line && Math.random() < .75) say(any(line), 2);
        yield hold(1.4 + Math.random(), (u, t) => { pose.nod = .14; pose.lookY = .4; pose.lookX = Math.sin(t * 2.4) * .6; pose.yaw = pose.lookX * .3; pose.tilt = Math.sin(t * 1.9) * .08; pose.talk = words && t < 1.1 ? .4 : 0; arms[0].goal = u > .3 ? own(-.16, .5, .26) : null; }); calmDown();
      }
      if (!halt()) yield turn(toCamera);
    },
    *dance() { if (!tall && spot !== "right" && spot !== "homeL") yield walk(any(["homeL", "right"])); else if (tall) yield walk("front"); yield turn(toCamera); yield hold(3.4, (u, t) => { const b = Math.sin(t * 7.5); pose.joy = 1; pose.talk = .5; pose.roll = b * .13; pose.hop = Math.abs(b) * .07; pose.tilt = -b * .12; hands(own(-.3, .42 + b * .16, .14), own(.3, .42 - b * .16, .14)); gait += .16; pace = .7; }); pace = 0; pose.roll = pose.tilt = 0; yield* twirl(); },
    *show() { yield walk("front"); yield turn(Math.PI - .35); yield hold(1.6, (u, t) => { pose.nod = -.24; pose.tilt = Math.sin(t * 2) * .06; }); calmDown(); yield turn(toCamera); say(`Nice, right? ${press} the screen to go in.`, 3.2); yield hold(3, (u, t) => { gaze(); pose.joy = t < 1.4 ? 1 : 0; pose.talk = t < 1.8 ? .5 : 0; toScreen(t); }); },
    *come() { yield walk(target); yield turn(toCamera); say(any(["Here I am!", "Like this?", "Nice spot."]), 1.4); yield hold(1.3, () => { gaze(); pose.joy = 1; }); },
    *tickle() { yield turn(toCamera); say(any(["Hehe, that tickles!", "Hihihi!"]), 1.7); yield hold(1.7, (u, t) => { pose.joy = 1; pose.talk = .8; pose.roll = Math.sin(t * 20) * .07; pose.hop = Math.abs(Math.sin(t * 10)) * .05; hands(own(-.12, .27, .23), own(.12, .27, .23)); }); },
    *peekaboo() { yield turn(toCamera); yield hold(1.1, () => { pose.shut = 1; pose.nod = .1; hands(own(-.1, .66, .32), own(.1, .66, .32)); }); say("Peekaboo!", 1.5); yield hold(1.4, () => { pose.shut = 0; pose.nod = 0; pose.joy = 1; pose.talk = .8; hands(own(-.4, .66, .12), own(.4, .66, .12)); }); },
    *jump() { yield turn(toCamera); love = 0; say(any(["Yay!", "Hi there!", "High five!"]), 1.5); yield hold(1.5, (u, t) => { pose.joy = 1; pose.talk = .7; pose.hop = Math.abs(Math.sin(t * 4.2)) * .34; hands(own(-.3, .72, .1), own(.3, .72, .1)); }); },
    *wave() { yield turn(toCamera); say(any(["Hey!", "Hello again!"]), 1.4); yield hold(1.8, (u, t) => { gaze(); arms[1].goal = WAVE(t); pose.joy = 1; }); },
    *twirl() { yield turn(toCamera); yield* twirl(); say("Wheee!", 1.2); yield hold(.7, () => { pose.joy = 1; }); },
    *dizzy() { yield turn(toCamera); pose.spin = 0; yield hold(1.5, (u) => { pose.dizzy = .01; pose.spin = ease(0, 1, u) * Math.PI * 6; hands(own(-.36, .5, 0), own(.36, .5, 0)); }); pose.spin = eased.spin = 0; say("Whoa… I’m dizzy.", 2.2); yield hold(2.3, (u, t) => { pose.dizzy = t + .01; pose.roll = Math.sin(t * 4) * .16; pose.tilt = Math.cos(t * 4) * .14; hands(own(-.25, .3 + Math.sin(t * 4) * .1, .12), own(.25, .3 - Math.sin(t * 4) * .1, .12)); }); },
    *antenna() { yield turn(toCamera); say("Hey, my antenna!", 1.6); yield hold(1.6, (u, t) => { pose.lookY = -1; pose.talk = .5; pose.nod = -.1; arms[1].goal = own(.2, .8, .05); arms[0].goal = own(-.2, .8, .05); }); },
    *landed() { yield hold(.45, (u) => { pose.squash = Math.sin(u * Math.PI) * .3; hands(own(-.34, .3, .05), own(.34, .3, .05)); }); pose.squash = 0; say(any(["Again! Again!", "Smooth landing.", "I can fly!"]), 1.6); yield hold(1.4, (u, t) => { gaze(); pose.joy = 1; pose.talk = .6; pose.hop = Math.abs(Math.sin(t * 6)) * .06; }); },
  };
  /* What stands nearest to him, and what he has to say about it */
  const SIGHTS = [[-.83, -.12, ["This lamp needs a dance partner.", "Warm light. I like it."]], [-.06, .2, ["So many keys!", "Which one is ‘Any key’?"]], [.32, .21, ["Hello, mouse. No cheese here."]], [.5, -.02, ["Is that coffee for me?", "Still warm!"]], [.77, .02, ["So many pages to go.", "Read them all. Twice!"]], [.62, .27, ["My notes. Top secret!"]], [0, -.13, ["That screen is bigger than my house."]]];
  const nearby = () => { const o = SIGHTS.map((q) => [Math.hypot(q[0] - x, q[1] - z), q]).sort((a, b) => a[0] - b[0])[0]; return o[0] < .32 ? [Math.atan2(o[1][0] - x, o[1][1] - z), o[1][2]] : z > .36 ? [0, ["Quite a view from here.", "Mind the gap!"]] : [toCamera(), null]; };
  const far1 = (a) => { let best = null, d = 0; for (let i = 0; i < 14; i++) { const p = openAt((Math.random() * 1.7 - .85) * (tall ? .38 : 1), .2 + Math.random() * .2), q = Math.hypot(p[0] - a[0], p[1] - a[1]); if (q > d && seenAt(p, .8)) { d = q; best = p; } } return best || SPOT[tall ? "front" : "homeL"]; };
  let lastTrip = "", tricks = []; const TRICK = {
    *drop() { const a = openAt(x, z), b = far1(a); yield* plunge(a, b, { line: any(["Going down!", "Mind the hole!"]) }); },
    *loop() { const a = far1([x, z]); yield* plunge(a, a, { laps: 4, line: any(["Never-ending fall!", "One, two, three…"]) }); }, // out of the ring above, into the one below, round and round
    *blink() { // left, right, left again, faster than walking
      const [p, q] = tall ? ["edge", "front"] : Math.random() < .5 ? ["homeL", "right"] : ["right", "homeL"]; yield walk(p); const a = onDesk(p), b = onDesk(q); yield* cast(a, b, "Now you see me…"); yield* cross(a, b); say("Here!", .9); yield* cross(b, a); say("No, here!", 1); yield* cross(a, b); say("Surprise!", 1.3); spot = q; heading = ""; portal.close(0); yield hold(.3); portal.close(1); busy = false;
    },
    *boomerang() { // a little light goes in at one ring and comes back out of the other
      yield walk("front"); yield turn(0); busy = true; const place3 = (px) => ({ ...onDesk([px, .3]), R: .125, ring: [px, DESK + .2, .24] }), A = place3(x + .3), B = place3(x - .3), o = orbs[0]; portal.put(0, A); portal.put(1, B); say("Nothing in my hands…", 1.8);
      yield hold(1.2, (u, t) => { portal.trace(0, u); portal.trace(1, u); const w = u * Math.PI * 4; hands(own(-.3 - Math.cos(w) * .08, .55 + Math.sin(w) * .1, .16), own(.3 + Math.cos(w) * .08, .55 + Math.sin(w) * .1, .16)); }); portal.widen(0); portal.widen(1); calmDown(); yield hold(.5, (u) => { o.visible = true; o.scale.setScalar(Math.max(.001, u * 1.25)); o.position.copy(at(.1, .1, .1)); arms[1].goal = own(.34, .46, .24); pose.lookX = .5; });
      const L = V(), R = V(); for (let n = 0; n < 4 && !next; n++) {
        yield hold(.42, (u) => { R.copy(at(.1, .1, .1)); L.set(...A.ring); o.position.lerpVectors(R, L, u); o.position.y += Math.sin(u * Math.PI) * .05; pose.lookX = .5 + .5 * u; pose.yaw = .4 * u; arms[1].goal = own(.36 + .1 * u, .5 + .14 * Math.sin(u * Math.PI), .26); arms[0].goal = own(-.34, .44, .24); }); o.visible = false; yield hold(.16);
        o.visible = true; yield hold(.46, (u) => { L.set(...B.ring); R.copy(at(.1, -.1, .1)); o.position.lerpVectors(L, R, u); o.position.y += Math.sin(u * Math.PI) * .05; pose.lookX = -1 + .5 * u; pose.yaw = -.4 * (1 - u); arms[0].goal = own(-.36, .48, .25); arms[1].goal = own(.34, .44, .24); });
        yield hold(.3, (u) => { const f = Math.sin(u * Math.PI); o.position.copy(at(.11, mix(-.1, .1, u), .1 + f * .015)); pose.lookX = mix(-.5, .5, u); pose.joy = 1; hands(own(-.34 + .1 * u, .46, .25), own(.34 - .1 * (1 - u), .46, .25)); });
      }
      yield hold(.3, (u) => { o.scale.setScalar(Math.max(.001, 1.25 * (1 - u))); }); o.visible = false; portal.close(0); portal.close(1); calmDown(); busy = false;
    },
  };
  function* enjoy(b, line) { // sits down with a book, reads a few pages and closes it
    yield both(walk(tall ? "front" : "read", .16), () => onBook(b)); yield both(turn(0), () => onBook(b)); yield hold(1, (u) => { pose.sit = 1; b.open = u; onBook(b); }); b.open = 1;
    say(line, 2);
    let said = 0; const remark = () => { if (halt()) return; say(insight(), 2.4); said = clock; }, lines = (sec) => hold(sec, (u, t) => { pose.sit = 1; pose.talk = clock - said < 1.3 ? .35 * Math.abs(Math.sin(t * 10)) : 0; pose.nod = .2; pose.lookY = .75; pose.lookX = ((t * .9) % 1) * 1.8 - .9; onBook(b); }), flip = () => hold(.7, (u) => { pose.lookX = mix(.9, -.9, u); b.leaf.visible = u < 1; b.leaf.rotation.y = -mix(.2, Math.PI - .2, ease(0, 1, u)); onBook(b); arms[1].goal = world(at(.1, mix(.09, -.02, Math.sin(u * Math.PI)), .078)); });
    yield lines(2.6); for (let i = 0; i < 3 && !halt(); i++) { yield flip(); remark(); if (i === 1) { yield hold(1.6, (u, t) => { pose.sit = 1; pose.joy = 1; pose.talk = .5; pose.nod = 0; pose.hop = Math.abs(Math.sin(t * 9)) * .015; pose.lookX = pose.lookY = 0; onBook(b); }); pose.joy = pose.talk = pose.hop = 0; } yield lines(3.2); }
    yield hold(.9, (u) => { b.open = 1 - u; pose.nod = pose.lookX = pose.lookY = 0; onBook(b); if (u > .6) pose.sit = 0; }); b.open = 0; pose.sit = 0;
  }
  /* On his own through the rings, while the visitor stays at the desk: the open ring shows where he went, and what he says comes out of it */
  function* solo(to, line, job) {
    const from = nearest(x, z), a = onDesk(from), b = ZONES[to]; yield walk(from); yield* cast(a, b, line); yield* cross(a, b); away = to; hurry = false; const back = yield* job(); calmDown(); pose.sit = 0; yield hold(.15);
    yield* holding(back, cross(b, a, () => { away = aimAt = ""; })); spot = from; heading = ""; portal.close(1); yield hold(.2); portal.close(0); return back;
  }
  function* holding(b, steps) { for (const s of steps) yield b ? both(s, () => onBook(b)) : s; }
  function* fetch() { // takes a book from the wall shelf, brings it to the desk and reads it
    yield* solo("shelf", any(["I know just the book. Be right back!", "I need something from the shelf."]), function* () {
      yield turn(-Math.PI / 2); say(any(["Now, where is it…", "Let me see…"]), 1.8); const [bx, by, bz] = tale.spine, on = (dz) => { hands({ ...world(tmp.set(bx, by, bz + dz + .012)), far: true }, { ...world(tmp.set(bx + .03, by - .05, bz + dz + .015)), far: true }); };
      yield hold(1.3, (u, t) => { pose.lookX = Math.sin(t * 4) * .7; pose.lookY = -.3; pose.lean = .08; arms[1].goal = own(.17, .5, .26); }); yield hold(.6, (u) => { pose.lean = .1; pose.yaw = .3; on(0); }); yield hold(.7, (u) => { pulled.k = u; pose.lean = .12; pose.yaw = .3; on(.052 * u); }); pulled.k = 1;
      yield hold(.9, (u) => { tale.lift = Math.max(.001, u); pose.lean = .1 * (1 - u); pose.yaw = .3 * (1 - u); onBook(tale); }); tale.lift = 1; calmDown(); yield both(turn(toCamera), () => onBook(tale)); say(any(["Got it!", "Here it is!"]), 1.6); yield hold(1.5, (u, t) => { pose.joy = 1; pose.talk = t < .8 ? .5 : 0; pose.hop = Math.abs(Math.sin(t * 6)) * .05; onBook(tale); }); return tale;
    });
    tale.slot = pileOf("side").length; tale.on = "side"; pulled.k = 0; if (!next) { say(any(["Straight from the shelf!", "Special delivery!"]), 1.9); yield hold(1.6, (u, t) => { pose.joy = 1; pose.talk = t < 1 ? .5 : 0; pose.hop = Math.abs(Math.sin(t * 6)) * .05; onBook(tale); }); calmDown(); }
    if (!halt()) yield* enjoy(tale, any(["I’ve been saving this one.", "Chapter one…"])); yield* put([tale], "side"); calmDown(); if (!halt()) { if (tall) yield walk("edge"); yield turn(toCamera); say("I’ll take it back later.", 1.8); yield hold(1.4, () => { gaze(); pose.talk = .4; }); }
  }
  function* bringBack() { // and later takes it back to its place
    say(any(["This one goes back to the shelf.", "Library rules: books go home."]), 2); yield* take([tale]); calmDown(); const from = nearest(x, z), a = onDesk(from), b = ZONES.shelf, hold2 = () => onBook(tale);
    yield both(walk(from, .16), hold2); yield both(turn(0), hold2); portal.put(0, a); portal.put(1, b); say(any(["Hands full… open sesame!", "Ring, please!"]), 2); yield hold(1.4, (u, t) => { portal.trace(0, u); portal.trace(1, u); pose.nod = Math.sin(t * 8) * .1; pose.joy = u > .7 ? 1 : 0; hold2(); }); portal.widen(0); portal.widen(1); yield hold(.55, hold2); calmDown();
    yield* holding(tale, cross(a, b)); away = "shelf"; tale.on = "shelf"; tale.slot = 3; pulled.k = 1; yield both(turn(-Math.PI / 2), hold2); yield hold(.9, (u) => { tale.lift = Math.max(.001, 1 - u); pose.lean = .1 * u; pose.yaw = .3 * u; hold2(); }); tale.lift = 0; const [bx, by, bz] = tale.spine, on = (dz) => hands({ ...world(tmp.set(bx, by, bz + dz + .012)), far: true }, { ...world(tmp.set(bx + .03, by - .05, bz + dz + .015)), far: true });
    yield hold(.7, (u) => { pulled.k = 1 - u; pose.lean = .12; pose.yaw = .3; on(.052 * (1 - u)); }); pulled.k = 0; yield hold(.7, (u, t) => { pose.yaw = .3; on(Math.max(0, Math.sin(t * 12)) * .02); }); calmDown(); yield turn(toCamera); say(any(["Back where it belongs.", "Thank you, shelf!"]), 1.8); yield hold(1.6, (u, t) => { pose.joy = 1; pose.talk = t < 1 ? .5 : 0; arms[1].goal = WAVE(t); }); calmDown();
    yield* cross(b, a, () => { away = aimAt = ""; }); spot = from; heading = ""; portal.close(1); yield hold(.2); portal.close(0); busy = false;
  }
  /* A small ball and a paper plane */
  const kick = (() => { const c = document.createElement("canvas"); c.width = 128; c.height = 64; const q = c.getContext("2d"); q.fillStyle = "#fff1dc"; q.fillRect(0, 0, 128, 64); q.fillStyle = "#c9632c"; for (let i = 0; i < 4; i++) { q.fillRect(i * 32, 0, 11, 64); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.SphereGeometry(.0165, 28, 20), new T.MeshStandardMaterial({ map: t, roughness: .5, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: .16 })), s = new T.Mesh(new T.PlaneGeometry(.06, .05), shade.material.clone()); s.rotation.x = -Math.PI / 2; s.renderOrder = 1; m.visible = s.visible = false; scene.add(m, s);
    return { m, s, at(bx, h, bz, roll = 0) { m.visible = true; m.position.set(bx, DESK + .0165 + .005 + h, bz); m.rotation.z -= roll; s.visible = h > -.01 && h < .3; s.position.set(bx, DESK + .0068, bz); s.material.opacity = .8 * clamp(1 - h * 4); }, off() { m.visible = s.visible = false; } }; })();
  const plane = (() => { const g = new T.BufferGeometry(), N0 = [0, .004, .045], P = [N0, [-.03, .008, -.035], [-.004, .005, -.035], N0, [-.004, .005, -.035], [0, -.013, -.035], N0, [0, -.013, -.035], [.004, .005, -.035], N0, [.004, .005, -.035], [.03, .008, -.035]]; g.setAttribute("position", new T.Float32BufferAttribute(P.flat(), 3)); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: "#f7ecd8", roughness: .9, side: T.DoubleSide, emissive: "#f7ecd8", emissiveIntensity: .2, flatShading: true })); m.visible = false; scene.add(m); return m; })();
  const calmFace = () => { pose.roll = pose.tilt = pose.lookX = pose.lookY = 0; };
  function* twirl() { yield hold(.8, (u) => { pose.joy = 1; pose.spin = ease(0, 1, u) * Math.PI * 2; pose.hop = Math.sin(u * Math.PI) * .2; }); pose.spin = eased.spin = 0; }

  /* Standing by: he watches the pointer and fidgets, and only now and then goes off to do something, never in the same order */
  const fidgets = [
    () => hold(1.8, (u, t) => { const k = Math.sin(u * Math.PI); pose.lookY = -.5; pose.nod = -.12 * k; hands(own(-.3, .4 + .36 * k, .02), own(.3, .4 + .36 * k, .02)); }), // stretch
    () => hold(2.2, (u, t) => { gaze(); pose.roll = Math.sin(t * 4) * .07; pose.tilt = -Math.sin(t * 4) * .07; pose.joy = 1; }), // hums
    () => hold(1.8, (u, t) => { gaze(); pose.tilt = .2 * Math.sin(u * Math.PI); arms[0].goal = own(-.17, .5, .26); }), // hm?
    () => hold(1.6, (u, t) => { pose.nod = .2; pose.lookY = .9; pose.lookX = Math.sin(t * 5) * .4; hands(own(-.13, .34 + Math.sin(t * 7) * .04, .25), own(.13, .34 - Math.sin(t * 7) * .04, .25)); }), // looks at his hands
    () => hold(1.4, (u, t) => { gaze(); pose.hop = Math.abs(Math.sin(t * 9)) * .04; }), // bounces
  ];
  const fidget = () => { pose.roll = pose.tilt = pose.hop = pose.nod = 0; return any(fidgets)(); };
  function* standby(sec) {
    if (tall && Math.abs(x) > .34) yield walk(any(["front", "edge"])); hurry = false; calmDown(); yield turn(toCamera); let left = sec;
    while (left > 0 && !next) {
      if (resting) break;
      const quiet = 1.6 + Math.random() * 2.2; left -= quiet + 1.8; yield hold(quiet, () => { gaze(); const e = point.over && clock - point.t < 3; pose.joy = e ? 1 : 0; pose.tilt = e ? .1 : 0; arms[1].goal = e ? own(.33, .46, .12) : null; }); if (next) break;
      calmDown(); if (Math.abs(near(toCamera() - dir)) > .3) yield turn(toCamera); yield fidget(); calmDown();
    }
  }
  let power = .74, docked = 0; const socket = V(), into = V(), GO = touch ? "Tap" : "Point at";
  function* wait() { // nothing to do: he goes to his pad and charges. He stays awake: looks about, follows the pointer, and is back as soon as somebody points at him
    hurry = false; calmDown(); yield turn(toCamera); if (!resting || next) return; if (clock - seen.t < 12 && !toDock) { say(`I’ll go and charge. ${GO} me when you need me.`, 3); yield hold(2.4, (u, t) => { gaze(); pose.talk = t < 1.6 ? .4 : 0; }); if (!resting || next) return; } toDock = false;
    if (tall && Math.abs(x) > .34) yield walk(any(["front", "edge"])); yield walk([dock.x, dock.z]); yield turn(.3); calmDown(); doing = "charge"; docked = clock; let told = clock + 3, side = 0, t = 0; say(any(["Ahh, power!", "Plugged in."]), 1.8);
    yield (dt) => {
      t += dt; const full = power >= 1, near1 = clock - point.t < 7; if (near1) gaze(); else { pose.lookX = Math.sin(clock * .7) * .8; pose.lookY = Math.sin(clock * .43) * .3 - .1; pose.yaw = pose.lookX * .55; pose.nod = pose.lookY * .15; } pose.tilt = Math.sin(clock * .9) * .05; pose.joy = t < 1.6 || t % 17 > 15 ? 1 : 0; pose.hop = t < 1 && dock.plugged ? Math.abs(Math.sin(t * 9)) * .03 : 0;
      side = t % 11; if (side > 7 && side < 9) { arms[0].goal = own(-.24, .2 + Math.sin(t * 12) * .03, .16); } else arms[0].goal = null; // pats his tummy
      if (clock > told && (present() || full)) { told = clock + 9 + Math.random() * 8; say(full ? any([`All full! ${GO} me.`, "100%! Ready when you are."]) : any([`Charging… ${Math.floor(power * 100)}%`, "Mmm, electricity.", "Still here. Just filling up!"]), 2.4); }
      if (dock.plugged && point.over && point.since > docked + .5) { resting = false; seen.t = clock; } return !resting || !!next; };
    calmDown(); doing = ""; if (!next) { cheer = .9; say(any(["I’m awake! What are we doing?", "Hi! All charged up.", "You called?"]), 2); yield hold(1.5, (u, t) => { gaze(); pose.joy = 1; pose.talk = .5; pose.hop = Math.abs(Math.sin(t * 7)) * .1; hands(own(-.32, .66, .08), own(.32, .66, .08)); }); calmDown(); next ||= any(["cool", "roam", "edge", "dance"]); }
  }
  let toDock = false;
  let bag = [], doing = "", next = "", target = "front", clicks = [];
  const pickOne = () => {
    if (present() && clock - asked > 75 && deskSeen()) return "invite";
    if (!bag.length) { bag = ["type", "mug", "read", "stack", "lamp", "edge", "dance", "show", "read", "write", "mouse", "wipe", "window", "flow", "juggle", "exercise", "edge", "cool", "cool", "roam", "roam", "library", "library", "trip", "trip", "football", "plane"].sort(() => Math.random() - .5); if (bag.at(-1) === doing) bag.unshift(bag.pop()); }
    let n = bag.pop(); if (n === "lamp" && (!lamp.ready || byVisitor)) n = "wave"; if (lamp.ready && !lamp.on && !byVisitor && Math.random() < .6) n = "lamp"; return n;
  };
  function* life(first) {
    let n = first;
    for (;;) { if (n) { doing = n; yield* does[n](); calmDown(); pace = 0; } doing = ""; if (!next && !resting && clock - Math.max(point.t, seen.t) > 60) resting = true; if (!next) yield* resting ? wait() : standby(present() ? 7 + Math.random() * 7 : 3 + Math.random() * 4); calmDown(); if (next) { n = next; next = ""; } else if (resting) n = ""; else { hurry = false; byVisitor &&= !lamp.on; n = pickOne(); } }
  }
  let plan = null, step = null;
  const ask = (n) => { seen.t = clock; asking = false; if (!["portal", "guide", "invite", "host"].includes(n)) tour = null, tourDone = false; hurry = true; if (n === "lamp") byVisitor = true; if (busy) { next = n; say(any(away || crossing || portal?.on ? ["Coming!", "On my way!"] : ["One second!", "Let me put this down first.", "Almost done!"]), 1.6); return; } next = ""; calmDown(); pose.spin = eased.spin = 0; tug = 0; words = ""; here = 1; plan = life(n); step = null; };

  const move = (dt) => {
    clock += dt; portal?.update(dt); power = clamp(power + dt * (doing === "charge" && dock.plugged ? .012 : -.0012), .22, 1); pace *= Math.exp(-dt * 9);
    if (grip) { // carried by the visitor's pointer
      const k = 1 - Math.exp(-dt * 11), was = x; x += (grip.x - x) * k; z += (.31 - z) * k; air += (grip.y - air) * k; roll += (clamp((x - was) / Math.max(dt, .004) * -.9, -.7, .7) - roll) * Math.min(1, dt * 8); gait += dt * 15; pace = .8; pose.talk = .6; pose.lookY = .5; hands(own(-.36, .5 + Math.sin(clock * 13) * .1, .05), own(.36, .5 - Math.sin(clock * 13) * .1, .05));
    } else roll *= Math.exp(-dt * 8);
    for (let n = 0; n < 4 && plan && !grip; n++) { step ||= plan.next().value; if (step(n ? 0 : dt)) step = null; else break; }
    if (cheer > 0) cheer -= dt; if (wordsLeft > 0 && (wordsLeft -= dt) <= 0) words = ""; if (love >= 0 && (love += dt) > 4) love = -1; point.rub = Math.max(0, point.rub - dt * .5);
    const k = 1 - Math.exp(-dt * 10), free = !arms[0].goal && !arms[1].goal; for (const n in pose) eased[n] = n === "spin" || n === "dizzy" ? pose[n] : eased[n] + (pose[n] - eased[n]) * k;
    y += (floor(x, z) - y) * (1 - Math.exp(-dt * 16)); const e = eased, bounce = cheer > 0 ? Math.abs(Math.sin(cheer * 9)) * (busy ? .03 : .1) : 0, walkOn = clamp(pace) * (1 - e.sit), sw = Math.sin(gait), breathe = Math.sin(clock * 2.1) * .009;
    group.position.set(x, ground + y + air, z); group.rotation.set(0, dir + e.spin, 0); group.scale.setScalar(size * Math.max(.001, here));
    rig.position.y = e.hop + bounce - e.sit * .062 + walkOn * Math.abs(Math.cos(gait)) * .018 - e.squash * .05; rig.scale.set(1 - breathe * .6 + e.squash * .5, 1 + breathe - e.squash * .7, 1 - breathe * .6 + e.squash * .5); rig.rotation.set(e.lean, walkOn * sw * .07 + e.twist, e.roll + roll + walkOn * sw * .045); shade.position.y = .008 - air / size; shade.material.opacity = 1 - clamp((e.hop + bounce) * 1.4 + Math.abs(air) * 5, 0, .8);
    head.rotation.set(e.nod, e.lookX * .12 + e.yaw, e.tilt - walkOn * sw * .03);
    feet.forEach((f, i) => { const s = i ? 1 : -1, w = Math.sin(gait) * s, up = Math.max(0, Math.cos(gait) * s); f.position.set(f.userData.x * (1 + e.sit * .25), .058 + (e.hop + bounce) * .9 + walkOn * up * .06 + e.sit * .012, walkOn * w * .085 + e.sit * .185); f.rotation.x = walkOn * up * .3 - e.sit * .95; });
    group.updateMatrixWorld(true); if (portal) row(); { const a = dir + e.spin + .85, c = Math.sin(a), d2 = Math.cos(a), r = .2 * size; socket.set(x + c * (r + .012), ground + y + .2 * size + rig.position.y * size, z + d2 * (r + .012)); into.set(-c, .12, -d2); dock.tick(dt, doing === "charge", socket, into, power, clock); } setCup(); setBooks();
    swingT += dt; swing *= Math.exp(-dt * .9); chain.rotation.z = Math.sin(swingT * 7.4) * swing; chain.position.y = chainTop - tug * .022;
    for (const s of steam) { s.position.x += cupAt.x - MUG[0]; s.position.y += cupAt.y - MUG[1]; s.position.z += cupAt.z - MUG[2]; }
    puck.body.move(M.makeTranslation(puck.x, -puck.press * .0015, puck.z)); puck.wheel.move(M); puck.press = Math.max(0, puck.press - dt * 4); if (doing !== "mouse") { arrow.m.visible = false; const k = 1 - Math.exp(-dt * 8); puck.x -= puck.x * k; puck.z -= puck.z * k; } if (doing !== "wipe") rag.visible = false; if (doing !== "flow") plan3.m.visible = false; if (doing !== "plane") plane.visible = false; if (doing !== "football") kick.off(); if (doing !== "juggle" && doing !== "cool") for (const o of orbs) o.visible = false;
    if (arrow.m.visible) arrow.m.position.set(.06 + puck.x * 9 + .012, 1.2 - puck.z * 9 - .014, -.126); const tapLife = arrow.tap.userData; arrow.tap.visible = tapLife.life < 1; if (arrow.tap.visible) { if (!tapLife.life) arrow.tap.position.set(.06 + puck.x * 9, 1.2 - puck.z * 9, -.1265); tapLife.life += dt / .5; arrow.tap.scale.setScalar(.6 + tapLife.life * 1.6); arrow.tap.material.opacity = Math.max(0, 1 - tapLife.life); }
    for (const s of signs) { const u = s.userData; s.visible = u.life < 1; if (!s.visible) continue; u.life += dt / 1.7; s.position.set(u.x + Math.sin(u.life * 6) * .008, DESK + .045 + u.life * .17, .2 - u.life * .03); s.material.opacity = Math.sin(Math.min(1, u.life) * Math.PI); }
    ring.visible = ring.userData.life < 1; if (ring.visible) { ring.userData.life += dt / .6; ring.scale.setScalar(.5 + ring.userData.life * 1.2); ring.material.opacity = Math.max(0, 1 - ring.userData.life); }
    arms.forEach((a, i) => {
      if (a.goal) { tmp.copy(a.goal.v); if (a.goal.world) rig.worldToLocal(tmp); }
      else if (cheer > 0 && free && i) tmp.copy(WAVE(clock).v); else tmp.set(a.S.x + a.side * .1, a.S.y - .22, a.S.z + .05 + walkOn * sw * -a.side * .11);
      a.now.lerp(tmp, 1 - Math.exp(-dt * (a.goal?.world ? 22 : 11))); a.set();
    });
    for (const key of keys) { if (key.down > 0) key.down = Math.max(0, key.down - dt * 6); const v = -.0042 * Math.sin(Math.min(1, key.down * 1.4) * Math.PI / 2); if (v !== key.was) { key.was = v; key.piece.move(M.makeTranslation(0, v, 0)); } }
    const blink = clock % 3.7 < .15 ? Math.sin(clock % 3.7 / .15 * Math.PI) : 0, glad = !pose.shut && (pose.joy > .5 || cheer > 0); face(Math.max(blink, clamp(pose.shut)), glad ? 1 : 0, cheer > 0 ? .7 : clamp(pose.talk), clamp(e.lookX, -1, 1), clamp(e.lookY, -1, 1), pose.dizzy); tip.scale.setScalar(1 + Math.sin(clock * (glad ? 14 : 3)) * .12);
    hearts.forEach((h) => { const i = h.userData.i, u = love < 0 ? 0 : clamp((love - .2 - (i + 1) * .32) / 1.9); h.visible = u > 0 && u < 1; h.position.set(i * .2 + Math.sin(u * 5 + i) * .04, 1.1 + u * .34, .05); h.scale.setScalar(ease(0, .2, u) * (.8 + .2 * i * i)); h.material.opacity = 1 - ease(.65, 1, u); });
  };

  /* What is under the pointer: him, or something he can use */
  const area = (kind, ax, ay, az, bx, by, bz) => ({ kind, box: new T.Box3(V(ax, DESK + ay, az), V(bx, DESK + by, bz)) });
  const areas = [area("lamp", -.93, 0, -.22, -.735, .02, -.02), area("lamp", -.91, 0, -.18, -.81, .4, -.09), area("lamp", -.74, .43, -.16, -.52, .57, .08), area("lamp", -.63, .2, -.015, -.57, .46, .055), area("mug", .455, 0, -.07, .575, .095, .03), area("books", .645, 0, -.09, .9, .085, .13), area("mouse", .285, 0, .155, .355, .035, .265), area("write", .535, 0, .16, .705, .022, .38), area("type", -.29, 0, .122, .17, .03, .278)], zoneAreas = calm ? [] : Object.keys(ZONES).map((n) => ({ kind: "zone", name: n, box: new T.Box3(V(...ZONES[n].press.slice(0, 3)), V(...ZONES[n].press.slice(3))) })), sideArea = area("books", SIDE[0] - .12, 0, SIDE[1] - .12, SIDE[0] + .12, .085, SIDE[1] + .12), deskArea = area("desk", -1.14, -.01, -.45, 1.14, 0, .455);
  const padArea = area("dock", 0, 0, 0, 0, 0, 0), hitAt = V(), pick = (ray) => {
    let best = null; const seen = (kind, d, p, name) => { if (!best || d < best.distance) best = { kind, name, distance: d, point: p.clone() }; }; padArea.box.min.set(dock.x - .08, DESK, dock.z - .08); padArea.box.max.set(dock.x + .08, DESK + .012, dock.z + .08);
    if (alive) { const h = ray.intersectObject(rig, true)[0]; if (h) { let o = h.object, k = o === tip ? "antenna" : "body"; while (o && o !== head) o = o.parent; seen(k === "body" && o ? "head" : k, h.distance, h.point); } }
    { const h = portal?.pick(ray); if (h) seen(h.kind, h.distance, h.point); }
    for (const a of pileOf("side").length ? [padArea, ...areas, sideArea, ...zoneAreas, deskArea] : [padArea, ...areas, ...zoneAreas, deskArea]) if (ray.ray.intersectBox(a.box, hitAt) && (a.kind !== "lamp" || lamp.ready)) seen(a.kind, hitAt.distanceTo(ray.ray.origin), hitAt, a.name);
    return best;
  };
  const summon = (n) => { // a place in the room was pressed
    resting = false; seen.t = clock; tour = null; tourDone = asking = false; if (!n) { next = "wave"; turnTo(0); return; } // the desk: home again
    if (away === n && !crossing) { if (next === "portal") next = ""; cheer = 1.2; if (!words) say("I’m right here!", 1.4); follow(n); return; } wantZone = n;
    if (away || crossing || portal.on && busy) { next = "portal"; say(any(["Next stop!", "Coming!"]), 1.4); return; }
    if (!busy) { ask("portal"); return; }
    const held = books.map((b) => [b, b.lift, b.open]), c = cup.held, n0 = [note.lift, note.lay, note.show]; hurry = true; next = ""; calmDown(); words = ""; step = null; // hands full: everything glides back to its place first
    plan = (function* () { yield hold(.4, (u) => { const k = 1 - u; for (const [b, l, o] of held) { b.lift = l * k; b.open = o * k; b.leaf.visible = false; } cup.held = c * k; cup.tip *= k; note.pen = "book"; note.lift = n0[0] * k; note.lay = n0[1] * k; note.show = n0[2] * k; }); for (const [b] of held) b.lift = b.open = 0; cup.held = cup.tip = 0; cup.h = .032; Object.assign(note, { lift: 0, lay: 0, show: 0 }); busy = false; yield* life("portal"); })();
  };
  const PLAY = ["tickle", "jump", "twirl", "peekaboo", "wave", "antenna", "dizzy", "landed", "pat"];
  const poke = (part) => { asking = false; // clicking him: he plays, then stops working and stands by; the next click sends him back to work
    seen.t = clock; clicks = clicks.filter((t) => clock - t < 3.2); clicks.push(clock);
    if (away || crossing || portal?.on) { cheer = 1.4; love = 0; if (!words) say(any(["Hi there!", "Hehe!", "Nice to see you here!"]), 1.6); return; }
    if (busy) { resting = !resting; next = ""; say(resting ? any(["Okay, I’ll stop after this.", "Sure, let me put this down."]) : "Okay, carrying on!", 1.8); return; }
    if (clicks.length >= 4) { clicks = []; resting = true; ask("dizzy"); return; } if (doing === "dizzy") return;
    if (resting && !PLAY.includes(doing)) { resting = false; ask(pickOne()); say(any(["Back to work!", "Let’s go!", "On it!"]), 1.6); return; }
    let n = part === "antenna" ? "antenna" : part === "body" ? any(["tickle", "jump", "twirl"]) : any(["peekaboo", "wave", "jump", "tickle"]); if (n === doing) n = "twirl"; resting = true; ask(n);
  };

  return {
    /* narrow = a tall phone screen, where only the middle of the desk is in view */
    place(narrow) { tall = narrow; size = narrow ? .25 : .28; { const p = narrow ? [-.345, .375] : [innerWidth / innerHeight < 1.5 ? -.555 : -.645, .352]; if (dock.x !== p[0]) dock.place(...p, narrow); } if (!alive) { spot = narrow ? "front" : "homeL"; [x, z] = SPOT[spot]; y = floor(x, z); } },
    start(first, view) { if (alive) return; alive = true; camera = view; group.visible = true; dir = toCamera(); if (calm) { here = 1; pose.joy = 1; pose.talk = .6; arms[1].goal = WAVE(0); say("Hello! It’s my pleasure having you in my space.", 6, true); for (let i = 0; i < 40; i++) move(.05); return; } seen.t = clock; here = first === "back" ? 0 : 1; plan = life(first); },
    arrived() { here2 = true; seen.t = clock; },
    get asking() { return asking; }, get pointing() { return clock - pointing < .25 && !!pointing; }, eye(what) { eyed = asking ? what : ""; }, get touring() { return !!tour; },
    tour() { if (!alive || calm || away || crossing) return; tour = ["sofa", "rack", "ledge"]; tourDone = false; resting = false; ask("guide"); },
    host(on, then = "") { hosting = on; lead = then; if (on) { tour = null; resting = false; ask("host"); } }, tell(t, sec = 3) { say(t, sec, true); }, get view() { return outlook(); },
    stay() { tour = null; tourDone = false; }, // the visitor looks around alone: he finishes here and goes home
    hush() { if (asking) { asking = false; words = ""; next ||= pickOne(); } },
    update(dt, view) { if (!alive) return; camera = view; if (calm) { if (wordsLeft > 0 && (wordsLeft -= dt) <= 0) { words = ""; asking = false; if (!asked) { asked = 1; asking = true; say(`${press} the screen to go in and see the work, or take a look around first.`, 40, true); } } return; } move(dt); },
    look(px, py, over = "") { // the pointer moved; rubbing it over his head is a pat
      if (over === "head" && point.over === "head" && !grip && !calm) { point.rub += Math.hypot(px - point.x, py - point.y); if (point.rub > .5 && !busy && doing !== "pat") { point.rub = 0; love = 0; cheer = 1.2; if (!words) say(any(["That’s nice…", "Hehe."]), 1.4); } }
      point.x = px; point.y = py; point.t = clock; { const on = ["head", "body", "antenna"].includes(over) ? over : ""; if (on && !point.over) point.since = clock; point.over = on; }
    },
    tap(what) { // something was clicked
      if (!alive || !what) return; const k = what.kind; if (calm) { if (k === "lamp") { byVisitor = true; lamp.flip(true); } return; } point.t = clock;
      if (["head", "body", "antenna"].includes(k)) return poke(k); seen.t = clock;
      if (k === "ring0" || k === "ring1") return k === "ring0" && away ? follow(away) : turnTo(0); if (k === "zone") return summon(what.name);
      if (k === "dock") { if (away || crossing) return summon(""); tour = null; resting = toDock = true; if (!busy) { ask(""); say("Good idea!", 1.3); } return; }
      if (k === "desk") { if (away || crossing) return summon(""); const to = openAt(what.point.x, what.point.z), away2 = Math.hypot(to[0] - x, to[1] - z); if (!busy && !portal.on && away2 > (tall ? .3 : .75) && to[1] > .1) { resting = false; wantSpot = to; ring.position.set(to[0], DESK + .0065, to[1]); ring.userData.life = 0; ask("hop"); return; } resting = false; target = to; ring.position.set(to[0], DESK + .0065, to[1]); ring.userData.life = 0; ask("come"); return; }
      resting = false; const n = k === "books" ? (Math.random() < .35 ? "stack" : "read") : k; if (doing === n && n !== "lamp") { say("I’m on it!", 1.3); return; } ask(n); if (!busy && !words && n !== "lamp") say(any(["Sure!", "On it!", "Okay!"]), 1.1);
    },
    grab() { if (!alive || calm || busy) { if (busy) say(away || crossing || portal?.on ? "Careful, I’m travelling!" : "Careful, my hands are full!", 1.6); return false; } calmDown(); plan = step = null; next = ""; tug = 0; pose.spin = eased.spin = 0; doing = "held"; here = 1; seen.t = clock; grip = { x, y: .03 }; say(any(["Wheee!", "Up we go!", "I’m flying!"]), 1.8); return true; },
    carry(ray) { if (!grip) return; const o = ray.ray.origin, d = ray.ray.direction, t = (.31 - o.z) / d.z; if (t > 0) { grip.x = clamp(o.x + d.x * t, tall ? -.42 : -.95, tall ? .42 : .95); grip.y = clamp(o.y + d.y * t - DESK - size * .5, .02, .55); } },
    drop() {
      if (!grip) return; grip = null; calmDown(); const to = openAt(x, .31); let v = 0; heading = ""; step = null; doing = "fall";
      plan = (function* () { yield (dt) => { v += dt * 2.6; air = Math.max(0, air - v * dt); const k = 1 - Math.exp(-dt * 9); x += (to[0] - x) * k; z += (to[1] - z) * k; pose.talk = .8; hands(own(-.38, .62, .02), own(.38, .62, .02)); return air === 0 && Math.abs(to[0] - x) < .004; }; [x, z] = to; spot = ""; calmDown(); yield* life("landed"); })();
    },
    pick, top(v) { if (away && !zoneSeen(away) && portal.rings[0].on && deskSeen()) return v.set(0, 1.08, 0).applyMatrix4(portal.rings[0].group.matrixWorld); return v.set(0, 1.14, 0).applyMatrix4(rig.matrixWorld); }, body: [group, ...dock.body, ...(portal?.body || [])], through(renderer, view, see) { if (!portal) return; const w = uCut.value.w; portal.refresh(renderer, view, (c) => { uCut.value.w = c === view ? w : 99; see(c); }); uCut.value.w = w; },
    get words() { return words; }, get polite() { return polite; }, get alive() { return alive; }, get state() { return { doing, spot, x, z, air, power, plugged: dock.plugged, dock: [dock.x, dock.z], busy, cup: cup.held, books: books.map((b) => b.on[0] + b.lift.toFixed(1)).join(), lamp: lamp.on, next, resting, note: note.lift, away, crossing, ring: portal?.rings.map((r) => +r.open.toFixed(2)).join(), y: ground, lean: leaner.k, pull: pulled.k }; },
    get far() { if (!aimAt) return null; watch.from.set(...ZONES[aimAt].from); watch.at.set(...ZONES[aimAt].at); return watch; }, // where the view goes while he is away, and what it looks at
    skipTo(n, zone = "") { wantZone = zone; resting = false; seen.t = clock; Object.assign(note, { lift: 0, lay: 0, show: 0, pen: "book" }); cup.held = cup.tip = 0; cup.h = .032; busy = false; hurry = false; books.forEach((b, i) => { b.lift = b.open = 0; b.on = b === tale ? "shelf" : "pile"; b.slot = i; b.leaf.visible = false; }); pulled.k = 0; kick.m.visible = plane.visible = false; words = ""; spot = tall ? "front" : "homeL"; [x, z] = SPOT[spot]; calmDown(); here = 1; ground = DESK; away = aimAt = wantSpot = ""; crossing = false; air = 0; portal.off(); cutAt(null, false); plan = life(n); step = null; next = ""; }, parts: { mug, books, keys }, does,
  };
}
