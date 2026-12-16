// requestEngine.js
// Phase 2 Milestone 1 — Execution Engine + cooperative scheduler.
//
// Approved design rules encoded in this engine (execution-engine spec):
// - Mandatory request path: API Gateway → Lambda → DynamoDB → S3 → Response.
//   Every scenario is validated against this exact path at load time.
// - CloudWatch Logs/Metrics are telemetry, not graph dependencies: telemetry
//   is emitted alongside node outcomes and never blocks the request path, but
//   required telemetry must be emitted before SUCCESS is finalized.
// - SNS is an optional branch after Lambda: its failure is recorded as its own
//   node event and never changes the mandatory request's final status.
// - Response is mandatory; the engine refuses to finalize SUCCESS unless
//   Response (and required telemetry) has completed.
// - maxRetries counts retries AFTER the first attempt; total attempts =
//   maxRetries + 1. failOnAttempts lists the exact attempt numbers that fail.
// - Deterministic event ordering; cooperative scheduler that yields to the
//   event loop between every event — never a synchronous full-run loop.
// - Node selection remains inspect-only: RequestEngine.run() alone starts
//   execution.
// - Only one request may be active at a time.
// - Final statuses are exactly SUCCESS, FAILURE or CANCELLED, and the
//   terminal event is emitted exactly once per run.
//
// Deliberately out of scope for Milestone 1 (deferred to later milestones):
// pause/resume, user-initiated cancellation, finalization/drain refinements,
// and any UI wiring. The engine is UI-free and emits events only.

import { executionScenarios } from './scenarioData.js';

// The one and only mandatory request path (approved rule, enforced below).
export const MANDATORY_PATH = ['API Gateway', 'Lambda', 'DynamoDB', 'S3', 'Response'];
export const FINAL_STATUSES = ['SUCCESS', 'FAILURE', 'CANCELLED'];

const TICK_MS = 1;                 // scheduler tick (spec: 1 tick = 1 ms)
const DEFAULT_BACKOFF_MS = 200;    // base retry backoff
const DEFAULT_BACKOFF_CAP_MS = 4000;
const STORAGE_KEY = 'pt-phase2-engine-state';

class EngineError extends Error {
  constructor(message) {
    super(message);
    this.name = 'EngineError';
  }
}

// Cooperative primitives: every wait goes through the event loop (setTimeout),
// so the UI thread is never blocked and event order stays deterministic.
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

// P3.1 — Pause-aware waits. PAUSE_SLICE_MS bounds how long a single sleep can
// run before the pause flag is re-checked, i.e. the worst-case pause-recognition
// latency and the backoff-preservation tolerance (documented: preserved
// remaining backoff is exact to +0/-PAUSE_SLICE_MS; it never restarts and
// never overcounts by more than one slice).
const PAUSE_SLICE_MS = 50;

// Park the caller while the run is paused. Consumes no logical time, never
// polls, and never blocks the event loop (pure promise-based waiters).
function pauseGate(ctx) {
  return new Promise((resolve) => {
    ctx.resumeWaiters.add(resolve);
  });
}

// Pause-aware wait: tracks remaining time explicitly and consumes time only
// while unpaused. A slice that ends paused is NOT consumed, so the held
// duration does not run down during a pause and Resume continues with the
// remaining delay instead of restarting it.
// P3.2: a cancellation request interrupts the wait immediately — pacing and
// backoff waits return at once so the run settles without waiting out delays.
async function pausableWait(ctx, totalMs) {
  let remaining = Math.max(0, totalMs);
  while (remaining > 0) {
    if (ctx.cancelRequested) return;
    if (ctx.paused) { await pauseGate(ctx); continue; }
    const slice = Math.min(PAUSE_SLICE_MS, remaining);
    await sleep(slice);
    if (ctx.cancelRequested) return;
    if (!ctx.paused) {
      remaining -= slice;
      if (ctx.currentPhase && ctx.currentPhase.kind === 'backoff') {
        ctx.currentPhase.remainingMs = remaining;
      }
    }
  }
}

// Cooperative pacing gate (replaces the bare yield): yields to the event loop
// and is pause-aware, with the same slice-bounded pause recognition.
function gate(ctx, pacingMs) {
  return pausableWait(ctx, Math.max(TICK_MS, pacingMs));
}

