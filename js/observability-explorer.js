// observability-explorer.js
// P3.9 — Observability Explorer for the Serverless Learning Lab.
//
// Three teaching planes, one run:
//   Zone A  Telemetry Ledger    — request execution vs monitoring activity,
//                                 with actual event sequence numbers.
//   Zone B  Service Diagnostics  — attempts, retries + real delays, verbatim
//                                 last error, accurate outcome, telemetry state.
//   Zone C  Operational Read    — post-run reading for natural SUCCESS or
//                                 FAILURE only (never CANCELLED), reusing the
//                                 accepted OutcomeAnalysis semantics through
//                                 read-only imports.
//
// Hard rules (owner-authorized P3.9 spec):
//   - Strictly read-only observer: subscribes via the existing public
//     RequestEngine.on('*', handler) API; never calls engine control methods;
//     never mutates engine state or payloads; never touches the Execution
//     Console, Service Inspector, architecture trace or Outcome Analysis pane.
//   - Source of truth: its OWN captured event history. It does not depend on
//     the explorer's internal run() result. Every ledger/diagnostic/read fact
//     is derived from captured events; only actual telemetry events can set
//     "Emitted"; no metrics, counts, latencies or log contents are invented.
//   - Run identity: reset + adopt runId on run:start; ignore stale runIds;
//     keep consuming same-run events after final:status (SNS drain).
//   - Cancellation accuracy: never blanket-labels services cancelled —
//     succeeded services and their emitted telemetry are preserved; the
//     service active at cancellation is distinguished from unexecuted
//     downstream services by its captured node:start evidence.
//   - Four explicit telemetry states: 'awaited' (not yet emitted, run active),
//     'emitted', 'not-applicable' (Response only), 'not-emitted' (run ended
//     before emission). No capable service may remain 'awaited' after its run
//     has ended — resolved at the terminal event / final:status, except an
//     optional-branch service still mid-flight in drain, which resolves on its
//     own terminal event (verified engine order; nothing is emitted after the
//     last node-terminal event).
//   - OutcomeAnalysis reuse: build()/classify()/CLASS_SENTENCES are imported
//     read-only; the resLike adapter below satisfies the verified input
//     contract ({events, finalStatus, nodes}) with the SNS presence key built
//     from scenario.sns.enabled (mirroring the engine's buildContext), never
//     from SNS having emitted an event. js/outcome-analysis.js is untouched.
//   - Rendering safety: createElement/textContent only (P3.6 standard).

import { RequestEngine, MANDATORY_PATH } from './requestEngine.js';
import { OutcomeAnalysis } from './outcome-analysis.js';
import { executionScenarios } from './scenarioData.js';

// ---------------------------------------------------------------------------
// toResLike(): engine-faithful adapter for the verified OutcomeAnalysis.build
// contract. build() reads exactly: res.events (Array), res.finalStatus
// ('SUCCESS'|'FAILURE', else null), and res.nodes['SNS'] presence (only).
// ---------------------------------------------------------------------------
export function toResLike(finalStatus, capturedEvents, scenario) {
  const nodes = {};
  // Engine-faithful presence: buildContext() creates the SNS node whenever
  // the scenario enables it — before any event exists.
  if (scenario && scenario.sns && scenario.sns.enabled) nodes['SNS'] = {};
  // Every service the run actually touched gets a presence key too.
  for (const ev of (capturedEvents || [])) {
    if (ev && typeof ev.type === 'string' && ev.type.indexOf('node:') === 0
        && ev.node && !nodes[ev.node]) {
      nodes[ev.node] = {};
    }
  }
  return { finalStatus, nodes, events: capturedEvents };
}

// Scenario-config status lookup (mirrors outcome-analysis.js's private helper;
// config reading only — the classifier itself is reused, never duplicated).
function httpStatusOf(scenario, node) {
  const cfg = node === 'SNS'
    ? (scenario && scenario.sns)
    : (scenario && scenario.steps && scenario.steps[node]);
  return cfg && cfg.failure ? cfg.failure.httpStatus : undefined;
}

