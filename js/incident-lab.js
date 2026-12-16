// incident-lab.js
// P3.10 — Guided Incident Investigation ("Engineer's Seat") for the
// Serverless Learning Lab.
//
// The lab's first ACTIVE assessment: after an eligible natural SUCCESS or
// FAILURE run settles, the visitor investigates the run using the existing
// evidence surfaces (Architecture Trace, Telemetry Ledger, Service
// Diagnostics, Service Dossiers) and answers six structured multiple-choice
// questions. Grading is deterministic and grounded exclusively in the run's
// captured events.
//
// Hard rules (owner-authorized P3.10.2 spec):
//   - Reuse, never duplicate: per-run facts are aggregated by the P3.9 pure
//     model (createObservabilityModel, read-only import); this module adds
//     only the investigation state machine, question derivation, grading and
//     its own panel rendering. js/observability-explorer.js is untouched.
//   - Source of truth: the shared event stream captured through the existing
//     read-only RequestEngine.on('*') subscription. The Operational Read is
//     never used to obtain correct answers; OutcomeAnalysis.classify() is
//     reused read-only for error-classification semantics.
//   - Run identity: one investigation per runId; reset on run:start; stale
//     events ignored (the embedded observability model's stale-runId guard);
//     the activation snapshot is frozen — grading can never mix runs.
//   - CANCELLED runs never activate an investigation.
//   - Answer gate: this module owns the `incident-answering` class on
//     document.body. While it exists, the authorized CSS rules hide the two
//     model-answer surfaces (#obsRead, the inspector's .outcome-analysis).
//     The class is added at activation (inside the terminal event dispatch,
//     before the browser can paint — no answer can flash) and removed at
//     submission, at run:start, and on every reset path. It can never
//     survive a failed initialization (it is only ever added after the
//     panel, form and frozen snapshot all exist).
//   - The Execution Console is never read, written or referenced.
//   - Safe DOM construction: createElement/textContent only.

import { RequestEngine, MANDATORY_PATH } from './requestEngine.js';
import { ObservabilityExplorer, createObservabilityModel } from './observability-explorer.js';
import { OutcomeAnalysis } from './outcome-analysis.js';
import { executionScenarios } from './scenarioData.js';

// ---------------------------------------------------------------------------
// Config lookup (read-only): mirrors outcome-analysis.js's private helper —
// reads the scenario's declared HTTP status; the classifier itself is reused,
// never duplicated.
// ---------------------------------------------------------------------------
function httpStatusOf(scenario, node) {
  const cfg = node === 'SNS'
    ? (scenario && scenario.sns)
    : (scenario && scenario.steps && scenario.steps[node]);
  return cfg && cfg.failure ? cfg.failure.httpStatus : undefined;
}

// Authored next-step guidance (P3.10.2 §6): wording may be authored, but WHICH
// step is correct is derived from captured evidence using the established
// P3.9 operational-guidance selection logic.
const NEXT_STEPS = {
  throttling: 'An engineer would review the table\u2019s capacity settings \u2014 sustained throttling means provisioned throughput is too low for the traffic.',
  server: 'An engineer would inspect the function\u2019s logs and error metrics and fix the defect in the handler \u2014 retries cannot repair a real bug.',
  notfound: 'An engineer would verify the requesting side: which key was requested, and which step should have written it.',
  client: 'An engineer would examine the request the caller sent \u2014 the rejection is on the client side, so the fix belongs upstream of the API.',
  unknown: 'An engineer would start from the raw error shown in the diagnostics \u2014 the captured events do not identify a cause.',
  sns: 'An engineer would check the SNS topic configuration and its subscription endpoints \u2014 the notification path failed independently of the request.',
  capacity: 'An engineer would review capacity settings and retry budgets so the transient pressure does not recur.',
  healthy: 'An engineer would confirm the healthy baseline: every service succeeded and every applicable telemetry row shows Emitted.'
};
// Deterministic distractor order for Q6.
const STEP_ORDER = ['server', 'client', 'notfound', 'throttling', 'sns', 'capacity', 'healthy', 'unknown'];

// Q2 option labels, keyed by the existing P3.6 classifier vocabulary.
const CLASS_OPTIONS = {
  throttling: 'Transient throttling \u2014 capacity was exceeded, retried with backoff',
  server: 'Server-side failure (5xx) \u2014 may be transient, retried with backoff',
  client: 'Client-side request error (4xx) \u2014 not retryable',
  notfound: 'Requested resource not found (404) \u2014 deterministic',
  unknown: 'Unknown \u2014 the raw error does not identify a cause',
  none: 'No error occurred during this run'
};
const CLASS_OPTION_ORDER = ['throttling', 'server', 'client', 'notfound', 'unknown', 'none'];

