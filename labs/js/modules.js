/* The hardware. Each builder returns { kit, h (height), tick?(dt, time) , ...controls }. Units: a device is about 2 wide. */
import { THREE, Kit, TONE, roundRect, sectorShape, clamp } from "./studio.js";
const PI = Math.PI, basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });
const slots = (k, n, w, h, d, x, y, z, step, axis = "x", mat = "dark") => { for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * step; k.box(w, h, d, mat, x + (axis === "x" ? o : 0), y + (axis === "y" ? o : 0), z + (axis === "z" ? o : 0), 0); } };
/* a hoop whose length can grow: drawn segment by segment around the circle */
class Circle extends THREE.Curve { constructor(R) { super(); this.R = R; } getPoint(t, o = new THREE.Vector3()) { const a = -t * PI * 2 - PI / 2; return o.set(Math.cos(a) * this.R, 0, Math.sin(a) * this.R); } }
const hoop = (R, r) => new THREE.TubeGeometry(new Circle(R), 120, r, 10);
const grow = (mesh, v) => mesh.geometry.setDrawRange(0, Math.floor(clamp(v) * 120) * 60);
/* small status lamps that can be lit one by one */
function lamps(k, list, size = [.07, .035, .02]) {
  const g = new THREE.BoxGeometry(...size), m = new THREE.InstancedMesh(g, basic(0xffffff), list.length), o = new THREE.Object3D(), c = new THREE.Color(), now = list.map(() => 0);
  list.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[3] || 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(0x15161a)); }); m.frustumCulled = false; k.group.add(k.live(m));
  return (i, tone, p) => { if (p === now[i] && m.userData["t" + i] === tone) return; now[i] = p; m.userData["t" + i] = tone; m.setColorAt(i, c.set(tone).multiplyScalar(.07 + p)); m.instanceColor.needsUpdate = true; };
}
function screen(k, w, h, draw, px = 256) {
  const c = document.createElement("canvas"); c.width = px; c.height = Math.round(px * h / w); const g = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const mat = basic(0xffffff, { map: t }); return { mat, geo: new THREE.PlaneGeometry(w, h), paint(...a) { draw(g, c.width, c.height, ...a); t.needsUpdate = true; } };
}

/* API Gateway: stacked metal and glass decks, a row of edge ports, status lamps */
export function apiGateway(s = 1) {
  const k = new Kit(), w = 2.2 * s, d = 1.7 * s; let y = k.plinth(w + .24, d + .24);
  k.box(w, .34, d, "body", 0, y + .17, 0, .07);
  for (const f of [1, -1]) for (let i = 0; i < 6; i++) { const x = (i - 2.5) * w / 6.6; k.box(w / 9.5, .17, .05, "dark", x, y + .17, f * (d / 2), .012); k.box(w / 12.5, .1, .06, "metal", x, y + .155, f * (d / 2 + .004), .008); k.box(w / 17, .045, .065, "dark", x, y + .155, f * (d / 2 + .008), 0); }
  y += .34; k.box(w - .3, .07, d - .3, "dark", 0, y + .035, 0, .02); y += .07;
  k.box(w - .06, .26, d - .06, "glass", 0, y + .13, 0, .06); k.box(w - .62, .15, d - .62, "metal", 0, y + .1, 0, .03);
  slots(k, 9, .05, .03, d - .74, 0, y + .185, 0, (w - .8) / 9); k.box(w - .5, .012, d - .5, "trim", 0, y + .012, 0, 0); y += .26;
  k.box(w - .3, .05, d - .3, "dark", 0, y + .025, 0, .015); y += .05;
  k.box(w, .2, d, "body", 0, y + .1, 0, .07); k.box(w - .7, .02, d - .7, "dark", 0, y + .2, 0, .01); k.box(w - .84, .02, .05, "brass", 0, y + .212, -d * .2, 0); k.box(w - .84, .02, .05, "brass", 0, y + .212, d * .2, 0);
  k.disc(.21, .07, "metal", 0, y + .22, 0, .02); k.disc(.12, .09, "trim", 0, y + .222, 0, .01); k.screws(w - .28, d - .28, y + .202); y += .2;
  for (const x of [-1, 1]) { k.box(.09, .84, d * .52, "metal", x * (w / 2 + .035), .22 + .46, 0, .03); slots(k, 5, .02, .06, d * .36, x * (w / 2 + .085), .22 + .46, 0, .13, "y"); }
  k.bake(); const set = lamps(k, Array.from({ length: 12 }, (_, i) => [((i % 6) - 2.5) * w / 6.6, .22 + .29, (i < 6 ? 1 : -1) * (d / 2 + .006)]));
  let mode = "idle"; return { kit: k, h: y + .1, state(m) { mode = m; }, tick(dt, t) { for (let i = 0; i < 12; i++) { const j = i % 6; if (mode === "busy") set(i, TONE.live, .25 + Math.max(0, Math.sin(t * 9 - j * 1.1)) * 1.1); else if (mode === "fail") set(i, TONE.fail, Math.sin(t * 12) > 0 ? 1.2 : .15); else if (mode === "ok") set(i, TONE.ok, .8); else set(i, TONE.gold, j === Math.floor(t * 1.4) % 6 ? .55 : .12); } } };
}

