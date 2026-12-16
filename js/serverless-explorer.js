// serverless-explorer.js
// Sets up a minimal Three.js scene with service nodes.

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.165.0/examples/jsm/controls/OrbitControls.js';
import { scenarioData, executionScenarios } from './scenarioData.js';
import { RequestEngine } from './requestEngine.js';
import { ExecConsole } from './execConsole.js';
import { ServiceInspector } from './serviceInspector.js';
import { OutcomeAnalysis } from './outcome-analysis.js';
// P3.8: Journey Tracer — read-only observer of the engine event stream that
// highlights connection lines from actual run events. Never calls engine
// control methods; never changes execution, precedence or node styling.
import { JourneyTracer } from './architecture-trace.js';

// Raycaster for node selection
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let selectedMesh = null; // currently highlighted node

const canvas = document.getElementById('sceneCanvas');
canvas.addEventListener('click', onClick);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(canvas.clientWidth, canvas.clientHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);

const camera = new THREE.PerspectiveCamera(45, canvas.clientWidth / canvas.clientHeight, 0.1, 1000);
camera.position.set(0, 5, 10);

const controls = new OrbitControls(camera, renderer.domElement);
// Detect reduced‑motion preference
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Damping is only safe when we have a continuous animation loop
controls.enableDamping = !reducedMotion;
// Ensure UI updates on control changes even when animation loop is disabled (reduced‑motion).
function onControlsChange() {
  // Render only; controls have already updated their target values.
  renderScene();
  updateNodeLabels();
}
controls.addEventListener('change', onControlsChange);

// Light
const ambient = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambient);
const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(5, 10, 7);
scene.add(dirLight);

let nodes = [];
let telemetryLines = [];
let connectionLines = [];
let labelSprites = [];
let destroyed = false; // lifecycle guard
function createNode(name, position, color) {
  const geometry = new THREE.SphereGeometry(0.5, 32, 32);
  const material = new THREE.MeshStandardMaterial({ color, emissive: 0x111111 });
  const mesh = new THREE.Mesh(geometry, material);
  // Create label sprite for the service
  const label = createLabel(name, position);
  scene.add(label);
  // Initialize userData with all needed properties
  mesh.userData = {
    service: name,
    originalEmissive: material.emissive.getHex(),
    labelSprite: label
  };
  labelSprites.push(label);
  mesh.position.copy(position);
  scene.add(mesh);
  nodes.push(mesh);
}

// Helper: create a canvas‑based sprite for a service name.
function createLabel(text, position) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const fontSize = 48;
  // Measure text first using temporary font settings
  ctx.font = `${fontSize}px Inter,Arial,sans-serif`;
  const metrics = ctx.measureText(text);
  // Set canvas size *before* drawing – this resets the context
  canvas.width = metrics.width + 20;
  canvas.height = fontSize + 10;
  // Re‑apply drawing styles after size reset
  ctx.font = `${fontSize}px Inter,Arial,sans-serif`;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 4;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  // Draw outline then fill
  ctx.strokeText(text, 10, fontSize);
  ctx.fillText(text, 10, fontSize);
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, depthTest: false });
  const sprite = new THREE.Sprite(material);
  // Scale to world units (roughly)
  sprite.scale.set(canvas.width / 200, canvas.height / 200, 1);
  sprite.position.copy(position);
  return sprite;
}

function updateNodeLabels() {
  // Position each node‑label sprite just above its sphere
  nodes.forEach(node => {
    const lbl = node.userData.labelSprite;
    if (lbl) lbl.position.copy(node.position).add(new THREE.Vector3(0, 0.7, 0));
  });
}