const NONE_STOPPED = 'None \u2014 every mandatory service succeeded';
const NONE_DOWNSTREAM = 'None \u2014 every mandatory service executed';
const NONE_TELEMETRY = 'None \u2014 every applicable service emitted telemetry';

// ---------------------------------------------------------------------------
// Pure model. createIncidentModel() has no DOM or browser dependency and is
// directly testable in Node against real engine runs.
// ---------------------------------------------------------------------------
// -- P3.10.4 deterministic option ordering --------------------------------
// FNV-1a (32-bit) over `${runId}:${qid}` yields a stable seed; the option
// list is rotated by seed % length. Public option ids are assigned AFTER
// ordering, so an id encodes display position only — never correctness.
// The same run and question always produce the same ordering; different
// runIds spread the correct answer across positions. No Math.random() and no
// time-dependent values are involved.
export function seedFor(runId, qid) {
  const key = `${runId}:${qid}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

// raw: [{label, correct}] → {options: [{id, label}], correctId}
export function orderOptions(runId, qid, raw) {
  const rot = seedFor(runId, qid) % raw.length;
  const ordered = raw.slice(rot).concat(raw.slice(0, rot));
  let correctId = null;
  const options = ordered.map((o, i) => {
    const id = `${qid}-${String.fromCharCode(97 + i)}`;
    if (o.correct) correctId = id;
    return { id, label: o.label };
  });
  return { options, correctId };
}

export function createIncidentModel() {
  const obs = createObservabilityModel();   // read-only reuse (P3.9 export)
  let phase = 'idle';       // idle | armed | active | graded
  let lastStatus = null;    // last terminal status seen ('SUCCESS'|'FAILURE'|'CANCELLED')
  let frozen = null;        // frozen activation snapshot {runId, scenarioId, scenario, services, events}
  let questions = null;
  let results = null;
  let score = null;
  function deepFreeze(snap) {
    return {
      runId: snap.runId,
      scenarioId: snap.scenarioId,
      scenario: executionScenarios[snap.scenarioId] || null,
      services: snap.services,   // snapshot() already deep-copies
      events: snap.events       // snapshot() already copies
    };
  }

  function retryLabel(rec) {
    const n = rec.retries.length;
    return n ? `${n} (${rec.retries.map((r) => `${r.delayMs}ms`).join(', ')})` : '0 \u2014 no retries';
  }

  function deriveQuestions(fz) {
    const svc = fz.services;
    const names = Object.keys(svc);
    const failedNode = MANDATORY_PATH.find((n) => svc[n] && svc[n].outcome === 'failed');
    const snsFailed = !!(svc['SNS'] && svc['SNS'].outcome === 'failed');
    const recovered = names.find(
      (n) => svc[n].retries.length > 0 && svc[n].outcome === 'succeeded');
    const qs = [];

    // -- Q1: failure location -----------------------------------------------
    {
      const options = names.map((n) => ({ id: `q1-${slug(n)}`, label: n }));
      options.push({ id: 'q1-none', label: NONE_STOPPED });
      const correct = failedNode ? `q1-${slug(failedNode)}` : 'q1-none';
      const evidence = failedNode
        ? `Captured events: ${failedNode} has a final node:failed event on attempt ${svc[failedNode].attempts} \u2014 ${svc[failedNode].lastError.code}: ${svc[failedNode].lastError.message}`
        : 'Captured events: every mandatory service has a node:success event.';
      qs.push({ id: 'q1', text: 'Which service stopped the request from completing?',
        options, correct, evidence });
    }

    // -- Q2: error classification (existing P3.6 vocabulary) ----------------
    {
      let clsNode = failedNode || (snsFailed ? 'SNS' : null) || recovered || null;
      let key = 'none';
      if (clsNode) {
        key = OutcomeAnalysis.classify(
          svc[clsNode].lastError ? svc[clsNode].lastError.code : undefined,
          httpStatusOf(fz.scenario, clsNode));
      }
      const options = CLASS_OPTION_ORDER.map(
        (k) => ({ id: `q2-${k}`, label: CLASS_OPTIONS[k] }));
      const evidence = clsNode
        ? `Captured error at ${clsNode}: ${svc[clsNode].lastError.code} (HTTP ${httpStatusOf(fz.scenario, clsNode)}) \u2192 classifier key "${key}".`
        : 'No node:failed event exists in this run\u2019s captured history.';
      qs.push({ id: 'q2', text: clsNode === 'SNS'
          ? 'The optional SNS branch failed \u2014 how should its error be classified?'
          : 'How should the error that occurred during this run be classified?',
        options, correct: `q2-${key}`, evidence });
    }

    // -- Q3: retries and actual delays ---------------------------------------
    {
      const target = failedNode || recovered
        || (snsFailed && svc['SNS'].retries.length ? 'SNS' : null)
        || 'API Gateway';
      const rec = svc[target];
      const truth = retryLabel(rec);
      const b = (fz.scenario && fz.scenario.steps && fz.scenario.steps[target]
        && fz.scenario.steps[target].backoffMs) || 200;
      const d = [];
      if (rec.retries.length) {
        d.push('0 \u2014 no retries');
        d.push(`${rec.retries.length + 1} (${rec.retries.map((r) => `${r.delayMs}ms`).concat([`${b}ms`]).join(', ')})`);
        if (rec.retries.length > 1) {
          d.push(`${rec.retries.length - 1} (${rec.retries.slice(0, -1).map((r) => `${r.delayMs}ms`).join(', ')})`);
        } else {
          d.push(`2 (${b}ms, ${b * 2}ms)`);
        }
      } else {
        d.push(`1 (${b}ms)`);
        d.push(`2 (${b}ms, ${b * 2}ms)`);
      }
      const options = [{ id: 'q3-a', label: truth }];
      for (const label of d) {
        if (label !== truth && options.length < 4) {
          options.push({ id: `q3-${String.fromCharCode(96 + options.length + 1)}`, label });
        }
      }
      const evidence = rec.retries.length
        ? `Captured node:retry events for ${target}: ${rec.retries.map((r) => `${r.delayMs}ms before attempt ${r.nextAttempt}`).join('; ')}.`
        : `Captured events: ${target} has no node:retry event \u2014 ${failedNode === target || target === 'API Gateway' ? 'it failed or completed on its first attempt.' : 'it succeeded on its first attempt.'}`;
      qs.push({ id: 'q3', text: `How many retries did ${target} make, and with what backoff delays?`,
        options, correct: 'q3-a', evidence });
    }

    // -- Q4: downstream services that never executed -------------------------
    {
      const neverRan = MANDATORY_PATH.filter((n) => !svc[n].started);
      const truth = neverRan.length ? neverRan.join(', ') : NONE_DOWNSTREAM;
      const d = [];
      if (neverRan.length) {
        d.push(NONE_DOWNSTREAM);
        if (neverRan.length > 1) d.push(neverRan.slice(0, -1).join(', '));
        d.push(MANDATORY_PATH.filter((n) => svc[n].started && svc[n].outcome === 'succeeded').join(', ') || 'API Gateway');
      } else {
        d.push('Response');
        d.push('DynamoDB, S3');
        d.push('Lambda, DynamoDB, S3, Response');
      }
      const options = [{ id: 'q4-a', label: truth }];
      for (const label of d) {
        if (label !== truth && options.length < 4) {
          options.push({ id: `q4-${String.fromCharCode(96 + options.length + 1)}`, label });
        }
      }
      const evidence = neverRan.length
        ? `Captured events: ${neverRan.join(', ')} have no node:start event \u2014 the request never reached them.`
        : 'Captured events: every mandatory service has a node:start event.';
      qs.push({ id: 'q4', text: 'Which mandatory services never executed?',
        options, correct: 'q4-a', evidence });
    }

    // -- Q5: telemetry evidence ----------------------------------------------
    {
      const applicable = names.filter((n) => n !== 'Response');
      const nonEmitters = applicable.filter(
        (n) => svc[n].telemetry.state !== 'emitted');
      let text, options, correct, evidence;
      if (nonEmitters.length) {
        const truth = nonEmitters.join(', ');
        const emitted = applicable.filter((n) => svc[n].telemetry.state === 'emitted');
        const d = [NONE_TELEMETRY];
        if (emitted.length) d.push(emitted[0]);
        if (nonEmitters.length > 1) d.push(nonEmitters.slice(0, -1).join(', '));
        options = [{ id: 'q5-a', label: truth }];
        for (const label of d) {
          if (label !== truth && options.length < 4) {
            options.push({ id: `q5-${String.fromCharCode(96 + options.length + 1)}`, label });
          }
        }
        correct = 'q5-a';
        text = 'Which services did not emit telemetry to CloudWatch during this run?';
        evidence = `Captured events: no telemetry event exists for ${nonEmitters.join(', ')} \u2014 the Telemetry Ledger shows their rows as \u201c${svc[nonEmitters[0]].telemetry.state === 'not-emitted' ? 'Run ended before emission' : 'Not yet emitted'}\u201d.`;
      } else {
        // Clean run: real sequence-number question, read from the ledger.
        const seq = svc['Lambda'].telemetry.seq;
        const others = applicable
          .filter((n) => n !== 'Lambda' && typeof svc[n].telemetry.seq === 'number')
          .map((n) => svc[n].telemetry.seq);
        const cand = [];
        for (const s of others) if (s !== seq) cand.push(s);
        if (seq - 1 > 0) cand.push(seq - 1);
        cand.push(seq + 1);
        cand.push(seq + 2);
        const seen = new Set();
        const opts = [];
        for (const s of cand) {
          if (!seen.has(s) && s !== seq && opts.length < 3) { seen.add(s); opts.push(s); }
        }
        options = [{ id: 'q5-a', label: `Event #${seq}` }];
        opts.forEach((s, i) => {
          options.push({ id: `q5-${String.fromCharCode(98 + i)}`, label: `Event #${s}` });
        });
        correct = 'q5-a';
        text = 'According to the Telemetry Ledger, which event sequence number did Lambda\u2019s telemetry emission carry?';
        evidence = `Captured telemetry event: { node: 'Lambda', target: 'CloudWatch', seq: ${seq} } \u2014 shown in the ledger as \u201cLambda: Emitted \u2014 event #${seq}\u201d.`;
      }
      qs.push({ id: 'q5', text, options, correct, evidence });
    }

    // -- Q6: next investigative step (P3.9 guidance selection logic) ----------
    {
      let key;
      if (failedNode) {
        key = OutcomeAnalysis.classify(
          svc[failedNode].lastError ? svc[failedNode].lastError.code : undefined,
          httpStatusOf(fz.scenario, failedNode));
      } else if (snsFailed) {
        key = 'sns';
      } else if (recovered) {
        key = 'capacity';
      } else {
        key = 'healthy';
      }
      const truth = NEXT_STEPS[key];
      const d = STEP_ORDER.filter((k) => k !== key).map((k) => NEXT_STEPS[k]).slice(0, 3);
      const options = [{ id: 'q6-a', label: truth }];
      d.forEach((label, i) => {
        if (label !== truth) options.push({ id: `q6-${String.fromCharCode(98 + i)}`, label });
      });
      const evidence = failedNode
        ? `Derived from the captured failure at ${failedNode} \u2014 classifier key "${key}".`
        : (snsFailed ? 'Derived from the captured SNS branch failure after the mandatory SUCCESS.'
                     : (recovered ? `Derived from the captured recovery at ${recovered} \u2014 the run still finalized SUCCESS.`
                                  : 'Derived from the captured clean execution.'));
      qs.push({ id: 'q6', text: 'Based on the evidence, what should an engineer investigate first?',
        options, correct: 'q6-a', evidence });
    }

    // P3.10.4: deterministic per-question ordering. Builders construct raw
    // options with the correct entry flagged; orderOptions rotates them by a
    // runId+question seed and assigns public ids by final display position,
    // so ids never encode correctness and Q3–Q6 no longer place the correct
    // answer first. Grading uses the internal correctId mapping below.
    return qs.map((q) => {
      const raw = q.options.map((o) => ({ label: o.label, correct: o.id === q.correct }));
      const ord = orderOptions(fz.runId, q.id, raw);
      q.options = ord.options;
      q.correct = ord.correctId;
      return q;
    });
  }

  function ingest(ev) {
    if (!ev || typeof ev.type !== 'string') return;
    if (ev.type === 'run:start') {
      // New run: full reset — the gate can never survive a new run.
      obs.ingest(ev);
      phase = 'idle';
      lastStatus = null;
      frozen = null; questions = null; results = null; score = null;
      return;
    }
    obs.ingest(ev);   // internal stale-runId guard ignores foreign runs
    if (ev.type === 'final:status' && ev.runId === frozenRunIdOf()) {
      lastStatus = ev.status;
    }
    if (phase === 'idle' || phase === 'armed') {
      const snap = obs.snapshot();
      if (phase === 'idle' && snap.phase === 'terminal'
          && (snap.finalStatus === 'SUCCESS' || snap.finalStatus === 'FAILURE')) {
        phase = 'armed';
      }
      if (phase === 'armed' && snap.settled) {
        frozen = deepFreeze(snap);
        questions = deriveQuestions(frozen);
        results = null; score = null;
        // ARMED, not active: the visitor opts in via begin() before the gate
        // engages (coexistence with the preserved post-run surfaces).
        phase = 'armed';
      }
    }
  }

  function frozenRunIdOf() {
    return frozen ? frozen.runId : obs.snapshot().runId;
  }

  function submit(answerMap) {
    if (phase !== 'active' || !frozen || !questions) return null;
    results = questions.map((q) => {
      const submitted = answerMap ? answerMap[q.id] : undefined;
      const submittedOpt = q.options.find((o) => o.id === submitted) || null;
      const correctOpt = q.options.find((o) => o.id === q.correct);
      return {
        id: q.id,
        text: q.text,
        submittedLabel: submittedOpt ? submittedOpt.label : '(no answer)',
        correctLabel: correctOpt ? correctOpt.label : '',
        correct: submitted === q.correct,
        evidence: q.evidence
      };
    });
    score = results.filter((r) => r.correct).length;
    phase = 'graded';
    return { results, score };
  }

  // P3.10.3 correction 1: explicit invalidation. A run-identity mismatch (the
  // shared ObservabilityExplorer state disagrees about which run is active)
  // must fully void the investigation — never just lift the gate. Invalidated
  // is a terminal display state: submit/begin refuse, no event can re-arm it,
  // and only a genuine new run:start resets it.
  function invalidate() {
    frozen = null;
    questions = null;
    results = null;
    score = null;
    phase = 'invalidated';
  }

  // Called by the browser singleton on every event with the public
  // ObservabilityExplorer runId (the module's ONLY use of that API: run
  // identity cross-checking). Returns true when a mismatch invalidated the
  // investigation.
  function checkRunId(obsRunId) {
    if (phase === 'armed' || phase === 'active') {
      const own = frozen ? frozen.runId : null;
      if (own === null || obsRunId !== own) {
        invalidate();
        return true;
      }
    }
    return false;
  }

  // Visitor opt-in: armed → active. The gate (and therefore the hiding of the
  // model answers) begins HERE, when the visitor starts answering — never
  // automatically at run end, so the existing post-run surfaces (Outcome
  // Analysis, Operational Read) remain visible to every visitor who does not
  // begin an investigation. This is the coexistence requirement of P3.10.2 §10
  // (all 55 preserved browser checks assert those surfaces post-run).
  function begin() {
    if (phase === 'armed' && frozen && questions) {
      phase = 'active';
      return true;
    }
    return false;
  }

  // P3.10.3 correction 2: the public state NEVER carries grading keys. The
  // renderer (and any page-side consumer) sees question text and options
  // only; the correct option ID stays private to the grading model. Results
  // and score appear only after submission.
  function publicQuestions() {
    if (!questions) return null;
    return questions.map((q) => ({
      id: q.id,
      text: q.text,
      options: q.options.map((o) => ({ id: o.id, label: o.label }))
    }));
  }

  function state() {
    return {
      phase,
      gate: phase === 'active',
      runId: frozen ? frozen.runId : obs.snapshot().runId,
      lastStatus,
      questions: publicQuestions(),
      results,
      score
    };
  }

  return { ingest, begin, submit, invalidate, checkRunId, state };
}

