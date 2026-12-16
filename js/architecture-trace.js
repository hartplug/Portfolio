// architecture-trace.js
// P3.8 — Interactive Architecture Tracing (owner-authorized).
//
// A strictly READ-ONLY observer of the request-engine event stream. It never
// calls engine control methods (run/pause/resume/cancel), never mutates engine
// state or event payloads, and never introduces a parallel execution
// mechanism — it only subscribes through the existing public
// RequestEngine.on('*', handler) API, exactly like the explorer's own wiring.
//
// Layers:
//   1. createTraceModel()  — pure event->state reducer. No DOM, no THREE.js;
//      independently testable in Node (tests/trace-model.test.mjs).
//   2. JourneyTracer       — the singleton the explorer wires up. It owns the
//      engine subscription (with the accepted stale-runId guard), the
//      connection-line registry (baseline material snapshots + state colors)
//      and the reset path. Mutates ONLY material.color / material.opacity /
//      material.transparent on the existing per-line instances — no material
//      creation, replacement or disposal.
//
// Hard rules encoded here (owner-authorized P3.8 spec):
//   - The mandatory path comes from the engine's exported MANDATORY_PATH,
//     never inferred from visual geometry.
//   - The S3 -> Response engine-path segment has no visual line; it is tracked
//     in the model but never rendered.
//   - SNS is an independent optional branch: its failure marks only the
//     Lambda->SNS segment and never propagates into mandatory-path state.
//   - Same-run events are consumed AFTER final:status so drain-time SNS
//     events are captured; stale runIds are ignored.
//   - Telemetry is counted separately and never changes connection states.
//   - Attempt numbers and delayMs come verbatim from events; no elapsed time
//     or timestamps are invented (engine events carry only monotonic
//     seq/tick counters, which are never surfaced as durations).
//   - Cancellation is never represented as failure.

import { RequestEngine, MANDATORY_PATH } from './requestEngine.js';

// ---------------------------------------------------------------------------
// Segment model — derived from the engine's mandatory path definition.
// ---------------------------------------------------------------------------
const MANDATORY_SEGMENTS = [];
for (let i = 0; i < MANDATORY_PATH.length - 1; i++) {
  MANDATORY_SEGMENTS.push({
    from: MANDATORY_PATH[i],
    to: MANDATORY_PATH[i + 1],
    kind: 'mandatory'
  });
}
// The single optional branch in the engine design: SNS launches after Lambda.
const OPTIONAL_SEGMENTS = [{ from: 'Lambda', to: 'SNS', kind: 'optional' }];
const ALL_SEGMENTS = [...MANDATORY_SEGMENTS, ...OPTIONAL_SEGMENTS];

const segKey = (seg) => `${seg.from}\u2192${seg.to}`;

