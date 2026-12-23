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
  const [THREE, { CSS3DRenderer, CSS3DObject }, { buildOffice, SCREEN }, brand] = await Promise.all([import("three"), import("./vendor/CSS3DRenderer.js"), import("./office.js?v=78"), import("./brand.js")]);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  let dpr = Math.min(devicePixelRatio || 1, lite ? 1.6 : 1.75);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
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
  world.reflections(renderer);
  office("built"); await wait(pace);

  const camera = new THREE.PerspectiveCamera(35, 1, .02, 40), look = new THREE.Vector3(), middle = new THREE.Vector3(0, SCREEN.y, SCREEN.z);
  const css = lite ? null : new CSS3DRenderer({ element: $("monitor-layer") }), cssScene = new THREE.Scene();
  const from = new THREE.Vector3(), aim = new THREE.Vector3(), desk = new THREE.Vector3(), half = () => Math.tan(camera.fov * Math.PI / 360);
  let path, aims;
  let site = null;
  if (lite) { // dark until the picture of the main page arrives; the drawn screen steps in only if it can't
    screen.material.dispose(); screen.material = new THREE.MeshBasicMaterial({ color: "#07090b", toneMapped: false });
    const show = (map) => { screen.material.map = map; screen.material.color.set("#ffffff"); screen.material.needsUpdate = true; };
    new THREE.TextureLoader().loadAsync("room/monitor.webp?v=80").then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; show(t); })
      .catch(() => fonts.then(() => show(welcome(THREE, brand, art))));
  } else {
    const link = line("Portfolio link");
    const holder = document.createElement("div"), frame = document.createElement("iframe");
    holder.className = "site"; holder.style.width = `${Math.round(innerHeight * aspect)}px`; holder.style.height = `${innerHeight}px`;
    frame.title = "Portfolio preview"; frame.tabIndex = -1; frame.setAttribute("inert", ""); frame.referrerPolicy = "no-referrer";
    const loaded = new Promise((r) => frame.addEventListener("load", () => r(true), { once: true }));
    frame.src = url; holder.append(frame);
    site = new CSS3DObject(holder); site.position.copy(middle); site.scale.setScalar(SCREEN.h / innerHeight); cssScene.add(site);
    const box = holder; // CSS3DObject sets pointer-events itself; the canvas on top does the clicking
    box.style.pointerEvents = "none";
    size(); css.render(cssScene, camera); // attach the frame so it starts loading
    link("connecting"); loaded.then(() => link("live")); // Start never waits for this: the camera move gives it time
  }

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
  size(); addEventListener("resize", size);

  /* Looking around: the camera circles the monitor. The mouse leans it, dragging (or the arrow keys) turns it further, the wheel steps back. */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), arm = new THREE.Vector3(), ball = new THREE.Spherical(), REST = lite ? 1.12 : 1.4;
  let turn = 0, tilt = 0, yaw = 0, pitch = 0, back = resting && !calm ? .5 : resting ? REST : 1, backTo = resting ? REST : 1, sway = 0, touched = performance.now(), drag = null, dragged = false;
  const awake = () => { touched = performance.now(); };
  const turnBy = (dx, dy) => { turn = clamp(turn + dx, lite ? -.5 : -1.1, lite ? .5 : 1.2); tilt = clamp(tilt + dy, -.12, .55); $("hint").classList.add("is-off"); awake(); };
  let mode = "wait", clock = 0, glide = 0, px = 0, py = 0, sx = 0, sy = 0, hot = false, pull = 0;
  const startPos = new THREE.Vector3(), startAim = new THREE.Vector3(), endPos = new THREE.Vector3();
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, smooth = (t) => t * t * t * (t * (6 * t - 15) + 10);

  const arrive = () => {
    mode = "desk"; state("desk"); enter.hidden = false; say("");
    $("enter-text").textContent = lite ? "Tap the screen to enter" : "Click the screen to enter";
    enter.focus({ preventScroll: true });
    $("hint").textContent = lite ? "Drag to look around" : "Move the mouse to look around, drag to go further"; $("hint").hidden = false;
  };
  const begin = () => {
    boot.classList.add("is-off"); boot.inert = true; clock = 0;
    if (calm || returning) { glide = 1; arrive(); } else { mode = "fly"; state("fly"); }
  };
  const go = () => {
    if (mode !== "desk") return;
    if (calm) { mode = "gone"; leave(false); return; }
    mode = "enter"; state("enter"); root.classList.add("is-entering"); clock = 0; hot = false; $("hint").classList.add("is-off"); canvas.classList.remove("is-hot");
    startPos.copy(camera.position); startAim.copy(look);
    try { site.element.firstChild.contentDocument.querySelector(".li-states button").click(); } catch { /* the monitor returns to the first formation, which is how the real page opens */ }
    const d = Math.min(SCREEN.h / 2 / half(), screenW / 2 / (half() * camera.aspect)); // the screen exactly fills the window
    endPos.set(0, SCREEN.y, SCREEN.z + d);
  };

  /* Pointer */
  const ray = new THREE.Raycaster(), spot = new THREE.Vector2();
  const onScreen = (e) => { spot.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(spot, camera); return ray.intersectObject(world.monitor, true).length > 0; };
  addEventListener("pointermove", (e) => {
    if (drag && drag.id === e.pointerId) {
      if (!dragged && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 7) { dragged = true; canvas.classList.add("is-dragging"); }
      if (dragged && mode === "desk") turnBy((drag.x - e.clientX) / innerWidth * (lite ? 1.9 : 1.6), (e.clientY - drag.y) / innerHeight * .9);
      drag.x = e.clientX; drag.y = e.clientY;
    }
    if (e.pointerType === "touch") return;
    awake(); if (dragged && drag) return; // the drag alone turns the room
    px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5;
    hot = mode === "desk" && e.target === canvas && onScreen(e); canvas.classList.toggle("is-hot", hot); enter.classList.toggle("is-hot", hot);
  }, { passive: true });
  canvas.addEventListener("pointerdown", (e) => { awake(); dragged = false; if (e.isPrimary && e.button === 0) drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; });
  for (const end of ["pointerup", "pointercancel"]) addEventListener(end, (e) => {
    if (drag && dragged && e.pointerType !== "touch" && !calm) { // carry on from here: the lean now belongs to where the mouse was let go
      const nx = e.clientX / innerWidth - .5, ny = e.clientY / innerHeight - .5, dx = nx - px, dy = ny - py;
      px = nx; py = ny; sx += dx; sy += dy; turn -= dx * .72; yaw -= dx * .72; tilt += dy * .4; pitch += dy * .4;
    }
    drag = null; canvas.classList.remove("is-dragging"); });
  addEventListener("wheel", (e) => { if (mode !== "desk") return; awake(); backTo = clamp(backTo * Math.exp(clamp(e.deltaY, -60, 60) * .0016), .8, lite ? 1.5 : 2.3); }, { passive: true });
  addEventListener("keydown", (e) => { const k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (k && mode === "desk") { e.preventDefault(); turnBy(...k); } });
  canvas.addEventListener("click", (e) => { if (dragged) { dragged = false; return; } if (mode === "fly") pull = 1; else if (onScreen(e)) go(); });
  enter.addEventListener("click", go);
  addEventListener("keydown", (e) => { if (mode === "fly" && (e.key === "Enter" || e.key === " " || e.key === "Escape")) { e.preventDefault(); pull = 1; } });

  /* Frame loop */
  let last = performance.now(), slow = 0, count = 0, drawn = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (mode === "desk" && now - touched > 30000 && now - last < 30) return; // left alone: half the frames, to spare the battery
    const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now;
    if (document.hidden || mode === "gone") return;
    if (mode === "wait" && drawn++ > 5) return; // hidden behind the start screen: no need to keep drawing
    if (mode !== "wait" && raw < .2 && dpr > 1) { count++; slow += raw > .024 && !(raw > .031 && raw < .036) ? 1 : 0; // a steady 30 a second is a power-saving cap, not a slow machine
      if (count === 90) { if (slow > 45) { dpr = Math.max(1, dpr - .4); size(); } count = slow = 0; } } // ease off on slower machines
    clock += dt;
    sx += (px - sx) * Math.min(1, dt * 3); sy += (py - sy) * Math.min(1, dt * 3);
    if (mode === "fly") {
      glide = Math.min(1, glide + dt / (pull ? 1.4 : 6.4));
      const t = smooth(glide); path.getPoint(t, from); aims.getPoint(t, aim);
      if (glide === 1) arrive();
    } else if (mode === "desk") { from.copy(desk); aims.getPoint(1, aim); } else if (mode === "wait") { path.getPoint(0, from); aims.getPoint(0, aim); }
    if (mode === "enter") {
      const t = Math.min(1, clock / 1.7), k = ease(t);
      camera.position.lerpVectors(startPos, endPos, k); look.lerpVectors(startAim, middle, Math.min(1, k * 1.15));
      if (t === 1) { mode = "gone"; const exact = site && Math.abs(innerWidth / innerHeight - aspect) < .01; setTimeout(() => leave(exact), 60); }
    } else {
      const s = calm ? 0 : mode === "desk" ? 1 : glide * glide, still = mode === "desk" && !calm && now - touched > (resting ? 2500 : 9000);
      sway += ((still ? 1 : 0) - sway) * Math.min(1, dt * .8);
      const drift = sway * s, k = Math.min(1, dt * 7);
      yaw += (turn - yaw) * k; pitch += (tilt - pitch) * k;
      back += (backTo - back) * Math.min(1, dt * (resting && now - touched > 200 ? 1.1 : 5));
      const wide = Math.max(0, back - 1); aim.y -= wide * .16;
      ball.setFromVector3(arm.subVectors(from, aim));
      ball.radius *= back; ball.theta += yaw + sx * .72 * s + Math.sin(now / 5200) * .26 * drift; ball.theta = clamp(ball.theta, -.75, lite ? .52 : .85); // never behind the chair or the walls
      ball.phi = clamp(ball.phi - pitch + sy * .4 * s - (.05 + Math.sin(now / 7400) * .05) * drift - wide * .06, .35, 1.54);
      camera.position.setFromSpherical(ball).add(aim); look.copy(aim);
      if (mode === "desk") camera.position.x = Math.max(-3.05, camera.position.x); // stay on this side of the left wall
    }
    camera.lookAt(look);
    world.rim.material.opacity += ((hot ? .5 : .2) - world.rim.material.opacity) * Math.min(1, dt * 8);
    if (!calm) world.animate(now / 1000); world.face(camera);
    renderer.render(scene, camera); css?.render(cssScene, camera);
  };
  renderer.compile(scene, camera); requestAnimationFrame(frame);

  /* Coming back with the Back button */
  addEventListener("pageshow", (e) => { if (!e.persisted) return; root.classList.remove("is-fading", "is-entering"); glide = 1; last = performance.now(); awake(); size(); arrive(); });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (mode !== "gone") { mode = "gone"; leave(false); } });

  state("ready"); world.finish(renderer).then(() => { root.dataset.surfaces = "full"; });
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
