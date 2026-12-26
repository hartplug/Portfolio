/* Shared studio for the 3D labs: renderer, light, materials, camera, labels, quality. No knowledge of either lab. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "../../intro/vendor/RoundedBoxGeometry.js";
export { THREE };

const THEMES = {
  obsidian: { bg: 0x08080c, floor: 0x0e0e13, key: 0xfff0dc, rim: 0xb9c6de, body: 0x43444a, dark: 0x191a1e, metal: 0xb9bac0, glass: 0x39404d },
  forest: { bg: 0x081911, floor: 0x0c2117, key: 0xfff2d8, rim: 0x9cd0b4, body: 0x354a3e, dark: 0x122018, metal: 0xb3bfb4, glass: 0x2c4d3c },
};
export const TONE = { gold: 0xe6c98a, live: 0xffdf9c, ok: 0x7ce0a4, fail: 0xff5a45, cool: 0x7fd9ea, off: 0x4a4a50 };
export const themeName = () => (document.documentElement.dataset.theme === "forest" ? "forest" : "obsidian");
export const calm = matchMedia("(prefers-reduced-motion: reduce)");
const params = new URLSearchParams(location.search);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

export function supported() {
  if (params.has("fallback")) return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch { return false; }
}

/* ---------- textures ---------- */
function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const radial = (stops) => canvasTexture(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, c]) => r.addColorStop(o, c)); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
let shared;
function textures() {
  if (shared) return shared;
  const grain = canvasTexture(256, 256, (g, w, h) => { // fine brushed grain, so metal does not look like plastic
    const img = g.createImageData(w, h); let run = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (x % 9 === 0) run = Math.random() * 34; const v = 172 + run + Math.random() * 34, i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  return (shared = {
    grain,
    glow: radial([[0, "rgba(255,255,255,1)"], [.16, "rgba(255,255,255,.62)"], [.42, "rgba(255,255,255,.14)"], [1, "rgba(255,255,255,0)"]]),
    blob: radial([[0, "rgba(0,0,0,.95)"], [.45, "rgba(0,0,0,.72)"], [.75, "rgba(0,0,0,.22)"], [1, "rgba(0,0,0,0)"]]),
    pool: radial([[0, "rgba(255,255,255,1)"], [.35, "rgba(255,255,255,.62)"], [.7, "rgba(255,255,255,.16)"], [1, "rgba(255,255,255,0)"]]),
  });
}

/* ---------- hardware kit: one set of materials per device, still parts merged ---------- */
const boxes = new Map();
function boxGeometry(w, h, d, r) {
  const key = [w, h, d, r].map((v) => v.toFixed(3)).join();
  if (!boxes.has(key)) boxes.set(key, r ? new RoundedBoxGeometry(w, h, d, r > .045 ? 3 : 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d));
  return boxes.get(key);
}
function discGeometry(r, h, b, hole = 0, seg = 72) {
  const p = [], e = .0015, arc = (cx, cy, a0) => { for (let i = 0; i <= 4; i++) { const a = a0 + (i / 4) * Math.PI / 2; p.push(new THREE.Vector2(cx + Math.cos(a) * b, cy + Math.sin(a) * b)); } };
  p.push(new THREE.Vector2(hole, -h / 2), new THREE.Vector2(r - b - e, -h / 2)); arc(r - b, -h / 2 + b, -Math.PI / 2);
  p.push(new THREE.Vector2(r, -h / 2 + b + e), new THREE.Vector2(r, h / 2 - b - e)); arc(r - b, h / 2 - b, 0);
  p.push(new THREE.Vector2(r - b - e, h / 2), new THREE.Vector2(hole, h / 2)); if (hole) p.push(new THREE.Vector2(hole, -h / 2));
  return new THREE.LatheGeometry(p, seg);
}
export function sectorShape(r0, r1, a0, a1) { const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); s.closePath(); return s; }
export function roundRect(w, h, r, Cls = THREE.Shape) {
  const s = new Cls(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s;
}

export class Kit {
  constructor() {
    const T = THEMES[themeName()], g = textures().grain;
    const std = (o) => new THREE.MeshStandardMaterial(o);
    this.group = new THREE.Group(); this.dim = 0; this.dimTo = 0;
    this.m = {
      body: std({ color: T.body, metalness: .55, roughness: .6, roughnessMap: g }),
      dark: std({ color: T.dark, metalness: .4, roughness: .66 }),
      metal: std({ color: T.metal, metalness: 1, roughness: .42, roughnessMap: g }),
      brass: std({ color: 0xd0ab66, metalness: 1, roughness: .36, roughnessMap: g }),
      glass: new THREE.MeshPhysicalMaterial({ color: T.glass, metalness: 0, roughness: .07, transparent: true, opacity: .34, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.7, depthWrite: false }),
      trim: new THREE.MeshBasicMaterial({ color: TONE.gold, toneMapped: false }),
    };
    this.role = new Map(Object.entries(this.m).map(([k, m]) => [m, k]));
    this.tone = new THREE.Color(TONE.gold); this.toneTo = new THREE.Color(TONE.gold); this.power = .55; this.powerTo = .55;
    this.paint(T);
  }
  paint(T) { this.base = {}; for (const k of ["body", "dark", "metal", "glass"]) this.base[k] = new THREE.Color(T[k]); this.base.brass = new THREE.Color(0xd0ab66); this.stale = true; }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(geo, typeof mat === "string" ? this.m[mat] : mat); mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); this.group.add(mesh); return mesh;
  }
  box(w, h, d, mat, x, y, z, r = .05) { return this.add(boxGeometry(w, h, d, r), mat, x, y, z); }
  disc(r, h, mat, x, y, z, b = .035, hole = 0) { return this.add(discGeometry(r, h, b, hole), mat, x, y, z); }
  ring(R, r, mat, x, y, z, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(R, r, 12, 96, arc), mat, x, y, z, Math.PI / 2); }
  extrude(shape, depth, mat, b = .025) { const g = new THREE.ExtrudeGeometry(shape, { depth: depth - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 28 }); g.translate(0, 0, -depth / 2 + b); return this.add(g, mat); }
  live(o) { o.userData.live = true; return o; }
  /* a raised foot shared by every device: rubber, metal, a thin line of light */
  plinth(w, d, h = .22) {
    this.box(w, h * .5, d, "dark", 0, h * .25, 0, .05); this.box(w - .06, h * .62, d - .06, "body", 0, h * .69, 0, .07);
    this.box(w - .02, .018, d - .02, "trim", 0, h * .52, 0, .008); this.size = [w, d]; return h;
  }
  screws(w, d, y, r = .028) { for (const x of [-1, 1]) for (const z of [-1, 1]) this.add(new THREE.CylinderGeometry(r, r, .02, 14), "metal", x * w / 2, y, z * d / 2); }
  bake() {
    this.group.updateMatrixWorld(true);
    const by = new Map(), gone = [], inv = this.group.matrixWorld.clone().invert(), m4 = new THREE.Matrix4(), m3 = new THREE.Matrix3();
    const walk = (o) => { if (o.userData.live) return; if (o.isMesh) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); gone.push(o); } o.children.forEach(walk); };
    this.group.children.forEach(walk);
    for (const [mat, list] of by) {
      const n = list.reduce((s, o) => s + (o.geometry.index || o.geometry.attributes.position).count, 0), out = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let at = 0;
      for (const o of list) { // each piece is written straight into the merged one: no copies in between
        const e = m4.multiplyMatrices(inv, o.matrixWorld).elements, f = m3.getNormalMatrix(m4).elements, { position, normal, uv } = o.geometry.attributes, p = position.array, q = normal.array, t = uv.array, idx = o.geometry.index?.array, c = idx ? idx.length : position.count;
        for (let i = 0; i < c; i++, at++) {
          const v = idx ? idx[i] : i, a = v * 3, b = at * 3, x = p[a], y = p[a + 1], z = p[a + 2], k = q[a], l = q[a + 1], m = q[a + 2], nx = f[0] * k + f[3] * l + f[6] * m, ny = f[1] * k + f[4] * l + f[7] * m, nz = f[2] * k + f[5] * l + f[8] * m, s = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
          P[b] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[b + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[b + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          N[b] = nx * s; N[b + 1] = ny * s; N[b + 2] = nz * s; U[at * 2] = t[v * 2]; U[at * 2 + 1] = t[v * 2 + 1];
        }
      }
      out.setAttribute("position", new THREE.BufferAttribute(P, 3)); out.setAttribute("normal", new THREE.BufferAttribute(N, 3)); out.setAttribute("uv", new THREE.BufferAttribute(U, 2));
      const mesh = new THREE.Mesh(out, mat); mesh.castShadow = mat !== this.m.glass && mat !== this.m.trim; mesh.receiveShadow = mat !== this.m.trim;
      if (mat === this.m.glass) mesh.renderOrder = 3; this.group.add(mesh);
    }
    gone.forEach((o) => o.removeFromParent());
    this.group.traverse((o) => { if (o.isMesh && o.userData.live) { o.castShadow = !o.material.transparent && !o.material.isMeshBasicMaterial; o.receiveShadow = true; if (o.material === this.m.glass) o.renderOrder = 3; } });
    return this;
  }
  /* light: colour and strength of the device's trim. dim: 0 normal, 1 never ran. */
  light(tone, power = 1) { this.toneTo.set(tone); this.powerTo = power; }
  tick(dt, theme) {
    const k = 1 - Math.exp(-dt * 7), before = this.dim + this.power;
    this.dim += (this.dimTo - this.dim) * k; this.power += (this.powerTo - this.power) * k; this.tone.lerp(this.toneTo, k);
    this.m.trim.color.copy(this.tone).multiplyScalar(this.power * (1 - this.dim * .8));
    if (this.stale || Math.abs(before - this.dim - this.power) > 1e-4) {
      for (const [k2, c] of Object.entries(this.base)) { this.m[k2].color.copy(c).multiplyScalar(1 - this.dim * .72); this.m[k2].envMapIntensity = (k2 === "glass" ? 1.7 : 1) * (1 - this.dim * .7); }
      this.stale = false;
    }
  }
}