function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

// ---------------------------------------------------------------------------
// Renderer + browser singleton. Owns the answer-gate class on document.body,
// renders the investigation panel, and never touches any other surface.
// ---------------------------------------------------------------------------
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export const IncidentLab = (() => {
  const model = createIncidentModel();
  let renderedPhase = null;

  function gate(on) {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('incident-answering', !!on);
  }

  function render() {
    const body = document.getElementById('incidentBody');
    const notice = document.getElementById('incidentNotice');
    const statusEl = document.getElementById('incidentStatus');
    if (!body || !notice || !statusEl) return;
    const st = model.state();

    // The class exists ONLY while a valid investigation awaits answers.
    gate(st.phase === 'active');

    body.replaceChildren();
    notice.hidden = true;
    statusEl.replaceChildren();

    if (st.phase === 'active' && st.questions) {
      notice.textContent = 'The Operational Read and the Outcome Analysis are hidden while you investigate \u2014 they return after you submit.';
      notice.hidden = false;
      const form = el('form', 'incident-form');
      form.id = 'incidentForm';
      for (const q of st.questions) {
        const fs = el('fieldset', 'incident-q');
        fs.appendChild(el('legend', null, q.text));
        for (const opt of q.options) {
          const label = el('label', 'incident-opt');
          const radio = el('input');
          radio.type = 'radio';
          radio.name = q.id;
          radio.id = `${q.id}-${opt.id}`;
          radio.value = opt.id;
          radio.required = true;
          label.appendChild(radio);
          label.appendChild(document.createTextNode(` ${opt.label}`));
          fs.appendChild(label);
        }
        form.appendChild(fs);
      }
      const submitBtn = el('button', 'incident-submit', 'Submit investigation');
      submitBtn.type = 'submit';
      form.appendChild(submitBtn);
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const data = new FormData(ev.target);
        const answers = {};
        for (const q of st.questions) answers[q.id] = data.get(q.id);
        model.submit(answers);
        render();
      });
      body.appendChild(form);
      if (renderedPhase !== 'active') {
        const h = document.getElementById('incidentHeading');
        if (h) h.focus();   // keyboard focus moves to the investigation heading
      }
    } else if (st.phase === 'armed' && st.questions) {
      const p = el('p', 'incident-empty',
        'This run is ready to investigate \u2014 six questions await. Begin when you are ready; the model answers hide while you answer and return after you submit.');
      body.appendChild(p);
      const beginBtn = el('button', 'incident-submit', 'Begin investigation');
      beginBtn.type = 'button';
      beginBtn.id = 'incidentBegin';
      beginBtn.addEventListener('click', () => {
        model.begin();
        render();
      });
      body.appendChild(beginBtn);
    } else if (st.phase === 'invalidated') {
      body.appendChild(el('p', 'incident-empty',
        'This investigation was invalidated \u2014 the active run changed before it was submitted. Run an eligible scenario to start a fresh investigation.'));
    } else if (st.phase === 'graded' && st.results) {
      const list = el('div', 'incident-results');
      for (const r of st.results) {
        const p = el('p', 'incident-verdict');
        p.dataset.ok = r.correct ? '1' : '0';
        p.appendChild(el('strong', null,
          `${r.id.toUpperCase()} \u2014 ${r.correct ? 'Correct' : 'Incorrect'}`));
        p.appendChild(el('span', 'incident-line', ` Your answer: ${r.submittedLabel}`));
        if (!r.correct) {
          p.appendChild(el('span', 'incident-line', ` Correct answer: ${r.correctLabel}`));
        }
        p.appendChild(el('span', 'incident-evidence', ` Evidence: ${r.evidence}`));
        list.appendChild(p);
      }
      body.appendChild(list);
      statusEl.textContent = `Score: ${st.score} of ${st.results.length}`;
    } else if (st.phase === 'idle' && st.lastStatus === 'CANCELLED') {
      body.appendChild(el('p', 'incident-empty',
        'The last run was cancelled \u2014 investigations train on completed requests. Run an eligible scenario to try again.'));
    } else if (st.phase === 'idle') {
      body.appendChild(el('p', 'incident-empty', 'No run yet.'));
    }
    renderedPhase = st.phase;
  }

  if (typeof document !== 'undefined') {
    RequestEngine.on('*', (ev) => {
      try {
        model.ingest(ev);
        // Run-identity cross-check (the only use of ObservabilityExplorer):
        // if the shared observability state disagrees about which run is
        // active, the investigation is FULLY invalidated — model state, frozen
        // snapshot and gate — and the panel explains it (P3.10.3 correction 1).
        if (model.checkRunId(ObservabilityExplorer.getState().runId)) {
          render();
          return;
        }
        render();
      } catch (_) { /* the investigation must never break engine determinism */ }
    });
    try {
      render();
    } catch (_) { /* failed initialization leaves no gate (class never added) */ }
  }

  return {
    getState: () => model.state(),
    begin: () => { const ok = model.begin(); render(); return ok; },
    submit: (answers) => { const r = model.submit(answers); render(); return r; },
    checkRunId: (obsRunId) => { const ok = model.checkRunId(obsRunId); render(); return ok; },
    invalidate: () => { model.invalidate(); render(); },
    renderNow: render
  };
})();
