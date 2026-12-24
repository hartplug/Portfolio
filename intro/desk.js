/* The robot's desk: finding a way to any open spot between the things standing on it, and the pad where he charges. */

/* Everything he must walk round: [x0, z0, x1, z1, how much room he needs beside it]. Measured from the finished room. */
const THINGS = [[-.93, -.22, -.735, -.02, .075], [-.2, -.3, .2, -.04, .066], [-.5, -.45, .5, -.15, .1], [.455, -.07, .575, .035, .075], [.645, -.09, .9, .13, .085], [-.29, .122, .17, .278, .064], [.285, .155, .355, .265, .064]];
const STEP = .02, X0 = -1.04, Z0 = -.26, NX = 105, NZ = 34; // up to 4 cm from the front edge

export function makeWays(extra = () => []) {
  const at = (i, j) => [X0 + i * STEP, Z0 + j * STEP], cell = (x, z) => [Math.max(0, Math.min(NX - 1, Math.round((x - X0) / STEP))), Math.max(0, Math.min(NZ - 1, Math.round((z - Z0) / STEP)))];
  const clear = (x, z, more) => { for (const [a, b, c, d, r] of more ? [...THINGS, ...more] : THINGS) { const dx = Math.max(a - x, 0, x - c), dz = Math.max(b - z, 0, z - d); if (dx * dx + dz * dz < r * r) return false; } return true; };
  let open = null, key = ""; const map = () => { // which squares he can stand on and reach
    const more = extra(), k = JSON.stringify(more); if (open && k === key) return open; key = k; const free = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) free[j * NX + i] = clear(...at(i, j), more) ? 1 : 0;
    open = new Uint8Array(NX * NZ); const [a, b] = cell(-.5, .3), todo = [b * NX + a]; open[todo[0]] = 1; while (todo.length) { const n = todo.pop(), i = n % NX, j = (n - i) / NX; for (const [p, q] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) { const m = q * NX + p; if (p >= 0 && q >= 0 && p < NX && q < NZ && free[m] && !open[m]) { open[m] = 1; todo.push(m); } } } return open;
  };
  const nearest = (x, z) => { const o = map(), [a, b] = cell(x, z); if (o[b * NX + a]) return [a, b]; let best = [a, b], far = 1e9; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (o[j * NX + i]) { const d = (i - a) ** 2 + (j - b) ** 2; if (d < far) { far = d; best = [i, j]; } } return best; };
  const straight = (p, q) => { const o = map(), n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .01); for (let k = 0; k <= n; k++) { const [i, j] = cell(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n); if (!o[j * NX + i]) return false; } return true; };
  return {
    /* The nearest spot he can stand on */
    open(x, z) { return at(...nearest(x, z)); },
    /* The corners of the shortest way there, last one the place itself */
    path(from, to) {
      const o = map(), [a, b] = nearest(...from), [c, d] = nearest(...to), S = b * NX + a, G = d * NX + c, cost = new Float32Array(NX * NZ).fill(1e9), came = new Int32Array(NX * NZ).fill(-1), heap = [[0, S]]; cost[S] = 0;
      while (heap.length) { // the closest square first
        const top = heap[0], last = heap.pop(); if (heap.length) { let i = 0; heap[0] = last; for (;;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < heap.length && heap[k][0] < heap[m][0]) m = k; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } }
        const n = top[1]; if (n === G) break; if (top[0] - 1e-4 > cost[n] + Math.hypot(n % NX - c, Math.floor(n / NX) - d)) continue; const i = n % NX, j = (n - i) / NX;
        for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const u = i + p, v = j + q, m = v * NX + u; if (!p && !q || u < 0 || v < 0 || u >= NX || v >= NZ || !o[m] || p && q && (!o[j * NX + u] || !o[v * NX + i])) continue; const w = cost[n] + Math.hypot(p, q); if (w < cost[m]) { cost[m] = w; came[m] = n; let k = heap.push([w + Math.hypot(u - c, v - d), m]) - 1; while (k && heap[(k - 1) >> 1][0] > heap[k][0]) { const h = (k - 1) >> 1; [heap[k], heap[h]] = [heap[h], heap[k]]; k = h; } } }
      }
      const cells = []; for (let n = G; n >= 0; n = came[n]) cells.unshift(at(n % NX, Math.floor(n / NX)));
      const out = []; let i = 0; if (Math.hypot(cells[0][0] - from[0], cells[0][1] - from[1]) > STEP) out.push(cells[0]); while (i < cells.length - 1) { let j = cells.length - 1; while (j > i + 1 && !straight(cells[i], cells[j])) j--; out.push(cells[j]); i = j; }
      const [gx, gz] = cells.at(-1); if (Math.hypot(gx - to[0], gz - to[1]) > .002) { if (out.length && Math.hypot(gx - to[0], gz - to[1]) < STEP) out.pop(); out.push([...to]); } return out;
    },
    /* Somewhere to wander to; edge = he likes the rim of the desk */
    any(seen, from, edge) { const o = map(), list = []; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { if (!o[j * NX + i]) continue; const p = at(i, j); if (Math.hypot(p[0] - from[0], p[1] - from[1]) > .24 && (!edge || j > NZ - 3) && seen(p)) list.push(p); } return list.length ? list[Math.floor(Math.random() * list.length)] : null; },
  };
}