/* Lambda: a finned compute blade around a core that heats up, an execution ring, concurrency bars */
export function lambda(s = 1) {
  const k = new Kit(), w = 2 * s, d = 1.8 * s; const y = k.plinth(w + .26, d + .26);
  k.box(w, .2, d, "body", 0, y + .1, 0, .06); k.disc(.8 * s, .07, "dark", 0, y + .235, 0, .02); k.disc(.72 * s, .05, "metal", 0, y + .28, 0, .015);
  const top = y + .3, H = 1.05 * s;
  for (const x of [-1, 1]) { for (let i = 0; i < 9; i++) k.box(.045, H - Math.abs(i - 4) * .035, d * .62, i % 4 === 0 ? "metal" : "body", x * (.5 * s + i * .055), top + (H - Math.abs(i - 4) * .035) / 2 - .06, 0, .012); k.box(.5 * s, .07, d * .7, "dark", x * (.5 * s + .22), top + .24, 0, .02); }
  k.disc(.4 * s, .1, "metal", 0, top + .04, 0, .02, .2 * s); k.disc(.4 * s, .12, "body", 0, top + H - .04, 0, .03, .16 * s); k.disc(.34 * s, .03, "brass", 0, top + H + .03, 0, .01, .2 * s);
  k.add(new THREE.CylinderGeometry(.36 * s, .36 * s, H - .16, 48, 1, true), "glass", 0, top + H / 2, 0);
  k.box(w * .98, .1, .1, "brass", 0, y + .16, d / 2 + .01, .03); k.box(w * .98, .1, .1, "brass", 0, y + .16, -d / 2 - .01, .03); k.screws(w - .18, d - .18, y + .205);
  k.bake();
  const heat = new THREE.ShaderMaterial({ toneMapped: false, uniforms: { hot: { value: 0 }, t: { value: 0 }, dim: { value: 0 } }, vertexShader: "varying vec3 p;varying vec3 n;void main(){p=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 p;varying vec3 n;uniform float hot,t,dim;void main(){float b=.5+.5*sin(p.y*26.-t*(2.+hot*5.));float r=.35+.65*pow(max(n.z,0.),1.5);
    vec3 cold=vec3(.10,.22,.34),warm=vec3(.95,.62,.24),peak=vec3(1.45,.42,.13);vec3 c=hot<.5?mix(cold,warm,hot*2.):mix(warm,peak,hot*2.-1.);gl_FragColor=vec4(c*r*(.5+.5*b)*(1.-dim*.85),1.);}` });
  const core = k.live(k.add(new THREE.CylinderGeometry(.19 * s, .19 * s, H - .18, 40), heat, 0, top + H / 2, 0));
  const ring = k.live(k.add(hoop(.6 * s, .03), basic(TONE.gold), 0, top + H + .17, 0)); grow(ring, 0);
  const track = k.live(k.add(new THREE.TorusGeometry(.6 * s, .012, 8, 90), k.m.metal, 0, top + H + .17, 0, PI / 2));
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, p = k.live(k.add(new THREE.CylinderGeometry(.014, .014, .2, 8), k.m.metal, Math.cos(a) * .6 * s, top + H + .08, Math.sin(a) * .6 * s)); p.castShadow = false; }
  const bars = lamps(k, Array.from({ length: 16 }, (_, i) => [((i % 8) - 3.5) * .17 * s, y + .16, (i < 8 ? 1 : -1) * (d / 2 + .066)]), [.1, .045, .012]);
  let hot = 0, hotTo = 0, prog = 0, used = 0, tone = TONE.live;
  return { kit: k, h: top + H + .3, core, heat(v) { hotTo = v; }, progress(v, c = TONE.live) { prog = clamp(v); tone = c; }, used(n) { used = n; },
    tick(dt, t) { hot += (hotTo - hot) * (1 - Math.exp(-dt * 3)); heat.uniforms.hot.value = hot; heat.uniforms.t.value = t; heat.uniforms.dim.value = k.dim; grow(ring, prog); ring.material.color.set(tone); for (let i = 0; i < 16; i++) bars(i, tone, i % 8 < used ? 1 : 0); } };
}

/* DynamoDB: three partitioned vaults around a lit core, with read and write capacity rings */
export function dynamo(s = 1) {
  const k = new Kit(), R = .92 * s; const y = k.plinth(R * 2 + .5, R * 2 + .5); k.disc(R + .1, .1, "dark", 0, y + .05, 0, .03);
  let h = y + .16; const H = .4 * s, sectors = [];
  for (let l = 0; l < 3; l++) { for (let i = 0; i < 6; i++) { const gap = .045, a = i * PI / 3; const e = k.extrude(sectorShape(.34 * s, R, a + gap, a + PI / 3 - gap), H, (i + l) % 3 === 0 ? "metal" : "body", .03); e.rotation.x = -PI / 2; e.position.y = h + H / 2;
      const m = a + PI / 6, r = R + .004; const handle = k.box(.26 * s, .05, .045, "dark", Math.cos(m) * r, h + H * .62, -Math.sin(m) * r, .015); handle.rotation.y = m + PI / 2; sectors.push([Math.cos(m) * (r + .004), h + H * .3, -Math.sin(m) * (r + .004), m + PI / 2]); }
    k.disc(R - .06, .035, "dark", 0, h + H + .025, 0, .01); h += H + .055; }
  k.disc(R, .1, "body", 0, h + .05, 0, .035); k.disc(.5 * s, .04, "dark", 0, h + .11, 0, .012); k.disc(.3 * s, .05, "brass", 0, h + .13, 0, .015, .16 * s); k.bake();
  const core = k.live(k.add(new THREE.CylinderGeometry(.33 * s, .33 * s, 3 * (H + .05), 40), basic(TONE.cool), 0, y + .16 + 1.5 * (H + .05), 0));
  const lit = lamps(k, sectors, [.11, .028, .012]);
  const cap = (r, c) => { k.live(k.add(new THREE.TorusGeometry(r, .02, 8, 100), k.m.metal, 0, y + .13, 0, PI / 2)); const m = k.live(k.add(hoop(r, .03), basic(c), 0, y + .13, 0)); return { m, v: 0, to: .12 }; };
  const read = cap(R + .2, TONE.cool), write = cap(R + .32, TONE.gold); let row = -1, tone = TONE.cool;
  return { kit: k, h: h + .16, capacity(r, w) { read.to = r; write.to = w; }, write(i, c = TONE.ok) { row = i; tone = c; },
    tick(dt, t) { for (const c of [read, write]) { c.v += (c.to - c.v) * (1 - Math.exp(-dt * 4)); grow(c.m, c.v); } write.m.material.color.set(write.v > .93 ? TONE.fail : TONE.gold); read.m.material.color.set(TONE.cool);
      core.material.color.set(tone).multiplyScalar((.22 + .06 * Math.sin(t * 2)) * (1 - k.dim * .85)); sectors.forEach((_, i) => lit(i, i === row ? tone : TONE.cool, i === row ? 1.3 : .16 * (1 - k.dim))); } };
}

/* Queue: a glass magazine that holds message capsules. dead: the dead-letter version */
export function queue(dead = false) {
  const k = new Kit(), w = 2.5, d = 1.15; const y = k.plinth(w + .2, d + .2);
  k.box(w, .22, d, "body", 0, y + .11, 0, .06); slots(k, 14, .05, .03, d * .5, 0, y + .225, 0, .15);
  for (const x of [-1, 1]) { k.box(.2, .9, d * .86, "body", x * (w / 2 - .12), y + .56, 0, .07); k.box(.05, .5, d * .5, "dark", x * (w / 2 - .01), y + .56, 0, .02); k.box(.215, .03, d * .8, "brass", x * (w / 2 - .12), y + .86, 0, 0); }
  k.box(w - .36, .62, d * .66, "glass", 0, y + .6, 0, .16); for (const z of [-1, 1]) k.box(w - .3, .05, .05, "metal", 0, y + .27, z * d * .27, .015); k.box(w - .3, .05, .1, "metal", 0, y + .94, 0, .02);
  if (dead) { k.box(.5, .1, .5, "dark", 0, y + 1.0, 0, .03); const r = k.add(new THREE.TorusGeometry(.15, .035, 10, 32, PI), "metal", 0, y + 1.06, 0); r.rotation.y = 0; }
  k.bake(); const caps = [], n = 6, body = new THREE.MeshStandardMaterial({ color: 0x55565c, metalness: .9, roughness: .35 });
  for (let i = 0; i < n; i++) { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CapsuleGeometry(.115, .2, 6, 18), body), b = new THREE.Mesh(new THREE.CylinderGeometry(.119, .119, .06, 24), basic(dead ? TONE.fail : TONE.gold)); g.add(a, b); g.rotation.x = PI / 2; g.position.set((i - 2.5) * .32, y + .55, 0); g.visible = false; k.live(g); g.children.forEach(k.live); k.group.add(g); caps.push(g); }
  let count = 0; return { kit: k, h: y + 1.15, count(v) { count = v; caps.forEach((c, i) => { c.visible = i >= n - v; }); }, get n() { return count; }, tick(dt, t) { caps.forEach((c, i) => { c.position.y = y + .55 + Math.sin(t * 1.6 + i) * .015; c.children[1].material.color.set(dead ? TONE.fail : TONE.gold).multiplyScalar(.9 * (1 - k.dim * .8)); }); } };
}

/* Event bus: a long rail with taps; a light runs along it when an event is routed */
export function bus() {
  const k = new Kit(), w = 2.3, d = 1.2; const y = k.plinth(w + .2, d + .2); k.box(w, .3, d, "body", 0, y + .15, 0, .07);
  for (const z of [-.3, 0, .3]) { k.box(w - .1, .07, .12, "dark", 0, y + .31, z, .02); k.add(new THREE.CylinderGeometry(.035, .035, w - .2, 14), "brass", 0, y + .38, z, 0, 0, PI / 2); }
  for (let i = 0; i < 5; i++) { const x = (i - 2) * .46; k.box(.13, .5, d * .84, "body", x, y + .5, 0, .04); k.box(.14, .03, d * .7, "metal", x, y + .755, 0, 0); k.disc(.05, .06, "trim", x, y + .77, 0, .01); }
  k.box(w * .96, .035, d * .9, "glass", 0, y + .9, 0, .015); for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(new THREE.CylinderGeometry(.025, .025, .6, 10), "metal", x * w * .44, y + .6, z * d * .4);
  slots(k, 12, .06, .1, .03, 0, y + .15, d / 2, .16); slots(k, 12, .06, .1, .03, 0, y + .15, -d / 2, .16); k.bake();
  const set = lamps(k, Array.from({ length: 15 }, (_, i) => [((i % 5) - 2) * .46 + .23, y + .425, [-.3, 0, .3][Math.floor(i / 5)]]), [.16, .012, .05]); let on = 0;
  return { kit: k, h: y + 1, route(v) { on = v; }, tick(dt, t) { for (let i = 0; i < 15; i++) set(i, TONE.live, on ? (Math.floor(i / 5) === 1 || on > 1 ? Math.max(0, Math.sin(t * 8 - (i % 5))) : .05) : .05); } };
}

/* The caller: a slim glass terminal */
export function client() {
  const k = new Kit(); const y = k.plinth(1.25, .95, .16); k.box(.34, .1, .3, "metal", 0, y + .05, 0, .03); const f = k.extrude(roundRect(1.05, 1.5, .1), .1, "body", .025); f.position.set(0, y + .84, 0); k.box(.98, 1.42, .02, "dark", 0, y + .84, .05, 0); k.bake();
  const sc = screen(k, .92, 1.34, (g, w, h, title, note, tone) => { g.fillStyle = "#0b0d11"; g.fillRect(0, 0, w, h); g.fillStyle = "#8d8f98"; g.font = "500 17px 'DM Mono',monospace"; g.fillText("POST /orders", 18, 40); g.fillStyle = tone; g.font = "600 46px 'Space Grotesk',sans-serif"; g.fillText(title, 18, 110); g.font = "500 17px 'DM Mono',monospace"; note.split("|").forEach((l, i) => g.fillText(l, 18, 146 + i * 24)); g.fillStyle = "#23262e"; for (let i = 0; i < 5; i++) g.fillRect(18, h - 128 + i * 22, w * [.8, .62, .7, .5, .66][i], 9); });
  const p = k.live(k.add(sc.geo, sc.mat, 0, y + .84, .063)); p.castShadow = false; sc.paint("Ready", "waiting", "#d3bd8a"); let last = ""; const show = (a, b, c) => { const q = a + b + c; if (q !== last) { last = q; sc.paint(a, b, c); } };
  return { kit: k, h: y + 1.7, show };
}

/* CloudWatch tower: four live charts, cooling collars, a beacon */
export function tower(H = 4.2) {
  const k = new Kit(), w = 1.5; const y = k.plinth(w + .5, w + .5, .26); k.box(w + .16, .3, w + .16, "body", 0, y + .15, 0, .07);
  const n = Math.max(1, Math.round((H - 1) / 1.35)), step = (H - .7) / n; let at = y + .34; const faces = [];
  for (let i = 0; i < n; i++) { k.box(w - .18, step - .1, w - .18, "dark", 0, at + step / 2 - .05, 0, .05); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(.12, step, .12, "metal", x * (w / 2 - .07), at + step / 2 - .02, z * (w / 2 - .07), .03); k.box(w + .04, .09, w + .04, "body", 0, at + step - .03, 0, .03); k.box(w + .05, .014, w + .05, "trim", 0, at + step - .03, 0, 0); faces.push(at + step / 2 - .06); at += step; }
  k.disc(.5, .16, "body", 0, at + .08, 0, .04); k.disc(.36, .1, "metal", 0, at + .2, 0, .02); k.disc(.22, .16, "trim", 0, at + .3, 0, .02); k.disc(.3, .05, "metal", 0, at + .4, 0, .015); k.bake();
  const wave = screen(k, w - .36, step - .3, (g, W, h, t, hot) => { g.fillStyle = "#090b0f"; g.fillRect(0, 0, W, h); g.strokeStyle = "#1a1e26"; g.lineWidth = 1; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(0, h * i / 5); g.lineTo(W, h * i / 5); g.stroke(); }
    [["#7fd9ea", .36, 1], ["#d3bd8a", .68, 1.7]].forEach(([c, b, f], j) => { g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= W; x += 5) { const p = x / W * 9 * f + t * (1.2 + j * .4), v = Math.sin(p) * .05 + Math.sin(p * 2.7) * .035 - hot * Math.exp(-(((x / W) - .78) ** 2) * 160) * .3; x ? g.lineTo(x, h * (b + v)) : g.moveTo(x, h * (b + v)); } g.stroke(); }); });
  faces.forEach((fy) => { for (let i = 0; i < 4; i++) { const a = i * PI / 2, p = k.live(k.add(wave.geo, wave.mat, Math.sin(a) * (w / 2 - .083), fy, Math.cos(a) * (w / 2 - .083), 0, a)); p.castShadow = false; } });
  let hot = 0, next = 0; wave.paint(0, 0); return { kit: k, h: at + .5, bump() { hot = 1; }, tick(dt, t) { hot *= Math.exp(-dt * .9); if (t > next) { next = t + .09; wave.paint(t, hot); wave.mat.color.setScalar(1 - k.dim * .7); } } };
}

/* ---- Observatory only ---- */
export function route53() { // an armillary: names turned into directions
  const k = new Kit(); const y = k.plinth(1.9, 1.9); k.disc(.78, .16, "body", 0, y + .08, 0, .04); k.disc(.62, .05, "dark", 0, y + .18, 0, .015); k.ring(.68, .018, "brass", 0, y + .19, 0);
  for (let i = 0; i < 24; i++) { const a = i * PI / 12, m = k.box(i % 6 ? .014 : .03, .02, i % 6 ? .05 : .1, "metal", Math.sin(a) * .56, y + .21, Math.cos(a) * .56, 0); m.rotation.y = a; }
  k.disc(.09, .34, "metal", 0, y + .36, 0, .02); for (const x of [-1, 1]) k.box(.07, .95, .16, "body", x * .74, y + .62, 0, .025); k.bake(); const c = new THREE.Vector3(0, y + .98, 0), rings = [];
  for (const [r, t, m] of [[.7, .035, "metal"], [.57, .028, "brass"], [.45, .024, "metal"]]) { const g = new THREE.Group(); g.position.copy(c); const q = new THREE.Mesh(new THREE.TorusGeometry(r, t, 14, 90), k.m[m]); q.scale.z = 1.9; g.add(q); for (const e of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .12, 14), k.m.metal); b.position.y = e * r; g.add(k.live(b)); } k.live(g); k.live(q); k.group.add(g); rings.push(g); }
  const orb = k.live(k.add(new THREE.SphereGeometry(.25, 40, 28), k.m.glass, c.x, c.y, c.z)); orb.castShadow = false; k.live(k.add(new THREE.IcosahedronGeometry(.11, 1), k.m.trim, c.x, c.y, c.z)); rings[0].rotation.y = PI / 2; let spin = 0;
  return { kit: k, h: y + 1.8, busy(v) { spin = v; }, tick(dt) { const v = .16 + spin * 1.6; rings[1].rotation.x += dt * v; rings[1].rotation.y += dt * v * .4; rings[2].rotation.x -= dt * v * 1.2; rings[2].rotation.z += dt * v * .5; } };
}
export function gateway() { // internet gateway: a portal with a smoked glass field
  const k = new Kit(); const y = k.plinth(2.5, 1.25); const s = roundRect(2, 1.75, .36); s.holes.push(roundRect(1.36, 1.12, .2, THREE.Path)); for (const z of [-.26, .26]) { const f = k.extrude(s, .2, "body", .035); f.position.set(0, y + .9, z); }
  const m = roundRect(1.92, 1.67, .33); m.holes.push(roundRect(1.4, 1.16, .21, THREE.Path)); const t = k.extrude(m, .34, "dark", .01); t.position.set(0, y + .9, 0); const e = roundRect(1.4, 1.16, .21); e.holes.push(roundRect(1.35, 1.11, .19, THREE.Path)); for (const z of [-.37, .37]) { const q = k.extrude(e, .03, "trim", .004); q.position.set(0, y + .9, z); }
  k.box(1.34, 1.1, .05, "glass", 0, y + .9, 0, .02); k.box(1.3, .08, 1.0, "metal", 0, y + .06, 0, .02); slots(k, 9, .06, .02, .8, 0, y + .105, 0, .13); for (const x of [-1, 1]) { k.box(.12, .5, .74, "metal", x * 1.02, y + .9, 0, .03); slots(k, 4, .02, .05, .5, x * 1.085, y + .9, 0, .1, "y"); } k.bake();
  return { kit: k, h: y + 1.9 };
}
export function balancer() { // one inlet, a turning rotor, three outlets
  const k = new Kit(); const y = k.plinth(2.5, 1.7); k.box(2.2, .5, 1.3, "body", 0, y + .25, -.05, .09); k.disc(.52, .12, "dark", 0, y + .54, -.1, .03); k.disc(.5, .3, "glass", 0, y + .74, -.1, .04); k.disc(.52, .06, "body", 0, y + .92, -.1, .02, .3); k.ring(.45, .016, "trim", 0, y + .59, -.1);
  for (const x of [-.72, 0, .72]) { const a = k.disc(.21, .34, "metal", x, y + .25, .66, .035); a.rotation.x = PI / 2; const b = k.disc(.15, .4, "dark", x, y + .25, .68, .02); b.rotation.x = PI / 2; const c = k.disc(.24, .06, "brass", x, y + .25, .6, .015); c.rotation.x = PI / 2; } const i = k.disc(.3, .3, "metal", 0, y + .25, -.76, .04); i.rotation.x = PI / 2; slots(k, 5, .03, .26, .7, .95, y + .27, -.05, .06); slots(k, 5, .03, .26, .7, -.95, y + .27, -.05, .06); k.screws(1.95, 1.05, y + .505); k.bake();
  const r = new THREE.Group(); r.position.set(0, y + .73, -.1); for (let q = 0; q < 6; q++) { const b = k.live(new THREE.Mesh(new THREE.BoxGeometry(.36, .13, .03), k.m.brass)); b.position.set(Math.cos(q * PI / 3) * .2, 0, -Math.sin(q * PI / 3) * .2); b.rotation.y = q * PI / 3 + .5; r.add(b); } k.group.add(k.live(r)); const set = lamps(k, [[-.72, y + .52, .62], [0, y + .52, .62], [.72, y + .52, .62]], [.2, .02, .05]); let on = 0;
  return { kit: k, h: y + 1.05, busy(v) { on = v; }, tick(dt, t) { r.rotation.y += dt * (.5 + on * 5); for (let j = 0; j < 3; j++) set(j, on ? TONE.live : TONE.gold, j === Math.floor(t * (on ? 5 : 1.2)) % 3 ? .9 : .12); } };
}
export function iam() { // a vault door: identity before entry
  const k = new Kit(); const y = k.plinth(2.1, 1.35); k.box(1.9, .24, 1.05, "body", 0, y + .12, 0, .05); const f = roundRect(1.85, 1.7, .16); f.holes.push((() => { const p = new THREE.Path(); p.absarc(0, 0, .68, 0, PI * 2); return p; })()); const fr = k.extrude(f, .5, "body", .04); fr.position.set(0, y + 1, -.08);
  const lay = (r, h, m, z, hole = 0, b = .03) => { const q = k.disc(r, h, m, 0, y + 1, z, b, hole); q.rotation.x = PI / 2; }; lay(.66, .34, "metal", -.02, 0, .05); lay(.54, .06, "dark", .16); lay(.5, .05, "body", .19, .3); for (const z of [.2, -.36]) { const t = k.ring(.69, .013, "trim", 0, y + 1, z); t.rotation.x = 0; } lay(.6, .08, "dark", -.33);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8, q = k.disc(.06, .07, "brass", Math.cos(a) * .59, y + 1 + Math.sin(a) * .59, .17, .012); q.rotation.x = PI / 2; } k.box(.16, .5, .3, "metal", .86, y + 1, .1, .04); k.bake();
  const h = new THREE.Group(); h.position.set(0, y + 1, .3); const wheel = k.live(new THREE.Mesh(new THREE.TorusGeometry(.36, .034, 14, 64), k.m.brass)); h.add(wheel); for (let i = 0; i < 5; i++) { const a = i * PI * 2 / 5, q = k.live(new THREE.Mesh(new THREE.CapsuleGeometry(.026, .3, 6, 12), k.m.brass)); q.position.set(Math.cos(a) * .2, Math.sin(a) * .2, 0); q.rotation.z = a + PI / 2; const e = k.live(new THREE.Mesh(new THREE.SphereGeometry(.05, 18, 12), k.m.metal)); e.position.set(Math.cos(a) * .36, Math.sin(a) * .36, 0); h.add(q, e); } const hub = k.live(new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .12, 28), k.m.metal)); hub.rotation.x = PI / 2; h.add(hub); k.group.add(k.live(h)); let to = 0; return { kit: k, h: y + 1.95, open(v) { to = v ? -PI * 1.2 : 0; }, tick(dt) { h.rotation.z += (to - h.rotation.z) * (1 - Math.exp(-dt * 4)); } };
}
export function compute() { // four blades in a smoked glass rack
  const k = new Kit(), w = 2.5, d = 1.6; const y = k.plinth(w + .2, d + .2); const H = 1.6; for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(.12, H, .12, "metal", x * (w / 2 - .08), y + H / 2, z * (d / 2 - .08), .03); k.box(w, .12, d, "body", 0, y + H + .03, 0, .04); k.box(w - .5, .02, d - .5, "dark", 0, y + H + .095, 0, 0); slots(k, 14, .06, .03, d - .7, 0, y + H + .1, 0, .13);
  const leds = []; for (let i = 0; i < 4; i++) { const b = y + .1 + i * .37 + .14; k.box(w - .3, .28, d - .28, i % 2 ? "body" : "dark", 0, b, 0, .035); for (const f of [1, -1]) { k.box(w - .44, .2, .03, "body", 0, b, f * (d / 2 - .14), .012); slots(k, 11, .055, .13, .02, -.18, b, f * (d / 2 - .12), .1, "x", "dark"); k.box(.22, .035, .05, "brass", .72, b, f * (d / 2 - .115), .01); for (let j = 0; j < 3; j++) leds.push([-.96 + j * .085, b + .04, f * (d / 2 - .118)]); } }
  for (const x of [-1, 1]) k.box(.03, H - .06, d - .3, "glass", x * (w / 2 - .05), y + H / 2, 0, .01); k.box(w - .26, H - .08, .025, "glass", 0, y + H / 2, d / 2 - .03, .01); k.bake(); const set = lamps(k, leds, [.045, .045, .012]); let on = 0; return { kit: k, h: y + H + .15, busy(v) { on = v; }, tick(dt, t) { leds.forEach((_, i) => set(i, on ? TONE.live : TONE.ok, Math.sin(t * (on ? 13 : 2.2) + i * 2.4) > .1 ? .85 : .1)); } };
}
export function containers() { // ribbed pods on a rail
  const k = new Kit(), w = 2.5, d = 1.6; const y = k.plinth(w + .2, d + .2); for (const z of [-.42, .42]) k.box(w - .1, .08, .1, "metal", 0, y + .05, z, .02); const pod = [], W = .7, H = .56, D = 1.24, leds = [];
  for (const [i, j] of [[-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1]]) { const x = i * .78, b = y + .1 + j * (H + .05) + H / 2, m = (i + j) % 2 ? "body" : "dark"; k.box(W - .04, H - .04, D - .04, m, x, b, 0, .025); for (let q = 0; q < 9; q++) for (const f of [-1, 1]) { k.box(.03, H - .14, .02, m, x + (q - 4) * .066, b, f * (D / 2 - .018), 0); if (q < 9) k.box(.02, H - .14, .05, m, x + f * (W / 2 - .018), b, (q - 4) * .125, 0); } for (const e of [-1, 1]) for (const f of [-1, 1]) for (const g of [-1, 1]) k.box(.07, .07, .07, "metal", x + e * (W / 2 - .025), b + f * (H / 2 - .025), g * (D / 2 - .025), .012); k.box(W - .1, .016, D - .1, "trim", x, b - H / 2 + .012, 0, 0); leds.push([x + .2, b + .17, D / 2 + .004], [x + .2, b + .17, -D / 2 - .004]); pod.push(x); }
  for (const x of [-1, 1]) { k.box(.08, 1.62, .1, "metal", x * 1.24, y + .81, -.72, .02); } k.box(2.56, .1, .14, "metal", 0, y + 1.6, -.72, .03); k.box(.12, .12, 1.3, "body", .78, y + 1.6, -.1, .03); k.box(.42, .07, .5, "metal", .78, y + 1.27, 0, .03); k.box(.03, .3, .03, "metal", .78, y + 1.42, 0, 0); k.bake(); const set = lamps(k, leds, [.1, .03, .012]); let on = 0; return { kit: k, h: y + 1.7, busy(v) { on = v; }, tick(dt, t) { leds.forEach((_, i) => set(i, on ? TONE.live : TONE.ok, on ? .4 + .6 * Math.max(0, Math.sin(t * 7 + i)) : .5)); } };
}
export function rds() { // a primary drum with two standbys
  const k = new Kit(), w = 5, d = 1.9; const y = k.plinth(w, d); const lit = [], drum = (x, r, n, h) => { let b = y; k.disc(r + .08, .08, "dark", x, b + .04, 0, .02); b += .1; for (let i = 0; i < n; i++) { k.disc(r, h, i % 2 ? "body" : "metal", x, b + h / 2, 0, .045, 0); k.disc(r - .05, .05, "dark", x, b + h + .02, 0, .01); k.ring(r - .035, .012, "trim", x, b + h + .02, 0); for (const f of [1, -1]) lit.push([x - .1, b + h / 2, f * (r + .003)], [x + .1, b + h / 2, f * (r + .003)]); b += h + .045; } k.disc(r, .1, "body", x, b + .05, 0, .035); k.disc(r * .55, .04, "dark", x, b + .11, 0, .012); k.disc(r * .3, .05, "brass", x, b + .13, 0, .012, r * .16); return b + .15; };
  const h = drum(0, .78, 4, .36); drum(-1.65, .58, 3, .3); drum(1.65, .58, 3, .3); for (const x of [-1, 1]) { k.box(.5, .09, .16, "metal", x * .95, y + .55, 0, .03); k.box(.3, .03, .17, "trim", x * .95, y + .55, 0, 0); } k.bake(); const set = lamps(k, lit, [.11, .035, .02]); let on = 0; return { kit: k, h, busy(v) { on = v; }, tick(dt, t) { lit.forEach((_, i) => set(i, on ? TONE.live : TONE.cool, on ? .3 + .8 * Math.max(0, Math.sin(t * 9 - i * .5)) : .35)); } };
}

/* ---- Serverless page only ---- */
export function s3() { // a bucket: an open metal vessel with glass sides and stored objects inside
  const k = new Kit(); const y = k.plinth(2.2, 2.2); k.disc(.86, .16, "body", 0, y + .08, 0, .04); k.disc(.78, .06, "dark", 0, y + .19, 0, .015);
  k.add(new THREE.CylinderGeometry(.92, .74, 1.05, 56, 1, true), "glass", 0, y + .74, 0); for (const [h, r] of [[.24, .75], [.72, .835], [1.27, .935]]) k.ring(r, h > 1 ? .055 : .03, h > 1 ? "metal" : "body", 0, y + h, 0); k.ring(.935, .014, "trim", 0, y + 1.33, 0);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, b = k.box(.05, 1.08, .035, "metal", Math.cos(a) * .845, y + .74, -Math.sin(a) * .845, .012); b.rotation.set(0, a + PI / 2, 0); }
  let n = 0; for (const [x, z, h] of [[-.32, -.22, .3], [.26, -.3, .3], [.02, .3, .3], [-.2, .06, .62], [.3, .1, .62]]) { const b = k.box(.34, .28, .34, n++ % 2 ? "metal" : "body", x, y + h + .08, z, .03); b.rotation.y = n * .5; const t = k.box(.345, .03, .345, "brass", x, y + h + .08, z, 0); t.rotation.y = n * .5; }
  k.bake(); const drop = k.live(k.add(new THREE.BoxGeometry(.3, .26, .3), basic(TONE.live), 0, y + 1, 0)); drop.visible = false; let on = 0, p = 0;
  return { kit: k, h: y + 1.45, busy(v) { on = v; if (v) p = 0; }, tick(dt) { drop.visible = !!on; p = Math.min(1, p + dt * 1.8); drop.position.y = y + 1.75 - p * .85; drop.rotation.y += dt * 1.5; } };
}
export function sns() { // one hub, four horns: one message to many receivers
  const k = new Kit(); const y = k.plinth(2.1, 2.1); k.disc(.82, .18, "body", 0, y + .09, 0, .05); k.disc(.5, .5, "body", 0, y + .4, 0, .05); k.disc(.42, .08, "dark", 0, y + .69, 0, .02); k.disc(.26, .1, "metal", 0, y + .76, 0, .025); k.ring(.36, .014, "trim", 0, y + .74, 0);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, c = Math.cos(a), s = -Math.sin(a), q = new THREE.CylinderGeometry(.27, .1, .4, 32, 1, true); q.rotateZ(-PI / 2); k.add(q, "metal", c * .72, y + .46, s * .72, 0, a); const d = new THREE.CylinderGeometry(.2, .2, .02, 32); d.rotateZ(-PI / 2); k.add(d, "dark", c * .82, y + .46, s * .82, 0, a); const r = new THREE.TorusGeometry(.27, .022, 10, 40); r.rotateY(PI / 2); k.add(r, "brass", c * .92, y + .46, s * .92, 0, a); }
  k.bake(); const waves = [0, 1, 2].map(() => k.live(k.add(new THREE.TorusGeometry(1, .012, 8, 80), basic(TONE.live, { transparent: true, opacity: 0 }), 0, y + .48, 0, PI / 2))); let on = 0;
  return { kit: k, h: y + .95, busy(v) { on = v; }, tick(dt, t) { waves.forEach((w, i) => { const p = (t * .8 + i / 3) % 1; w.scale.setScalar(.95 + p * .7); w.material.opacity = on ? (1 - p) * .9 : 0; }); } };
}
export function athena() { // a lens that reads across stored rows
  const k = new Kit(); const y = k.plinth(2.2, 1.8); k.box(1.95, .2, 1.5, "body", 0, y + .1, 0, .05); for (let i = 0; i < 6; i++) { k.box(1.6, .06, .13, i % 2 ? "metal" : "dark", 0, y + .23, (i - 2.5) * .2, .02); k.box(.1, .062, .132, "brass", -.72, y + .231, (i - 2.5) * .2, 0); }
  k.box(.1, 1, .1, "metal", .82, y + .7, -.6, .03); k.box(.1, .1, .7, "metal", .82, y + 1.15, -.3, .03); k.bake(); const g = new THREE.Group(), r = new THREE.Mesh(new THREE.TorusGeometry(.42, .055, 14, 60), k.m.body), b = new THREE.Mesh(new THREE.TorusGeometry(.42, .02, 10, 60), k.m.brass), l = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .03, 48), k.m.glass); r.rotation.x = b.rotation.x = PI / 2; b.position.y = .06; [r, b, l].forEach((m) => g.add(k.live(m))); g.position.set(0, y + .85, 0); k.group.add(k.live(g)); let on = 0;
  return { kit: k, h: y + 1.3, busy(v) { on = v; }, tick(dt, t) { g.position.x = Math.sin(t * (on ? 3 : .6)) * .4; } };
}
export function sagemaker() { // a model server: a large chip under a layered glass block
  const k = new Kit(); const y = k.plinth(2.3, 2.3); k.box(1.95, .16, 1.95, "dark", 0, y + .08, 0, .04); for (let i = 0; i < 9; i++) for (const [a, b, w, d] of [[(i - 4) * .19, .99, .07, .1], [(i - 4) * .19, -.99, .07, .1], [.99, (i - 4) * .19, .1, .07], [-.99, (i - 4) * .19, .1, .07]]) k.box(w, .06, d, "brass", a, y + .05, b, 0); k.box(1.45, .14, 1.45, "body", 0, y + .23, 0, .04);
  for (let l = 0; l < 3; l++) k.box(1.2, .035, 1.2, "metal", 0, y + .42 + l * .36, 0, .01); k.box(1.24, .84, 1.24, "glass", 0, y + .76, 0, .05); k.box(1.3, .08, 1.3, "body", 0, y + 1.22, 0, .03); k.bake(); const pts = []; for (let l = 0; l < 3; l++) for (let i = 0; i < 9; i++) pts.push([((i % 3) - 1) * .36, y + .5 + l * .3, (Math.floor(i / 3) - 1) * .36]); const set = lamps(k, pts, [.09, .09, .09]); let on = 0;
  return { kit: k, h: y + 1.3, busy(v) { on = v; }, tick(dt, t) { pts.forEach((_, i) => set(i, on ? TONE.live : TONE.cool, on ? .2 + Math.max(0, Math.sin(t * 7 - Math.floor(i / 9) * 1.4 + (i % 9) * .7)) : .22)); } };
}
export function cloudfront() { // a globe of edge locations
  const k = new Kit(); const y = k.plinth(2, 2); k.disc(.75, .16, "body", 0, y + .08, 0, .04); k.disc(.2, .3, "metal", 0, y + .28, 0, .03); const c = y + 1.05; for (const x of [-1, 1]) k.box(.08, .9, .16, "body", x * .78, y + .6, 0, .03); k.bake(); const g = new THREE.Group(); g.position.y = c; const put = (geo, m) => { const q = k.live(new THREE.Mesh(geo, k.m[m])); g.add(q); return q; };
  put(new THREE.SphereGeometry(.5, 40, 28), "body"); put(new THREE.SphereGeometry(.62, 40, 28), "glass").castShadow = false; for (const a of [0, .5, -.5]) { const r = put(new THREE.TorusGeometry(Math.cos(a) * .63, .012, 8, 70), "brass"); r.rotation.x = PI / 2; r.position.y = Math.sin(a) * .63; } for (const a of [0, PI / 3, -PI / 3]) put(new THREE.TorusGeometry(.63, .012, 8, 70), "brass").rotation.y = a; k.group.add(k.live(g)); const dots = basic(TONE.gold); for (let i = 0; i < 12; i++) { const a = i * 2.4, h = -.9 + i * .16, r = Math.sqrt(1 - h * h), d = k.live(new THREE.Mesh(new THREE.SphereGeometry(.035, 12, 8), dots)); d.position.set(Math.cos(a) * r, h, Math.sin(a) * r).multiplyScalar(.64); g.add(d); } let on = 0;
  return { kit: k, h: y + 1.8, busy(v) { on = v; }, tick(dt) { g.rotation.y += dt * (on ? 1.6 : .2); dots.color.set(on ? TONE.live : TONE.gold).multiplyScalar((on ? 1.2 : .6) * (1 - k.dim * .8)); } };
}
export function codebuild() { // a press that turns source into a build
  const k = new Kit(); const y = k.plinth(2.1, 1.8); k.box(1.8, .3, 1.5, "body", 0, y + .15, 0, .06); k.box(.8, .08, .8, "metal", 0, y + .34, 0, .02); for (const x of [-1, 1]) { k.disc(.07, 1.3, "metal", x * .68, y + .95, 0, .01); k.disc(.11, .1, "brass", x * .68, y + .4, 0, .02); } k.box(1.75, .3, .8, "body", 0, y + 1.62, 0, .06); k.box(1.4, .02, .5, "trim", 0, y + 1.78, 0, 0); k.box(.44, .3, .44, "dark", 0, y + .52, 0, .04); k.bake(); const head = k.live(k.add(new THREE.BoxGeometry(1.5, .26, .7), k.m.metal, 0, y + 1.2, 0)); let on = 0;
  return { kit: k, h: y + 1.8, busy(v) { on = v; }, tick(dt, t) { head.position.y = y + 1.15 - (on ? Math.abs(Math.sin(t * 4)) * .32 : .04 * Math.sin(t * .8)); } };
}
export function deploy() { // a release pad: a finished package rises through a ring
  const k = new Kit(); const y = k.plinth(2, 2); k.disc(.85, .18, "body", 0, y + .09, 0, .05); k.disc(.6, .05, "dark", 0, y + .2, 0, .015); k.ring(.7, .02, "trim", 0, y + .2, 0); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + .5; k.box(.1, 1.25, .1, "metal", Math.cos(a) * .78, y + .75, Math.sin(a) * .78, .03); } k.ring(.78, .05, "body", 0, y + 1.38, 0); k.ring(.78, .014, "brass", 0, y + 1.44, 0); k.bake(); const g = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), k.m.body), b = new THREE.Mesh(new THREE.BoxGeometry(.51, .08, .51), k.m.brass); g.add(k.live(a), k.live(b)); k.group.add(k.live(g)); let on = 0, h = 0;
  return { kit: k, h: y + 1.6, busy(v) { on = v; }, tick(dt, t) { h += ((on ? .75 : .1) - h) * (1 - Math.exp(-dt * 3)); g.position.y = y + .5 + h + Math.sin(t * 1.3) * .02; g.rotation.y += dt * (on ? 1.4 : .25); } };
}