function loadScenario(key) {
  if (destroyed) return; // guard

  // ----- 1️⃣ Restore selected node emissive (material still valid) -----
  if (selectedMesh) {
    const orig = selectedMesh.userData.originalEmissive;
    selectedMesh.material.emissive.setHex(orig !== undefined ? orig : 0x111111);
  }
  // ----- 2️⃣ Clear selection & inspector -----
  selectedMesh = null;
  ServiceInspector.show('');

  // ----- 3️⃣ Dispose previous resources -----
  // First, clear labelSprite references while nodes still exist.
  if (nodes.length) {
    nodes.forEach(n => { if (n.userData) delete n.userData.labelSprite; });
  }
  // Dispose label sprites (they hold CanvasTextures)
  if (labelSprites && labelSprites.length) {
    labelSprites.forEach(s => {
      if (s.material.map) s.material.map.dispose();
      s.material.dispose();
      scene.remove(s);
    });
    labelSprites = [];
  }
  // Dispose nodes
  if (nodes.length) {
    nodes.forEach(m => {
      m.geometry.dispose();
      m.material.dispose();
      scene.remove(m);
    });
    nodes = [];
  }
  // Dispose connection lines
  if (connectionLines && connectionLines.length) {
    connectionLines.forEach(l => {
      l.geometry.dispose();
      l.material.dispose();
      scene.remove(l);
    });
    connectionLines = [];
  }
  // Dispose telemetry lines
  if (telemetryLines && telemetryLines.length) {
    telemetryLines.forEach(l => {
      l.geometry.dispose();
      l.material.dispose();
      scene.remove(l);
    });
    telemetryLines = [];
  }

  // ----- 4️⃣ Build new scenario -----
  const data = scenarioData[key];
  data.services.forEach(s => {
    const pos = new THREE.Vector3(s.x, s.y, s.z);
    createNode(s.name, pos, s.color);
  });

  // Functional connections – handle all types and visual styles
  if (data.connections) {
    data.connections.forEach(conn => {
      const fromNode = nodes.find(n => n.userData.service === conn.from);
      const toNode   = nodes.find(n => n.userData.service === conn.to);
      if (!fromNode || !toNode) return;

      // Determine visual style
      let material;
      const isOptional = !!conn.optional;
      const isAlternative = !!conn.alternative;
      const isCI = conn.type === 'ci';

      if (isCI) {
        // CI/CD pipeline – distinct magenta dashed line
        material = new THREE.LineDashedMaterial({
          color: 0xff00ff,
          dashSize: 0.3,
          gapSize: 0.15,
          linewidth: 2
        });
      } else if (isOptional) {
        // Optional – green dashed line
        material = new THREE.LineDashedMaterial({
          color: 0x88cc88,
          dashSize: 0.2,
          gapSize: 0.1,
          linewidth: 2
        });
      } else if (isAlternative) {
        // Alternative – orange dashed line with different pattern
        material = new THREE.LineDashedMaterial({
          color: 0xffa500,
          dashSize: 0.1,
          gapSize: 0.05,
          linewidth: 2
        });
      } else {
        // Primary request – solid gray line
        material = new THREE.LineBasicMaterial({
          color: 0xcccccc,
          linewidth: 2
        });
      }

      const geometry = new THREE.BufferGeometry().setFromPoints([fromNode.position, toNode.position]);
      const line = new THREE.Line(geometry, material);
      // Dashed lines need distances computed on the line object
      if (material instanceof THREE.LineDashedMaterial) line.computeLineDistances();
      line.userData = conn; // keep metadata
      scene.add(line);
      connectionLines.push(line);

      // Add simple tooltip sprite if a label is provided
      if (conn.label) {
        const mid = new THREE.Vector3().addVectors(fromNode.position, toNode.position).multiplyScalar(0.5);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        ctx.font = '48px sans-serif';
        const metrics = ctx.measureText(conn.label);
        canvas.width = metrics.width + 20;
        canvas.height = 60;
        ctx.font = '48px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#000';
        ctx.fillText(conn.label, 10, 45);
        const texture = new THREE.CanvasTexture(canvas);
        const spriteMat = new THREE.SpriteMaterial({ map: texture, depthTest: false });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.scale.set(canvas.width / 100, canvas.height / 100, 1);
        sprite.position.copy(mid);
        scene.add(sprite);
        if (conn.optional === true) {
          // Compute a perpendicular offset from the line direction to avoid overlap.
          const dir = new THREE.Vector3().subVectors(toNode.position, fromNode.position).normalize();
          // Choose an up vector that is not colinear with dir.
          let up = new THREE.Vector3(0, 1, 0);
          // If dir is parallel to up, pick an alternative axis.
          if (Math.abs(dir.dot(up)) > 0.99) up = new THREE.Vector3(1, 0, 0);
          const perp = new THREE.Vector3().crossVectors(dir, up).normalize();
          // Ensure a minimum offset distance (0.3 world units) for clear separation.
          const offset = Math.max(perp.length(), 0.3);
          sprite.position.add(perp.multiplyScalar(offset));
        }
        labelSprites.push(sprite);
      }
    });
  }

  // ----- 6️⃣ Telemetry (dashed) to CloudWatch -----
  const cloudNode = nodes.find(n => n.userData.service === 'CloudWatch');
  if (cloudNode) {
    nodes.forEach(n => {
      if (n === cloudNode) return;
      const material = new THREE.LineDashedMaterial({ color: 0x888888, dashSize: 0.2, gapSize: 0.1 });
      const geometry = new THREE.BufferGeometry().setFromPoints([n.position, cloudNode.position]);
      const line = new THREE.Line(geometry, material);
      // Dashed telemetry lines need distances computed on the line object
      if (material instanceof THREE.LineDashedMaterial) line.computeLineDistances();
      scene.add(line);
      telemetryLines.push(line);
    });
  }

  // Deterministic initial label positioning – run before any animation loop.
  updateNodeLabels();
  // P3.8: hand the freshly built line arrays to the Journey Tracer. Runs at
  // startup and on every layout switch: the tracer discards all previous line
  // references, re-baselines the new materials and re-applies the current
  // trace state. Additive integration only — no behavior change.
  JourneyTracer.registerLines(connectionLines, telemetryLines);
  renderScene();
}

