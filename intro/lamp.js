/* The desk lamp: a balanced-arm lamp in aged brass with a spun, enamelled shade. Twin arms, springs, thumbscrews, a cloth cable and a real bulb.
   It stands exactly where the room's light was worked out for it: same foot, elbow and shade. */
export function makeLamp(T, { lite = false } = {}) {
  const V = (x, y, z) => new T.Vector3(x, y, z), group = new T.Group(); group.position.set(-.83, .7575, -.12); const n = (k) => Math.max(8, Math.round(k * (lite ? .6 : 1)));
  /* Pieces of one material are joined into one */
  const heap = {}, put = (kind, geo, m) => { const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m); (heap[kind] ||= []).push(g); return g; }, UP = V(0, 1, 0), q = new T.Quaternion();
  const place = (p, dir = UP) => new T.Matrix4().compose(p, q.setFromUnitVectors(UP, dir.clone().normalize()), V(1, 1, 1));
  const rod = (kind, a, b, r, seg = 18) => { const d = b.clone().sub(a), l = d.length(); put(kind, new T.CylinderGeometry(r, r, l, n(seg), 1), place(a.clone().add(b).multiplyScalar(.5), d)); };
  const disc = (kind, p, dir, r, h, seg = 32) => { const e = Math.min(r, h) * .25, s = [[0, -h / 2], [r - e, -h / 2], [r, -h / 2 + e], [r, h / 2 - e], [r - e, h / 2], [0, h / 2]]; put(kind, turned(s, seg), place(p, dir)); };
  /* Turned on a lathe, with crisp edges where the line really bends */
  const turned = (pts, seg = 56, soft = .5) => {
    const P = pts.map(([x, y]) => new T.Vector2(Math.max(x, .00001), y)), pos = [], nor = [], uv = [], N = n(seg), side = P.slice(1).map((b, i) => { const d = b.clone().sub(P[i]).normalize(); return new T.Vector2(d.y, -d.x); });
    const at = (i, k) => { const a = side[i], o = side[k ? i + 1 : i - 1]; return o && a.dot(o) > soft ? a.clone().add(o).normalize() : a; };
    for (let i = 0; i < side.length; i++) { const na = at(i, 0), nb = at(i, 1), a = P[i], b = P[i + 1]; for (let j = 0; j < N; j++) for (const [p, m, e, v] of [[a, na, 0, i], [b, nb, 1, i + 1], [b, nb, 0, i + 1], [a, na, 0, i], [a, na, 1, i], [b, nb, 1, i + 1]]) { const w = -(j + e) / N * Math.PI * 2, c = Math.cos(w), s = Math.sin(w); pos.push(p.x * c, p.y, p.x * s); nor.push(m.x * c, m.y, m.x * s); uv.push((j + e) / N, v / side.length); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); return g;
  };
  const smooth = (pts, k) => new T.SplineCurve(pts.map((p) => new T.Vector2(...p))).getPoints(k).map((p) => [p.x, p.y]), cord = (kind, pts, r, seg, sides = 8) => put(kind, new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, "centripetal"), n(seg), r, sides));

  const FOOT = V(0, .06, 0), ELBOW = V(-.05, .36, -.03), HEAD = V(.165, .53, .06), across = V(0, 0, 0).crossVectors(HEAD.clone().sub(ELBOW), FOOT.clone().sub(ELBOW)).normalize(); if (across.z < 0) across.negate(); // the pins of every joint point this way
  const off = (p, a, k = 0, u = null) => { const o = p.clone().addScaledVector(across, a); return u ? o.addScaledVector(u, k) : o; };

  /* Foot: a heavy turned disc on a dark felt ring, with a swivel on top and a push switch */
  put("dark", turned([[.0, 0], [.084, 0], [.084, .003]], 64)); put("brass", turned([[.082, .0018], [.0865, .0018], [.0882, .0034], [.0882, .0098], [.0868, .0118], [.0835, .0128], ...smooth([[.0815, .0128], [.066, .0158], [.044, .0186], [.028, .0226], [.0205, .029]], 14), [.0205, .0325], [.0185, .0335], [.0165, .0335], [.0165, .0375]], 72));
  put("dark", turned([[.0152, .0372], [.0152, .0395]], 32)); put("brass", turned([[.0152, .0392], [.0166, .0398], [.0166, .0455], [.0155, .047], [0, .047]], 36));
  disc("dark", V(.052, .0178, .03), V(.13, 1, .08), .0088, .003); disc("brass", V(.0522, .0202, .0301), V(.13, 1, .08), .0062, .005);
  /* Joints: two plates, a pin through both, a dark washer, a ridged thumbscrew in front and a nut behind */
  const joint = (p, r, wide, knob = 1) => {
    for (const s of [-1, 1]) { disc("brass", off(p, s * wide), across, r, .0026); disc("dark", off(p, s * (wide + .0019)), across, r * .62, .0012); } rod("steel", off(p, -wide - .005), off(p, wide + .004), .0026);
    disc("steel", off(p, -wide - .0045), across, r * .42, .0036, 6); const k = off(p, wide + .0068), a = V(0, 0, 0).crossVectors(across, UP).normalize(), b = V(0, 0, 0).crossVectors(across, a); if (!knob) { disc("steel", k.addScaledVector(across, -.002), across, r * .42, .003, 24); return; }
    disc("brass", k, across, r * .62, .0085, 40); for (let i = 0; i < 20; i++) { const w = i / 20 * Math.PI * 2, c = k.clone().addScaledVector(a, Math.cos(w) * r * .62).addScaledVector(b, Math.sin(w) * r * .62); rod("brass", off(c, -.0032), off(c, .0032), .00075, 8); } disc("brass", off(k, .0048), across, r * .3, .0016, 24);
  };
  const fork = (p, down, r) => { for (const s of [-1, 1]) { const g = new T.BoxGeometry(r * 1.5, p.distanceTo(down), .0026), u = p.clone().sub(down).normalize(), w = V(0, 0, 0).crossVectors(u, across).normalize(); put("brass", g, new T.Matrix4().makeBasis(w, u, across).setPosition(off(p.clone().add(down).multiplyScalar(.5), s * .0098))); } };
  fork(FOOT, V(0, .044, 0), .011); joint(FOOT, .0125, .0098, 0); joint(ELBOW, .0155, .0098); joint(HEAD, .012, .0082);
  /* Arms: two slim tubes side by side, a clamp across the middle, and the springs that carry the weight */
  const arm = (a, b, gap, r) => { const u = b.clone().sub(a).normalize(), w = V(0, 0, 0).crossVectors(across, u).normalize(), p = (t, k, c = 0) => a.clone().lerp(b, t).addScaledVector(w, k).addScaledVector(across, c); rod("brass", p(0, gap), p(1, gap), r, 20); rod("brass", p(0, -gap), p(1, -gap), r, 20);
    for (const t of [.52]) { const m = new T.Matrix4().makeBasis(w, u, across).setPosition(p(t, 0)); put("dark", new T.BoxGeometry(gap * 2 + r * 3.4, .011, r * 3), m); disc("steel", p(t, 0, r * 1.6), across, .0022, .0016, 6); }
    return p; };
  const low = arm(FOOT, ELBOW, .0062, .0033), high = arm(ELBOW, HEAD, .0056, .003);
  const spring = (a, b, r, turns) => { const u = b.clone().sub(a), l = u.length(); u.normalize(); const e = V(0, 0, 0).crossVectors(u, across).normalize(), f = V(0, 0, 0).crossVectors(u, e), pts = []; for (let i = 0; i <= turns * 10; i++) { const t = i / (turns * 10), w = t * turns * Math.PI * 2, k = r * Math.min(1, t * 24, (1 - t) * 24); pts.push(a.clone().addScaledVector(u, l * t).addScaledVector(e, Math.cos(w) * k).addScaledVector(f, Math.sin(w) * k)); } put("steel", new T.TubeGeometry(new T.CatmullRomCurve3(pts), turns * (lite ? 8 : 12), .00085, 5)); };
  for (const s of [-1, 1]) { const c = s * .0088; spring(low(.09, 0, c), low(.43, 0, c), .0042, 24); rod("steel", low(.43, 0, c), low(.52, 0, c), .0009, 6); rod("steel", low(.02, 0, c), low(.09, 0, c), .0009, 6); } spring(high(.1, 0, .0078), high(.4, 0, .0078), .0036, 20); rod("steel", high(.4, 0, .0078), high(.52, 0, .0078), .0009, 6); rod("steel", high(.02, 0, .0078), high(.1, 0, .0078), .0009, 6);
  /* Shade: neck with cooling slots, bell of spun metal, rolled rim, cream enamel inside */
  const S = new T.Matrix4().compose(V(.2, .5, .075), new T.Quaternion().setFromEuler(new T.Euler(0, 0, -.25)), V(1, 1, 1)), bell = smooth([[.0235, .063], [.0265, .0585], [.036, .051], [.05, .0375], [.065, .016], [.077, -.01], [.0865, -.037], [.0925, -.0595]], lite ? 18 : 30), local = (x, y, z) => V(x, y, z).applyMatrix4(S);
  put("paint", turned([...bell].reverse(), 96), S.clone()); put("inside", turned(bell.map(([x, y]) => [x - .0016, y - .0006]), 80), S.clone()); const rim = new T.TorusGeometry(.0926, .0019, 10, n(110)); rim.rotateX(Math.PI / 2); rim.translate(0, -.0598, 0); put("brass", rim, S.clone());
  put("paint", turned([[.0215, .064], [.0215, .0985], [.0205, .1035], [.0175, .1075], [.0125, .11], [.0045, .1108], [0, .1108]], 48), S.clone()); for (const y of [.0645, .0985]) { const g = new T.TorusGeometry(.0217, .0013, 8, n(60)); g.rotateX(Math.PI / 2); g.translate(0, y, 0); put("brass", g, S.clone()); }
  for (let i = 0; i < 14; i++) { const w = i / 14 * Math.PI * 2, g = new T.CapsuleGeometry(.0013, .013, 4, 8); g.scale(1, 1, .35); g.translate(0, .0815, .0215); g.rotateY(w); put("dark", g, S.clone()); }
  { const g = turned([[.0045, .1105], [.0045, .1165], [.003, .119], [0, .119]], 24); put("brass", g, S.clone()); }
  { const a = HEAD.clone(), b = local(-.021, .082, 0); fork2(a, b); } function fork2(a, b) { for (const s of [-1, 1]) rod("brass", off(a, s * .0056), off(b, s * .0056), .0028, 14); disc("brass", b.clone().add(local(-.0015, .082, 0)).multiplyScalar(.5), V(1, 0, 0).applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(0, 0, -.25))), .0095, .005, 28); }
  put("brass", turned([[.0125, .052], [.0135, .05], [.0135, .03], [.0125, .028]].reverse(), 32), S.clone()); put("dark", turned([[.0, .0535], [.021, .0535]], 32), S.clone());
  /* Cloth cable, clipped along the arms with a slack loop at each joint */
  const back = -.0072; cord("cloth", [V(-.004, .04, -.0175), V(-.014, .058, -.022), low(.16, -.0105, back), low(.5, -.0105, back), low(.86, -.012, back), off(ELBOW, -.013).add(V(-.026, .004, 0)), off(ELBOW, -.012).add(V(-.012, .03, 0)), high(.2, .0115, back), high(.52, .0112, back), high(.84, .013, back), off(HEAD, -.008).add(V(.004, .026, 0)), local(-.006, .128, -.002), local(0, .118, 0)], .0021, 150);
  for (const p of [low(.3, -.0062, back / 2), low(.74, -.0062, back / 2), high(.34, .0062, back / 2), high(.7, .0062, back / 2)]) put("dark", new T.SphereGeometry(.0036, 12, 8), new T.Matrix4().setPosition(p));

  /* What it is made of. A little unevenness in the polish keeps the metal from looking like plastic. */
  const paper = (w, h, draw, colour) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (colour) t.colorSpace = T.SRGBColorSpace; return t; };
  const wear = paper(256, 256, (g) => { g.fillStyle = "#909090"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 420; i++) { const v = 90 + Math.random() * 130 | 0; g.fillStyle = `rgb(${v} ${v} ${v} / .16)`; const r = 3 + Math.random() * 22; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, r, r * .5, Math.random() * 3, 0, 7); g.fill(); } for (let i = 0; i < 160; i++) { const v = Math.random() < .5 ? 60 : 200; g.strokeStyle = `rgb(${v} ${v} ${v} / .22)`; g.lineWidth = .6; const y = Math.random() * 256; g.beginPath(); g.moveTo(Math.random() * 256, y); g.lineTo(Math.random() * 256, y + Math.random() * 3); g.stroke(); } });
  const lit = paper(4, 128, (g) => { const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, "#8a4a1c"); r.addColorStop(.35, "#d98f4a"); r.addColorStop(.75, "#ffd59a"); r.addColorStop(1, "#ffe9c4"); g.fillStyle = r; g.fillRect(0, 0, 4, 128); }, true); // brightest by the bulb
  const weave = paper(32, 32, (g) => { g.fillStyle = "#38241a"; g.fillRect(0, 0, 32, 32); g.strokeStyle = "#7a4a2c"; g.lineWidth = 5; for (let i = -32; i < 64; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 32); g.stroke(); } g.strokeStyle = "#1e120c"; for (let i = -32; i < 64; i += 16) { g.beginPath(); g.moveTo(i + 32, 0); g.lineTo(i, 32); g.stroke(); } }, true); weave.repeat.set(90, 2);
  const MADE = {
    brass: new T.MeshStandardMaterial({ color: "#b98548", metalness: 1, roughness: .62, roughnessMap: wear, envMapIntensity: 1.25 }), steel: new T.MeshStandardMaterial({ color: "#a9a39a", metalness: 1, roughness: .34, envMapIntensity: 1.1 }), dark: new T.MeshStandardMaterial({ color: "#17110d", metalness: .2, roughness: .75 }), cloth: new T.MeshStandardMaterial({ map: weave, roughness: .95 }),
    paint: new T.MeshPhysicalMaterial({ color: "#c8602c", roughness: .78, roughnessMap: wear, clearcoat: .75, clearcoatRoughness: .22, envMapIntensity: 1.15 }), inside: new T.MeshStandardMaterial({ color: "#efe0c4", roughness: .55, emissive: "#ffffff", emissiveMap: lit, emissiveIntensity: .5 }),
  };
  for (const kind in heap) { const list = heap[kind], g = new T.BufferGeometry(); for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2]]) { const all = new Float32Array(list.reduce((s, o) => s + o.attributes.position.count, 0) * size); let k = 0; for (const o of list) { all.set(o.attributes[name].array, k); k += o.attributes[name].array.length; } g.setAttribute(name, new T.BufferAttribute(all, size)); } const m = new T.Mesh(g, MADE[kind]); m.name = "lamp-" + kind; group.add(m); }
  const bulb = turned([...smooth([[0, -.0255], [.0125, -.0225], [.0215, -.0115], [.0225, .0005], [.0175, .013], [.0118, .0225], [.0108, .031]], 22)], 32);
  return { group, bulb, tilt: -.25, light(v) { MADE.inside.emissiveIntensity = .5 * v; } };
}
