/* Infrastructure Observatory: five tiers, one request. mountObservatory(root) is self-contained. */
import { THREE, Kit, TONE, calm, createStudio, supported, conduit, route, smooth, themeName } from "./studio.js";
import * as M from "./modules.js";
import { Timeline } from "./timeline.js";

export const TIERS = {
  edge: { name: "Network edge", note: "Where names become addresses and traffic enters the network." },
  security: { name: "Security and ingress", note: "Every request is shaped and checked before it reaches any code." },
  compute: { name: "Compute", note: "Private servers and containers that do the actual work." },
  data: { name: "Data", note: "The system of record, copied to standby machines." },
  observe: { name: "Observability", note: "Logs, metrics and alarms from every tier, collected in one place." },
};
/* Latencies are typical-looking figures for a teaching model, not measurements. */
export const NODES = {
  route53: { tier: "edge", name: "Route 53", role: "Turns the domain name into the address of the load balancer. It answers first, before any request is sent.", ms: 18, facts: [["Type", "DNS, global"], ["Fails to", "Healthy region"]], step: "The name is looked up" },
  igw: { tier: "edge", name: "Internet gateway", role: "The network's front door. It connects the public subnets to the internet and holds no logic of its own.", ms: 1, facts: [["Scope", "Whole VPC"], ["Scaling", "Managed by AWS"]], step: "The request enters the network" },
  alb: { tier: "edge", name: "Load balancer", role: "Ends the TLS connection, checks which targets are healthy and shares requests between them.", ms: 3, facts: [["Spread", "Two zones"], ["Health check", "Every 15 s"]], step: "A healthy target is chosen" },
  api: { tier: "security", name: "API / Ingress", role: "Matches the route, checks the shape of the request and applies rate limits.", ms: 5, facts: [["Route", "POST /orders"], ["Rejects with", "400 or 429"]], step: "Route and body are validated" },
  iam: { tier: "security", name: "IAM", role: "Decides what the caller and the workload may do. Access is denied unless a policy allows it.", ms: 2, facts: [["Model", "Least privilege"], ["Default", "Deny"]], step: "Permission is checked" },
  compute: { tier: "compute", name: "App servers", role: "Application servers in a private subnet. The group adds or removes machines as load changes.", ms: 12, facts: [["Subnet", "Private"], ["Scaling", "On CPU load"]], step: "The application takes over" },
  containers: { tier: "compute", name: "Containers", role: "Small isolated services that run the order logic and can be replaced one at a time.", ms: 21, facts: [["Rollout", "One at a time"], ["Restart", "Automatic"]], step: "Order logic runs" },
  rds: { tier: "data", name: "RDS cluster", role: "The primary database takes writes. Standby copies follow it and can take over if it fails.", ms: 7, facts: [["Layout", "Primary, two standbys"], ["Backups", "Automatic"]], step: "The order is written and copied" },
  cloudwatch: { tier: "observe", name: "CloudWatch", role: "Receives logs and metrics from every tier. It never holds a request up.", ms: 0, facts: [["Path", "Alongside the request"], ["Alerts", "On error rate"]], step: "The trace is recorded" },
};
const ORDER = Object.keys(NODES), total = ORDER.reduce((s, id) => s + NODES[id].ms, 0);