/* The charging pad: a flat disc with twelve small lights that fill up, a lead along the desk, and a plug that finds the socket at his side */
export function makeDock(T, scene, { DESK, copper, dark, light, shadow }) {
  const group = new T.Group(), put = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); group.add(m); return m; }; scene.add(group);
  const under = put(new T.PlaneGeometry(.24, .23), shadow); under.rotation.x = -Math.PI / 2; under.position.y = .0015; under.renderOrder = 1;
  put(new T.CylinderGeometry(.071, .075, .008, 56), dark, 0, .004); const rim = put(new T.TorusGeometry(.0725, .0022, 10, 64), copper, 0, .0078); rim.rotation.x = Math.PI / 2;
  const glowMat = new T.MeshBasicMaterial({ color: "#ff8a3a", transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending }), glow = put(new T.RingGeometry(.03, .068, 48), glowMat, 0, .0088); glow.rotation.x = -Math.PI / 2; glow.renderOrder = 2;
  const off = new T.MeshBasicMaterial({ color: "#4a2c18", toneMapped: false }), dot = new T.CylinderGeometry(.0036, .0036, .0016, 14), dots = Array.from({ length: 12 }, (_, i) => { const a = Math.PI + i / 12 * Math.PI * 2; return put(dot, off, Math.sin(a) * -.06, .0086, Math.cos(a) * .06); });
  { const c = document.createElement("canvas"); c.width = c.height = 96; const q = c.getContext("2d"); q.fillStyle = "#ffb066"; q.beginPath(); [[54, 8], [24, 54], [45, 54], [38, 88], [72, 38], [50, 38]].forEach(([a, b], i) => q[i ? "lineTo" : "moveTo"](a, b)); q.fill(); const m = put(new T.PlaneGeometry(.042, .042), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }), 0, .0092); m.rotation.x = -Math.PI / 2; m.renderOrder = 3; }
  const cord = new T.MeshStandardMaterial({ color: "#c9793f", roughness: .55, emissive: "#c9793f", emissiveIntensity: .18 }), V = (x, y, z) => new T.Vector3(x, y, z), tube = (pts, n, r) => new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, r, 7);
  let mains = null; const lead = new T.Mesh(new T.BufferGeometry(), cord), plug = new T.Group(), body = new T.Mesh(new T.CylinderGeometry(.0125, .009, .026, 24), copper), tipL = new T.CylinderGeometry(.002, .002, .014, 10); lead.frustumCulled = false; scene.add(lead, plug); plug.add(body); for (const s of [-1, 1]) { const m = new T.Mesh(tipL, light); m.position.set(s * .0052, .019, 0); plug.add(m); }
  const UP = V(0, 1, 0), rest = V(0, 0, 0), flat = V(1, 0, .25).normalize(), now = V(0, 0, 0), dir = V(0, 0, 0), root = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0); let k = 0, last = -1, lit = -1;
  const lay = (socket, into) => { // the lead from the pad to wherever the plug is now
    const e = k * k * (3 - 2 * k); now.copy(rest).lerp(socket, e); now.y += Math.sin(e * Math.PI) * .05; dir.copy(flat).lerp(into, e).normalize(); plug.position.copy(now); plug.quaternion.setFromUnitVectors(UP, dir); b.copy(now).addScaledVector(dir, -.012); a.copy(b).addScaledVector(dir, -.035); a.y = Math.max(DESK + .004, a.y - .01 * e);
    const mid = V((root.x + a.x) / 2 + .03, Math.max(DESK + .004, (root.y + a.y) / 2 - .012 * e), (root.z + a.z) / 2), g = tube([root, mid, a.clone(), b.clone()], 26, .0032); lead.geometry.dispose(); lead.geometry = g;
  };
  return {
    x: 0, z: 0, body: [group, lead, plug],
    place(x, z, tall) { this.x = x; this.z = z; group.position.set(x, DESK, z); root.set(x + .073, DESK + .005, z - .012); rest.set(x + .1, DESK + .0085, z - .085); if (mains) { mains.geometry.dispose(); scene.remove(mains); } const w = DESK + .0042, s = tall ? [[-.075, 0], [-.095, -.09], [-.075, -.3], [-.06, -.62]] : [[-.07, -.02], [-.092, -.12], [-.085, -.3], [-.03, -.46], [.0, -.66]]; mains = new T.Mesh(tube(s.map(([p, q]) => V(x + p, w, z + q)), 60, .0034), cord); scene.add(mains); k = 0; last = -1; lay(rest, flat); },
    /* in = should the plug be in; socket and into say where and which way; level 0 to 1 */
    tick(dt, inn, socket, into, level, t) {
      k += Math.max(-dt / .55, Math.min(dt / .8, (inn ? 1 : 0) - k)); if (k > 0 || last !== 0) { lay(socket, into); last = k; }
      const n = Math.floor(level * 12), beat = k > .99 && level < 1 ? Math.floor(t * 1.6) % 2 : 0; if (lit !== n * 2 + beat) { lit = n * 2 + beat; dots.forEach((d, i) => { d.material = i < n + beat ? light : off; }); } glowMat.opacity = k > .99 ? .16 + .1 * Math.sin(t * 2.4) : Math.max(0, glowMat.opacity - dt);
    },
    get plugged() { return k > .99; },
  };
}