export function createObservabilityModel() {
  let runId = null;
  let phase = 'idle';        // idle | running | terminal
  let finalStatus = null;
  let scenarioId = null;
  let scenario = null;
  let events = [];           // captured history — the source of truth
  const services = {};       // name -> record (below)

  // Service record: {
  //   attempts, retries: [{nextAttempt, delayMs}], lastError: {code, message},
  //   started: bool, outcome: 'pending'|'running'|'succeeded'|'failed'|
  //             'cancelled-mid-flight'|'cancelled-not-executed',
  //   telemetry: { state: 'awaited'|'emitted'|'not-applicable'|'not-emitted',
  //                seq: number|null }
  // }
  function displayNames() {
    const names = [...MANDATORY_PATH];
    if (scenario && scenario.sns && scenario.sns.enabled) names.push('SNS');
    return names;
  }

  function ensure(name) {
    if (!services[name]) {
      services[name] = {
        attempts: 0,
        retries: [],
        lastError: null,
        started: false,
        outcome: 'pending',
        telemetry: {
          state: name === 'Response' ? 'not-applicable' : 'awaited',
          seq: null
        }
      };
    }
    return services[name];
  }

  function reset(id, sid) {
    runId = id || null;
    phase = 'running';
    finalStatus = null;
    scenarioId = sid || null;
    scenario = (sid && executionScenarios[sid]) || null;
    events = [];
    for (const k of Object.keys(services)) delete services[k];
    for (const name of displayNames()) ensure(name);
  }

  // A service that has ended without success can no longer emit telemetry.
  function resolveTelemetry(name) {
    const rec = services[name];
    if (rec && rec.telemetry.state === 'awaited') {
      rec.telemetry.state = 'not-emitted';
    }
  }

  function ingest(ev) {
    if (!ev || typeof ev.type !== 'string') return;
    if (ev.type === 'run:start') {
      reset(ev.runId, ev.scenario);
      return;
    }
    // Stale-runId guard: events from any other run are ignored.
    if (!ev.runId || ev.runId !== runId) return;
    events.push(ev);
    switch (ev.type) {
      case 'node:start': {
        const rec = ensure(ev.node);
        rec.started = true;
        rec.outcome = 'running';
        rec.attempts = Math.max(rec.attempts, ev.attempt || 0);
        break;
      }
      case 'node:success': {
        const rec = ensure(ev.node);
        rec.outcome = 'succeeded';
        rec.attempts = Math.max(rec.attempts, ev.attempt || 0);
        break;
      }
      case 'node:failed': {
        const rec = ensure(ev.node);
        rec.attempts = Math.max(rec.attempts, ev.attempt || 0);
        rec.lastError = { code: ev.error, message: ev.message };
        if (ev.final) {
          rec.outcome = 'failed';
          resolveTelemetry(ev.node);
        }
        break;
      }
      case 'node:retry': {
        const rec = ensure(ev.node);
        rec.retries.push({ nextAttempt: ev.nextAttempt, delayMs: ev.delayMs });
        break;
      }
      case 'node:cancelled': {
        const rec = ensure(ev.node);
        // Cancellation accuracy: a service that had started is distinct from
        // an unexecuted downstream service. Succeeded services are never
        // re-labeled (this handler only fires on explicit cancellation events).
        rec.outcome = rec.started
          ? 'cancelled-mid-flight'
          : 'cancelled-not-executed';
        resolveTelemetry(ev.node);
        break;
      }
      case 'telemetry': {
        // Only an ACTUAL telemetry event can establish Emitted.
        const rec = ensure(ev.node);
        rec.telemetry.state = 'emitted';
        rec.telemetry.seq = ev.seq;
        break;
      }
      case 'run:paused':
      case 'run:resumed':
        break; // informational — no state change
      case 'final:status': {
        phase = 'terminal';
        finalStatus = ev.status;
        // Resolve every still-awaited telemetry row whose service is not
        // mid-flight (a mid-flight optional branch in drain resolves on its
        // own terminal event; the engine emits nothing after the last
        // node-terminal event, so no row can hang).
        for (const name of displayNames()) {
          const rec = services[name];
          if (rec && rec.telemetry.state === 'awaited'
              && rec.outcome !== 'running') {
            rec.telemetry.state = 'not-emitted';
          }
        }
        break;
      }
      default:
        break;
    }
  }

  function isSettled() {
    if (phase !== 'terminal') return false;
    for (const name of displayNames()) {
      const rec = services[name];
      if (!rec || rec.outcome === 'pending' || rec.outcome === 'running') {
        return false;
      }
    }
    return true;
  }

  // Single-run operational pattern (evidence-grounded, from captured facts).
  function detectPattern() {
    const sns = services['SNS'];
    if (finalStatus === 'FAILURE') {
      const stopped = displayNames().find(
        (n) => services[n] && services[n].outcome === 'failed');
      const hadRetries = stopped && services[stopped].retries.length > 0;
      return hadRetries ? 'Retries exhausted' : 'Deterministic stop';
    }
    if (sns && sns.outcome === 'failed') return 'Optional SNS branch failure';
    const recovered = displayNames().find(
      (n) => services[n] && services[n].retries.length > 0
        && services[n].outcome === 'succeeded');
    if (recovered) {
      return services[recovered].lastError
        && services[recovered].lastError.code
          === 'ProvisionedThroughputExceededException'
        ? 'Recovery after throttling'
        : 'Recovery after a transient failure';
    }
    return 'Clean execution';
  }

  // Static, classifier-keyed next-step map. Never a cause invention for
  // unknown errors — the line only points at the captured evidence.
  const NEXT_STEPS = {
    throttling: 'An engineer would review the table\u2019s capacity settings \u2014 sustained throttling means provisioned throughput is too low for the traffic.',
    server: 'An engineer would inspect the function\u2019s logs and error metrics and fix the defect in the handler \u2014 retries cannot repair a real bug.',
    notfound: 'An engineer would verify the requesting side: which key was requested, and which step should have written it.',
    client: 'An engineer would examine the request the caller sent \u2014 the rejection is on the client side, so the fix belongs upstream of the API.',
    unknown: 'The captured events do not identify a cause \u2014 an engineer would start from the raw error shown above.'
  };

  // Zone C: natural SUCCESS or FAILURE only. CANCELLED never renders a
  // failure investigation (this gate plus build()'s own null return).
  function buildRead() {
    if (!isSettled()) return null;
    if (finalStatus !== 'SUCCESS' && finalStatus !== 'FAILURE') return null;
    const paragraphs = [];
    const pattern = detectPattern();

    if (finalStatus === 'FAILURE') {
      const stopped = displayNames().find(
        (n) => services[n] && services[n].outcome === 'failed');
      const cls = stopped
        ? OutcomeAnalysis.classify(
            stopped.lastError ? stopped.lastError.code : undefined,
            httpStatusOf(scenario, stopped))
        : 'unknown';
      const built = OutcomeAnalysis.build(
        toResLike(finalStatus, events, scenario), scenario);
      if (built) paragraphs.push(...built.paragraphs);
      paragraphs.push({
        lead: 'Investigate next:',
        text: NEXT_STEPS[cls] || NEXT_STEPS.unknown
      });
    } else {
      const built = OutcomeAnalysis.build(
        toResLike(finalStatus, events, scenario), scenario);
      if (built) paragraphs.push(...built.paragraphs);
      const sns = services['SNS'];
      let step;
      if (sns && sns.outcome === 'failed') {
        step = 'An engineer would check the SNS topic configuration and its subscription endpoints \u2014 the notification path failed independently of the request.';
      } else if (pattern === 'Recovery after throttling'
                 || pattern === 'Recovery after a transient failure') {
        step = 'An engineer would review capacity settings and retry budgets so the transient pressure does not recur.';
      } else {
        step = 'What healthy looks like: every service succeeded and every applicable telemetry row shows Emitted.';
      }
      paragraphs.push({ lead: 'Investigate next:', text: step });
    }
    return { status: finalStatus, pattern, paragraphs };
  }

  function snapshot() {
    const svc = {};
    for (const name of displayNames()) {
      const r = services[name];
      if (!r) continue;
      svc[name] = {
        attempts: r.attempts,
        retries: r.retries.map((x) => ({ ...x })),
        lastError: r.lastError ? { ...r.lastError } : null,
        started: r.started,
        outcome: r.outcome,
        telemetry: { ...r.telemetry }
      };
    }
    return {
      runId,
      phase,
      finalStatus,
      scenarioId,
      settled: isSettled(),
      services: svc,
      events: events.slice(),
      read: buildRead()
    };
  }

  return { ingest, snapshot, isSettled, buildRead };
}