// Raycaster for node selection (already defined above)
function onClick(event) {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObjects(nodes);
  if (intersects.length > 0) {
    const mesh = intersects[0].object;
    const service = mesh.userData.service;
    // Restore previous selection material
    if (selectedMesh && selectedMesh !== mesh) {
      selectedMesh.material.emissive.setHex(0x111111);
    }
    // Highlight new selection
    mesh.material.emissive.setHex(0x222222);
    selectedMesh = mesh;
    ServiceInspector.show(service);
  } else {
    // Clicked empty space – clear selection
    if (selectedMesh) {
      // Restore original emissive value stored on creation
      const original = selectedMesh.userData.originalEmissive;
      selectedMesh.material.emissive.setHex(original !== undefined ? original : 0x111111);
      selectedMesh = null;
    }
    ServiceInspector.show('');
  }
  renderScene();
}
// UI hookup – scenario selector
const selector = document.getElementById('scenarioSelect');
function onScenarioChange(e) {
  if (destroyed) return;
  loadScenario(e.target.value);
}
selector.addEventListener('change', onScenarioChange);
// Load default scenario
loadScenario(selector.value);
// Initialize console placeholder
if (typeof ExecConsole !== 'undefined' && ExecConsole.init) {
  ExecConsole.init();
}

// ---------------------------------------------------------------------------
// Milestone 2: Run control + engine-to-visualization wiring.
// The Run control alone starts execution; node clicks above remain
// inspect-only. Node geometry, layout and the Phase 1 visual design are
// untouched — run states are shown purely via emissive tints.
// ---------------------------------------------------------------------------

const execSelector = document.getElementById('execScenarioSelect');
const runButton = document.getElementById('runButton');
const pauseResumeButton = document.getElementById('pauseResumeButton');
const cancelButton = document.getElementById('cancelButton');
const finalStatusEl = document.getElementById('finalStatus');

