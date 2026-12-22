/* The HARTPLUG office. Everything is modelled here in code: no downloaded models, no pictures. Units are metres. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "./vendor/RoundedBoxGeometry.js";
import { MARK, PICTURE, drawMark, drawCircuit, drawName, drawTag } from "./brand.js";

export const SCREEN = { y: 1.2, z: -.13, h: .56 }; // the monitor's display; its width follows the visitor's window

const canvasTexture = (w, h, draw, { repeat, color = true } = {}) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = 8;
  return t;
};
const seeded = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;

const wood = (base, dark, seed, repeat) => canvasTexture(1024, 256, (g, w, h) => {
  const r = seeded(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const y = r() * h, a = r() * 6.3, k = 2 + r() * 5;
    g.strokeStyle = dark; g.globalAlpha = .05 + r() * .16; g.lineWidth = .5 + r() * 1.6;
    g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / w * 6.283 + a) * k); g.stroke();
  }
}, { repeat });

export function buildOffice({ screenW, lite, art }) {
  const scene = new THREE.Scene(), rnd = seeded(7);
  scene.background = new THREE.Color("#08080c");
  scene.fog = new THREE.Fog("#08080c", 9, 19);

  const std = (color, roughness = .7, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: .55, ...more });
  const mat = {
    walnut: std("#ffffff", .42, 0, { map: wood("#5a3722", "#1d0f07", 3) }),
    slat: std("#ffffff", .6, 0, { map: wood("#4a2e1d", "#170c06", 9) }),
    black: std("#17181b", .42, .55), soft: std("#1d1e22", .85), brass: std("#c0935a", .3, 1, { envMapIntensity: 1.1 }),
    ivory: std("#e9e0cf", .75), leather: std("#8a4a26", .55), wall: std("#26272d", .92), key: std("#ffffff", .7), pad: std("#2a1a12", .7),
    glow: new THREE.MeshBasicMaterial({ color: "#ff9a4d", toneMapped: false }),
  };
  const add = (geo, material, x, y, z, parent = scene, cast = true) => {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z);
    m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  };
  const box = (w, h, d, material, x, y, z, parent, r = 0) => add(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
  const rod = (r, a, b, material, parent = scene) => { // a thin bar between two points
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = add(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 14), material, 0, 0, 0, parent);
    m.position.copy(A).lerp(B, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return m;
  };
  const group = (x, y, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };
  // Built from numbers, not a canvas: Safari's private mode adds noise to canvas pictures, which showed as speckles.
  const soft = new Uint8Array(128 * 128 * 4).fill(255);
  for (let i = 0; i < 128 * 128; i++) { const r = Math.min(1, Math.max(0, (Math.hypot(i % 128 - 63.5, Math.floor(i / 128) - 63.5) - 6) / 57)); soft[i * 4 + 3] = 255 * (r < .5 ? 1 - r * 1.2 : .8 * (1 - r)); }
  const blob = new THREE.DataTexture(soft, 128, 128); blob.colorSpace = THREE.SRGBColorSpace; blob.magFilter = blob.minFilter = THREE.LinearFilter; blob.needsUpdate = true;
  const ground = (w, d, x, y, z, opacity) => { // soft contact shadow
    const m = add(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blob, color: 0, transparent: true, opacity, depthWrite: false }), x, y, z, scene, false); m.rotation.x = -Math.PI / 2; m.renderOrder = -1;
  };
  const halo = (w, h, x, y, z, color, opacity, ry = 0) => {
    const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: blob, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), x, y, z, scene, false);
    m.receiveShadow = false; m.rotation.y = ry; return m;
  };

  /* Room: an open corner, like an architect's model */
  const floorMap = canvasTexture(1024, 1024, (g, w, h) => {
    const r = seeded(21), rows = 14;
    for (let i = 0; i < rows; i++) { let x = -r() * 400; while (x < w) { const l = 300 + r() * 320, v = 30 + r() * 13; g.fillStyle = `rgb(${v + 9},${v + 2},${v - 4})`; g.fillRect(x, i * h / rows, l - 2, h / rows - 2); x += l; } }
    g.globalAlpha = .08; g.strokeStyle = "#000"; for (let i = 0; i < 900; i++) { const y = r() * h, x = r() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60 + r() * 200, y + r() * 3); g.stroke(); }
  }, { repeat: [1.5, 1.5] });
  box(6.6, .12, 5.4, std("#ffffff", .62, 0, { map: floorMap, envMapIntensity: .8 }), 0, -.06, 1.5);
  box(6.64, .02, 5.44, mat.brass, 0, -.125, 1.5);
  box(6.6, 2.9, .1, mat.wall, 0, 1.45, -1.25);
  box(.1, 2.9, 5.4, mat.wall, -3.35, 1.45, 1.5);
  box(6.6, .035, .13, mat.brass, 0, 2.915, -1.25); box(.13, .035, 5.4, mat.brass, -3.35, 2.915, 1.5);
  box(6.5, .09, .02, mat.black, 0, .045, -1.19); box(.02, .09, 5.3, mat.black, -3.29, .045, 1.5);

  /* Timber wall behind the desk with light spilling from its edges */
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(.042, 2.5, .05), mat.slat, 47), m4 = new THREE.Matrix4();
  for (let i = 0; i < 47; i++) slats.setMatrixAt(i, m4.makeTranslation((i - 23) * .07, 1.37, -1.165));
  slats.castShadow = slats.receiveShadow = true; scene.add(slats);
  box(3.32, .025, .03, mat.glow, 0, 2.66, -1.17).castShadow = false;
  halo(4.4, 1.7, 0, 2.5, -1.13, "#ff7a2b", .34);
  [-1.72, 1.72].forEach((x) => { box(.016, 2.5, .02, mat.brass, x, 1.37, -1.18); });
  [[-2.2, 1.5], [2.3, 1.5]].forEach(([x]) => { box(.006, 2.6, .012, mat.brass, x, 1.45, -1.194); box(.006, 2.6, .012, mat.brass, x + .3, 1.45, -1.194); });

  /* Sign */
  const signH = .56, px = 1024 / signH, signY = 1.85, markH = .272, markTop = 116; // the plane holds the glow, circuit lines and lettering; the symbol itself is solid and stands in front
  const paintSign = (g, w) => {
    const h = markH * px, x = w / 2, top = markTop + h + 74; g.clearRect(0, 0, w, 1024); g.save();
    const shade = (cy, rx, ry, a) => { g.save(); g.translate(x, cy); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgb(10 4 2 / ${a})`); q.addColorStop(.55, `rgb(10 4 2 / ${a * .7})`); q.addColorStop(1, "rgb(10 4 2 / 0)"); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    shade(markTop + h * .52, 820, 340, .62); shade(top + 95, 960, 190, .55); // a soft shadow on the slats, so the copper stands off the warm wood
    g.shadowColor = "#ff7a2b"; g.shadowBlur = 60; drawMark(g, x, markTop, h, "#ff9a55"); g.shadowBlur = 20; drawMark(g, x, markTop, h, "#ff9a55"); g.shadowBlur = 0; drawCircuit(g, art, x, markTop, h, 2);
    g.shadowColor = "rgb(8 3 1 / .9)"; g.shadowBlur = 16; g.shadowOffsetY = 7; drawName(g, x, top, 1420); g.shadowColor = "#ff7a2b"; g.shadowBlur = 12; g.shadowOffsetY = 0; const cap = drawName(g, x, top, 1420);
    g.shadowColor = "rgb(8 3 1 / .9)"; g.shadowBlur = 10; drawTag(g, x, top + cap + 50, 1290, "#efd9c0"); g.restore();
  }, sign = canvasTexture(2048, 1024, paintSign);
  add(new THREE.PlaneGeometry(2048 / px, signH), new THREE.MeshBasicMaterial({ map: sign, transparent: true, toneMapped: false, depthWrite: false }), 0, signY, -1.132, scene, false).renderOrder = 2;
  const outline = (pts, S) => new S(pts.map(([x, y]) => new THREE.Vector2(x, -y))), solid = new THREE.ExtrudeGeometry(MARK.pieces.map((p) => { const s = outline(p.outline, THREE.Shape); s.holes = p.holes.map((q) => outline(q, THREE.Path)); return s; }), { depth: 58, bevelEnabled: false, curveSegments: 1 });
  const size = markH / MARK.h, topY = signY + signH / 2 - markTop / px; solid.translate(-MARK.w / 2, 0, 0); solid.scale(size, size, size);
  add(solid, [std("#c98a5f", .36, .55, { emissive: "#c06a35", emissiveIntensity: .4 }), std("#7a3f20", .4, .8, { emissive: "#8a3a12", emissiveIntensity: .5 })], 0, topY, -1.128);
  if (art.symbol) { // its face: the same copper picture the footer shows
    const face = new THREE.Texture(art.symbol); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 8; face.needsUpdate = true;
    add(new THREE.PlaneGeometry(PICTURE.w * markH, PICTURE.h * markH), new THREE.MeshBasicMaterial({ map: face, color: new THREE.Color().setScalar(1.18), transparent: true, toneMapped: false, depthWrite: false }), PICTURE.x * markH, topY - (PICTURE.top + PICTURE.h / 2) * markH, -1.128 + 58 * size + .001, scene, false).renderOrder = 3;
  }

  /* Window on the left wall: the city at night */
  const city = canvasTexture(1024, 640, (g, w, h) => {
    const r = seeded(44), sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#070b16"); sky.addColorStop(.6, "#142235"); sky.addColorStop(1, "#4a3426"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(230,235,255,${r() * .6})`; g.fillRect(r() * w, r() * h * .5, 1.6, 1.6); }
    for (let layer = 0; layer < 3; layer++) for (let x = -20; x < w;) {
      const bw = 34 + r() * 70, bh = (.2 + r() * .34) * h * (1 - layer * .2), v = 26 - layer * 8;
      g.fillStyle = `rgb(${v},${v + 5},${v + 13})`; g.fillRect(x, h - bh, bw, bh);
      for (let wy = h - bh + 9; wy < h; wy += 13) for (let wx = x + 6; wx < x + bw - 7; wx += 11) if (r() < .27) { g.fillStyle = r() < .8 ? `rgba(255,${180 + r() * 50},120,${.35 + r() * .6})` : "rgba(130,220,225,.7)"; g.fillRect(wx, wy, 4, 6); }
      x += bw + r() * 14;
    }
  });
  const pane = add(new THREE.PlaneGeometry(2.5, 1.55), new THREE.MeshBasicMaterial({ map: city, color: "#d8d8d8" }), -3.285, 1.62, 1.1, scene, false); pane.rotation.y = Math.PI / 2;
  for (const [h, d, y, z] of [[.05, 2.6, 2.41, 1.1], [.05, 2.6, .83, 1.1], [1.6, .05, 1.62, -.17], [1.6, .05, 1.62, 2.37], [1.6, .025, 1.62, .68], [1.6, .025, 1.62, 1.52]]) box(.06, h, d, mat.black, -3.27, y, z);

  /* Rug */
  const rug = add(new THREE.CircleGeometry(1.75, 72), std("#ffffff", 1, 0, { envMapIntensity: .1, map: canvasTexture(lite ? 1024 : 2048, lite ? 1024 : 2048, (g, size) => {
    g.scale(size / 1024, size / 1024); // the pattern is laid out on 1024 units
    const r = seeded(5); g.fillStyle = "#2b2622"; g.fillRect(0, 0, 1024, 1024);
    [[492, 5, "#b3592b"], [470, 2, "#cdb58c"], [330, 2, "#8c6f4e"], [180, 3, "#b3592b"]].forEach(([q, w, c]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(512, 512, q, 0, 7); g.stroke(); });
    /* the symbol, woven in front of the desk: the ring stops around it, then dark threads cross it */
    const mx = 470, my = 640, mh = 172; g.fillStyle = "#2b2622"; g.beginPath(); g.ellipse(mx, my + mh / 2, 158, 100, 0, 0, 7); g.fill();
    drawMark(g, mx, my, mh, "#7b5335"); g.save(); g.globalAlpha = .3; g.fillStyle = "#2b2622"; for (let y = my; y < my + mh; y += 3) g.fillRect(mx - 150, y, 300, 1); g.restore();
    g.globalAlpha = .1; for (let i = 0; i < 9000; i++) { g.fillStyle = r() < .5 ? "#000" : "#a89478"; g.fillRect(r() * 1024, r() * 1024, 3, 2); }
  }) }), .1, .006, .75, scene, false); rug.rotation.x = -Math.PI / 2;

  /* Desk */
  ground(3, 1.7, 0, .012, 0, .75);
  box(2.3, .045, .92, mat.walnut, 0, .735, 0, scene, .012);
  box(2.26, .012, .88, mat.brass, 0, .707, 0);
  for (const x of [-1.05, 1.05]) { box(.045, .7, .045, mat.black, x, .35, .38); box(.045, .7, .045, mat.black, x, .35, -.38); box(.045, .035, .8, mat.black, x, .05, 0); }
  box(2.1, .3, .02, mat.black, 0, .54, -.38);
  const drawers = group(-.76, 0, .02);
  box(.5, .5, .72, mat.walnut, 0, .44, 0, drawers, .01);
  [.57, .42, .27].forEach((y) => { box(.46, .135, .015, mat.walnut, 0, y, .365, drawers, .005); box(.14, .01, .018, mat.brass, 0, y + .03, .38, drawers); });

  /* Monitor */
  const { y: sy, z: sz, h: sh } = SCREEN, monitor = group(0, 0, 0);
  box(screenW + .036, sh + .036, .028, mat.black, 0, sy, sz - .0155, monitor, .012);
  box(screenW * .55, sh * .55, .05, mat.black, 0, sy, sz - .045, monitor, .02);
  box(.09, .36, .025, mat.black, 0, .94, sz - .075, monitor, .01);
  box(.34, .014, .22, mat.black, 0, .765, sz - .04, monitor, .006);
  box(.1, .004, .004, mat.brass, 0, sy - sh / 2 - .01, sz - .0015, monitor);
  const screen = add(new THREE.PlaneGeometry(screenW, sh), new THREE.MeshBasicMaterial({ color: 0, opacity: 0, transparent: true, blending: THREE.NoBlending, fog: false }), 0, sy, sz, monitor, false);
  screen.receiveShadow = false; screen.renderOrder = 1;
  const rim = halo(screenW * 1.75, sh * 2.1, 0, sy, sz - .09, "#8fb7b4", .2);

  /* On the desk */
  const top = .7585;
  box(1.02, .004, .4, mat.pad, .02, top + .002, .2, scene, .0015);
  box(.45, .016, .145, mat.black, -.06, top + .013, .2, scene, .006);
  const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(.0245, .009, .0225, 1, .003), mat.key, 75), tint = new THREE.Color();
  for (let i = 0; i < 75; i++) { const c = i % 15, r = Math.floor(i / 15); keys.setMatrixAt(i, m4.makeTranslation(-.06 + (c - 7) * .0288, top + .0245, .2 + (r - 2) * .0265)); keys.setColorAt(i, tint.set(i === 0 ? "#e06a28" : (c > 12 || r > 3 && (c < 3 || c > 9)) ? "#3a322b" : "#6f665a")); }
  keys.receiveShadow = true; scene.add(keys);
  const mouse = add(new THREE.SphereGeometry(.036, 24, 16), mat.black, .32, top + .01, .21); mouse.scale.set(.85, .55, 1.45);
  const book = (w, h, d, color, x, y, z, ry, parent = scene) => { const b = box(w, h, d, std(color, .8), x, y, z, parent, .003); b.rotation.y = ry; const p = box(w - .008, h - .008, d - .004, mat.ivory, x + .004, y, z + .003, parent); p.rotation.y = ry; };
  book(.23, .032, .165, "#a6512a", .77, top + .016, .02, .22); book(.215, .026, .155, "#23423a", .775, top + .045, .02, .08); book(.2, .022, .145, "#d8c9ab", .77, top + .069, .02, .3);
  const notes = box(.16, .01, .22, mat.soft, .62, top + .006, .27, scene, .003); notes.rotation.y = -.25;
  const pen = rod(.0035, [.56, top + .016, .2], [.62, top + .016, .33], mat.brass); pen.castShadow = false;
  const profile = [[0, 0], [.034, 0], [.04, .006], [.042, .09], [.038, .09], [.036, .012], [0, .012]].map((p) => new THREE.Vector2(...p));
  add(new THREE.LatheGeometry(profile, 36), std("#e4d8c3", .4), .5, top, -.02);
  add(new THREE.CircleGeometry(.036, 28), std("#1b0d06", .2), .5, top + .076, -.02, scene, false).rotation.x = -Math.PI / 2;
  add(new THREE.TorusGeometry(.025, .006, 10, 24, Math.PI), std("#e4d8c3", .4), .541, top + .047, -.02).rotation.z = -Math.PI / 2;
  ground(.4, .32, .5, top + .001, -.01, .5); ground(.5, .4, .77, top + .001, .02, .55); ground(.7, .5, 0, top + .001, -.16, .55);

  /* Lamp */
  const lamp = group(-.83, top, -.12);
  add(new THREE.CylinderGeometry(.085, .09, .018, 40), mat.brass, 0, .009, 0, lamp);
  rod(.007, [0, .01, 0], [-.05, .36, -.03], mat.brass, lamp); rod(.007, [-.05, .36, -.03], [.17, .53, .06], mat.brass, lamp);
  add(new THREE.SphereGeometry(.014, 16, 12), mat.brass, -.05, .36, -.03, lamp);
  const shade = add(new THREE.CylinderGeometry(.028, .092, .1, 40, 1, true), std("#c2622d", .42, .3, { side: THREE.DoubleSide }), .2, .5, .075, lamp); shade.rotation.z = -.25; shade.castShadow = false;
  add(new THREE.SphereGeometry(.03, 20, 14), new THREE.MeshBasicMaterial({ color: "#ffdcae", toneMapped: false }), .19, .474, .075, lamp, false);
  const bulbHalo = halo(.8, .8, -.63, top + .46, 0, "#ff9a4d", .42);

  /* Chair, turned aside so the desk is open */
  const chair = group(1.18, 0, 1.02, -2.35); ground(1.2, 1.2, 1.18, .013, 1.02, .7);
  box(.5, .09, .48, mat.leather, 0, .48, 0, chair, .04);
  const back = box(.46, .6, .075, mat.leather, 0, .87, -.25, chair, .036); back.rotation.x = -.14;
  [-.12, 0, .12].forEach((y) => { const s = box(.4, .006, .01, mat.black, 0, .87 + y, -.214 - y * .14, chair); s.rotation.x = -.14; });
  rod(.018, [0, .5, -.2], [0, .68, -.27], mat.black, chair); rod(.028, [0, .1, 0], [0, .44, 0], mat.black, chair);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; rod(.015, [0, .11, 0], [Math.cos(a) * .3, .065, Math.sin(a) * .3], mat.brass, chair); add(new THREE.SphereGeometry(.03, 14, 10), mat.black, Math.cos(a) * .3, .032, Math.sin(a) * .3, chair); }
  for (const x of [-.285, .285]) { rod(.012, [x, .47, -.04], [x, .68, -.04], mat.black, chair); box(.05, .025, .27, mat.black, x, .69, .01, chair, .01); }

  /* Server rack: the working infrastructure */
  const rack = group(2.42, 0, -.75); ground(1.2, 1.1, 2.42, .012, -.7, .75);
  box(.66, 1.98, .7, std("#101114", .5, .6), 0, 1, 0, rack, .012);
  const units = new THREE.InstancedMesh(new THREE.BoxGeometry(.56, .1, .02), std("#24262b", .45, .7), 15), leds = new THREE.InstancedMesh(new THREE.PlaneGeometry(.012, .012), new THREE.MeshBasicMaterial({ toneMapped: false }), 15 * 9), base = [];
  for (let u = 0; u < 15; u++) {
    units.setMatrixAt(u, m4.makeTranslation(0, .19 + u * .116, .352));
    for (let l = 0; l < 9; l++) { const i = u * 9 + l; leds.setMatrixAt(i, m4.makeTranslation(-.245 + l * .026 + (l > 5 ? .28 : 0), .19 + u * .116 + (l % 2 ? .016 : -.016), .3635)); base[i] = new THREE.Color(rnd() < .1 ? "#ff8a3d" : rnd() < .4 ? "#35d6d0" : "#2fd98a"); leds.setColorAt(i, base[i]); }
  }
  rack.add(units, leds);
  for (const x of [-.31, .31]) box(.012, 1.86, .02, mat.brass, x, 1, .356, rack);
  halo(1.3, 2.3, 2.42, 1, -.36, "#1fbf9a", .14);

  /* Shelf with books on the left of the timber wall */
  for (const y of [1.28, 1.72]) { box(.92, .03, .24, mat.walnut, -2.42, y, -1.08, scene, .006); box(.92, .008, .012, mat.brass, -2.42, y - .02, -.965); }
  const spines = ["#a6512a", "#d8c9ab", "#23423a", "#2c2d33", "#7a5a37", "#e4d8c3", "#3a2219"];
  [[1.295, 9], [1.735, 6]].forEach(([y, n], s) => { let x = -2.83; for (let i = 0; i < n; i++) { const w = .026 + rnd() * .026, h = .2 + rnd() * .085; box(w, h, .16, std(spines[(i + s * 3) % 7], .8), x + w / 2, y + h / 2, -1.09); x += w + .003; } });
  add(new THREE.IcosahedronGeometry(.075, 0), mat.brass, -2.16, 1.81, -1.07); add(new THREE.TorusGeometry(.075, .012, 14, 48), mat.glow, -2.2, 1.385, -1.07, scene, false);
  const strip = box(.88, .008, .01, mat.glow, -2.42, 1.262, -1.0); strip.castShadow = false; halo(1.4, .8, -2.42, 1.1, -1.18, "#ff8a3d", .26);

  /* Plant */
  const plant = group(-2.55, 0, -.55); ground(1.1, 1.1, -2.55, .012, -.55, .7);
  add(new THREE.CylinderGeometry(.2, .15, .38, 40), std("#b9ab93", .85), 0, .19, 0, plant); add(new THREE.CylinderGeometry(.18, .18, .02, 32), std("#15100c", 1), 0, .375, 0, plant);
  const leaf = new THREE.PlaneGeometry(.17, .62, 6, 12), lp = leaf.attributes.position;
  for (let i = 0; i < lp.count; i++) { const t = (lp.getY(i) + .31) / .62, x = lp.getX(i) * Math.pow(Math.sin(Math.PI * Math.min(1, t * .93 + .07)), .75); lp.setXYZ(i, x, t * .62 - t * t * .16, t * t * .3 + Math.abs(x) * .35); }
  leaf.computeVertexNormals();
  for (let i = 0; i < 17; i++) { const l = add(leaf, std(i % 3 ? "#2f6a45" : "#4b8a58", .55, 0, { side: THREE.DoubleSide }), 0, .36 + i * .021, 0, plant); l.rotation.set(.12 + (i % 4) * .13, i * 2.4, 0, "YXZ"); l.scale.setScalar(.75 + rnd() * .45); }

  /* Steam */
  const steam = [0, 1, 2].map((i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob, color: "#cfc6b8", transparent: true, opacity: 0, depthWrite: false })); s.userData.o = i / 3; scene.add(s); return s; });

  /* Light */
  scene.add(new THREE.HemisphereLight("#a9b2cc", "#3a281b", 1.5));
  const key = new THREE.DirectionalLight("#dfe0ea", 2.3); key.position.set(4, 6.5, 5.2); key.target.position.set(0, .4, 0);
  Object.assign(key.shadow.camera, { left: -4.4, right: 4.4, top: 4, bottom: -4, near: 1, far: 16 });
  const lampLight = new THREE.SpotLight("#ffab66", 8.5, 4.5, 1.12, .75, 1.7); lampLight.position.set(-.63, top + .5, -.03); lampLight.target.position.set(-.38, .7, .14);
  for (const l of [key, lampLight]) { l.castShadow = true; l.shadow.mapSize.setScalar(lite ? 1024 : 2048); l.shadow.bias = -.0004; l.shadow.normalBias = .02; l.shadow.radius = 5; scene.add(l, l.target); }
  lampLight.shadow.camera.near = .06;
  const point = (c, i, d, x, y, z) => { const p = new THREE.PointLight(c, i, d, 1.8); p.position.set(x, y, z); scene.add(p); return p; };
  point("#ff8a45", 5, 4.5, 0, 2.55, -.75); point("#ff9a55", 1.6, 2.6, -.6, 1.3, .25); point("#2fd9ae", 1.1, 2.2, 2.35, 1.3, .05); point("#ff9550", .9, 1.8, -2.4, 1.1, -.85); point("#8aa0d0", 1.4, 4, -2.5, 2.1, 1.1); point("#b9d8d4", .5, 1.6, 0, sy, .35);

  let blink = 0;
  const animate = (t) => {
    if (t - blink > .14) { blink = t; for (let n = 0; n < 12; n++) { const i = Math.floor(Math.random() * base.length); leds.setColorAt(i, tint.copy(base[i]).multiplyScalar(Math.random() < .4 ? .15 : 1)); } leds.instanceColor.needsUpdate = true; }
    for (const s of steam) { const k = (t * .16 + s.userData.o) % 1; s.position.set(.5 + Math.sin(k * 5 + s.userData.o * 9) * .014, top + .1 + k * .2, -.02); s.scale.setScalar(.035 + k * .08); s.material.opacity = Math.sin(k * Math.PI) * .13; }
    bulbHalo.material.opacity = .42;
  };
  const face = (camera) => { bulbHalo.quaternion.copy(camera.quaternion); };
  const repaint = () => { paintSign(sign.image.getContext("2d"), 2048); sign.needsUpdate = true; }; // for a font that arrives late
  return { repaint, scene, screen, monitor, rim, animate, face };
}

/* Soft studio reflections for metal and lacquer */
export function buildReflections(renderer) {
  const s = new THREE.Scene(), panel = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color("#0d0e13");
  panel("#ffb27a", 5, 5, 1.2, 0, 4, -4); panel("#c5d2f0", 4, 3, 4, 5, 4, 3); panel("#7d98d0", 2.5, 2, 4, -5, 1, 2); panel("#ffe6cc", 3, 4, .7, 0, 5, 3);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .035).texture; g.dispose(); return t;
}
