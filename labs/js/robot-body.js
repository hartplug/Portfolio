/* The HARTPLUG robot's body for the labs. Shapes, colours, face and arms are taken from intro/robot.js (kept unchanged); his office habits are not.
   tick(dt, { joy, talk, lookX, lookY, shut, lean, hop, tilt, left, right }): left and right are points in his own space for his hands, or null. */
import { THREE as T, calm } from "./studio.js";
import { Part } from "./plant-parts.js";
import { RoundedBoxGeometry } from "../../intro/vendor/RoundedBoxGeometry.js";
const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), INK = "#ffb45e", REACH = .135, UP = V(0, 1, 0);
let kit; const shared = () => {
  if (kit) return kit;
  const vinyl = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: .42, metalness: 0, clearcoat: .55, clearcoatRoughness: .28, envMapIntensity: .7, emissive: color, emissiveIntensity: .06, ...o });
  const badge = () => { const c = document.createElement("canvas"); c.width = c.height = 128; const q = c.getContext("2d"); q.fillStyle = q.strokeStyle = "#ee7f35"; q.fillRect(30, 20, 20, 88); q.fillRect(78, 20, 20, 88); q.lineWidth = 15; q.lineCap = "round"; q.beginPath(); q.moveTo(16, 74); q.bezierCurveTo(50, 98, 70, 38, 112, 58); q.stroke(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); };
  const belly = []; { const R = .2, H = .19, n = 2.7; for (let i = 0; i <= 40; i++) { const y = -Math.cos(i / 40 * PI) * H; belly.push(new T.Vector2(Math.max(.0001, R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y / H), n)), 1 / n)), y)); } }
  return (kit = { white: vinyl("#e9d9c4", { emissiveIntensity: .03 }), dark: vinyl("#1b1c20", { roughness: .2 }), copper: new T.MeshStandardMaterial({ color: "#d98a52", roughness: .3, metalness: 1, envMapIntensity: 1.1, emissive: "#d98a52", emissiveIntensity: .1 }), light: new T.MeshBasicMaterial({ color: "#ffb066", toneMapped: false }), badge: badge(), belly });
};
export function makeRobot() {
  const { white, dark, copper, light, badge, belly } = shared(), k = new Part(), group = new T.Group(), rig = new T.Group(); group.add(rig);
  const piece = (make, to) => { const g = k.sub(0, 0, 0, make); k.group.remove(g); to.add(g); g.traverse((o) => { if (o.isMesh) o.castShadow = o.material !== light; }); return g; };
  piece((q) => { q.add(new T.LatheGeometry(belly, 40), white, 0, .255); q.add(new T.CylinderGeometry(.075, .085, .06, 28), copper, 0, .445); q.add(new RoundedBoxGeometry(.2, .2, .08, 3, .03), copper, 0, .27, -.2); q.add(new RoundedBoxGeometry(.1, .025, .02, 2, .008), light, 0, .3, -.245); }, rig);
  const flat = (w, m, y, z, to) => { const p = new T.Mesh(new T.PlaneGeometry(w, w), m); p.position.set(0, y, z); to.add(p); return p; }; flat(.15, badge, .265, .204, rig);
  const feet = [-1, 1].map((s) => { const f = piece((q) => q.add(new T.CapsuleGeometry(.062, .06, 6, 18), dark, 0, 0, .035, PI / 2), group); f.position.set(s * .1, .062, 0); return f; });
  const head = piece((q) => { q.add(new RoundedBoxGeometry(.66, .48, .44, 6, .17), white); q.add(new RoundedBoxGeometry(.54, .36, .06, 5, .028), dark, 0, -.005, .2); for (const s of [-1, 1]) q.add(new T.CylinderGeometry(.085, .085, .06, 32), copper, s * .335, 0, 0, 0, 0, PI / 2); q.add(new T.CylinderGeometry(.011, .011, .14, 12), copper, 0, .3, 0); q.add(new T.SphereGeometry(.042, 24, 18), light, 0, .385, 0); }, rig); head.position.y = .69;
  const paper = document.createElement("canvas"); paper.width = paper.height = 384; const g = paper.getContext("2d"), skin = new T.CanvasTexture(paper); skin.colorSpace = T.SRGBColorSpace; g.scale(.75, .75); flat(.45, new T.MeshBasicMaterial({ map: skin, transparent: true, depthWrite: false, toneMapped: false }), 0, .2335, head);
  let drawn = ""; const face = (shut, joy, talk, lx, ly) => {
    const key = [shut, joy, talk, lx, ly].map((v) => v.toFixed(1)).join(); if (key === drawn) return; drawn = key; g.clearRect(0, 0, 512, 512); g.lineCap = "round"; g.shadowColor = INK;
    for (const s of [-1, 1]) { const x = 256 + s * 158, r = g.createRadialGradient(x, 306, 4, x, 306, 52); g.shadowBlur = 0; r.addColorStop(0, `rgb(255 106 60 / ${.28 + .5 * joy})`); r.addColorStop(1, "rgb(255 106 60 / 0)"); g.fillStyle = r; g.beginPath(); g.ellipse(x, 306, 54, 38, 0, 0, 7); g.fill(); }
    for (const s of [-1, 1]) { const x = 256 + s * 98 + lx * 26, y = 226 + ly * 24; g.shadowBlur = 14; g.fillStyle = g.strokeStyle = INK; if (joy > .5) { g.lineWidth = 19; g.beginPath(); g.arc(x, y + 26, 41, PI * 1.13, PI * 1.87); g.stroke(); continue; } const o = Math.max(.08, 1 - shut); g.beginPath(); g.ellipse(x, y, 37, 51 * o, 0, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = "#fff3dc"; if (o > .5) { g.beginPath(); g.ellipse(x + 12, y - 19 * o, 13, 15 * o, 0, 0, 7); g.ellipse(x - 13, y + 20 * o, 6, 7 * o, 0, 0, 7); g.fill(); } }
    g.shadowBlur = 14; g.fillStyle = g.strokeStyle = INK; const mx = 256 + lx * 18, my = 312 + ly * 14, w = 34 + 16 * joy, h = 14 + 50 * talk; g.beginPath(); if (talk > .12) { g.moveTo(mx - w, my); g.quadraticCurveTo(mx, my - 6, mx + w, my); g.bezierCurveTo(mx + w, my + h * 1.15, mx - w, my + h * 1.15, mx - w, my); g.fill(); } else { g.lineWidth = 12; g.arc(mx, my - 16, 32, PI * .17, PI * .83); g.stroke(); } skin.needsUpdate = true;
  };
  const d = V(), bend = V(), E = V(), P = V(), mesh = (geo, m, to = rig) => { const o = new T.Mesh(geo, m); o.castShadow = true; to.add(o); return o; };
  const arms = [-1, 1].map((side) => {
    const up = mesh(new T.CapsuleGeometry(.032, REACH, 6, 14), copper), low = mesh(new T.CapsuleGeometry(.03, REACH, 6, 14), copper), hand = piece((q) => { q.add(new T.SphereGeometry(.066, 24, 18), white).scale.set(1, 1.08, .8); q.add(new T.CapsuleGeometry(.02, .036, 5, 10), white, -side * .056, .007, .01, 0, 0, side * .85); }, rig), S = V(side * .185, .345, .02), now = V(side * .3, .17, .08);
    const lay = (m, a, b, n) => { m.position.copy(a).add(b).multiplyScalar(.5); d.subVectors(b, a).normalize(); m.quaternion.setFromUnitVectors(UP, d); m.scale.y = n; };
    return { side, hand, now, rest: V(side * .3, .17, .08), set() { d.subVectors(now, S); const L = Math.min(d.length(), 1.1), seg = Math.max(REACH, L / 1.98); d.normalize(); P.copy(S).addScaledVector(d, L); bend.set(side, -.55, -.1); bend.addScaledVector(d, -bend.dot(d)).normalize(); E.copy(S).addScaledVector(d, L / 2).addScaledVector(bend, Math.sqrt(Math.max(0, seg * seg - L * L / 4))); lay(up, S, E, seg / REACH); lay(low, E, P, seg / REACH); hand.position.copy(P); hand.quaternion.copy(low.quaternion); } };
  });
  const drop = mesh(new T.SphereGeometry(.026, 14, 12), new T.MeshStandardMaterial({ color: "#8fd8ee", roughness: .15, emissive: "#3f8ea6", emissiveIntensity: .5 }), head); drop.castShadow = false; drop.visible = false;
  const e = { joy: 0, talk: 0, lookX: 0, lookY: 0, shut: 0, lean: 0, hop: 0, tilt: 0 }; let clock = Math.random() * 9, blink = 1 + Math.random() * 3;
  return { group, rig, head, arms, tick(dt, o = {}) {
    clock += dt; const ease = (n) => calm.matches ? 1 : 1 - Math.exp(-dt * n); for (const n in e) e[n] += ((o[n] || 0) - e[n]) * ease(n === "talk" ? 16 : 8); if ((blink -= dt) < -.13) blink = 1.6 + Math.random() * 3.4;
    const still = calm.matches, hop = still ? 0 : Math.abs(Math.sin(clock * 7)) * e.hop, b = still ? 0 : Math.sin(clock * 2.1) * .006;
    rig.position.y = b + hop * .16; rig.rotation.x = e.lean * .3; rig.rotation.z = e.tilt * .12; feet.forEach((f, i) => { f.position.y = .062 + hop * .12; f.rotation.x = 0; }); head.rotation.set(e.lookY * .28 + e.lean * .12, e.lookX * .42, e.tilt * .16);
    face(Math.max(e.shut, blink < 0 && !still ? 1 : 0), e.joy, e.talk * (still ? 0 : .5 + Math.sin(clock * 19) * .5), e.lookX, e.lookY);
    arms.forEach((a, i) => { a.now.lerp((i ? o.right : o.left) || a.rest, ease(o.quick || 11)); a.set(); });
    drop.visible = !!o.sweat && !still; if (drop.visible) { const u = clock * .55 % 1; drop.position.set(.27, .2 - u * .3, .2); drop.scale.setScalar(Math.min(1, u * 5) * (1 - Math.max(0, u - .8) * 5)); drop.scale.y *= 1.35; }
  } };
}
