/* HARTPLUG intro: boot, camera move into the office, live portfolio on the monitor, zoom in, hand over to the real site.
   It never touches the portfolio. It only knows the address in the "Skip intro" link. */
const $ = (id) => document.getElementById(id);
const root = document.documentElement, url = $("portfolio").href, log = $("log"), boot = $("boot"), start = $("start"), enter = $("enter"), canvas = $("office");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const lite = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 600; // phones: a picture of the main page, no second page running
const resting = location.hash === "#idle"; // sent here by js/idle.js after nobody touched the portfolio for a while
const returning = resting || location.hash === "#desk"; // or the Back button from the portfolio
if (resting) root.classList.add("is-resting");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (text) => { $("status").textContent = text; };
const state = (s) => { root.dataset.state = s; };
const line = (name) => { const li = document.createElement("li"), b = document.createElement("b"); li.append(name, b); b.textContent = "…"; log.append(li); return (done) => { b.textContent = done; }; };
const leave = async (instant) => {
  history.replaceState(null, "", "#desk"); // so Back returns to the desk, not the boot screen
  if (!instant) { root.classList.add("is-fading"); await wait(calm ? 30 : 460); }
  location.assign(url);
};

state("boot");
run().catch((error) => { // no WebGL, or something failed: the portfolio is always one click away
  console.warn("3D office unavailable:", error);
  state("fallback"); boot.classList.remove("is-off"); enter.hidden = true;
  say("The 3D office can't run in this browser."); start.textContent = "Open the portfolio"; start.hidden = false;
  start.onclick = () => location.assign(url); start.focus({ preventScroll: true });
});