// Populate the execution-scenario dropdown from the engine's scenario model.
if (execSelector) {
  for (const [id, cfg] of Object.entries(executionScenarios)) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = cfg.name;
    execSelector.appendChild(opt);
  }
}

// Visual node states for a run (emissive tints only).
const RUN_EMISSIVE = {
  running: 0x0288d1,   // blue  – attempt in flight
  succeeded: 0x2e7d32,  // green – succeeded
  failed: 0xc62828,     // red   – failed (final attempt)
  cancelled: 0x616161    // gray  – cancelled
};

// Only the current run may touch the display. Every engine event is tagged
// with its originating runId; events from any other (previous) run are stale
// and are ignored, including late SNS branch events.
let activeRunId = null;

function resetRunVisuals() {
  nodes.forEach(n => {
    n.material.emissive.setHex(n.userData.originalEmissive !== undefined ? n.userData.originalEmissive : 0x111111);
  });
  renderScene();
}

function setNodeState(service, state) {
  const node = nodes.find(n => n.userData.service === service);
  if (!node) return; // service not present in the current visual layout
  node.material.emissive.setHex(RUN_EMISSIVE[state] !== undefined ? RUN_EMISSIVE[state] : 0x111111);
  renderScene();
}

function showFinalStatus(status) {
  if (!finalStatusEl) return;
  finalStatusEl.textContent = status;
  finalStatusEl.dataset.status = String(status).toLowerCase();
}

function onEngineEvent(ev) {
  if (destroyed) return; // no UI updates after teardown
  if (ev.type === 'run:start') activeRunId = ev.runId; // adopt the newest run
  if (!ev.runId || ev.runId !== activeRunId) return;   // stale-event guard
  switch (ev.type) {
    case 'run:start':
      ExecConsole.log(`▶ Run started: ${(executionScenarios[ev.scenario] && executionScenarios[ev.scenario].name) || ev.scenario}`);
      break;
    case 'node:start':
      setNodeState(ev.node, 'running');
      ExecConsole.log(`→ ${ev.node}: attempt ${ev.attempt} running`);
      break;
    case 'node:success':
      setNodeState(ev.node, 'succeeded');
      ExecConsole.log(`✓ ${ev.node}: attempt ${ev.attempt} succeeded`);
      break;
    case 'node:failed':
      setNodeState(ev.node, 'failed');
      ExecConsole.log(`✗ ${ev.node}: attempt ${ev.attempt} FAILED — ${ev.error}${ev.final ? ' (no retries left)' : ''}`);
      break;
    case 'node:retry':
      ExecConsole.log(`… ${ev.node}: retrying in ${ev.delayMs}ms (attempt ${ev.nextAttempt})`);
      break;
    case 'node:cancelled':
      setNodeState(ev.node, 'cancelled');
      ExecConsole.log(`– ${ev.node}: cancelled`);
      break;
    case 'telemetry':
      ExecConsole.log(`· CloudWatch ← telemetry from ${ev.node}`);
      break;
    case 'run:paused':
      // P3.1: toggle label, show PAUSED in the badge (restored on resume)
      if (pauseResumeButton) { pauseResumeButton.textContent = 'Resume'; }
      showFinalStatus('PAUSED');
      ExecConsole.log(
        ev.phase === 'backoff'
          ? `⏸ Paused during ${ev.node} backoff — ${ev.remainingBackoffMs}ms remaining`
          : `⏸ Paused during ${ev.node} execution`
      );
      break;
    case 'run:resumed':
      if (pauseResumeButton) { pauseResumeButton.textContent = 'Pause'; }
      showFinalStatus(''); // badge returns to its pre-pause (running) state
      ExecConsole.log('▶ Resumed');
      break;
    case 'final:status':
      // P3.1/P3.2: once the terminal event is emitted the run can no longer
      // be paused or cancelled — disable both controls.
      if (pauseResumeButton) { pauseResumeButton.disabled = true; pauseResumeButton.textContent = 'Pause'; }
      if (cancelButton) { cancelButton.disabled = true; }
      showFinalStatus(ev.status);
      ExecConsole.log(`■ FINAL STATUS: ${ev.status}`);
      break;
  }
}