// ---------------------------------------------------------------------------
// Renderer + singleton. Subscribes once (browser only), renders after every
// captured event. Never touches the Execution Console or any other surface.
// ---------------------------------------------------------------------------
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const OUTCOME_LABELS = {
  pending: 'Pending',
  running: 'Running',
  succeeded: 'Succeeded',
  failed: 'Failed',
  'cancelled-mid-flight': 'Cancelled (mid-flight)',
  'cancelled-not-executed': 'Cancelled (not executed)'
};

const TELEMETRY_LABELS = {
  awaited: 'Not yet emitted',
  emitted: 'Emitted',
  'not-applicable': 'Not applicable',
  'not-emitted': 'Run ended before emission'
};

export const ObservabilityExplorer = (() => {
  const model = createObservabilityModel();

  function line(parent, name, label, extra, ok) {
    const p = el('p', 'obs-row');
    p.appendChild(el('strong', null, `${name}: `));
    const state = el('span', 'obs-state', label);
    if (ok !== undefined) state.dataset.ok = ok ? '1' : '0';
    p.appendChild(state);
    if (extra) p.appendChild(document.createTextNode(` ${extra}`));
    parent.appendChild(p);
  }

  function render() {
    if (typeof document === 'undefined') return;
    const execEl = document.getElementById('obsExecution');
    const telEl = document.getElementById('obsTelemetry');
    const diagEl = document.getElementById('obsDiagnostics');
    const readEl = document.getElementById('obsRead');
    if (!execEl || !telEl || !diagEl || !readEl) return;

    const snap = model.snapshot();
    const names = Object.keys(snap.services);

    execEl.replaceChildren();
    telEl.replaceChildren();
    if (!names.length) {
      execEl.appendChild(el('p', 'obs-empty', 'No run yet.'));
      telEl.appendChild(el('p', 'obs-empty', 'No run yet.'));
    }
    for (const name of names) {
      const rec = snap.services[name];
      line(execEl, name, OUTCOME_LABELS[rec.outcome] || rec.outcome,
        undefined, rec.outcome === 'succeeded');
      const extra = rec.telemetry.state === 'emitted'
        ? `\u2014 event #${rec.telemetry.seq}`
        : (name === 'Response'
            ? '\u2014 the caller-facing result is not a telemetry source'
            : '');
      line(telEl, name, TELEMETRY_LABELS[rec.telemetry.state] || rec.telemetry.state,
        extra,
        rec.telemetry.state === 'emitted' ? true
          : (rec.telemetry.state === 'not-applicable' ? undefined : false));
    }

    // Zone B — Service Diagnostics table.
    diagEl.replaceChildren();
    if (!names.length) {
      diagEl.appendChild(el('p', 'obs-empty', 'No run yet.'));
    } else {
      const table = el('table', 'obs-table');
      const head = el('tr');
      for (const h of ['Service', 'Attempts', 'Retries', 'Last error', 'Outcome', 'Telemetry']) {
        head.appendChild(el('th', null, h));
      }
      table.appendChild(head);
      for (const name of names) {
        const rec = snap.services[name];
        const tr = el('tr');
        const retries = rec.retries.length
          ? `${rec.retries.length} (${rec.retries.map((r) => `${r.delayMs}ms`).join(', ')})`
          : '0';
        const lastErr = rec.lastError
          ? `${rec.lastError.code}: ${rec.lastError.message}`
          : '\u2014';
        const tel = rec.telemetry.state === 'emitted'
          ? `Emitted (#${rec.telemetry.seq})`
          : TELEMETRY_LABELS[rec.telemetry.state];
        tr.appendChild(el('td', null, name));
        tr.appendChild(el('td', null, rec.attempts ? String(rec.attempts) : '\u2014'));
        tr.appendChild(el('td', null, retries));
        tr.appendChild(el('td', null, lastErr));
        tr.appendChild(el('td', null, OUTCOME_LABELS[rec.outcome] || rec.outcome));
        tr.appendChild(el('td', null, tel));
        table.appendChild(tr);
      }
      // Keyboard-focusable, horizontally scrollable region so the table can
      // keep readable (non-collapsed) columns on narrow screens instead of
      // wrapping cell content character by character. The scroll is contained
      // inside the diagnostics panel and never overflows the page.
      const diagScroll = el('div', 'obs-diag-scroll');
      diagScroll.tabIndex = 0;
      diagScroll.setAttribute('role', 'region');
      diagScroll.setAttribute('aria-label', 'Service diagnostics table');
      diagScroll.appendChild(table);
      diagEl.appendChild(diagScroll);
    }

    // Zone C — Operational Read (natural SUCCESS/FAILURE only).
    readEl.replaceChildren();
    if (snap.read) {
      readEl.dataset.status = String(snap.read.status).toLowerCase();
      readEl.appendChild(el('h3', null, `OPERATIONAL READ \u2014 ${snap.read.status}`));
      readEl.appendChild(el('p', 'obs-pattern', snap.read.pattern));
      for (const para of snap.read.paragraphs) {
        const p = el('p', 'obs-read-line');
        if (para.lead) {
          p.appendChild(el('strong', null, `${para.lead} `));
        }
        p.appendChild(document.createTextNode(para.text));
        readEl.appendChild(p);
      }
    } else {
      delete readEl.dataset.status;
    }
  }

  function onEngineEvent(ev) {
    try {
      model.ingest(ev);
      render();
    } catch (_) { /* observability must never break engine determinism */ }
  }

  if (typeof document !== 'undefined') {
    // Browser init: one read-only subscription for the module's lifetime,
    // plus an initial "No run yet" render.
    RequestEngine.on('*', onEngineEvent);
    render();
  }

  return {
    getState: () => model.snapshot(),
    renderNow: render
  };
})();