// ---------------------------------------------------------------------------
// createTraceModel() — the pure reducer.
// ---------------------------------------------------------------------------
export function createTraceModel() {
  const edges = {};
  for (const seg of ALL_SEGMENTS) {
    edges[segKey(seg)] = { ...seg, state: 'pending' };
  }
  const nodes = {};      // name -> { status, attempts, lastError?, retries[] }
  const telemetry = {};  // node -> count (kept separate from edge states)
  let runId = null;
  let phase = 'idle';     // idle | running | terminal
  let finalStatus = null;

  function reset() {
    for (const seg of ALL_SEGMENTS) edges[segKey(seg)].state = 'pending';
    for (const k of Object.keys(nodes)) delete nodes[k];
    for (const k of Object.keys(telemetry)) delete telemetry[k];
    runId = null;
    phase = 'idle';
    finalStatus = null;
  }

  // The segment ENDING at this node (incoming edge), if any.
  function inEdgeOf(name) {
    for (const seg of ALL_SEGMENTS) {
      if (seg.to === name) return seg;
    }
    return null;
  }

  function nodeRecord(name) {
    if (!nodes[name]) {
      nodes[name] = { status: 'pending', attempts: 0, retries: [] };
    }
    return nodes[name];
  }

  // Final-failure propagation. A mandatory node failing marks its incoming
  // segment (or, for the first path node — API Gateway, which has no incoming
  // segment — its outgoing segment) failed and skips every mandatory segment
  // after it, plus a not-yet-started SNS branch. An OPTIONAL node (SNS)
  // failing marks ONLY its own incoming segment failed — the failure never
  // propagates into mandatory-path state.
  function applyFinalFailure(nodeName) {
    const inSeg = inEdgeOf(nodeName);
    if (MANDATORY_PATH.indexOf(nodeName) === -1) {
      if (inSeg) edges[segKey(inSeg)].state = 'failed';
      return;
    }
    const failedSeg = inSeg
      ? inSeg
      : MANDATORY_SEGMENTS.find((s) => s.from === nodeName) || null;
    if (failedSeg) edges[segKey(failedSeg)].state = 'failed';
    const afterFailed = (seg) => {
      if (seg.kind !== 'mandatory') return false;
      return failedSeg ? MANDATORY_SEGMENTS.indexOf(seg) > MANDATORY_SEGMENTS.indexOf(failedSeg) : false;
    };
    for (const seg of MANDATORY_SEGMENTS) {
      if (afterFailed(seg)) edges[segKey(seg)].state = 'skipped';
    }
    const sns = OPTIONAL_SEGMENTS[0];
    if (edges[segKey(sns)].state === 'pending') edges[segKey(sns)].state = 'skipped';
  }

  function ingest(ev) {
    if (!ev || typeof ev.type !== 'string') return;
    if (ev.type === 'run:start') {
      reset();
      runId = ev.runId || null;
      phase = 'running';
      return;
    }
    // Stale-runId guard: events from any other (previous) run are ignored.
    if (!ev.runId || ev.runId !== runId) return;
    switch (ev.type) {
      case 'node:start': {
        const seg = inEdgeOf(ev.node);
        if (seg) edges[segKey(seg)].state = 'active'; // re-asserted on retries
        const rec = nodeRecord(ev.node);
        rec.status = 'running';
        rec.attempts = Math.max(rec.attempts, ev.attempt || 0);
        break;
      }
      case 'node:success': {
        const seg = inEdgeOf(ev.node);
        if (seg) edges[segKey(seg)].state = 'completed';
        const rec = nodeRecord(ev.node);
        rec.status = 'succeeded';
        rec.attempts = Math.max(rec.attempts, ev.attempt || 0);
        break;
      }
      case 'node:failed': {
        const rec = nodeRecord(ev.node);
        // A non-final failure keeps the incoming edge ACTIVE while a retry is
        // still possible; the node stays 'running' until it resolves.
        rec.status = ev.final ? 'failed' : 'running';
        rec.attempts = Math.max(rec.attempts, ev.attempt || 0);
        rec.lastError = { code: ev.error, message: ev.message };
        if (ev.final) applyFinalFailure(ev.node);
        break;
      }
      case 'node:retry': {
        // Real backoff value, recorded verbatim — never converted to a
        // timestamp or elapsed-time claim.
        nodeRecord(ev.node).retries.push({
          nextAttempt: ev.nextAttempt,
          delayMs: ev.delayMs
        });
        break;
      }
      case 'node:cancelled': {
        // Cancellation is never failure: active/pending incoming edges of
        // the cancelled node become skipped. The first mandatory-path node
        // (API Gateway) has no incoming edge — for it, the OUTGOING mandatory
        // segment becomes skipped instead, so an early cancellation can never
        // leave a pending edge behind, even if no further cancellation events
        // follow. Already-terminal edges (completed/failed/skipped) are left
        // untouched — idempotent with the mandatory-failure propagation.
        const seg = inEdgeOf(ev.node)
          || MANDATORY_SEGMENTS.find((s) => s.from === ev.node)
          || null;
        if (seg && (edges[segKey(seg)].state === 'active'
                    || edges[segKey(seg)].state === 'pending')) {
          edges[segKey(seg)].state = 'skipped';
        }
        nodeRecord(ev.node).status = 'cancelled';
        break;
      }
      case 'telemetry': {
        // Counter only — telemetry never changes connection states.
        telemetry[ev.node] = (telemetry[ev.node] || 0) + 1;
        break;
      }
      case 'run:paused':
      case 'run:resumed':
        // Informational: current visual states are preserved as-is.
        break;
      case 'final:status': {
        // Latch the terminal status but do NOT stop consuming same-run
        // events — drain-time SNS activity must still be captured.
        phase = 'terminal';
        finalStatus = ev.status;
        break;
      }
      default:
        break;
    }
  }

  function snapshot() {
    const edgeStates = {};
    for (const seg of ALL_SEGMENTS) edgeStates[segKey(seg)] = edges[segKey(seg)].state;
    const nodeStates = {};
    for (const [name, rec] of Object.entries(nodes)) {
      nodeStates[name] = {
        status: rec.status,
        attempts: rec.attempts,
        ...(rec.lastError ? { lastError: { ...rec.lastError } } : {}),
        retries: rec.retries.map((r) => ({ ...r }))
      };
    }
    return {
      runId,
      phase,
      finalStatus,
      edges: edgeStates,
      nodes: nodeStates,
      telemetry: { ...telemetry }
    };
  }

  return { ingest, reset, snapshot };
}