const offEngineEvents = RequestEngine.on('*', onEngineEvent);

async function onRunClick() {
  if (destroyed || !execSelector) return;
  if (RequestEngine.isActive()) return; // engine enforces single-active as well
  const scenarioId = execSelector.value;
  // P3.5: capture the selected scenario for this run — its existing
  // description is shown as the pre-run briefing and the SAME scenario's
  // teachingNote becomes the post-run lesson line. Read-only inputs.
  const scenario = executionScenarios[scenarioId];
  runButton.disabled = true;            // Run disabled while a request is active
  if (pauseResumeButton) { pauseResumeButton.disabled = false; pauseResumeButton.textContent = 'Pause'; }
  if (cancelButton) { cancelButton.disabled = false; }
  showFinalStatus('');
  ExecConsole.clear();
  resetRunVisuals();
  // P3.8: restore connection lines to their exact baseline materials BEFORE
  // the engine is invoked — a run rejected before run:start (requirement A)
  // therefore can never leave a previous run's trace colors visible.
  JourneyTracer.reset();
  // P3.6: the next run clears any previous outcome analysis — the inspector
  // pane returns to its placeholder for the duration of the run (the same
  // reset path loadScenario already uses on layout switching).
  ServiceInspector.show('');
  try {
    // P3.5: exactly one scenario briefing, after the console is cleared and
    // before execution starts.
    if (scenario && scenario.description) {
      ExecConsole.log(`Scenario: ${scenario.description}`);
    }
    const res = await RequestEngine.run(scenarioId, { pacingMs: 350 });
    // P3.3: one-line console note when post-terminal optional work settled.
    // Fires only for runs whose terminal status was followed by more events
    // (the drain case); cancelled/failed runs end at their terminal event.
    const finalIdx = res.events.findIndex(e => e.type === 'final:status');
    if (finalIdx !== -1 && res.events.length > finalIdx + 1) {
      ExecConsole.log('✓ Optional work settled — run complete');
    }
    // P3.5: exactly one lesson line, logged after run() resolves — i.e. after
    // any optional post-terminal work has settled. Natural outcomes only:
    // CANCELLED runs never show a lesson.
    if (scenario && scenario.teachingNote
        && (res.finalStatus === 'SUCCESS' || res.finalStatus === 'FAILURE')) {
      ExecConsole.log(`Lesson: ${scenario.teachingNote}`);
    }
    // P3.6: post-run outcome analysis into the inspector pane. Natural
    // SUCCESS/FAILURE only — CANCELLED never renders (build() returns null
    // and this guard also holds). Rendered after the Lesson line; every fact
    // (attempts, delays, recovery, downstream cancellations, SNS behavior)
    // derives from the run's actual events. The pane stays user-owned: node
    // selection, layout switching and the next run all replace/clear it.
    if (res.finalStatus === 'SUCCESS' || res.finalStatus === 'FAILURE') {
      OutcomeAnalysis.render(res, scenario);
    }
  } catch (err) {
    // Engine rejected the run (invalid config / already active). This is not
    // a terminal status — surface it in the console only.
    ExecConsole.log(`! Engine error: ${err && err.message ? err.message : err}`);
  } finally {
    runButton.disabled = false;
    if (pauseResumeButton) { pauseResumeButton.disabled = true; pauseResumeButton.textContent = 'Pause'; }
    if (cancelButton) { cancelButton.disabled = true; }
  }
}

// P3.1: Pause/Resume toggle — Pause alone (with Run) controls execution; node
// clicks remain inspect-only. Refuses post-terminal pausing via the engine.
function onPauseResumeClick() {
  if (destroyed) return;
  try {
    if (RequestEngine.isPaused()) {
      RequestEngine.resume();
    } else if (RequestEngine.isActive()) {
      RequestEngine.pause();
    }
  } catch (err) {
    ExecConsole.log(`! Engine error: ${err && err.message ? err.message : err}`);
  }
}