async function run() {
  const pace = returning || calm ? 0 : 110;
  const engine = line("Display");
  const [THREE, { CSS3DRenderer, CSS3DObject }, { buildOffice, SCREEN }, brand, { makeRig }] = await Promise.all([import("three"), import("./vendor/CSS3DRenderer.js"), import("./office.js?v=134"), import("./brand.js"), import("./explore.js?v=132")]), meeting = import("./robot.js?v=134").catch((e) => { console.warn("Robot unavailable:", e); return null; });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  /* Sharpness: light while the camera flies in, then a step sharper at a time for as long as this machine stays just as smooth */
  const full = Math.min(devicePixelRatio || 1, lite ? 2.6 : 2), LEVELS = [...new Set((lite ? [1.25, 1.6, 2, 2.6] : [1, 1.25, 1.5, 1.75, 2]).map((v) => Math.min(full, v)))].sort((a, b) => a - b);
  let level = lite ? Math.min(1, LEVELS.length - 1) : 0, dpr = LEVELS[level];
  renderer.debug.checkShaderErrors = location.hostname === "localhost" && location.search.includes("shaders"); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  engine("ready");
  // The monitor takes the shape of the visitor's window, so the zoomed-in screen matches the real page exactly.
  const aspect = lite ? 1.6 : Math.min(1.95, Math.max(1.35, innerWidth / innerHeight)), screenW = SCREEN.h * aspect;
  let office = null, percent = 0;
  const making = brand.loadStudio().then(async (art) => ({ art, world: await buildOffice({ screenW, lite, art, progress: (p) => { percent = p; office?.(p + "%"); } }) })); // starts now, alongside the lettering
  making.catch(() => {}); // dealt with where it is awaited
  await wait(pace);

  const type = line("Lettering");
  const sheet = $("fonts"), styled = sheet.dataset.ready ? null : new Promise((r) => sheet.addEventListener("load", r, { once: true }));
  const fonts = Promise.resolve(styled).then(() => Promise.all(['700 100px "Space Grotesk"', '500 40px "DM Mono"', '700 100px Montserrat', '500 40px Montserrat'].map((f) => document.fonts.load(f)))).catch(() => {});
  await Promise.race([fonts, wait(1500)]);
  type("ready"); await wait(pace);

  office = line("Office"); if (percent) office(percent + "%");
  const { art, world } = await making, { scene, screen } = world;
  fonts.then(world.repaint); // the sign may have been painted before its lettering arrived
  { const h = parseFloat(new URLSearchParams(location.search).get("hour")); if (h >= 0) world.sky.at(h); const s = new URLSearchParams(location.search).get("sky"); if (["aurora", "meteors", "fireworks", "birds"].includes(s)) world.sky.show(s); } // ?hour=21 shows the office at that hour
  world.reflections(renderer);
  office("built"); await wait(pace);

  const nextShape = () => { if (alive) { alive.next(); return; } try { const all = [...site.element.firstChild.contentDocument.querySelectorAll(".li-states button")], at = all.findIndex((b) => b.getAttribute("aria-pressed") === "true" || b.getAttribute("aria-current") === "true"); all[(at + 1) % all.length].click(); } catch { /* phones show a picture on the monitor, so nothing changes there */ } }; // when he presses Enter
  /* The robot who lives on the desk. If he can't be made, the office carries on without him. */
  const bubble = $("bubble"), says = $("says"), choices = $("choices"), headAt = new THREE.Vector3(), edge = new THREE.Vector3(); let held = null; let robot = null, chasing = false, chase = 0, speed = 0; const prey = new THREE.Vector3(), spy = new THREE.Vector3();
  try { robot = (await meeting)?.makeRobot(THREE, scene, { calm, touch: lite, sky: world.sky, lamp: world.lamp, gone: world.gone, enter: nextShape, turnTo: (deg, along) => { if (rig.on && !along) return; if (rig.on) homeward(); face(-deg / 180 * Math.PI); chasing = !!along && !!robot?.far; } }); } catch (e) { console.warn("Robot unavailable:", e); }
  const speak = () => {
    const roam = rig.on, docked = !!spin && round > .25 || round > .3 && spun && performance.now() - freed < 3200; const words = docked ? robot.words : outside > .15 || robot.state.away && (robot.top(headAt).project(camera), headAt.z > 1 || Math.abs(headAt.x) > 1.1 || Math.abs(headAt.y) > 1.2) || (round > .3 || roam) && robot.top(headAt).project(camera) && (headAt.z > 1 || Math.abs(headAt.x) > 1 || Math.abs(headAt.y) > 1.2) ? "" : mode === "desk" || mode === "fly" ? robot.words : ""; bubble.classList.toggle("is-on", !!words); const asks = !!words && mode === "desk" && robot.asking && outside === 0 && !roam; if (choices.hidden === asks) { if (!asks && choices.contains(document.activeElement)) canvas.focus?.({ preventScroll: true }); choices.hidden = !asks; bubble.classList.toggle("is-asking", asks); root.classList.toggle("is-asked", asks); } if (!words) return;
    if (says.textContent !== words) { says.setAttribute("aria-live", robot.polite ? "polite" : "off"); says.textContent = words; } // only the greeting is read out
    robot.top(headAt).project(camera); const w = bubble.offsetWidth, x = (headAt.x + 1) / 2 * innerWidth, y = (1 - headAt.y) / 2 * innerHeight; let left = Math.min(innerWidth - w - 12, Math.max(12, x - w / 2)), top = y - bubble.offsetHeight - 14, below = false;
    if (asks) { // his question never hides the monitor he points at: beside it, or on narrow screens under him
      edge.set(-screenW / 2 - .03, SCREEN.y, SCREEN.z).project(camera); const free = (edge.x + 1) / 2 * innerWidth - w - 8;
      if (innerWidth / innerHeight < 1) { below = true; left = (innerWidth - w) / 2; top = enter.getBoundingClientRect().top - bubble.offsetHeight - 14; } else left = Math.max(12, Math.min(left, free));
      if (!held || held.w !== innerWidth || held.h !== innerHeight) held = { left, bottom: top + bubble.offsetHeight, w: innerWidth, h: innerHeight, t: performance.now() }; else if (moving() && (held.t = performance.now()) || performance.now() - held.t < 250) { held.left = left; held.bottom = top + bubble.offsetHeight; }
      left = held.left; top = held.bottom - bubble.offsetHeight; // the answers keep still under the pointer, whatever he does
    } else held = null; if (docked) { left = (innerWidth - w) / 2; const b = (home.hidden ? enter : home).getBoundingClientRect(); top = (b.height ? b.top : innerHeight - 74) - bubble.offsetHeight - 16; } bubble.classList.toggle("is-docked", docked);
    bubble.classList.toggle("is-below", below); bubble.style.transform = `translate(${left.toFixed(1)}px, ${Math.max(66, top).toFixed(1)}px)`; bubble.style.setProperty("--tip", `${(x - left).toFixed(1)}px`);
  };

  const camera = new THREE.PerspectiveCamera(35, 1, .02, 40), look = new THREE.Vector3(), middle = new THREE.Vector3(0, SCREEN.y, SCREEN.z);
  const css = lite ? null : new CSS3DRenderer({ element: $("monitor-layer") }), cssScene = new THREE.Scene();
  const from = new THREE.Vector3(), aim = new THREE.Vector3(), desk = new THREE.Vector3(), FOV = 35, half = () => Math.tan(FOV * Math.PI / 360);
  let path, aims;
  let site = null, alive = null, monitorRest = 30, monitorFirst = Promise.resolve(); // the page in the monitor gets the line to itself before the big pictures of the room are fetched
  if (lite) { // dark until the picture of the main page arrives; the drawn screen steps in only if it can't
    screen.material.dispose(); screen.material = new THREE.MeshBasicMaterial({ color: "#07090b", toneMapped: false });
    const show = (map) => { screen.material.map = map; screen.material.color.set("#ffffff"); screen.material.needsUpdate = true; };
    const shapes = import("./shapes.js?v=127").catch((e) => { console.warn("The monitor keeps a still picture:", e); return null; });
    shapes.then(async (kit) => { // the page without its moving shape; the office draws the shape itself, changing just as it does on a computer
      const t = await new THREE.TextureLoader().loadAsync(kit ? "room/monitor-bare.webp?v=127" : "room/monitor.webp?v=94"); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; show(t);
      if (kit) { alive = kit.makeShapes(THREE, screenW, SCREEN.h); alive.group.position.set(0, SCREEN.y, SCREEN.z + .002); scene.add(alive.group); if (location.hostname === "localhost") window.shapes = alive; }
    })
      .catch(() => fonts.then(() => show(welcome(THREE, brand, art))));
  } else {
    const link = line("Portfolio link");
    const holder = document.createElement("div"), frame = document.createElement("iframe");
    holder.className = "site"; holder.style.width = `${Math.round(innerHeight * aspect)}px`; holder.style.height = `${innerHeight}px`;
    frame.title = "Portfolio preview"; frame.tabIndex = -1; frame.setAttribute("inert", ""); frame.referrerPolicy = "no-referrer";
    const loaded = new Promise((r) => frame.addEventListener("load", () => r(true), { once: true }));
    /* The page in the monitor shares this computer with the room: 30 pictures a second at rest, fewer while the camera moves, none while it is out of sight */
    frame.addEventListener("load", () => { try {
      const w = frame.contentWindow, draw = w.requestAnimationFrame.bind(w); let id = 0, last = 0, on = false; const jobs = new Map(), run = (t) => { on = false; if (t - last >= monitorRest) { last = t; const now = [...jobs.values()]; jobs.clear(); for (const f of now) try { f.call(w, t); } catch (e) { console.warn(e); } } if (jobs.size && !on) { on = true; draw(run); } };
      w.requestAnimationFrame = (f) => { jobs.set(++id, f); if (!on) { on = true; draw(run); } return id; }; w.cancelAnimationFrame = (n) => { jobs.delete(n); };
    } catch { /* it simply runs at its own pace */ } });
    const poster = new Image(); poster.className = "site-poster"; poster.alt = ""; poster.crossOrigin = "anonymous"; poster.src = "room/monitor.webp?v=94"; // a picture of the page stands in until the page itself is running
    monitorFirst = Promise.race([loaded, wait(7000)]); loaded.then(() => wait(1300)).then(() => { poster.classList.add("is-off"); setTimeout(() => poster.remove(), 900); });
    frame.src = url; holder.append(frame, poster);
    site = new CSS3DObject(holder); site.position.copy(middle); site.scale.setScalar(SCREEN.h / innerHeight); cssScene.add(site);
    const box = holder; // CSS3DObject sets pointer-events itself; the canvas on top does the clicking
    box.style.pointerEvents = "none";
    size(); css.render(cssScene, camera); // attach the frame so it starts loading
    link("connecting"); loaded.then(() => link("live")); // Start never waits for this: the camera move gives it time
  }

  const noGlow = location.search.includes("noglow"); /*T*/
  /* "Press here": a warm frame around the monitor and rings on the glass, while the robot points at it */
  const beacon = (() => {
    const g = new THREE.Group(), w = screenW / 2 + .012, h = SCREEN.h / 2 + .012, b = .009, box = (o, W, H) => { o.moveTo(-W, -H); o.lineTo(W, -H); o.lineTo(W, H); o.lineTo(-W, H); o.closePath(); return o; }, shape = box(new THREE.Shape(), w + b, h + b); shape.holes.push(box(new THREE.Path(), w, h));
    const mat = () => new THREE.MeshBasicMaterial({ color: "#ff9a4d", transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), frame = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat()), rings = [0, 1].map(() => new THREE.Mesh(new THREE.RingGeometry(.05, .056, 64), mat())); g.add(frame, ...rings); g.position.set(0, SCREEN.y, SCREEN.z + .012); g.renderOrder = 5; for (const o of g.children) o.renderOrder = 5; g.visible = false; scene.add(g); let k = 0, t = 0;
    return { tick(dt, on) { k += ((on ? 1 : 0) - k) * Math.min(1, dt * 5); g.visible = k > .01; if (!g.visible) { t = 0; return; } t += dt; frame.material.opacity = k * (calm ? .8 : .62 + .3 * Math.sin(t * 4.2)); rings.forEach((r, i) => { const u = calm ? .5 * i : (t * .55 + i * .5) % 1; r.scale.setScalar(.35 + u * 1.5); r.material.opacity = k * (1 - u) * .9; }); } };
  })();

  /* Camera */
  function size() {
    const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); css?.setSize(w, h);
    const z = Math.max(2.12, (screenW * 1.16 / 2) / (half() * camera.aspect)), far = Math.max(1, Math.pow(1.45 / camera.aspect, .5)); // tall windows start further back
    scene.fog.near = 12 * far; scene.fog.far = 26 * far;
    desk.set(0, SCREEN.y + .16, SCREEN.z + z);
    path = new THREE.CatmullRomCurve3([[5.6, 6.6, 8.4], [4.3, 3.7, 6.7], [1.9, 2, 4.2]].map((p) => new THREE.Vector3(...p).multiplyScalar(far)).concat(desk.clone()), false, "centripetal");
    aims = new THREE.CatmullRomCurve3([[0, .5, .2], [0, .75, 0], [0, 1.02, -.1], [0, SCREEN.y + .02, SCREEN.z]].map((p) => new THREE.Vector3(...p)));
  }
  /* The visitor's own camera (explore.js). It takes over from whatever is on screen, and hands back by flying to where the desk view would be */
  const rig = makeRig(THREE, { lite, calm, screenW, screen: SCREEN }), seatPose = { at: new THREE.Vector3(), yaw: 0, pitch: 0, fov: 35 }, homeward = () => rig.leave(camera, look, () => seatPose), atSeat = () => camera.position.z > .7 && Math.abs(camera.position.x) < .75 && camera.position.y < 2 && look.clone().sub(camera.position).normalize().dot(middle.clone().sub(camera.position).normalize()) > .93;
  const settle = () => { size(); rig.size(camera.aspect); robot?.place(innerWidth / innerHeight < .9); };
  settle(); addEventListener("resize", settle);

  /* Looking around: the camera circles the monitor. The mouse leans it, dragging (or the arrow keys) turns it further, the wheel steps back. */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), arm = new THREE.Vector3(), ball = new THREE.Spherical(), REST = lite ? 1.12 : 1.4;
  let turn = 0, tilt = 0, yaw = 0, pitch = 0, back = resting && !calm ? .5 : resting ? REST : 1, backTo = resting ? REST : 1, sway = 0, touched = performance.now(), drag = null, dragged = false;
  const awake = () => { touched = performance.now(); };
  /* Turning all the way round. Near the desk the camera circles the monitor; further round it stands in the middle of the room and looks about. round: 0 at the desk, 1 in the room */
  const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, eye = new THREE.Vector3(), ahead = new THREE.Vector3(), front = new THREE.Vector3();
  let toured = false, round = 0, nod = 0, nodTo = 0; const home = $("home"), sides = [$("left"), $("right")];
  const whole = () => world.room.ready;
  /* The robot shows the whole room: one slow turn, easier at the desk, the sofa, the door and the window. Any touch hands the view over. */
  let spin = null, spun = false, freed = -1e9; const PART = 4.7;
  const showRoom = () => { if (mode !== "desk" || !whole() || outTo) return; chasing = false; turn = TAU * Math.round(turn / TAU); yaw = turn + wrap(yaw - turn); tilt = nodTo = 0; spin = { t: 0, from: turn, said: -1 }; toured = true; $("hint").classList.add("is-off"); robot.host(true); };
  const spinOn = (dt) => {
    spin.t += dt; const q = Math.min(4, spin.t / PART), i = Math.min(3, Math.floor(q)), u = q - i; turn = spin.from - (i + u - Math.sin(u * TAU) / TAU * .72) * Math.PI / 2; awake();
    const n = Math.floor(q + .42); if (n !== spin.said) { spin.said = n; const line = ["This is my office. Let’s take a slow look around.", "The sofa corner. This is where ideas start.", "The way in. It’s always good to have visitors!", robot.view, ""][n]; if (line) robot.tell(line, 3.5); }
    if (q >= 4) { turn = spin.from; spin = null; spun = true; $("pick-tour").textContent = "Teleport with me"; turn = TAU * Math.round(turn / TAU) - TAU; robot.host(false, `That’s the whole room! ${lite ? "Tap" : "Click"} the screen to see the work, or teleport with me.`); }
  };
  const takeOver = () => { if (!spin) return; spin = null; spun = true; $("pick-tour").textContent = "Teleport with me"; turn = yaw; freed = performance.now(); robot.host(false); robot.tell("It’s all yours. Drag to look around!", 3); };
  const alone = () => { takeOver(); robot?.stay(); robot?.hush(); }; // the visitor looks around without him: no more questions
  const toMonitor = () => { const d = middle.clone().sub(camera.position), r = d.length(); return look.clone().sub(camera.position).normalize().dot(d.divideScalar(r)) > .9 ? clamp(r, .4, 3.4) : .5; };
  const explore = () => { // from here on the camera is the visitor's
    if (!whole() || mode !== "desk") return false; alone(); chasing = false; if (!rig.on || rig.flying) rig.take(camera, look, toMonitor()); if (outTo) lookOut(false); outside = chase = speed = turn = yaw = tilt = pitch = nod = nodTo = 0; back = backTo = 1; $("hint").classList.add("is-off"); awake(); return true; };
  const turnBy = (dx, dy) => { // dx > 0 looks left
    if (explore()) { rig.turn(dx * 1.45, dy * 1.5); return; }
    alone(); chasing = false; turn += dx; if (!whole()) turn = clamp(turn, lite ? -.5 : -1.1, lite ? .5 : 1.2); tilt = clamp(tilt + dy * 1.7 * (1 - round), -.12, 1.12); nodTo = clamp(nodTo + dy * round * .9, -.55, .5); $("hint").classList.add("is-off"); awake();
  };
  const face = (a) => { chasing = false; turn += wrap(a - turn); nodTo = 0; tilt = 0; awake(); $("hint").classList.add("is-off"); }; // the short way round
  sides.forEach((b, i) => b.addEventListener("click", () => { alone(); if (rig.on) { rig.turn(i ? -Math.PI / 2 : Math.PI / 2, 0); awake(); return; } if (outTo) lookOut(false); chasing = false; const q = Math.PI / 2, d = i ? -1 : 1; turn = (Math.round(turn / q) + d) * q; nodTo = tilt = 0; keyed = true; $("hint").classList.add("is-off"); awake(); }));
  home.addEventListener("click", () => { alone(); if (rig.on) homeward(); face(0); enter.hidden = false; });
  /* The door: come close to it and it opens a little, with a word before you go */
  const card = $("goodbye"); let cardOn = false, waved = -1e9, nearDoor = false, keyed = false;
  const goodbye = (on, focus) => { if (cardOn === on) return; cardOn = on; card.classList.toggle("is-on", on); card.inert = !on; world.room.open(on ? 1 : nearDoor ? .4 : 0); if (!on) waved = performance.now(); if (on && focus) card.querySelector("a").focus({ preventScroll: true }); };
  const atDoor = (near) => { if (near === nearDoor) return; nearDoor = near; if (!cardOn) world.room.open(near ? .4 : 0); if (near && !rig.on && performance.now() - waved > 1500) goodbye(true); };
  card.inert = true; for (const id of ["stay", "stay-x"]) $(id).addEventListener("click", () => { goodbye(false); (mode === "desk" ? home : canvas).focus?.({ preventScroll: true }); });
  for (const a of card.querySelectorAll("a")) a.href = new URL(a.dataset.page, url).href;
  /* Looking out of the window: the camera glides over to it and back */
  let outside = 0, outTo = 0; const view = $("outside"), seat = new THREE.Vector3(), sight = new THREE.Vector3(), told = $("time");
  const more = $("sky-next"); let touchedSky = false; const tale = () => world.sky.words() + (world.sky.scene === "clear" && !touchedSky && !calm ? " · Tap the sky" : "");
  more.addEventListener("click", () => { world.sky.next(); awake(); });
  const lookOut = (on) => {
    if (mode !== "desk" || !!outTo === on) return; if (on && rig.on) homeward(); chasing = false; outTo = on ? 1 : 0; if (calm) outside = outTo; view.setAttribute("aria-pressed", String(on)); $("outside-text").textContent = on ? "Back to the desk" : "Look outside"; enter.hidden = on; $("hint").classList.add("is-off"); told.classList.toggle("is-on", on); const place = $("place"); place.classList.toggle("is-on", on); place.setAttribute("aria-hidden", String(!on)); if (on) { told.textContent = tale(); world.sky.plane.soon(); } $("sky-next-text").textContent = world.sky.night ? "Change the sky" : "Send some birds"; more.hidden = !on || calm; turn = TAU * Math.round(turn / TAU); yaw = turn + wrap(yaw - turn); tilt = nodTo = 0; goodbye(false); canvas.classList.remove("is-hot"); hot = false; awake();
  };
  /* Two fingers: spreading them comes closer, pinching steps back */
  const fingers = new Map(); let gap = 0, mid2 = null;
  const closer = (k) => { if (explore()) { rig.zoom(k); return; } takeOver(); backTo = clamp(backTo * k, .5, lite ? 1.5 : 2.3); awake(); };
  canvas.addEventListener("pointerdown", (e) => { if (e.pointerType !== "touch") return; fingers.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; mid2 = null; });
  addEventListener("pointermove", (e) => { if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size !== 2 || mode !== "desk") return; dragged = true; const [a, b] = [...fingers.values()], d = Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])); if (gap) closer(gap / d); gap = d; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (mid2 && explore()) rig.pan((m[0] - mid2[0]) / innerHeight, (m[1] - mid2[1]) / innerHeight); mid2 = m; }, { passive: true });
  for (const end of ["pointerup", "pointercancel"]) addEventListener(end, (e) => { fingers.delete(e.pointerId); gap = 0; mid2 = null; });
  /* Places to stand, one press each */
  const views = $("views"), reset = $("view-reset"); for (const b of views.querySelectorAll("[data-view]")) b.addEventListener("click", () => { if (!explore()) return; goodbye(false); rig.place(b.dataset.view, camera, look); });
  reset.addEventListener("click", () => home.click());
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  addEventListener("keydown", (e) => { if (mode !== "desk" || e.metaKey || e.ctrlKey || e.altKey || !whole()) return; const s = .16, k = e.key.toLowerCase(), go2 = { w: [s, 0, 0], s: [-s, 0, 0], a: [0, -s, 0], d: [0, s, 0], e: [0, 0, .1], q: [0, 0, -.1] }[k]; if (go2) { explore(); rig.walk(...go2); } else if (k === "+" || k === "=") closer(.88); else if (k === "-") closer(1.14); else if (k === "0" && (rig.on || round > .5)) home.click(); });
  /* The robot's offers */
  $("pick-work").addEventListener("click", () => go());
  $("pick-tour").addEventListener("click", () => { if (calm) { robot.hush(); sides[1].click(); } else if (!spun && whole()) showRoom(); else { toured = true; robot.tour(); } $("hint").classList.add("is-off"); awake(); });
  $("pick-sky").addEventListener("click", () => { robot.hush(); view.click(); view.focus({ preventScroll: true }); });
  for (const [id, n] of [["pick-work", "screen"], ["pick-tour", "tour"], ["pick-sky", "outside"]]) { const b = $(id); for (const e of ["pointerenter", "focus"]) b.addEventListener(e, () => robot?.eye(n)); for (const e of ["pointerleave", "blur"]) b.addEventListener(e, () => robot?.eye("")); }
  view.addEventListener("click", () => { alone(); const on = !outTo; lookOut(on); if (on) robot?.tap({ kind: "window" }); });
  addEventListener("keydown", (e) => { if (e.key !== "Escape") return; if (cardOn) { goodbye(false); home.focus({ preventScroll: true }); } else if (outTo) { lookOut(false); view.focus({ preventScroll: true }); } else if (mode === "desk" && (round > .5 || rig.on)) home.click(); });
  let mode = "wait", clock = 0, glide = 0, px = 0, py = 0, sx = 0, sy = 0, hot = false, pull = 0;
  const startPos = new THREE.Vector3(), startAim = new THREE.Vector3(), endPos = new THREE.Vector3();
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, smooth = (t) => t * t * t * (t * (6 * t - 15) + 10);

  const arrive = () => {
    mode = "desk"; state("desk"); enter.hidden = false; view.hidden = false; say(""); { const a = parseFloat(new URLSearchParams(location.search).get("look")); if (a) (async () => { while (!whole()) await wait(100); face(-a * Math.PI / 180); if (calm) yaw = turn; })(); } // ?look=180 arrives facing the door
    $("enter-text").textContent = lite ? "Tap the screen to enter" : "Click the screen to enter";
    enter.focus({ preventScroll: true }); if (robot && !robot.alive) setTimeout(() => robot.start(resting ? "" : "back", camera), 300); robot?.arrived();
    $("hint").textContent = lite ? "Drag to look round · pinch to zoom · two fingers to move" : "Drag to look round · scroll to zoom · right-drag to move"; $("hint").hidden = false; setTimeout(() => $("hint").classList.add("is-off"), 9000); // it sits over the keyboard, where the robot works
  };
  const begin = () => {
    boot.classList.add("is-off"); boot.inert = true; clock = 0;
    if (calm || returning) { glide = 1; arrive(); } else { mode = "fly"; state("fly"); robot?.start("welcome", camera); }
  };
  const go = () => {
    if (mode !== "desk") return; view.hidden = home.hidden = true; views.hidden = true; sides.forEach((b) => { b.hidden = true; }); goodbye(false); told.classList.remove("is-on");
    if (calm) { mode = "gone"; leave(false); return; }
    rig.drop(); mode = "enter"; state("enter"); root.classList.add("is-entering"); clock = 0; hot = false; $("hint").classList.add("is-off"); canvas.classList.remove("is-hot");
    startPos.copy(camera.position); startAim.copy(look);
    alive?.first(); try { site?.element.firstChild.contentDocument.querySelector(".li-states button").click(); } catch { /* the monitor returns to the first formation, which is how the real page opens */ }
    const d = Math.min(SCREEN.h / 2 / half(), screenW / 2 / (half() * camera.aspect)); // the screen exactly fills the window
    endPos.set(0, SCREEN.y, SCREEN.z + d);
  };

  /* Pointer */
  const ray = new THREE.Raycaster(), spot = new THREE.Vector2();
  const onScreen = (e) => { spot.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(spot, camera); return ray.intersectObject(world.monitor, true).length > 0; };
  const nearest = (a, glass) => glass && (!a || glass.distance < a.distance) ? { kind: "window", distance: glass.distance, point: glass.point } : a;
  const under = (e) => { if (outside > .1) return null; const screenHit = (onScreen(e), ray.intersectObject(world.monitor, true)[0]), what = outside > .1 ? null : nearest(robot?.pick(ray), ray.intersectObject(world.pane)[0]); { const d = world.room.door && (round > .4 || rig.on) ? ray.intersectObject(world.room.door)[0] : null; if (d && (!what || d.distance < what.distance) && (!screenHit || d.distance < screenHit.distance)) return { kind: "door", distance: d.distance, point: d.point }; } { const f = world.room.pictures && (round > .4 || rig.on) ? ray.intersectObjects(world.room.pictures)[0] : null; if (f && (!what || f.distance < what.distance) && (!screenHit || f.distance < screenHit.distance)) return { kind: "frame", i: f.object.userData.frame, distance: f.distance }; } return what && (!screenHit || what.distance < screenHit.distance) ? what : screenHit && camera.position.z > SCREEN.z ? "screen" : null; }; // whatever is nearest to the visitor
  addEventListener("pointermove", (e) => {
    if (drag && drag.id === e.pointerId) {
      if (!dragged && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 7) { dragged = true; canvas.classList.add("is-dragging"); if (drag.him) drag.held = robot.grab(); }
      if (dragged && drag.held) { onScreen(e); robot.carry(ray); awake(); } else if (dragged && mode === "desk" && !drag.him && fingers.size < 2) { if (drag.pan && explore()) rig.pan((e.clientX - drag.x) / innerHeight, (e.clientY - drag.y) / innerHeight); else turnBy((e.clientX - drag.x) / innerWidth * (lite ? 2.2 : 2.6), (e.clientY - drag.y) / innerHeight * .9); }
      { const t = performance.now(), v = (e.clientX - drag.x) / innerWidth * (lite ? 2.2 : 2.6) * 1.45 / Math.max(.008, (t - (drag.t || t - 16)) / 1000); drag.v = (drag.v || 0) * .6 + v * .4; drag.t = t; }
      drag.x = e.clientX; drag.y = e.clientY;
    }
    if (e.pointerType === "touch") return;
    awake(); if (dragged && drag) return; // the drag alone turns the room
    px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5;
    const what = mode === "desk" && e.target === canvas ? under(e) : null; { const on = what === "screen"; if (on !== hot) robot?.eye(on ? "screen" : ""); hot = on; } canvas.classList.toggle("is-hot", hot || !!what && what.kind !== "desk"); atDoor(what?.kind === "door" || cardOn && !!e.target.closest?.("#goodbye")); if (mode === "desk") robot?.look(px * 2, -py * 2, what?.kind); enter.classList.toggle("is-hot", hot);
  }, { passive: true });
  canvas.addEventListener("pointerdown", (e) => { rig.stop(); takeOver(); awake(); dragged = false; if (e.isPrimary && e.button < 3) { const pan = e.button > 0 || e.shiftKey, what = mode === "desk" && !pan ? under(e) : null; if (e.button === 1) e.preventDefault(); drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, pan, him: ["head", "body", "antenna"].includes(what?.kind) }; if (mode === "desk") robot?.look(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, what?.kind); } });
  for (const end of ["pointerup", "pointercancel"]) addEventListener(end, (e) => {
    if (drag?.held) robot.drop();
    if (end === "pointerup" && drag && dragged && !drag.him && !drag.pan && fingers.size < 2 && drag.id === e.pointerId && rig.on && performance.now() - drag.t < 70 && Math.abs(drag.v) > .25) rig.glide(drag.v * .55);
    if (drag && dragged && !drag.him && !rig.on && e.pointerType !== "touch" && !calm) { // carry on from here: the lean now belongs to where the mouse was let go
      const nx = e.clientX / innerWidth - .5, ny = e.clientY / innerHeight - .5, dx = nx - px, dy = ny - py;
      const l = .72 - round * 1.02; px = nx; py = ny; sx += dx; sy += dy; turn -= dx * l; yaw -= dx * l; tilt += dy * .4 * (1 - round); pitch += dy * .4 * (1 - round);
    }
    drag = null; canvas.classList.remove("is-dragging"); });
  addEventListener("wheel", (e) => { if (e.ctrlKey && e.target === canvas) e.preventDefault(); if (mode !== "desk" || e.target.closest?.("#goodbye")) return; closer(Math.exp(clamp(e.deltaY, -60, 60) * (e.ctrlKey ? .01 : .0016))); }, { passive: false }); // ctrlKey: two fingers on a touchpad
  addEventListener("keydown", (e) => { const k = { ArrowLeft: [.16, 0], ArrowRight: [-.16, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (k && mode === "desk") { e.preventDefault(); if (round > .5 && !whole()) k[1] *= -1; keyed = true; turnBy(...k); } });
  canvas.addEventListener("click", (e) => { if (dragged) { dragged = false; return; } if (mode === "fly") pull = 1; else if (outTo && outside > .6) { onScreen(e); const at = ray.intersectObject(world.pane)[0]; if (at && !calm) { touchedSky = true; world.sky.poke(at.point, camera); told.textContent = tale(); } } else { const what = under(e); if (what === "screen") go(); else if (what?.kind === "window") { lookOut(true); robot?.tap(what); } else if (what?.kind === "door") { waved = -1e9; goodbye(true); } else if (what?.kind === "frame") world.room.turnPage(what.i, calm); else if (mode === "desk") robot?.tap(what); } });
  enter.addEventListener("click", go);
  addEventListener("keydown", (e) => { if (mode === "fly" && (e.key === "Enter" || e.key === " " || e.key === "Escape")) { e.preventDefault(); pull = 1; } });

  /* Frame loop */
  const rigAt = new THREE.Vector3(), rigLook = new THREE.Vector3(); let rigFov = 0, wasLeft = false, last = performance.now(), drawn = 0, paces = new Float32Array(60), count = 0, pause = 20, ref = null, trying = true, heavy = 0;
  const moving = () => mode !== "desk" || rig.moving || Math.abs(yaw - turn) > .02 || chase > .001 && chase < .985 || Math.abs(tilt - pitch) > .02 || outside > 0 && outside < 1;
  const setLevel = (n) => { level = n; dpr = LEVELS[n]; count = 0; pause = 12; size(); };
  const judge = () => { // compares one second with the last: the display's own pace (60, 120, or a 30 to save power) never counts against it
    const o = Float32Array.from(paces).sort(), m = o[30], late = o[56];
    if (!ref) ref = { m, late }; else if (trying) { if (m > ref.m * 1.12 || late > ref.late * 1.3 + .002) { trying = false; setLevel(level - 1); return; } }
    else { heavy = m > ref.m * 1.35 ? heavy + 1 : 0; if (heavy > 1 && level) { heavy = 0; setLevel(level - 1); } return; }
    if (level < LEVELS.length - 1) setLevel(level + 1); else trying = false;
  };
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (mode === "desk" && now - touched > 30000 && now - last < 30) return; // left alone: half the frames, to spare the battery
    const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now;
    if (document.hidden || mode === "gone") return;
    if (mode === "wait" && drawn++ > 5) return; // hidden behind the start screen: no need to keep drawing
    if (mode === "desk" && raw < .2 && now - touched < 29000) { if (!moving() && (pause -= 1) < 0 && root.dataset.lamp) { paces[count++] = raw; if (count === 60) { count = 0; judge(); } } else if (moving()) { count = 0; pause = Math.max(pause, 12); } }
    clock += dt;
    sx += (px - sx) * Math.min(1, dt * 3); sy += (py - sy) * Math.min(1, dt * 3);
    if (mode === "fly") {
      glide = Math.min(1, glide + dt / (pull ? 1.4 : 6.4));
      const t = smooth(glide); path.getPoint(t, from); aims.getPoint(t, aim);
      if (glide === 1) arrive();
    } else if (mode === "desk") { from.copy(desk); aims.getPoint(1, aim); } else if (mode === "wait") { path.getPoint(0, from); aims.getPoint(0, aim); }
    if (mode === "enter") {
      const t = Math.min(1, clock / 1.7), k = ease(t);
      camera.position.lerpVectors(startPos, endPos, k); look.lerpVectors(startAim, middle, Math.min(1, k * 1.15)); if (camera.fov !== FOV) { camera.fov += (FOV - camera.fov) * k; if (t === 1) camera.fov = FOV; camera.updateProjectionMatrix(); }
      if (t === 1) { mode = "gone"; const exact = site && Math.abs(innerWidth / innerHeight - aspect) < .01; setTimeout(() => leave(exact), 60); }
    } else {
      const s = calm ? 0 : mode === "desk" ? 1 : glide * glide, still = mode === "desk" && !calm && now - touched > (resting ? 2500 : 9000);
      sway += ((still ? 1 : 0) - sway) * Math.min(1, dt * .8);
      const drift = sway * s * (1 - round), k = Math.min(1, dt * 7);
      if (spin) spinOn(dt); yaw += (turn - yaw) * k; pitch += (tilt - pitch) * k;
      back += (backTo - back) * Math.min(1, dt * (resting && now - touched > 200 ? 1.1 : 5));
      const wide = Math.max(0, back - 1); aim.y -= wide * .16;
      ball.setFromVector3(arm.subVectors(from, aim));
      ball.radius *= back; ball.theta += wrap(yaw) + sx * .72 * s + Math.sin(now / 5200) * .26 * drift; ball.theta = clamp(ball.theta, -.75, lite ? .52 : .85); // never behind the chair or the walls
      ball.phi = clamp(ball.phi - pitch + sy * .4 * s - (.05 + Math.sin(now / 7400) * .05) * drift - wide * .06, .35, 1.54);
      const lift = soft(.12, 1, pitch) * (mode === "desk" ? 1 : 0) * (1 - round); // pulled down: the view rises and settles on the desk itself, close enough that the walls never end in the picture
      if (lift > 0) { aim.y -= .34 * lift; aim.z += .26 * lift; ball.radius *= 1 - .1 * lift; ball.radius = Math.min(ball.radius, Math.max(1.2, (3.75 - aim.y) / Math.cos(ball.phi))); }
      camera.position.setFromSpherical(ball).add(aim); look.copy(aim); world.room.above = lift > 0;
      if (mode === "desk") camera.position.x = Math.max(-3.05, camera.position.x); // stay on this side of the left wall
      { // from the desk out into the room, and round
        round = mode === "desk" && whole() ? soft(.5, 1.12, Math.abs(wrap(yaw))) : 0; nod += (nodTo - nod) * k; if (round < .02) nodTo = 0;
        if (round > 0) {
          const head = yaw + (calm ? 0 : sx * (.72 * (1 - round) - .3 * round)), up = clamp(nod - (calm ? 0 : sy * .16) - .035, -.62, .52); front.set(-Math.sin(head), 0, -Math.cos(head));
          eye.set(.15, 1.5, 1.62).addScaledVector(front, -.95 * clamp(back, .6, 1.25)); eye.x = clamp(eye.x, -2.5, 2.4); eye.z = clamp(eye.z, .7, 3.6);
          ahead.copy(front).multiplyScalar(Math.cos(up) * 2); ahead.y = Math.sin(up) * 2; ahead.add(eye); camera.position.lerp(eye, round); look.lerp(ahead, round);
        }
      }
      outside = calm ? outTo : outside + clamp(outTo - outside, -dt / 1.9, dt / 1.9);
      if (outside > 0) { // the sun or moon sets where he looks
        const k = smooth(outside), slim = camera.aspect < 1, mid = 1.1 + clamp(world.sky.body * 3.2, -.55, .55) * (slim ? 0 : .45), aim = slim ? clamp(world.sky.body * 3.9, -.72, .72) : 0, dist = slim ? 3.9 : clamp(2.75 / (2 * half() * camera.aspect), 2.5, 3.6);
        seat.set(-3.28 + dist, 1.66 - tilt * .5 - (calm ? 0 : sy * .18), mid + (slim ? 0 : .12) + (calm ? 0 : sx * .5) - wrap(turn) * .8); sight.set(-3.28, 1.67 + (calm ? 0 : -sy * .12), mid + aim + wrap(turn) * .9); seat.x = clamp(seat.x, -2.9, slim ? .75 : .5); camera.position.lerp(seat, k); look.lerp(sight, k);
      }
      { // travelling with the robot: the view glides to where his ring leads, and home when he goes home
        const him = robot?.far; if (chasing && !him) face(0); const want = chasing && him && !outTo ? 1 : 0; if (him) { const k = chase < .02 ? 1 : 1 - Math.exp(-dt * 2.6), narrow = camera.aspect < 1 ? .12 : 0; ahead.copy(him.from).lerp(him.at, -narrow); spy.lerp(ahead, k); prey.lerp(him.at, k); }
        speed += (want - chase) * dt * 14 - speed * dt * 7.4; chase = clamp(chase + speed * dt, 0, 1); if (!want && chase < .002) chase = speed = 0;
        if (chase) { const e = chase; look.sub(camera.position).normalize(); camera.position.lerp(ahead.copy(spy).add(front.set(sx * .16, -sy * .1, 0)), e); ahead.subVectors(prey, camera.position).normalize(); look.lerp(ahead, e).normalize().multiplyScalar(2).add(camera.position); }
      }
      const fov = FOV + ((camera.aspect < 1 ? 64 : 52) - FOV) * round * (1 - smooth(outside)) * (1 - chase) + chase * ((camera.aspect < 1 ? 50 : 40) - FOV); if (Math.abs(fov - camera.fov) > .001) { camera.fov = fov; camera.updateProjectionMatrix(); }
      if (rig.on) { front.subVectors(look, camera.position).normalize(); seatPose.at.copy(camera.position); seatPose.yaw = Math.atan2(-front.x, -front.z); seatPose.pitch = Math.asin(clamp(front.y, -1, 1)); seatPose.fov = camera.fov; if (rigFov) { camera.position.copy(rigAt); look.copy(rigLook); camera.fov = rigFov; } rig.apply(dt, camera, look); rigAt.copy(camera.position); rigLook.copy(look); rigFov = rig.on ? camera.fov : 0; camera.updateProjectionMatrix(); } else rigFov = 0;
      front.subVectors(look, camera.position).normalize(); if (site) site.element.style.visibility = camera.position.z < SCREEN.z + .01 || outside > .7 && !rig.on || front.dot(ahead.subVectors(middle, camera.position).normalize()) < .25 ? "hidden" : "";
      if (mode === "desk") { // the buttons follow what you are looking at
        const away = (round > .5 || rig.on && !rig.leaving && !atSeat()) && !outTo; views.hidden = !whole() || !!outTo; reset.hidden = !(rig.on && !rig.leaving || round > .5); if (home.hidden === away) { home.hidden = !away; enter.hidden = away || !!outTo; if (away && !rig.on && document.activeElement === document.body) home.focus({ preventScroll: true }); }
        if (whole() && sides[0].hidden) sides.forEach((b) => { b.hidden = false; });
        if (round > .85 && !toured && !chasing && !calm) { toured = true; $("hint").textContent = `${lite ? "Tap" : "Click"} a shelf, the sofa or the window ledge: the robot will take you there`; $("hint").classList.remove("is-off"); setTimeout(() => $("hint").classList.add("is-off"), 6500); }
        const at = rig.on ? rig.yaw : yaw, facing = !rig.on && round > .9 && Math.abs(wrap(yaw - Math.PI)) < .3; if (facing && keyed && Math.abs(yaw - turn) < .05) { keyed = false; if (performance.now() - waved > 1500) goodbye(true); } if (cardOn && Math.abs(wrap(at - Math.PI)) > 1) { goodbye(false); atDoor(false); }
        if (!facing && Math.abs(yaw - turn) < .05) keyed = false;
      }
    }
    if (site) monitorRest = mode === "enter" ? 0 : site.element.style.visibility === "hidden" ? 1e9 : mode === "fly" || rig.moving || Math.abs(yaw - turn) > .02 || chase > 0 ? 64 : 30;
    camera.lookAt(look); world.room.see(camera);
    world.rim.material.opacity += ((hot ? .5 : .2) - world.rim.material.opacity) * Math.min(1, dt * 8);
    { const left = rig.on || wrap(yaw) > .5 && wrap(yaw) < 2.7 || outside > .3; if (left && !wasLeft) world.sky.plane.soon(3); wasLeft = left; if (outTo && world.sky.news) told.textContent = tale(); if (calm) { world.sky.tick(8); world.room.tick(8, .05, true); } else world.animate(now / 1000, left && mode === "desk", false); } world.face(camera);
    beacon.tick(dt, mode === "desk" && !!robot && (robot.pointing || calm && robot.asking || hot && robot.asking)); if (robot) { robot.update(dt, camera); speak(); robot.through(renderer, camera, (c) => world.room.see(c)); }
    if (alive) { alive.group.visible = front.subVectors(camera.position, middle).z > 0 && !(outside > .7); if (alive.group.visible) alive.tick(dt, renderer, camera, calm); }
    renderer.render(scene, camera); css?.render(cssScene, camera);
  };
  if (location.hostname === "localhost") Object.assign(window, { rig, robot, world, camera, office: { renderer, scene } });
  world.still = async () => { let calmFor = 0; const busy = () => mode === "fly" || mode === "desk" && (rig.moving || chase > 0 && chase < .98 || Math.abs(yaw - turn) > .03); while (calmFor < 2 && mode !== "wait") { if (busy()) { calmFor = 0; await wait(90); } else { calmFor++; await wait(40); } } };
  world.warm(renderer).then(() => { drawn = 0; }); requestAnimationFrame(frame);

  /* Coming back with the Back button */
  addEventListener("pageshow", (e) => { if (!e.persisted) return; root.classList.remove("is-fading", "is-entering"); glide = 1; last = performance.now(); awake(); size(); arrive(); });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (mode !== "gone") { mode = "gone"; leave(false); } });

  state("ready"); world.sky.load().then(() => { if (calm) world.sky.settle(); }); const dressed = monitorFirst.then(() => world.finish(renderer)).then(() => world.warm(renderer)); dressed.then(() => { drawn = 0; }, () => {}); monitorFirst.then(() => world.room.load(dressed.catch(() => {}), renderer)).then(() => { drawn = 0; root.dataset.room = world.room.ready ? "whole" : "open"; }).catch((e) => console.warn("The room stays open at the back:", e)); dressed.then(async () => { root.dataset.surfaces = "full"; while (mode !== "desk") await wait(250); return world.lamp.prepare(renderer, robot?.body || []); }).then(() => world.sky.dress(renderer).then(() => { drawn = 0; root.dataset.city = "ready"; }, (e) => console.warn("The drawn city stays:", e))).then(() => { root.dataset.lamp = world.lamp.ready ? "ready" : "fixed"; world.sky.further(); }).catch((e) => console.warn("The lamp stays lit:", e));
  if (returning) { begin(); return; }
  await wait(pace); say(calm ? "Ready." : "Ready when you are.");
  start.hidden = false; start.onclick = begin; start.focus({ preventScroll: true });
}

/* Spare screen for phones, used only when the picture of the main page can't load */
function welcome(THREE, { drawCircuit, drawSymbol, drawName, drawTag }, art) {
  const c = document.createElement("canvas"); c.width = 1280; c.height = 800; const g = c.getContext("2d");
  g.fillStyle = "#0b0b10"; g.fillRect(0, 0, 1280, 800);
  const d = g.createRadialGradient(640, 860, 40, 640, 860, 760); d.addColorStop(0, "rgba(240,128,60,.42)"); d.addColorStop(1, "rgba(240,128,60,0)"); g.fillStyle = d; g.fillRect(0, 0, 1280, 800);
  drawCircuit(g, art, 640, 72, 236, 2); drawSymbol(g, art, 640, 72, 236); drawName(g, 640, 352, 640); drawTag(g, 640, 462, 640, "#d8cbb4");
  g.textAlign = "center"; g.font = '500 40px "DM Mono", monospace';
  g.strokeStyle = "#f0803c"; g.lineWidth = 3; g.strokeRect(470, 550, 340, 92); g.fillStyle = "#f0803c"; g.fillText("Tap to enter", 640, 609);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