/* ---------- fibre conduits ---------- */
export function route(points, radius = .3) { // straight runs with rounded corners
  const path = new THREE.CurvePath(), P = points.map((p) => new THREE.Vector3(...p)); let from = P[0];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i].clone().sub(from), b = P[i + 1].clone().sub(P[i]), r = Math.min(radius, a.length() * .48, b.length() * .48);
    const p1 = P[i].clone().addScaledVector(a.normalize(), -r), p2 = P[i].clone().addScaledVector(b.normalize(), r);
    path.add(new THREE.LineCurve3(from, p1)); path.add(new THREE.QuadraticBezierCurve3(p1, P[i], p2)); from = p2;
  }
  path.add(new THREE.LineCurve3(from, P.at(-1))); return path;
}
class Even extends THREE.Curve { constructor(c) { super(); this.c = c; const n = 160; this.p = c.getSpacedPoints(n); } getPoint(t, o = new THREE.Vector3()) { const f = clamp(t) * (this.p.length - 1), i = Math.min(this.p.length - 2, Math.floor(f)); return o.lerpVectors(this.p[i], this.p[i + 1], f - i); } getPointAt(t, o) { return this.getPoint(t, o); } }
const FIBRE_VS = "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const FIBRE_FS = `varying vec2 vUv;uniform vec3 tone;uniform float base,flow,time,head,len,dir;
void main(){float x=vUv.x*len;float w=fract((x*dir-time)*.42);float p=smoothstep(.80,.97,w)*(1.-smoothstep(.97,1.,w));
float d=dir>0.?head-vUv.x:vUv.x-(1.-head);float comet=head<0.?0.:step(0.,d)*exp(-d*len*1.5)*2.6;
gl_FragColor=vec4(tone*(base+p*flow+comet),1.);}`;
export function conduit(scene, curve, { r = .035, sheath = true, segments = 120 } = {}) {
  const c = new Even(curve), len = curve.getLength();
  const mat = new THREE.ShaderMaterial({ vertexShader: FIBRE_VS, fragmentShader: FIBRE_FS, toneMapped: false, uniforms: { tone: { value: new THREE.Color(TONE.gold) }, base: { value: .16 }, flow: { value: .0 }, time: { value: Math.random() * 9 }, head: { value: -1 }, len: { value: len }, dir: { value: 1 } } });
  const fibre = new THREE.Mesh(new THREE.TubeGeometry(c, segments, r, 8), mat); scene.add(fibre);
  if (sheath) {
    const s = new THREE.Mesh(new THREE.TubeGeometry(c, segments, r * 2.3, 14), new THREE.MeshPhysicalMaterial({ color: 0x24262c, roughness: .1, transparent: true, opacity: .3, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false }));
    s.castShadow = true; s.renderOrder = 2; scene.add(s);
    const collar = new THREE.MeshStandardMaterial({ color: 0x77787e, metalness: 1, roughness: .4 }), n = Math.max(2, Math.round(len / 1.9));
    for (let i = 0; i <= n; i++) { // clamps along the run
      const t = clamp(i / n, .02, .98), m = new THREE.Mesh(new THREE.CylinderGeometry(r * 3, r * 3, .07, 20), collar);
      m.position.copy(c.getPoint(t)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.getPoint(Math.min(1, t + .01)).clone().sub(c.getPoint(Math.max(0, t - .01))).normalize()); m.castShadow = true; scene.add(m);
    }
  }
  const u = mat.uniforms, to = { tone: new THREE.Color(TONE.gold), base: .16, flow: 0 };
  return {
    curve: c, len, u,
    set(tone, base, flow) { to.tone.set(tone); to.base = base; to.flow = flow; },
    tick(dt) { const k = 1 - Math.exp(-dt * 8); u.tone.value.lerp(to.tone, k); u.base.value += (to.base - u.base.value) * k; u.flow.value += (to.flow - u.flow.value) * k; u.time.value += dt * 2.1; },
  };
}


/* ---------- the studio ---------- */
function environment(renderer) { // softboxes, seen only in reflections
  const s = new THREE.Scene(); s.background = new THREE.Color(0x1b1c22);
  const panel = (w, h, x, y, z, c, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(p), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(9, 5, -4, 9, 4, 0xfff1de, 11); panel(2.2, 10, 11, 3, 1, 0xa9bfe6, 8); panel(2, 8, -11, 2.5, -4, 0xffe2b8, 6); panel(12, 1.4, 0, 4, -11, 0xdfe6f5, 8); panel(10, .7, 2, 1.4, 11, 0xffffff, 4);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .025).texture; g.dispose(); return t;
}

export function createStudio({ canvas, layer, view, floor = 15, shadow = 13, shift = () => [0, 0] }) {
  const low = params.get("quality") === "low" || (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: low ? "low-power" : "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .5, 160);
  scene.environment = environment(renderer); scene.background = new THREE.Color(); scene.fog = new THREE.Fog(0, 40, 110);

  const key = new THREE.DirectionalLight(0xffffff, 3.4); key.position.set(-9, 17, 11); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -.0004; key.shadow.normalBias = .035;
  Object.assign(key.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 2, far: 50 });
  const rim = new THREE.DirectionalLight(0xffffff, 2.6); rim.position.set(12, 7, -13);
  const fill = new THREE.HemisphereLight(0xffffff, 0x202028, .9); scene.add(key, rim, fill);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 64), new THREE.MeshStandardMaterial({ metalness: 0, roughness: 1, envMapIntensity: .25 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(floor * 2.6, floor * 2.6), new THREE.MeshBasicMaterial({ map: textures().pool, transparent: true, opacity: .1, depthWrite: false, blending: THREE.AdditiveBlending })); pool.rotation.x = -Math.PI / 2; pool.position.y = .012; scene.add(pool);

  const kits = [], conduits = [], frames = [], labels = [];
  const studio = { scene, camera, renderer, kits, conduits, low, labels, onFrame: (f) => frames.push(f), dirtyShadow() { renderer.shadowMap.needsUpdate = true; } };
  studio.blob = (x, z, w, d, y = .02, o = .8) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: textures().blob, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 1; scene.add(m); return m; };

  /* the travelling request: a small hot capsule, its own glow and a light that falls on nearby hardware */
  studio.packet = () => {
    const g = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(.085, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures().glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); glow.scale.setScalar(1.25);
    const lamp = new THREE.PointLight(0xffffff, low ? 0 : 7, 4.5, 1.8); lamp.position.y = .35; g.add(core, glow, lamp); core.visible = glow.visible = false; lamp.intensity = 0; scene.add(g); // the lamp stays in the scene: adding one rebuilds every material
    return { group: g, tone(c) { glow.material.color.set(c); lamp.color.set(c); }, at(c, t) { c.getPoint(t, g.position); }, show(v) { core.visible = glow.visible = v; lamp.intensity = v && !low ? 7 : 0; } };
  };
  studio.burst = (tone = TONE.fail) => { // failure: a ring and a flash that fade
    const ring = new THREE.Mesh(new THREE.RingGeometry(.92, 1, 72), new THREE.MeshBasicMaterial({ color: tone, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); ring.rotation.x = -Math.PI / 2;
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures().glow, color: tone, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    ring.visible = flash.visible = false; scene.add(ring, flash); let t = 9;
    frames.push((dt) => { if (t > 1.2) return; t += dt; const k = t / 1.2; ring.visible = flash.visible = k < 1; ring.scale.setScalar(.6 + k * 2.4); ring.material.opacity = (1 - k) * .9; flash.scale.setScalar(2.2 + k * 1.8); flash.material.opacity = (1 - k) ** 2; });
    return (v, y = 1, c = tone) => { ring.material.color.set(c); flash.material.color.set(c); ring.position.set(v.x, v.y + .05, v.z); flash.position.set(v.x, v.y + y, v.z); t = 0; };
  };

  /* ----- camera: orbit, pan, zoom, focus ----- */
  const home = { target: new THREE.Vector3(...view.target), r: view.r, th: view.th, ph: view.ph };
  const cur = { target: home.target.clone(), r: home.r * 1.18, th: home.th - .35, ph: home.ph }, want = { target: home.target.clone(), r: home.r, th: home.th, ph: home.ph };
  let sway = 0, fit = 1, touched = false, pace = 3;
  const limit = () => { want.ph = clamp(want.ph, .12, 1.5); want.r = clamp(want.r, view.min, view.max); want.target.x = clamp(want.target.x, -view.pan, view.pan); want.target.z = clamp(want.target.z, -view.pan, view.pan); want.target.y = clamp(want.target.y, .2, 6); };
  const near = (a, b) => b + Math.round((a - b) / (Math.PI * 2)) * Math.PI * 2;
  studio.reset = () => { pace = 3; want.target.copy(home.target); want.r = home.r; want.th = near(cur.th, home.th); want.ph = home.ph; touched = false; sway = 0; };
  studio.focus = (v, r = view.near, th = null, ph = null) => { pace = 3; touched = true; want.target.set(v.x, v.y, v.z); want.r = r; if (th !== null) want.th = near(cur.th, th); if (ph !== null) want.ph = ph; limit(); };
  studio.zoom = (k) => { pace = 6; touched = true; want.r *= k; limit(); };
  studio.turn = (dth, dph) => { canvas.closest(".lab3d")?.classList.add("is-used"); pace = 9; touched = true; want.th += dth; want.ph += dph; limit(); };
  studio.setHome = (h) => { Object.assign(home, { r: h.r, th: h.th, ph: h.ph }); home.target.set(...h.target); studio.reset(); };
  studio.pose = (o) => { Object.assign(want, { r: o.r ?? want.r, th: o.th ?? want.th, ph: o.ph ?? want.ph }); if (o.target) want.target.set(...o.target); Object.assign(cur, { r: want.r, th: want.th, ph: want.ph }); cur.target.copy(want.target); touched = true; };

  const pts = new Map(); let moved = 0, gap = 0, mid = null, click = null;
  const pan = (dx, dy) => { const k = cur.r * fit * .0011, s = Math.sin(cur.th), c = Math.cos(cur.th); pace = 12; touched = true; want.target.x -= (dx * c + dy * s) * k; want.target.z += (dx * s - dy * c) * k; limit(); };
  canvas.addEventListener("pointerdown", (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch { /* scripted pointer */ } moved = 0; gap = 0; mid = null; canvas.classList.add("is-dragging"); });
  canvas.addEventListener("pointermove", (e) => {
    const p = pts.get(e.pointerId); if (!p) return studio.hover?.(e);
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (gap) studio.zoom(gap / g); if (mid) pan(m[0] - mid[0], m[1] - mid[1]); gap = g; mid = m;
    } else if (e.buttons === 2 || e.shiftKey) pan(dx, dy);
    else studio.turn(-dx * .0062, e.pointerType === "touch" ? 0 : -dy * .005);
  });
  const up = (e) => { if (!pts.delete(e.pointerId)) return; if (!pts.size) canvas.classList.remove("is-dragging"); if (e.type === "pointerup" && moved < 6 && !pts.size) click?.(e); };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); studio.zoom(Math.exp(clamp(e.deltaY, -60, 60) * .006)); }, { passive: false });
  canvas.addEventListener("dblclick", () => studio.reset());
  canvas.addEventListener("keydown", (e) => { const k = { ArrowLeft: [.16, 0], ArrowRight: [-.16, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (k) { studio.turn(...k); e.preventDefault(); } else if (e.key === "+" || e.key === "=") studio.zoom(.86); else if (e.key === "-") studio.zoom(1.16); else if (e.key === "0") studio.reset(); });

  /* ----- picking against simple boxes ----- */
  const ray = new THREE.Raycaster(), targets = [];
  const pick = (e) => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera); let best = null, d = 1e9; const v = new THREE.Vector3(); targets.forEach((t) => { if (t.off) return; if (ray.ray.intersectBox(t.box, v)) { const q = v.distanceTo(ray.ray.origin); if (q < d) { d = q; best = t.id; } } }); return best; };
  studio.target = (id, box) => { const t = { id, box }; targets.push(t); return t; };
  studio.clearTargets = () => { targets.length = 0; };
  studio.onPick = (fn) => { click = (e) => fn(pick(e)); };
  studio.onHover = (fn) => { let last = null; const go = (id) => { if (id === last) return; last = id; canvas.style.cursor = id ? "pointer" : ""; fn(id); }; studio.hover = (e) => go(pick(e)); canvas.addEventListener("pointerleave", () => go(null)); };

  /* ----- labels: real page text, hidden when they would collide ----- */
  studio.label = (el, pos, rank = 1) => { const l = { el, pos: pos.clone(), rank, on: null, w: 0, h: 0 }; layer.append(el); labels.push(l); return l; };
  studio.clearLabels = () => { labels.forEach((l) => l.el.remove()); labels.length = 0; };
  let W = 1, H = 1; const q = new THREE.Vector3();
  const place = () => {
    const far = cur.r * fit > view.far; layer.classList.toggle("is-far", far);
    const used = [], order = [...labels].sort((a, b) => (b.top || 0) - (a.top || 0) || a.rank - b.rank);
    for (const l of order) {
      q.copy(l.pos).project(camera); const x = (q.x * .5 + .5) * W, y = (.5 - q.y * .5) * H;
      if (!l.w || l.far !== far) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; l.far = far; }
      const b = [x - l.w / 2 - 5, y - l.h - 4, x + l.w / 2 + 5, y + 4];
      const ok = q.z < 1 && b[0] > 2 && b[2] < W - 2 && b[1] > 2 && b[3] < H && !(far && l.rank > 1 && !l.top) && !used.some((u) => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1]);
      if (ok) used.push(b); l.el.style.transform = `translate(${(x - l.w / 2).toFixed(1)}px, ${(y - l.h).toFixed(1)}px)`;
      if (ok !== l.on) { l.on = ok; l.el.classList.toggle("is-off", !ok); }
    }
  };

  /* ----- theme, size, loop ----- */
  const retheme = () => { const T = THEMES[themeName()]; scene.background.set(T.bg); scene.fog.color.set(T.bg); ground.material.color.set(T.floor); key.color.set(T.key); rim.color.set(T.rim); fill.color.set(T.rim); pool.material.color.set(T.key); kits.forEach((k) => k.paint(T)); studio.wake(); };
  new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  let dpr = low ? 1 : Math.min(devicePixelRatio || 1, 2);
  const resize = () => {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); camera.aspect = W / H;
    const [sx, sy] = shift(W, H); const free = (W - Math.abs(sx) * 2) / H; fit = Math.max(1, view.aspect / Math.max(.3, free)); if (sx || sy) camera.setViewOffset(W, H, sx, sy, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix(); labels.forEach((l) => { l.w = 0; }); studio.wake();
  };
  new ResizeObserver(resize).observe(canvas);
  let held = true, raf = 0, last = 0, seen = true, count = 0, pace60 = 1 / 60, before = 0, full = 1, settled = false; studio.time = 0; studio.drawn = 0;
  const frame = (now) => {
    if (!seen || document.hidden) { raf = 0; return; }
    const real = last ? (now - last) / 1000 : 1 / 60, dt = Math.min(.05, real); last = now; studio.time += dt;
    if (!touched && !calm.matches) { sway += dt; want.th = near(cur.th, home.th) + Math.sin(sway * .22) * .13; }
    const k = calm.matches ? 1 : 1 - Math.exp(-dt * pace); cur.r += (want.r - cur.r) * k; cur.th += (want.th - cur.th) * k; cur.ph += (want.ph - cur.ph) * k; cur.target.lerp(want.target, k);
    const r = cur.r * fit; camera.position.set(cur.target.x + r * Math.sin(cur.ph) * Math.sin(cur.th), cur.target.y + r * Math.cos(cur.ph), cur.target.z + r * Math.sin(cur.ph) * Math.cos(cur.th)); camera.lookAt(cur.target); camera.updateMatrixWorld();
    scene.fog.near = r + 14; scene.fog.far = r + 62;
    frames.forEach((f) => f(dt, studio.time)); kits.forEach((x) => x.tick(dt)); conduits.forEach((x) => x.tick(calm.matches ? .0001 + dt * .2 : dt));
    renderer.render(scene, camera); place(); studio.drawn++;
    // Slower than about 40 frames a second: lower the resolution one step, and put it back if that did not help (a capped display).
    if (real < .2) { pace60 += (real - pace60) * .05; count++; }
    if (count > 70 && !settled) {
      if (before) { if (pace60 > before * .88) { dpr = full; settled = true; resize(); } before = 0; count = 0; }
      else if (pace60 > .026 && dpr > 1) { before = pace60; full = dpr; dpr = Math.max(1, dpr - .5); count = 0; resize(); }
    }
    raf = requestAnimationFrame(frame); // raf stays set during a frame, so wake() cannot start a second loop
  };
  studio.wake = () => { if (!raf && !held && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; studio.wake(); }, { rootMargin: "80px" }).observe(canvas);
  document.addEventListener("visibilitychange", studio.wake);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); studio.lost?.(); });
  studio.info = () => ({ dpr, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, frames: studio.drawn });
  /* The graphics programs are prepared in the background first, so the first picture does not freeze the page. Resolves when the drawing begins. */
  studio.start = async () => {
    retheme(); resize();
    try {
      renderer.setRenderTarget(studio.drawTo || null); renderer.compile(scene, camera); renderer.setRenderTarget(null);
      const all = [...renderer.info.programs]; for (let i = 0; i < 120 && !all.every((p) => p.isReady?.() ?? true); i++) await new Promise((r) => setTimeout(r, 25));
    } catch { renderer.setRenderTarget(null); }
    held = false; studio.wake();
  };
  return studio;
}