if (runButton) {
  runButton.addEventListener('click', onRunClick);
}
if (pauseResumeButton) {
  pauseResumeButton.addEventListener('click', onPauseResumeClick);
}

// P3.2: Cancel control — stops the active run; the engine refuses cancellation
// once the terminal status has been emitted. Badge/console reporting for
// CANCELLED flows through the existing generic final:status and node:cancelled
// handlers, so no other wiring is needed.
function onCancelClick() {
  if (destroyed) return;
  try {
    RequestEngine.cancel();
  } catch (err) {
    ExecConsole.log(`! Engine error: ${err && err.message ? err.message : err}`);
  }
}

if (cancelButton) {
  cancelButton.addEventListener('click', onCancelClick);
}


let animId = null; // holds the active requestAnimationFrame ID

function renderScene() {
  if (destroyed) return; // guard against rendering after destroy
  renderer.render(scene, camera);
}

function animate() {
  if (destroyed) return; // stop scheduling after destruction
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) {
    // Update controls (including damping) before rendering
    controls.update();
    updateNodeLabels();
      // Keep node label sprites positioned above their nodes
      nodes.forEach(node => {
        const lbl = node.userData.labelSprite;
        if (lbl) lbl.position.copy(node.position).add(new THREE.Vector3(0, 0.7, 0));
      });
    animId = requestAnimationFrame(animate);
  }
  renderScene();
}
animate(); // initial call – will render once immediately


// Resize handling
function onResize() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  renderer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  // Re‑position labels after size change (camera may have moved)
  updateNodeLabels();
  renderScene();
}
window.addEventListener('resize', onResize);

// Cleanup / destroy
function disposeExplorer() {
  // Remove the beforeunload listener that invoked this cleanup
  window.removeEventListener('beforeunload', disposeExplorer);
  if (destroyed) return; // idempotent
  destroyed = true;

  // Cancel any pending animation frame
  if (animId !== null) {
    cancelAnimationFrame(animId);
    animId = null;
  }

  // Remove event listeners (exact callbacks)
  canvas.removeEventListener('click', onClick);
  window.removeEventListener('resize', onResize);
  selector.removeEventListener('change', onScenarioChange);

  // Dispose label sprites (shared cleanup for rebuild & final teardown)
  if (labelSprites && labelSprites.length) {
    // Clear stored label references on nodes while they still exist.
    nodes.forEach(n => { if (n.userData) delete n.userData.labelSprite; });
    labelSprites.forEach(s => {
      if (s.material.map) s.material.map.dispose(); // CanvasTexture
      s.material.dispose();                         // SpriteMaterial
      scene.remove(s);
    });
    labelSprites = [];
  }

  // Dispose nodes
  nodes.forEach(m => {
    m.geometry.dispose();
    m.material.dispose();
    scene.remove(m);
  });
  nodes = [];

  // Dispose functional connection lines
  connectionLines && connectionLines.forEach(l => {
    l.geometry.dispose();
    l.material.dispose();
    scene.remove(l);
  });
  connectionLines = [];

  // Dispose telemetry lines
  telemetryLines && telemetryLines.forEach(l => {
    l.geometry.dispose();
    l.material.dispose();
    scene.remove(l);
  });
  telemetryLines = [];

  // Milestone 2 + P3.1/P3.2: unwire the Run/Pause/Cancel controls and the engine subscription.
  if (runButton) runButton.removeEventListener('click', onRunClick);
  if (pauseResumeButton) pauseResumeButton.removeEventListener('click', onPauseResumeClick);
  if (cancelButton) cancelButton.removeEventListener('click', onCancelClick);
  if (typeof offEngineEvents === 'function') offEngineEvents();

  // Dispose controls & renderer (after all scene objects are removed)
  controls.removeEventListener('change', onControlsChange);
  controls.dispose();
  renderer.dispose();
}
window.addEventListener('beforeunload', disposeExplorer);