function validateScenarioConfig(scenarioId, scenario) {
  if (!scenario || typeof scenario !== 'object') {
    throw new EngineError(`Unknown scenario: ${scenarioId}`);
  }
  if (!Array.isArray(scenario.path) || scenario.path.join('\u2192') !== MANDATORY_PATH.join('\u2192')) {
    throw new EngineError(
      `Scenario "${scenarioId}" violates the approved mandatory request path ` +
      `(API Gateway \u2192 Lambda \u2192 DynamoDB \u2192 S3 \u2192 Response).`
    );
  }
  const steps = scenario.steps || {};
  const stepList = MANDATORY_PATH.map((name) => [name, steps[name]]);
  if (scenario.sns && scenario.sns.enabled) stepList.push(['SNS', scenario.sns]);
  for (const [name, cfg] of stepList) {
    if (!cfg) throw new EngineError(`Scenario "${scenarioId}" is missing step "${name}".`);
    const max = cfg.maxRetries ?? 0;
    if (!Number.isInteger(max) || max < 0) {
      throw new EngineError(`Scenario "${scenarioId}", step "${name}": maxRetries must be a non-negative integer.`);
    }
    if (!Array.isArray(cfg.failOnAttempts)) {
      throw new EngineError(`Scenario "${scenarioId}", step "${name}": failOnAttempts must be an array.`);
    }
    for (const attempt of cfg.failOnAttempts) {
      if (!Number.isInteger(attempt) || attempt < 1 || attempt > max + 1) {
        throw new EngineError(
          `Scenario "${scenarioId}", step "${name}": failOnAttempts entry ${attempt} ` +
          `is outside the possible attempts 1..${max + 1}.`
        );
      }
    }
  }
}

function backoffDelay(cfg, failedAttempt) {
  const base = cfg.backoffMs ?? DEFAULT_BACKOFF_MS;
  const cap = cfg.backoffCapMs ?? DEFAULT_BACKOFF_CAP_MS;
  return Math.min(base * Math.pow(2, failedAttempt - 1), cap);
}

function makeNode(name, cfg, mandatory, telemetry) {
  return {
    name,
    mandatory,
    telemetry,
    maxRetries: cfg.maxRetries ?? 0,
    failOnAttempts: [...(cfg.failOnAttempts || [])],
    failure: cfg.failure || null,
    backoffMs: cfg.backoffMs ?? DEFAULT_BACKOFF_MS,
    backoffCapMs: cfg.backoffCapMs ?? DEFAULT_BACKOFF_CAP_MS,
    status: 'idle',        // idle | running | succeeded | failed | cancelled
    attempts: 0,
    telemetryEmitted: false
  };
}

function buildContext(scenarioId, scenario) {
  const nodes = {};
  for (const name of MANDATORY_PATH) {
    // Mandatory service nodes emit telemetry; Response is the caller-facing
    // result and is not a telemetry source.
    nodes[name] = makeNode(name, scenario.steps[name] || { maxRetries: 0, failOnAttempts: [] }, true, name !== 'Response');
  }
  if (scenario.sns && scenario.sns.enabled) {
    nodes['SNS'] = makeNode('SNS', scenario.sns, false, true);
  }
  return {
    scenarioId,
    scenario,
    path: [...MANDATORY_PATH],
    nodes,
    aborted: false,
    // P3.1 pause/resume bookkeeping (per-run):
    paused: false,
    resumeWaiters: new Set(),
    currentPhase: null, // { kind: 'node-execution' | 'backoff', node, remainingMs? }
    // P3.2 cancellation bookkeeping (transient — not part of the state snapshot):
    cancelRequested: false,
    state: {
      scenarioId,
      runId: `run-${Date.now().toString(36)}-${++runCounter}`,
      tick: 0,
      seq: 0,
      active: true,
      paused: false,
      // P3.3 lifecycle phase (state only — never an event type):
      //   running → finalised → (draining, only while optional post-terminal
      //   work remains unsettled) → complete, immediately before run() resolves.
      // Runs without optional post-terminal work go finalised → complete.
      phase: 'running',
      finalStatus: null,
      nodes: {},
      events: []
    }
  };
}

function snapshotNodes(ctx) {
  const out = {};
  for (const [name, node] of Object.entries(ctx.nodes)) {
    out[name] = {
      status: node.status,
      attempts: node.attempts,
      mandatory: node.mandatory,
      telemetryEmitted: node.telemetryEmitted
    };
  }
  ctx.state.nodes = out;
}