// ---------------------------------------------------------------------------
// JourneyTracer — explorer-facing singleton.
// ---------------------------------------------------------------------------
const TRACE_COLORS = {
  active: 0x00e5ff,   // cyan
  completed: 0x2e7d32, // green (matches the node succeeded tint)
  failed: 0xc62828,    // red (matches the node failed tint)
  SKIPPED_OPACITY: 0.22
};

export const JourneyTracer = (() => {
  const model = createTraceModel();
  // Registry entries: { line, from, to, baseline: {color,opacity,transparent} }.
  // Telemetry lines are registered for baseline bookkeeping only (they are
  // never state-tinted; telemetry animation is explicitly deferred).
  let connectionEntries = [];
  let telemetryEntries = [];
  let subscribed = false;

  function snapshotMaterial(line) {
    const m = line.material;
    return { color: m.color.getHex(), opacity: m.opacity, transparent: m.transparent };
  }

  function restoreMaterial(entry) {
    const m = entry.line.material;
    m.color.setHex(entry.baseline.color);
    m.opacity = entry.baseline.opacity;
    m.transparent = entry.baseline.transparent;
  }

  function stateOf(entry) {
    const snap = model.snapshot();
    const key = `${entry.from}\u2192${entry.to}`;
    return Object.prototype.hasOwnProperty.call(snap.edges, key) ? snap.edges[key] : null;
  }

  function applyState(entry) {
    const state = stateOf(entry);
    const m = entry.line.material;
    if (!state || state === 'pending') {
      restoreMaterial(entry);
      return;
    }
    if (state === 'skipped') {
      // Baseline color, dimmed — no dash-pattern or geometry change.
      m.color.setHex(entry.baseline.color);
      m.opacity = TRACE_COLORS.SKIPPED_OPACITY;
      m.transparent = true;
      return;
    }
    // active | completed | failed: color + full opacity. WebGL ignores
    // linewidth, so color/opacity carry the state; solid lines stay solid
    // and dashed lines keep their existing dash pattern.
    m.color.setHex(TRACE_COLORS[state]);
    m.opacity = entry.baseline.opacity;
    m.transparent = entry.baseline.transparent;
  }

  function applyAll() {
    for (const entry of connectionEntries) applyState(entry);
  }

  function onEngineEvent(ev) {
    try {
      model.ingest(ev);
      applyAll();
    } catch (_) { /* tracing must never break engine determinism */ }
  }

  return {
    /** Register the current line arrays (called after line construction in
     *  loadScenario() — at startup and on every layout switch). All previous
     *  references are discarded wholesale; the fresh lines are baselined and
     *  the current trace state is re-applied to whatever lines exist. */
    registerLines(lines, telemetry) {
      connectionEntries = [];
      telemetryEntries = [];
      for (const line of (lines || [])) {
        const meta = line.userData || {};
        if (!meta.from || !meta.to) continue;
        connectionEntries.push({
          line,
          from: meta.from,
          to: meta.to,
          baseline: snapshotMaterial(line)
        });
      }
      for (const line of (telemetry || [])) {
        telemetryEntries.push({ line, baseline: snapshotMaterial(line) });
      }
      if (!subscribed) {
        // One subscription for the tracer's lifetime. Read-only observer:
        // the tracer never calls any engine control method.
        RequestEngine.on('*', onEngineEvent);
        subscribed = true;
      }
      applyAll();
    },

    /** Restore every registered line to its exact baseline material state
     *  and reset the model. Called by the explorer alongside the existing
     *  run-visual reset BEFORE the engine is invoked, so a run rejected
     *  before run:start can never leave stale colors visible. */
    reset() {
      for (const entry of connectionEntries) restoreMaterial(entry);
      for (const entry of telemetryEntries) restoreMaterial(entry);
      model.reset();
    },

    /** Test/inspection hook: full trace state (pure model snapshot). */
    getTraceState() {
      return model.snapshot();
    },

    /** Test/inspection hook: deterministic material readback of every
     *  registered connection line — {from, to, color, opacity, transparent}.
     *  No screenshots or pixel sampling needed for assertions. */
    getRegisteredLines() {
      return connectionEntries.map((e) => ({
        from: e.from,
        to: e.to,
        color: e.line.material.color.getHex(),
        opacity: e.line.material.opacity,
        transparent: e.line.material.transparent
      }));
    }
  };
})();