/* The Lab page card: the same model, running requests by itself. Its controls stay off the page, because the whole card is a link. */
export function mountCard(root) {
  if (!supported() || calm.matches || !matchMedia("(min-width: 900px) and (pointer: fine)").matches) return null; // the still picture stays
  const ui = document.createElement("div"); ui.innerHTML = '<div data-labels></div><div data-panel></div><p data-caption></p><button data-run></button><div data-steps></div><div data-tiers></div><button data-reset></button><button data-in></button><button data-out></button>';
  const lab = mountObservatory(root, ui); setInterval(() => { if (root.isConnected && lab.timeline.state === "idle") lab.simulate(); }, 9000); return lab;
}
export function mountObservatory(root, ui = null) {
  const $ = (s) => root.querySelector(s) || ui?.querySelector(s), canvas = $("canvas"), layer = $("[data-labels]"), panel = $("[data-panel]"), caption = $("[data-caption]"), run = $("[data-run]");
  const timeline = new Timeline(); let S = null, chosen = null, tier = null, hover = null, stepAt = -1, state = "Ready";

  /* ----- panel and step strip: plain page content, so they also work without 3D ----- */
  const strip = $("[data-steps]"); strip.replaceChildren(); strip.inert = false; // the page arrives with a still copy, so nothing jumps
  ORDER.forEach((id, i) => { const b = document.createElement("button"); b.type = "button"; b.dataset.node = id; b.innerHTML = `<i>${i + 1}</i><span>${NODES[id].name}</span>`; b.onclick = () => choose(id, true); strip.append(b); });
  const tiers = $("[data-tiers]"); tiers.replaceChildren(); tiers.inert = false;
  [["all", { name: "All tiers" }], ...Object.entries(TIERS)].forEach(([id, t]) => { const b = document.createElement("button"); b.type = "button"; b.dataset.tier = id; b.textContent = t.name; b.setAttribute("aria-pressed", id === "all"); b.onclick = () => chooseTier(id === "all" ? null : id); tiers.append(b); });
  const status = (id) => { const at = ORDER.indexOf(id); if (stepAt < 0) return ["Healthy", "ok"]; if (at === stepAt) return ["Handling the request", "live"]; return at < stepAt ? ["Done", "ok"] : ["Waiting", "off"]; };
  function draw() {
    let html = "";
    if (chosen) { const n = NODES[chosen], [t, c] = status(chosen); html = `<p class="lab-kicker">${TIERS[n.tier].name}</p><h2>${n.name}</h2><p class="lab-status is-${c}"><i></i>${t}</p><p>${n.role}</p><dl><div><dt>Latency</dt><dd>${n.ms ? n.ms + " ms" : "No delay added"}</dd></div>${n.facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>${n.ms ? `<p class="lab-share"><b style="width:${Math.max(2, n.ms / total * 100)}%"></b></p><p class="lab-fine">${Math.round(n.ms / total * 100)}% of the ${total} ms request. Example figures.</p>` : `<p class="lab-fine">Example figures.</p>`}<div class="lab-actions"><button type="button" data-act="focus">Focus camera</button><button type="button" data-act="clear">Close</button></div>`; }
    else if (tier) { const t = TIERS[tier], ids = ORDER.filter((id) => NODES[id].tier === tier); html = `<p class="lab-kicker">Tier</p><h2>${t.name}</h2><p>${t.note}</p><ul class="lab-list">${ids.map((id) => `<li><button type="button" data-go="${id}"><span>${NODES[id].name}</span><em>${NODES[id].ms ? NODES[id].ms + " ms" : "async"}</em></button></li>`).join("")}</ul>`; }
    else html = `<p class="lab-kicker">Overview</p><h2>One request, five tiers</h2><p>Select any device to see what it does, or send a request through the whole system.</p><dl><div><dt>Request path</dt><dd>${ORDER.length} stops</dd></div><div><dt>Time in system</dt><dd>${total} ms</dd></div><div><dt>Status</dt><dd>${state}</dd></div></dl><p class="lab-fine">A teaching model with example figures. It is not connected to a live AWS account.</p>`;
    panel.innerHTML = html; panel.querySelector('[data-act="focus"]')?.addEventListener("click", () => focus(chosen)); panel.querySelector('[data-act="clear"]')?.addEventListener("click", () => choose(null)); panel.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => choose(b.dataset.go, true)));
    strip.querySelectorAll("button").forEach((b, i) => { b.setAttribute("aria-pressed", b.dataset.node === chosen); b.className = stepAt < 0 ? "" : i < stepAt ? "is-done" : i === stepAt ? "is-live" : ""; });
    tiers.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", (b.dataset.tier === "all" ? null : b.dataset.tier) === tier));
  }
  function choose(id, go = false) { chosen = id; if (id) tier = null; draw(); S?.light(); if (id && go) focus(id); }
  function chooseTier(id) { tier = id; chosen = null; draw(); S?.light(); if (S) id ? S.focusTier(id) : S.studio.reset(); }
  const focus = (id) => S?.focus(id);

  /* ----- the request ----- */
  function simulate() {
    if (timeline.state !== "idle") { timeline.cancel(); finish("Stopped"); return; }
    chosen = tier = null; state = "Running"; run.textContent = "Stop"; S?.begin();
    const steps = []; ORDER.forEach((id, i) => { steps.push({ d: i ? 1.15 : .5, on() { if (i) S?.travel(i - 1, 0); }, run: (k) => i && S?.travel(i - 1, smooth(k)), off() { if (i) S?.arrive(i - 1); } }, { d: 1.15, on() { stepAt = i; caption.innerHTML = `<b>${i + 1} of ${ORDER.length}</b> ${NODES[id].name}. ${NODES[id].step}.`; S?.work(id, true); draw(); }, off() { S?.work(id, false); } }); });
    timeline.play(steps, () => finish("Complete")); draw(); S?.studio.wake(); if (!S) tickPlain();
  }
  function finish(word) { state = word; stepAt = word === "Complete" ? ORDER.length : -1; run.textContent = word === "Complete" ? "Simulate again" : "Simulate request"; caption.innerHTML = word === "Complete" ? `<b>200 OK</b> The order is saved. ${total} ms end to end, and CloudWatch has the trace.` : "Request stopped."; S?.end(word === "Complete"); draw(); }
  let plain = 0; function tickPlain() { let last = performance.now(); clearInterval(plain); plain = setInterval(() => { const n = performance.now(); timeline.tick((n - last) / 1000); last = n; if (timeline.state === "idle") clearInterval(plain); }, 60); }
  run.addEventListener("click", simulate);

  if (!supported()) { root.classList.add("is-plain"); draw(); return (root.lab = { simulate, choose, timeline }); }

  /* ----- the model ----- */
  function build() {
    const wide = () => !ui && matchMedia("(min-width: 1100px)").matches;
    const studio = createStudio({ canvas, layer, floor: 15, shadow: 14, shift: () => (wide() ? [184, 0] : [0, 0]), view: { target: [1.1, 1.55, .1], r: 32, th: .6, ph: 1.03, min: 7, max: 46, pan: 9, near: 13, far: 43, aspect: 1.62 } });
    const { scene } = studio, top = [4.1, 2.85, 1.6, .35], zed = [-5.25, -1.75, 1.75, 5.25], W = 14.6, D = 3.4, at = {}, dev = {}, tierOf = ["edge", "security", "compute", "data"];
    /* terraces */
    const decks = []; const plate = (text) => { const c = document.createElement("canvas"); c.width = 1024; c.height = 96; const g = c.getContext("2d"); g.fillStyle = "#e7dfcd"; g.font = "500 46px 'Space Grotesk', sans-serif"; g.letterSpacing = "3px"; g.textBaseline = "middle"; g.fillText(text, 6, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .95, depthWrite: false }); };
    tierOf.forEach((id, i) => {
      const k = new Kit(), y = top[i], z = zed[i]; k.box(W, y - .06, D, "dark", 0, y / 2 - .03, z, .08); k.box(W + .06, .16, D + .02, "body", 0, y - .08, z, .06); k.box(W - .5, .02, D - .5, "dark", 0, y + .004, z, .008); k.box(W - .9, .014, .03, "trim", 0, y + .012, z + D / 2 - .2, 0);
      if (y > 1) { for (const s of [-1, 1]) for (let q = 0; q < Math.floor(y / .22) - 4; q++) k.box(.03, .07, D - .9, "body", s * (W / 2 + .005), .3 + q * .22, z, .012); } if (!i) for (let q = 0; q < 34; q++) k.box(.2, y - 1, .04, "body", (q - 16.5) * .4, y / 2 - .05, z - D / 2, .015);
      k.bake(); scene.add(k.group); studio.kits.push(k); decks.push(k); k.power = k.powerTo = .3;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(5.6, .525), plate(TIERS[id].name)); p.position.set(-W / 2 + 3.15, y - .46 > .1 ? y - .46 : y - .19, z + D / 2 + .012); if (i < 2) { p.scale.setScalar(.86); p.position.x = i ? .75 : 1.1; } if (i === 3) { p.scale.setScalar(.5); p.position.x = -W / 2 + 1.75; } scene.add(p);
      if (y > 1) { const q = p.clone(); q.scale.setScalar(.62); q.rotation.y = Math.PI / 2; q.position.set(W / 2 + .035, y - .42, z + .02); scene.add(q); }
    });
    studio.blob(0, 0, 26, 24, .015, .85); studio.blob(9.9, -4.2, 5, 5, .016, .8);
    /* devices */
    const put = (id, d, x, i, turn = 0) => { d.kit.group.position.set(x, i < 0 ? 0 : top[i], i < 0 ? -4.2 : zed[i]); d.kit.group.rotation.y = turn; scene.add(d.kit.group); studio.kits.push(d.kit); dev[id] = d; const p = d.kit.group.position, [w, dp] = d.kit.size; at[id] = p.clone(); if (i >= 0) studio.blob(p.x + .1, p.z + .1, w * 1.5, dp * 1.6, p.y + .03, .75);
      studio.target(id, new THREE.Box3(new THREE.Vector3(p.x - w / 2, p.y, p.z - dp / 2), new THREE.Vector3(p.x + w / 2, p.y + d.h, p.z + dp / 2)));
      const el = document.createElement("button"); el.type = "button"; el.className = "lab-label"; el.innerHTML = `<b>${NODES[id].name}</b><span>${NODES[id].ms ? NODES[id].ms + " ms" : "async"}</span>`; el.onclick = () => choose(id, true); el.onpointerenter = () => { hover = id; light(); }; el.onpointerleave = () => { hover = null; light(); }; d.label = studio.label(el, new THREE.Vector3(p.x, p.y + d.h + .22, p.z), 1 + (ORDER.indexOf(id) % 2)); };
    put("route53", M.route53(), -4.9, 0); put("igw", M.gateway(), 0, 0); put("alb", M.balancer(), 4.8, 0); put("api", M.apiGateway(1), 3.4, 1); put("iam", M.iam(), -3.2, 1); put("compute", M.compute(), -3.2, 2); put("containers", M.containers(), 3.2, 2); put("rds", M.rds(), 0, 3); put("cloudwatch", M.tower(7.4), 9.9, -1);
    /* conduits */
    const Y = .14, half = (id, a) => dev[id].kit.size[a] / 2, edge = (i) => zed[i] + D / 2 + .05;
    const flat = (a, b) => { const s = Math.sign(at[b].x - at[a].x), y = at[a].y + Y, z = at[a].z; return route([[at[a].x + s * half(a, 0), y, z], [at[b].x - s * half(b, 0), y, z]]); };
    const down = (a, b, i, xa = at[a].x, xb = at[b].x) => { const y0 = top[i] + Y, y1 = top[i + 1] + Y, e = edge(i) + .1; return route([[xa, y0, at[a].z + half(a, 1)], [xa, y0, e], [xa, y1, e], ...(Math.abs(xa - xb) > .1 ? [[xa, y1, e + .24], [xb, y1, e + .24]] : []), [xb, y1, at[b].z - half(b, 1)]], .16); };
    const cw = at.cloudwatch, main = [flat("route53", "igw"), flat("igw", "alb"), down("alb", "api", 0), flat("api", "iam"), down("iam", "compute", 1), flat("compute", "containers"), down("containers", "rds", 2, at.containers.x, 1.65), route([[half("rds", 0), top[3] + Y, zed[3]], [cw.x, top[3] + Y, zed[3]], [cw.x, top[3] + Y, cw.z + 1]], .6)].map((c) => conduit(scene, c));
    const arm = new Kit(), sense = [0, 1, 2].map((i) => { const y = top[i] - .5, z = zed[i], tx = cw.x - .78; arm.box(.24, .34, .5, "metal", W / 2 + .1, y, z, .05); arm.box(.06, .06, .3, "brass", W / 2 + .22, y, z, .02); const zt = cw.z + (i - 1) * .34; return conduit(scene, route([[W / 2 + .2, y, z], [8.25 + i * .12, y, z], [8.25 + i * .12, y, zt], [tx, y, zt]], .4), { r: .022 }); }); arm.bake(); scene.add(arm.group); studio.kits.push(arm);
    studio.conduits.push(...main, ...sense);
    const packet = studio.packet(); packet.tone(TONE.live); let sending = -1, echo = [];
    /* light: what is selected, hovered or running decides how bright everything is */
    function light() {
      const focusId = chosen || hover, set = tier ? ORDER.filter((id) => NODES[id].tier === tier) : focusId ? [focusId] : null, running = timeline.state !== "idle";
      ORDER.forEach((id, i) => { const on = set?.includes(id), done = stepAt > i, live = stepAt === i; dev[id].label.top = on || live ? 1 : 0; dev[id].label.el.classList.toggle("is-on", !!on || live); dev[id].kit.light(running ? (live ? TONE.live : done ? TONE.ok : TONE.gold) : TONE.gold, live ? 1.5 : on ? 1.25 : running && !done ? .25 : set ? .3 : .6); dev[id].kit.dimTo = tier && !on ? .45 : 0; });
      decks.forEach((k, i) => { k.light(TONE.gold, tier === tierOf[i] ? 1.1 : .28); });
      main.forEach((c, i) => { const touch = set && (set.includes(ORDER[i]) || set.includes(ORDER[i + 1])); if (running || stepAt >= ORDER.length) { const done = stepAt > i || i < sending; c.set(done ? TONE.ok : TONE.gold, done ? .5 : .1, 0); } else c.set(TONE.gold, touch ? .55 : set ? .09 : .2, touch ? 1.5 : set ? .12 : .7); });
      sense.forEach((c) => { const on = set?.includes("cloudwatch"); c.set(TONE.cool, on ? .5 : .14, on ? 1.2 : running ? .5 : .35); }); studio.wake();
    }
    const busy = (id, v) => { const d = dev[id]; d.busy?.(v ? 1 : 0); d.state?.(v ? "busy" : "idle"); if (id === "iam") d.open(v); if (id === "cloudwatch" && v) d.bump(); };
    studio.onPick((id) => choose(id)); studio.onHover((id) => { hover = id; light(); });
    studio.onFrame((dt, t) => { timeline.tick(dt); ORDER.forEach((id) => dev[id].tick?.(dt, t)); echo = echo.filter((e) => { e.k += dt / .9; if (e.k >= 1) { e.c.u.head.value = -1; dev.cloudwatch.bump(); return false; } e.c.u.head.value = e.k; return true; }); });
    studio.lost = () => { timeline.cancel(); root.classList.add("is-plain"); S = null; };
    const TH = { route53: .35, igw: .3, alb: .5, api: .45, iam: .2, compute: .2, containers: .5, rds: .35, cloudwatch: .8 };
    S = { studio, light, dev, focus(id) { const p = at[id], h = dev[id].h; studio.focus(new THREE.Vector3(p.x, p.y + h * .45, p.z), id === "cloudwatch" ? 22 : id === "rds" ? 14 : 11.5, TH[id], 1.12); }, focusTier(id) { if (id === "observe") return S.focus("cloudwatch"); const i = tierOf.indexOf(id); studio.focus(new THREE.Vector3(0, top[i] + .7, zed[i]), 21, .28, 1.05); },
      begin() { studio.reset(); sending = -1; stepAt = 0; light(); }, travel(i, k) { if (sending !== i) { sending = i; light(); } packet.show(true); packet.at(main[i].curve, k); main[i].u.head.value = k; }, arrive(i) { main[i].u.head.value = -1; packet.show(false); },
      work(id, v) { busy(id, v); light(); if (!v) { const i = tierOf.indexOf(NODES[id].tier); if (i >= 0 && i < 3) echo.push({ c: sense[i], k: 0 }); } }, end(ok) { packet.show(false); main.forEach((c) => { c.u.head.value = -1; }); ORDER.forEach((id) => busy(id, false)); sending = -1; light(); if (ok) setTimeout(() => { if (timeline.state === "idle") { stepAt = -1; light(); draw(); } }, 6000); } };
    studio.start(); light(); root.classList.add("is-ready"); root.lab = { studio, timeline, choose, chooseTier, simulate, S };
    $("[data-reset]").onclick = () => { choose(null); chooseTier(null); }; $("[data-in]").onclick = () => studio.zoom(.8); $("[data-out]").onclick = () => studio.zoom(1.25);
  }
  draw(); try { build(); } catch (e) { console.error(e); root.classList.add("is-plain"); S = null; }
  return root.lab;
}
