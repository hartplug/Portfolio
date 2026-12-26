/* Infrastructure Observatory: the request plant. Every capsule is one request; every machine is one AWS service. mountObservatory(root) is self-contained. */
import { THREE, TONE, calm, createStudio, supported, conduit, route, smooth, clamp } from "./studio.js";
import { breathe } from "./breathe.js";
import * as P from "./plant-parts.js";
import { hall, bloom } from "./plant-hall.js";
import { Timeline } from "./timeline.js";
import { TIERS, NODES } from "./plant-data.js";
const ORDER = Object.keys(NODES), total = ORDER.reduce((s, id) => s + NODES[id].ms, 0), TY = P.TY;
/* the three traffic levels: seconds between requests, servers switched on, plant speed */
const LOADS = { quiet: { name: "Quiet", every: 3, on: 2, rate: .35, flow: .16, ms: .3 }, normal: { name: "Normal", every: 1.35, on: 3, rate: 1, flow: .42, ms: .38 }, rush: { name: "Rush hour", every: .55, on: 4, rate: 2.1, flow: .86, ms: .55 } };

export function mountCard(root) { // the Lab page card: the same plant, running by itself
  if (!supported() || calm.matches || !matchMedia("(min-width: 900px) and (pointer: fine)").matches) return null;
  const ui = document.createElement("div"); ui.innerHTML = '<div data-labels></div><div data-panel></div><p data-caption></p><button data-run></button><div data-steps></div><div data-tiers></div><button data-reset></button><button data-in></button><button data-out></button>'; return mountObservatory(root, ui);
}
export function mountObservatory(root, ui = null) {
  const $ = (s) => root.querySelector(s) || ui?.querySelector(s), canvas = $("canvas"), layer = $("[data-labels]"), panel = $("[data-panel]"), caption = $("[data-caption]"), run = $("[data-run]"), meters = $("[data-meters]"), fail = $("[data-fail]"), follow = $("[data-follow]");
  const timeline = new Timeline(); let S = null, chosen = null, tier = null, hover = null, stepAt = -1, state = "Running", load = "normal", timer = 0;
  const say = (h, c = "") => { caption.innerHTML = h; caption.className = "lab-caption " + c; };

  /* ----- panel and buttons: plain page content, so they also work without 3D ----- */
  const strip = $("[data-steps]"); strip.replaceChildren(); strip.inert = false;
  ORDER.forEach((id, i) => { const b = document.createElement("button"); b.type = "button"; b.dataset.node = id; b.innerHTML = `<i>${i + 1}</i><span>${NODES[id].name}</span>`; b.onclick = () => choose(id, true); strip.append(b); });
  const tiers = $("[data-tiers]"); tiers.replaceChildren(); tiers.inert = false;
  [["all", { name: "Whole plant" }], ...Object.entries(TIERS)].forEach(([id, t]) => { const b = document.createElement("button"); b.type = "button"; b.dataset.tier = id; b.textContent = t.name; b.setAttribute("aria-pressed", id === "all"); b.onclick = () => chooseTier(id === "all" ? null : id); tiers.append(b); });
  const status = (id) => { if (id === "compute" && S?.dev.compute.down >= 0) return ["One server being replaced", "fail"]; const at = ORDER.indexOf(id); if (stepAt < 0) return ["Running", "ok"]; if (at === stepAt) return ["Handling your request", "live"]; return at < stepAt ? ["Done", "ok"] : ["Waiting for your request", "off"]; };
  function draw() {
    let html = "";
    if (chosen) { const n = NODES[chosen], [t, c] = status(chosen); html = `<p class="lab-kicker">${TIERS[n.tier].name}</p><h2>${n.name}</h2><p class="lab-status is-${c}"><i></i>${t}</p><p>${n.role}</p><p class="lab-machine"><b>In the plant</b> ${n.machine}</p><dl><div><dt>Latency</dt><dd>${n.ms ? n.ms + " ms" : "No delay added"}</dd></div>${n.facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl><p class="lab-fine">Example figures.</p><div class="lab-actions"><button type="button" data-act="focus">Focus camera</button><button type="button" data-act="clear">Close</button></div>`; }
    else if (tier) { const t = TIERS[tier], ids = ORDER.filter((id) => NODES[id].tier === tier); html = `<p class="lab-kicker">Tier</p><h2>${t.name}</h2><p>${t.note}</p><ul class="lab-list">${ids.map((id) => `<li><button type="button" data-go="${id}"><span>${NODES[id].name}</span><em>${NODES[id].ms ? NODES[id].ms + " ms" : "async"}</em></button></li>`).join("")}</ul>`; }
    else html = `<p class="lab-kicker">Overview</p><h2>Every capsule is a request</h2><p>Watch them pass through nine machines, or send your own. Select a machine to see its job.</p><dl><div><dt>Request path</dt><dd>${ORDER.length} stops</dd></div><div><dt>Time in system</dt><dd>${total} ms</dd></div><div><dt>Status</dt><dd>${state}</dd></div></dl><p class="lab-fine">A simulation with example figures, slowed down so you can see it. It is not connected to a live AWS account.</p>`;
    panel.innerHTML = html; panel.querySelector('[data-act="focus"]')?.addEventListener("click", () => S?.focus(chosen)); panel.querySelector('[data-act="clear"]')?.addEventListener("click", () => { choose(null); S?.studio.reset(); }); panel.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => choose(b.dataset.go, true)));
    strip.querySelectorAll("button").forEach((b, i) => { b.setAttribute("aria-pressed", b.dataset.node === chosen); b.className = stepAt < 0 ? "" : i < stepAt ? "is-done" : i === stepAt ? "is-live" : ""; });
    tiers.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", (b.dataset.tier === "all" ? null : b.dataset.tier) === tier));
  }
  function choose(id, go = false) { chosen = id; if (id) tier = null; draw(); S?.light(); if (id && go) S?.focus(id); }
  function chooseTier(id) { tier = id; chosen = null; draw(); S?.light(); if (S) id ? S.focusTier(id) : S.studio.reset(); }
  root.querySelectorAll("[data-load] button").forEach((b) => { b.onclick = () => { load = b.dataset.level; root.querySelectorAll("[data-load] button").forEach((q) => q.setAttribute("aria-pressed", q === b)); S?.setLoad(load); const L = LOADS[load]; if (timeline.state === "idle") say(`<b>${L.name}.</b> ${load === "rush" ? "Traffic jumps, so a fourth server is switched on and every machine speeds up." : load === "quiet" ? "Traffic drops, so two servers are switched off to save money." : "Three servers share the traffic."}`); }; });
  if (fail) fail.onclick = () => S?.failServer();

  /* ----- one tracked request ----- */
  function simulate() {
    if (timeline.state !== "idle") { timeline.cancel(); finish("Stopped"); return; }
    chosen = tier = null; clearTimeout(timer); run.textContent = "Stop"; S?.begin(); const steps = [];
    ORDER.forEach((id, i) => { steps.push({ d: i ? (i === 5 || i === 7 ? 2.3 : 1.7) : 1.5, on() { S?.travel(i, 0); }, run: (k) => S?.travel(i, k) }, { d: 1.35, on() { stepAt = i; say(`<b>${i + 1} of ${ORDER.length}</b> ${NODES[id].name}. ${NODES[id].step}.`); S?.work(id, true); draw(); }, off() { S?.work(id, false); } }); });
    timeline.play(steps, () => finish("Complete")); draw(); S?.studio.wake(); if (!S) tickPlain();
  }
  function finish(word) { const ok = word === "Complete"; stepAt = ok ? ORDER.length : -1; run.textContent = ok ? "Send another" : "Send a request"; say(ok ? `<b>200 OK</b> The order is saved. ${total} ms end to end, and CloudWatch has the trace.` : "Request stopped. The plant keeps running.", ok ? "is-ok" : ""); S?.end(ok); draw(); if (ok) timer = setTimeout(() => { if (timeline.state === "idle") { stepAt = -1; S?.light(); draw(); } }, 6000); }
  let plain = 0; function tickPlain() { let last = performance.now(); clearInterval(plain); plain = setInterval(() => { const n = performance.now(); timeline.tick((n - last) / 1000); last = n; if (timeline.state === "idle") clearInterval(plain); }, 60); }
  run.addEventListener("click", simulate);
  if (!supported()) { root.classList.add("is-plain"); draw(); return (root.lab = { simulate, choose, timeline }); }

  async function build() { // in small steps: the page stays free in between
    const wide = () => !ui && matchMedia("(min-width: 1100px)").matches, tops = [4.65, 3.15, 1.65, .15], zed = [-7.5, -2.6, 2.3, 7.2], W = 17.2, D = 4.7, E = 10, tierOf = ["edge", "security", "compute", "data"];
    const studio = createStudio({ canvas, layer, floor: 15, shadow: 20, shift: () => (wide() ? [184, 0] : [0, 0]), view: { target: [ui ? 2.7 : 3.5, 2.7, .6], r: ui ? 32 : 32.5, th: .5, ph: 1.13, min: 6, max: 52, pan: 13, near: 13, far: 47, aspect: matchMedia("(max-width: 620px)").matches ? 1.3 : 1.62 } }), { scene, renderer } = studio;
    await breathe(); const place = hall(studio, { tops, zed, W, D }); if (!studio.low) bloom(studio, .42); renderer.toneMappingExposure = 1.12;
    /* machines */
    const at = {}, dev = {}, spots = { route53: [-5.7, 0, P.route53], igw: [0, 0, P.gateway], alb: [5.6, 0, P.balancer], api: [4.3, 1, P.api], iam: [-4.4, 1, P.iam], compute: [-3.6, 2, P.servers], containers: [4.7, 2, P.containers], rds: [0, 3, P.rds], cloudwatch: [14.2, -1, P.tower] };
    for (const [id, [x, i, make]] of Object.entries(spots)) { await breathe(); const d = make(), g = d.kit.group, p = g.position; p.set(x, i < 0 ? 0 : tops[i], i < 0 ? 1 : zed[i]); scene.add(g); studio.kits.push(d.kit); dev[id] = d; at[id] = p.clone(); const [w, dp] = d.kit.size; studio.blob(p.x, p.z, w * 1.35, dp * 1.4, p.y + .03, .7);
      studio.target(id, new THREE.Box3(new THREE.Vector3(p.x - w / 2, p.y, p.z - dp / 2), new THREE.Vector3(p.x + w / 2, p.y + d.h, p.z + dp / 2)));
      const el = document.createElement("button"); el.type = "button"; el.className = "lab-label"; el.innerHTML = `<b>${NODES[id].name}</b><span>${NODES[id].ms ? NODES[id].ms + " ms" : "async"}</span>`; el.onclick = () => choose(id, true); el.onpointerenter = () => { hover = id; light(); }; el.onpointerleave = () => { hover = null; light(); }; d.label = studio.label(el, new THREE.Vector3(p.x, p.y + d.h + .15, p.z), 1 + (ORDER.indexOf(id) % 2)); }

    /* the path. Eight versions: two ways round the balancer, four servers */
    const [a0, a1, a2, a3] = tops.map((t) => t + TY), [z0, z1, z2, z3] = zed, ax = at.alb.x, cx = at.compute.x, HY = tops[2] + P.HEAD, dr = .16, zf = z3 + 1.62, zc = z3 - .05;
    const points = (s, i) => { const x = cx + P.RACKS[i]; return [[-18.4, a0, z0], [ax - 1, a0, z0], [ax - 1, a0, z0 + s], [ax + 1, a0, z0 + s], [ax + 1, a0, z0], [E, a0, z0], [E, a0, z0 + 1.6], [E, a1, z1 - 1.6], [E, a1, z1], [-E, a1, z1], [-E, a1, z1 + 1.6], [-E, a2, z2 - 1.6], [-E, a2, z2], [-7.4, a2, z2], [-7.4, HY, z2], [x - dr, HY, z2], [x - dr, tops[2] + P.DROP, z2], [x + dr, tops[2] + P.DROP, z2], [x + dr, HY, z2], [.35, HY, z2], [.35, a2, z2], [E, a2, z2], [E, a2, z2 + 1.6], [E, a3, zf - 1.6], [E, a3, zf], [.35, a3, zf], [.35, a3, zc], [-.35, a3, zc], [-.35, a3, zf], [-E, a3, zf], [-18.4, a3, zf]]; };
    const STEP = .12, v0 = new THREE.Vector3(), paths = [1, -1].map((s) => [0, 1, 2, 3].map((i) => { const c = route(points(s, i), .95), len = c.getLength(), n = Math.ceil(len / STEP); return { p: c.getSpacedPoints(n), len, u: len / n }; }));
    const spot = (path, d, out) => { const f = clamp(d / path.u, 0, path.p.length - 1.001), i = Math.floor(f); return out.lerpVectors(path.p[i], path.p[i + 1], f - i); }, find = (path, x, y, z) => { v0.set(x, y, z); let b = 0, m = 1e9; path.p.forEach((q, i) => { const d = q.distanceToSquared(v0); if (d < m) { m = d; b = i; } }); return b * path.u; };
    const marks = paths.map((set, q) => set.map((path, i) => [[at.route53.x, a0, z0], [0, a0, z0], [ax, a0, z0 + (q ? -1 : 1)], [at.api.x + .55, a1, z1], [at.iam.x - .1, a1, z1], [cx + P.RACKS[i], tops[2] + P.DROP, z2], [at.containers.x, a2, z2], [0, a3, zc]].map((m) => find(path, ...m)))), headAt = find(paths[0][0], -7.3, HY - .9, z2), exitAt = find(paths[0][0], -4, a3, zf);

    /* glass tubes, brass collars and posts */
    await breathe();
    const tubeKit = new P.Part(); tubeKit.m.glass.opacity = .16; tubeKit.m.glass.color.set(0x9fc4d8); const tube = (pts, floor = true) => { const c = route(pts, .95), len = c.getLength(), T = new THREE.Vector3(0, 1, 0), geo = new THREE.TubeGeometry(Object.assign(new THREE.Curve(), { getPoint: (t, o = new THREE.Vector3()) => o.copy(c.getPointAt(clamp(t))), getPointAt: (t, o = new THREE.Vector3()) => o.copy(c.getPointAt(clamp(t))) }), Math.max(12, Math.round(len * 5)), .215, 16); tubeKit.add(geo, "glass"); const n = Math.max(1, Math.round(len / 1.7)); for (let i = 0; i <= n; i++) { const f = clamp(i / n, .003, .997), p = c.getPointAt(f), m = tubeKit.add(new THREE.TorusGeometry(.225, .032, 8, 24), "brass", p.x, p.y, p.z); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), c.getTangentAt(f)); if (floor && i && i < n && Math.abs(c.getTangentAt(f).y) < .3) { const base = Math.abs(p.x) > W / 2 || p.z > zed[3] + D / 2 ? 0 : tops.find((y) => y < p.y - .5) ?? 0; if (p.y - base < 6) { tubeKit.cyl(.045, p.y - .22 - base, "steel", p.x, (p.y - .22 + base) / 2, p.z); tubeKit.cyl(.13, .05, "metal", p.x, base + .03, p.z); } } } };
    const X = (id, d) => at[id].x + d, down = (s, y1, y2, za, zb, x1, x2) => tube([[x1, y1, za], [s * E, y1, za], [s * E, y1, za + 1.6], [s * E, y2, zb - 1.6], [s * E, y2, zb], [x2, y2, zb]]);
    tube([[-18.4, a0, z0], [X("route53", -1.45), a0, z0]]); tube([[X("route53", 1.45), a0, z0], [X("igw", -1.12), a0, z0]]); tube([[X("igw", 1.12), a0, z0], [X("alb", -1.45), a0, z0]]); down(1, a0, a1, z0, z1, X("alb", 1.45), X("api", 1.85)); tube([[X("api", -1.85), a1, z1], [X("iam", 2.5), a1, z1]]); down(-1, a1, a2, z1, z2, X("iam", -1.45), -7.95);
    tube([[-7.95, a2, z2], [-7.4, a2, z2], [-7.4, HY, z2], [.35, HY, z2], [.35, a2, z2], [X("containers", -2.45), a2, z2]], false); tube([[X("containers", -2.4), a2, z2], [X("containers", -.98), a2, z2]], false); tube([[X("containers", .98), a2, z2], [X("containers", 2.4), a2, z2]], false); down(1, a2, a3, z2, zf, X("containers", 2.45), 1.0); tube([[-1.0, a3, zf], [-18.4, a3, zf]]);
    P.RACKS.forEach((r) => { tubeKit.cyl(.3, .5, "metal", cx + r, HY - .32, z2, "y", 24); tubeKit.cyl(.33, .08, "brass", cx + r, HY - .1, z2, "y", 24); }); for (const [x, y, z] of [[X("iam", 2.5), a1, z1], [-18.3, a0, z0], [-18.3, a3, zf]]) { tubeKit.cyl(.34, .16, "metal", x, y, z, "x"); tubeKit.hoop(.33, .04, "brass", x, y, z, "x"); } tubeKit.cyl(.26, .8, "dark", 0, a3, zf - .02, "x"); tubeKit.cyl(.24, .5, "dark", 0, a3, zf - .3, "z"); tubeKit.bake(); scene.add(tubeKit.group); studio.kits.push(tubeKit); tubeKit.base.glass = new THREE.Color(0x9fc4d8);

    /* cables from every deck to the control tower */
    await breathe();
    const cw = at.cloudwatch, sense = [0, 1, 2, 3].map((i) => { const y = Math.max(.12, tops[i] - .45), z = zed[i] + .6, x = 11.4 + i * .16; return conduit(scene, route([[W / 2, y, z], [x, y, z], [x, .1, z], [x, .1, cw.z + (i - 1.5) * .4], [cw.x - 1.5, .1, cw.z + (i - 1.5) * .4]], .3), { r: .035 }); }); studio.conduits.push(...sense);

    /* the requests */
    const MAX = 90, caps = [], shell = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.135, .24, 5, 14), new THREE.MeshStandardMaterial({ color: 0xd8b46c, metalness: 1, roughness: .3 }), MAX), band = new THREE.InstancedMesh(new THREE.CylinderGeometry(.145, .145, .2, 16), new THREE.MeshBasicMaterial(), MAX), o = new THREE.Object3D(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color(); shell.frustumCulled = band.frustumCulled = false; for (let i = 0; i < MAX; i++) band.setColorAt(i, col.set(TONE.gold)); scene.add(shell, band);
    const packet = studio.packet(); packet.tone(TONE.live); packet.group.children[0].visible = false; const heroBand = new THREE.Mesh(new THREE.CapsuleGeometry(.17, .3, 6, 18), P.glow(TONE.live, 3.4)); heroBand.visible = false; scene.add(heroBand);
    const rej = route([[0, 0, 0], [0, .05, .5], [0, -.75, 1.15], [0, -1.0, 1.35]], .3), near = {}, level = {}; ORDER.forEach((id) => { near[id] = 0; level[id] = 0; });
    let count = 0, refused = 0, wait = 0, side = 0, born = 0, rate = 1, hero = null, idHero = null, alarm = false, heroMark = marks[0][0];
    const L = () => LOADS[load], freeServer = () => { const c = dev.compute, f = [0, 1, 2, 3].filter((i) => c.on[i] && i !== c.down); return f[Math.floor(Math.random() * f.length)] ?? 0; };
    const spawn = (s = 0) => { if (caps.length >= MAX) return; side ^= 1; born++; caps.push({ s, side, rack: freeServer(), stage: 0, bad: born % 9 === 5, fall: -1 }); };
    { const sp = LOADS.normal.every * 3.1; for (let s = paths[0][0].len - 6; s > 0; s -= sp) spawn(s); caps.forEach((c) => { const m = marks[c.side ? 0 : 1][c.rack]; c.stage = m.filter((q) => q <= c.s).length; if (c.stage > 3) c.bad = false; }); }
    function traffic(dt) {
      wait -= dt; if (wait <= 0) { wait = L().every * (.75 + Math.random() * .5); spawn(); } ORDER.forEach((id) => { near[id] = 0; }); dev.compute.use = [0, 0, 0, 0]; let n = 0; const quiet = hero ? .32 : 1;
      for (let i = caps.length - 1; i >= 0; i--) { const c = caps[i], q = c.side ? 0 : 1;
        if (c.fall >= 0) { c.fall += dt * 1.1; if (c.fall >= 1) { caps.splice(i, 1); continue; } rej.getPoint(clamp(c.fall), pa).add(v0.set(at.api.x + .55, a1, z1)); rej.getPoint(Math.min(1, c.fall + .05), pb).add(v0); near.api = 1; }
        else { const path = paths[q][c.rack], m = marks[q][c.rack]; let slow = 1; for (let j = 0; j < 8; j++) { const d = Math.abs(c.s - m[j]); if (d < 3) { const w = Math.exp(-((d / .95) ** 2)); slow = Math.min(slow, 1 - w * .72); near[ORDER[j]] = Math.max(near[ORDER[j]], Math.exp(-((d / 1.7) ** 2))); if (j === 5) dev.compute.use[c.rack] = Math.max(dev.compute.use[c.rack], w); } }
          const was = c.s; c.s += dt * slow * (2.5 + rate * .9); if (was < headAt && c.s >= headAt) c.rack = freeServer(); if (c.stage < 8 && c.s >= m[c.stage]) { if (c.stage === 3 && c.bad) { c.fall = 0; refused++; dev.api.reject(); } if (c.stage === 7) { count++; dev.rds.copy(); dev.cloudwatch.bump(); } if (Math.random() < .5) pulse(c.stage); c.stage++; } if (c.s >= path.len - .2) { caps.splice(i, 1); continue; } spot(path, c.s, pa); spot(path, c.s + .1, pb); }
        o.position.copy(pa); o.quaternion.setFromUnitVectors(up, pb.sub(pa).normalize()); o.updateMatrix(); shell.setMatrixAt(n, o.matrix); band.setMatrixAt(n, o.matrix); band.setColorAt(n, col.set(c.fall >= 0 ? TONE.fail : c.stage > 7 ? TONE.ok : 0xffb84a).multiplyScalar((c.stage > 7 ? 1.7 : 2.3) * quiet)); n++; }
      shell.count = band.count = n; shell.instanceMatrix.needsUpdate = band.instanceMatrix.needsUpdate = band.instanceColor.needsUpdate = true;
    }
    const tierNo = (stage) => tierOf.indexOf(NODES[ORDER[stage]].tier), echo = []; function pulse(stage) { const c = sense[tierNo(stage)]; if (c && !echo.some((e) => e.c === c)) echo.push({ c, k: 0 }); }

    /* light: what is selected, hovered or running decides how bright everything is */
    function light() {
      const f = chosen || hover, set = tier ? ORDER.filter((id) => NODES[id].tier === tier) : f ? [f] : null, going = timeline.state !== "idle";
      ORDER.forEach((id, i) => { const on = set?.includes(id), done = stepAt > i, live = stepAt === i; dev[id].label.top = on || live ? 1 : 0; dev[id].label.el.classList.toggle("is-on", !!on || live); dev[id].label.el.classList.toggle("is-fail", id === "compute" && alarm); dev[id].kit.light(going ? (live ? TONE.live : done ? TONE.ok : TONE.gold) : TONE.gold, live ? 2.4 : on ? 1.8 : .9); dev[id].kit.dimTo = tier && !on ? .5 : 0; });
      place.decks.forEach((k, i) => k.light(TONE.gold, tier === tierOf[i] ? 2 : .8)); sense.forEach((c) => c.set(TONE.cool, set?.includes("cloudwatch") ? .7 : .25, .6)); studio.wake();
    }
    studio.onPick((id) => choose(id)); studio.onHover((id) => { hover = id; light(); });
    let beat = 0, shade = 0; const camAt = new THREE.Vector3();
    studio.onFrame((dt, t) => { if (calm.matches) dt *= .35; timeline.tick(calm.matches ? dt / .35 : dt); rate += (L().rate - rate) * (1 - Math.exp(-dt * 1.2)); traffic(dt); place.tick(dt, t, rate);
      ORDER.forEach((id) => { const w = Math.max(near[id], idHero === id ? 1 : 0); level[id] += (w - level[id]) * (1 - Math.exp(-dt * 7)); if (idHero === "compute") dev.compute.use[hero.rack] = 1; }); level.cloudwatch = idHero === "cloudwatch" ? 1 : .2; ORDER.forEach((id) => dev[id].tick(dt, t, level[id], rate)); for (let i = echo.length - 1; i >= 0; i--) { const e = echo[i]; e.k += dt / 1.1; e.c.u.head.value = e.k >= 1 ? -1 : e.k; if (e.k >= 1) echo.splice(i, 1); }
      if (hero && follow?.checked && !calm.matches) { camAt.copy(heroBand.position); camAt.y += .25; const back = idHero === "cloudwatch"; studio.focus(back ? new THREE.Vector3(cw.x, 4.6, cw.z) : camAt, back ? 21 : 12.5, back ? -.42 : hero.th, 1.16); }
      const c = dev.compute, up2 = c.on.filter((v, i) => v && i !== c.down).length; Object.assign(dev.cloudwatch.data, { flow: L().flow * (.6 + .4 * rate / L().rate), ms: L().ms + (alarm ? .3 : 0), on: c.on.filter(Boolean).length, alarm, bad: c.down });
      if (meters && (beat -= dt) <= 0) { beat = .4; meters.innerHTML = `<span><b>${count}</b> saved</span><span><b>${refused}</b> refused</span><span><b>${up2}</b> of 4 servers</span><span class="${alarm ? "is-fail" : "is-ok"}"><i></i>${alarm ? "Alarm" : "All clear"}</span>`; }
      if (!studio.low && canvas.clientWidth > 700 && (shade = (shade + 1) % 3) === 0) studio.dirtyShadow(); });
    studio.lost = () => { timeline.cancel(); root.classList.add("is-plain"); S = null; };
    const TH = { route53: .35, igw: .75, alb: .4, api: .5, iam: .95, compute: .2, containers: .35, rds: .25, cloudwatch: -.42 }, cable = route([[1, .3, zf], [11.9, .3, zf], [11.9, .3, cw.z], [cw.x - 1.2, .3, cw.z], [cw.x - 1.2, 4, cw.z]], .8);
    S = { studio, light, dev, setLoad(l) { const n = LOADS[l].on, c = dev.compute; for (let i = 0; i < 4; i++) c.on[i] = i < n ? 1 : 0; if (c.down >= 0) { c.on[c.down] = 1; if (l === "rush") return; const extra = [0, 1, 2, 3].filter((i) => i !== c.down); extra.forEach((i, q) => { c.on[i] = q < n ? 1 : 0; }); } light(); },
      failServer() { const c = dev.compute; if (c.down >= 0) return; const i = [1, 0, 2].find((q) => c.on[q]) ?? 0; c.down = i; alarm = true; fail.disabled = true; fail.textContent = "Robot is replacing it"; const spare = c.on.findIndex((v) => !v); if (spare >= 0) c.on[spare] = 1; if (timeline.state === "idle") { say(`<b>Server ${i + 1} failed.</b> New requests go to the healthy servers${spare >= 0 ? `, server ${spare + 1} starts up` : ""}, and the robot arm swaps the broken one.`, "is-fail"); S.focus("compute"); } light(); draw(); c.repair(i, () => { c.down = -1; alarm = false; S.setLoad(load); fail.disabled = false; fail.textContent = "Fail a server"; if (timeline.state === "idle") say(`<b>Server ${i + 1} is healthy again.</b> No request was lost.`, "is-ok"); light(); draw(); }); },
      focus(id) { const p = at[id], h = dev[id].h; studio.focus(new THREE.Vector3(p.x, p.y + h * .48, p.z), id === "cloudwatch" ? 25 : id === "rds" ? 16.5 : ["compute", "containers"].includes(id) ? 14 : 11.5, TH[id], 1.18); }, focusTier(id) { if (id === "observe") return S.focus("cloudwatch"); const i = tierOf.indexOf(id); studio.focus(new THREE.Vector3(0, tops[i] + 1.4, zed[i]), 25, .3, 1.12); },
      begin() { studio.reset(); hero = { rack: freeServer(), th: .5 }; heroMark = marks[0][hero.rack]; stepAt = -1; light(); },
      travel(i, k) { const path = paths[0][hero.rack], e = smooth(k); heroBand.visible = true; packet.show(true); packet.group.children[0].visible = false; if (i < 8) { const a = i ? heroMark[i - 1] : 2, s = a + (heroMark[i] - a) * e; spot(path, s, pa); spot(path, s + .1, pb); hero.th = { 0: .35, 1: .35, 2: .4, 3: .55, 4: .75, 5: .1, 6: .25, 7: .35 }[i]; } else { cable.getPointAt(e, pa); cable.getPointAt(Math.min(1, e + .01), pb); if (e >= .99) pb.set(pa.x, pa.y + 1, pa.z); hero.th = .5; } heroBand.position.copy(pa); packet.group.position.copy(pa); heroBand.quaternion.setFromUnitVectors(up, pb.sub(pa).normalize()); },
      work(id, v) { idHero = v ? id : null; if (v && id === "rds") { dev.rds.copy(); count++; } if (v && id === "cloudwatch") dev.cloudwatch.bump(); light(); }, end(ok) { const was = hero; hero = null; idHero = null; heroBand.visible = false; packet.show(false); if (was && follow?.checked) studio.reset(); light(); } };
    const setOn = LOADS.normal.on; dev.compute.on = [0, 1, 2, 3].map((i) => (i < setOn ? 1 : 0)); light(); clearInterval(plain); root.lab = { studio, timeline, choose, chooseTier, simulate, S, caps, exitAt };
    $("[data-reset]").onclick = () => { choose(null); chooseTier(null); }; $("[data-in]").onclick = () => studio.zoom(.8); $("[data-out]").onclick = () => studio.zoom(1.25);
    await breathe(); await studio.start(); if (S) root.classList.add("is-ready");
  }
  draw(); build().catch((e) => { console.error(e); root.classList.add("is-plain"); S = null; });
  return root.lab;
}