// Persist an immutable snapshot after every event emission (spec pitfall:
// write the snapshot after each event so a crash cannot lose the latest
// status). Telemetry failures are non-fatal — storage may be unavailable
// (e.g. file:// tests); the event log in the run result stays authoritative.
function persist(state) {
  try {
    const snapshot = {
      ...state,
      events: { count: state.events.length, last: state.events[state.events.length - 1] || null }
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch (_) { /* non-fatal */ }
}

const listeners = new Set();

function notify(event) {
  for (const entry of listeners) {
    if (entry.type !== '*' && entry.type !== event.type) continue;
    try {
      entry.handler(event);
    } catch (_) { /* listener errors must never break engine determinism */ }
  }
}

function emit(ctx, detail) {
  // Every event is tagged with its originating run id so UI consumers can
  // discard stale events from a previous run (Milestone 2 requirement).
  const event = Object.freeze({ seq: ++ctx.state.seq, tick: ++ctx.state.tick, runId: ctx.state.runId, ...detail });
  ctx.state.events.push(event);
  snapshotNodes(ctx);
  persist(ctx.state);
  notify(event);
  return event;
}

// Runs one node with its full retry policy.
// Returns 'succeeded' | 'failed' | 'cancelled'.
async function runStep(ctx, node, pacingMs) {
  const total = node.maxRetries + 1; // total attempts = maxRetries + 1
  node.status = 'running';
  for (let attempt = 1; attempt <= total; attempt++) {
    if (ctx.aborted || node.status === 'cancelled') return 'cancelled';
    node.attempts = attempt;
    ctx.currentPhase = { kind: 'node-execution', node: node.name };
    emit(ctx, { type: 'node:start', node: node.name, attempt });
    await gate(ctx, pacingMs);
    if (ctx.aborted || node.status === 'cancelled') return 'cancelled';

    const fails = node.failOnAttempts.includes(attempt);
    if (!fails) {
      node.status = 'succeeded';
      emit(ctx, { type: 'node:success', node: node.name, attempt });
      if (node.telemetry) {
        node.telemetryEmitted = true;
        // Telemetry event, never a graph dependency (approved rule).
        emit(ctx, { type: 'telemetry', node: node.name, target: 'CloudWatch' });
      }
      return 'succeeded';
    }

    const isFinal = attempt === total;
    if (isFinal) node.status = 'failed'; // transition BEFORE emit so the snapshot reflects it
    emit(ctx, {
      type: 'node:failed',
      node: node.name,
      attempt,
      error: node.failure ? node.failure.code : 'InjectedFailure',
      message: node.failure ? node.failure.message : `Attempt ${attempt} failed (failOnAttempts).`,
      final: isFinal
    });
    if (isFinal) {
      return 'failed';
    }
    // P3.2: if the run was cancelled during the failure emit (e.g. a listener
    // cancel() inside node:failed), stop here — the retry event must never be
    // emitted after the terminal CANCELLED event.
    if (ctx.aborted || node.status === 'cancelled') return 'cancelled';
    // Retry tick is computed only AFTER the failure event has been emitted
    // (spec pitfall) and the wait yields to the event loop (cooperative).
    // P3.1: the backoff wait is pause-aware and preserves its remaining time
    // across a pause instead of restarting.
    const delay = backoffDelay(node, attempt);
    emit(ctx, { type: 'node:retry', node: node.name, nextAttempt: attempt + 1, delayMs: delay });
    ctx.currentPhase = { kind: 'backoff', node: node.name, remainingMs: delay };
    await pausableWait(ctx, delay);
  }
  node.status = 'failed';
  return 'failed';
}

// Mandatory-failure cancellation: performed after the failure event and before
// any further node starts. Remaining idle/running nodes become 'cancelled' in
// deterministic path order (SNS last, as the optional branch).
function cancelRemaining(ctx) {
  ctx.aborted = true;
  const order = [...ctx.path];
  if (ctx.nodes['SNS']) order.push('SNS');
  for (const name of order) {
    const node = ctx.nodes[name];
    if (node.status === 'idle' || node.status === 'running') {
      node.status = 'cancelled';
      emit(ctx, { type: 'node:cancelled', node: name });
    }
  }
}

// Finalization: exactly one terminal status per run. SUCCESS additionally
// requires every mandatory node to have succeeded AND its required telemetry
// to have been emitted (approved rule: never finalize success before Response
// and required telemetry).
function finalize(ctx, status) {
  if (ctx.state.finalStatus) {
    throw new EngineError('Duplicate terminal status event — engine invariant violated.');
  }
  if (status === 'SUCCESS') {
    for (const name of ctx.path) {
      const node = ctx.nodes[name];
      if (node.status !== 'succeeded') {
        throw new EngineError(`Cannot finalize SUCCESS: mandatory node "${name}" is "${node.status}".`);
      }
      if (node.telemetry && !node.telemetryEmitted) {
        throw new EngineError(`Cannot finalize SUCCESS: telemetry for "${name}" has not been emitted.`);
      }
    }
  }
  ctx.state.finalStatus = status;
  ctx.state.active = false;
  // P3.3: finalised is set synchronously BEFORE the terminal event is emitted,
  // so the snapshot associated with final:status records phase 'finalised'
  // for EVERY run (including drain runs and cancelled runs).
  ctx.state.phase = 'finalised';
  emit(ctx, { type: 'final:status', status });
  // P3.3: after the terminal-status snapshot is written — and still before any
  // suspended optional work can resume (single synchronous block) — a run with
  // unsettled optional post-terminal work transitions to draining. Runs
  // without such work keep 'finalised' and transition straight to complete.
  const hasUnsettledOptional = Object.values(ctx.nodes)
    .some(n => !n.mandatory && (n.status === 'idle' || n.status === 'running'));
  if (hasUnsettledOptional) {
    ctx.state.phase = 'draining';
  }
}

function result(ctx) {
  return {
    scenarioId: ctx.scenarioId,
    finalStatus: ctx.state.finalStatus,
    nodes: ctx.state.nodes,
    events: ctx.state.events,
    state: ctx.state
  };
}

async function execute(ctx, pacingMs) {
  emit(ctx, { type: 'run:start', scenario: ctx.scenarioId, path: ctx.path });
  let snsPromise = null;

  for (const name of ctx.path) {
    if (ctx.aborted) break;
    const outcome = await runStep(ctx, ctx.nodes[name], pacingMs);

    if (outcome === 'failed') {
      // Mandatory node failed: cancel everything still pending, then emit the
      // single FINAL_STATUS_FAILURE event.
      cancelRemaining(ctx);
      finalize(ctx, 'FAILURE');
      if (snsPromise) await snsPromise; // let the optional branch settle its own events
      return result(ctx);
    }

    if (name === 'Lambda' && ctx.nodes['SNS']) {
      // SNS is an optional branch off Lambda. It is launched, not awaited:
      // it never gates the mandatory path and its failure never changes the
      // final status (approved rule).
      snsPromise = runStep(ctx, ctx.nodes['SNS'], pacingMs);
    }
  }

  // P3.2: a cancelled run must never fall through to SUCCESS (or FAILURE)
  // finalization — the terminal CANCELLED event was already emitted by
  // cancel(). Settlement only waits for the optional branch to wind down.
  if (ctx.aborted) {
    if (snsPromise) await snsPromise;
    return result(ctx);
  }

  // Mandatory path complete (including Response). Finalize SUCCESS on the
  // next tick — finalize() re-verifies Response + required telemetry.
  await gate(ctx, pacingMs);
  // P3.2: cancellation can also arrive during that pre-finalization tick.
  if (ctx.aborted) {
    if (snsPromise) await snsPromise;
    return result(ctx);
  }
  finalize(ctx, 'SUCCESS');
  // Optional nodes may still be running when SUCCESS is finalized (spec);
  // settle them before resolving so callers observe the complete trace.
  if (snsPromise) await snsPromise;
  return result(ctx);
}

let currentRun = null;
let lastState = null;
// P3.2: runId must be unique across runs. Date.now() alone collided when a
// cancelled run settled within the same millisecond as the next run's start
// (proven by the cancellation runId-isolation test), which would defeat the
// stale-event guard. A monotonic per-process counter guarantees uniqueness.
let runCounter = 0;

export const RequestEngine = {
  /**
   * Start a request run for the given execution scenario id.
   * Rejects if another request is already active (single-active rule) or the
   * scenario definition violates the approved design.
   * @param {string} scenarioId
   * @param {{pacingMs?: number}} [options] optional per-tick visual pacing (0 = fastest)
   * @returns {Promise<{scenarioId:string, finalStatus:string, nodes:object, events:Array, state:object}>}
   */
  async run(scenarioId, options = {}) {
    if (currentRun) {
      throw new EngineError('Only one request may be active at a time.');
    }
    const scenario = executionScenarios[scenarioId];
    validateScenarioConfig(scenarioId, scenario);
    const pacingMs = Number.isFinite(options.pacingMs) ? options.pacingMs : 0;
    const ctx = buildContext(scenarioId, scenario);
    currentRun = ctx;
    try {
      const res = await execute(ctx, pacingMs);
      return res;
    } finally {
      // P3.3: complete is set immediately before run() resolves, on every
      // return path (success, mandatory failure, cancelled). A new run is
      // accepted only after this point (single-active gating at COMPLETE).
      ctx.state.phase = 'complete';
      currentRun = null;
      lastState = ctx.state;
    }
  },

  /**
   * P3.1 — Pause the active request. Allowed only while a run is active AND
   * before its terminal event: once final:status has been emitted the run can
   * no longer be paused (Phase 2 terminal semantics are untouched).
   * Every cooperative wait parks on a resume signal; no time is consumed and
   * the event loop is never blocked. Emits a single `run:paused` event
   * carrying the current phase (node-execution or backoff with remaining ms).
   * @returns {{ok: boolean, runId: string}} ok=false when already paused (no-op)
   * @throws {EngineError} when no run is active or the terminal status is set
   */
  pause() {
    const ctx = currentRun;
    if (!ctx) throw new EngineError('No active request to pause.');
    if (ctx.state.finalStatus) {
      throw new EngineError('Terminal status already emitted; the run can no longer be paused.');
    }
    if (ctx.paused) return { ok: false, runId: ctx.state.runId };
    ctx.paused = true;
    ctx.state.paused = true;
    ctx.resumeWaiters = new Set();
    const phase = ctx.currentPhase;
    emit(ctx, {
      type: 'run:paused',
      ...(phase ? {
        phase: phase.kind,
        node: phase.node,
        ...(phase.remainingMs !== undefined ? { remainingBackoffMs: phase.remainingMs } : {})
      } : {})
    });
    return { ok: true, runId: ctx.state.runId };
  },

  /**
   * P3.1 — Resume a paused request. Releases every parked waiter; execution
   * continues with node states, attempt counts and remaining backoff intact.
   * Emits a single `run:resumed` event.
   * @returns {{ok: boolean, runId: string}}
   * @throws {EngineError} when no run is active or it is not paused
   */
  resume() {
    const ctx = currentRun;
    if (!ctx) throw new EngineError('No active request to resume.');
    if (!ctx.paused) throw new EngineError('The active request is not paused.');
    ctx.paused = false;
    ctx.state.paused = false;
    const waiters = ctx.resumeWaiters;
    ctx.resumeWaiters = new Set();
    for (const resolve of waiters) resolve();
    emit(ctx, { type: 'run:resumed' });
    return { ok: true, runId: ctx.state.runId };
  },

  /** P3.1 — True while the active request is paused. */
  isPaused: () => !!(currentRun && currentRun.paused),

  /**
   * P3.2 — Cancel the active request. Valid only while a run is active AND
   * before its terminal event (once final:status exists the run can no longer
   * be cancelled — symmetric with pause()).
   * One synchronous call:
   *   1. releases any pause silently (parked waiters wake and observe the
   *      cancellation; run:resumed is deliberately NOT emitted)
   *   2. interrupts pacing/backoff waits (next retry attempt never starts)
   *   3. transitions every idle/running node to 'cancelled' in deterministic
   *      path order, SNS last (reuses the mandatory-failure cancellation flow)
   *   4. emits exactly one final:status CANCELLED terminal event
   * The run() promise then settles within one pause slice; suspended code
   * exits silently, so no further events are emitted after settlement.
   * @returns {{ok: boolean, runId: string}}
   * @throws {EngineError} when no run is active or the terminal status is set
   */
  cancel() {
    const ctx = currentRun;
    if (!ctx) throw new EngineError('No active request to cancel.');
    if (ctx.state.finalStatus) {
      throw new EngineError('Terminal status already emitted; the run can no longer be cancelled.');
    }
    ctx.cancelRequested = true;
    // Release a pause silently (approved P3.2 decision): parked waiters wake
    // and see the cancellation; the pause is superseded, not resumed.
    if (ctx.paused) {
      ctx.paused = false;
      ctx.state.paused = false;
      const waiters = ctx.resumeWaiters;
      ctx.resumeWaiters = new Set();
      for (const resolve of waiters) resolve();
    }
    cancelRemaining(ctx); // sets ctx.aborted; flips idle/running → cancelled (path order, SNS last)
    finalize(ctx, 'CANCELLED');
    return { ok: true, runId: ctx.state.runId };
  },

  /** True while a request is active. */
  isActive: () => currentRun !== null,

  /** Last completed (or in-progress) run state snapshot, or null. */
  getState: () => lastState,

  /**
   * Subscribe to engine events ('node:start', 'node:success', 'node:failed',
   * 'node:retry', 'node:cancelled', 'telemetry', 'final:status', or '*').
   * Returns an unsubscribe function.
   */
  on(type, handler) {
    const entry = { type, handler };
    listeners.add(entry);
    return () => listeners.delete(entry);
  },

  /** Available execution scenario ids. */
  getScenarioIds: () => Object.keys(executionScenarios),

  MANDATORY_PATH,
  FINAL_STATUSES,
  EngineError
};
