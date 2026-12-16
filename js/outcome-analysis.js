// outcome-analysis.js
// P3.6 — Post-Run Outcome Analysis for the Serverless Learning Lab.
//
// Renders an explanation of the run that just finished into the Service
// Inspector pane (idle real estate after every run). Division of truth:
//   - FACTS (which node failed, on which attempts, with what backoff delays,
//     whether it recovered, which downstream nodes were cancelled, what the
//     optional SNS branch did) are read from the run's ACTUAL event log.
//   - The class map below supplies ONLY the "why" sentence. If a future
//     configuration retried an error this lab calls non-retryable, the
//     analysis narrates the retries that actually happened — classification
//     explains; events testify.
//   - Unknown / unmapped errors NEVER receive an invented explanation: the
//     error code, HTTP status and the engine's own message are shown
//     verbatim, followed by a fixed disclosure sentence.
//
// Rendering safety (owner requirement): every string — scenario-derived or
// engine-derived — is attached with DOM element creation and textContent /
// createTextNode. Nothing dynamic is ever interpolated into innerHTML.
//
// Contract with the explorer (serverless-explorer.js):
//   - render(res, scenario) is called ONLY after run() resolves with a
//     natural SUCCESS or FAILURE. CANCELLED runs never render (build()
//     returns null for them; the explorer also guards).
//   - The pane is user-owned after the analysis: node selection replaces it
//     (ServiceInspector last-writer-wins), the next run clears it at start,
//     and layout switching clears it via loadScenario's existing reset.

// ---------------------------------------------------------------------------
// Error classification. Precedence (approved addendum, strict first-match-wins):
//   1. Exact error-code match — NoSuchKey → 404/not-found class;
//      ProvisionedThroughputExceededException → throttling class. Code match
//      outranks status match: throttling carries HTTP 400 but must never fall
//      into the generic-4xx bucket.
//   2. HTTP-status match (only when no code rule hit) — 404 → not-found;
//      >= 500 → server; any other >= 400 → generic client error.
//   3. No match → UNKNOWN (fixed disclosure sentence, nothing invented).
// ---------------------------------------------------------------------------

// Owner-final wordings (P3.6 approval): the generic 4xx and 5xx sentences
// below are the owner's refined versions; the 404 and throttling sentences
// are the reviewed addendum versions, verbatim.
const CLASS_SENTENCES = {
  client:
    "For this lab's retry policy, a generic 4xx response is treated as a " +
    'non-retryable client/request error. Repeating the same request without ' +
    'changing it will not resolve the rejection.',
  server:
    'A 5xx status indicates a server-side failure. Some are transient, so ' +
    'the engine retries with backoff before giving up.',
  notfound:
    'A 404 means the request was valid but the target does not exist — the ' +
    'object or resource simply is not there. Retrying cannot change that, ' +
    'so no retry helps.',
  throttling:
    "Throttling means the request was valid but the table's provisioned " +
    'capacity was exceeded. The data is fine and the request will likely ' +
    'succeed once capacity frees up, so the engine retries with backoff.',
  unknown:
    "This error is not in the lab's classification set — no explanation is " +
    "offered beyond the engine's own report."
};

function classify(code, httpStatus) {
  if (code === 'NoSuchKey') return 'notfound';
  if (code === 'ProvisionedThroughputExceededException') return 'throttling';
  // Status ranges are strict: 400–499 → generic client error, 500–599 →
  // Statuses outside these ranges (3xx, 600+, missing)
  // classify as UNKNOWN — never explained by a class sentence.
  if (httpStatus === 404) return 'notfound';
  if (typeof httpStatus === 'number' && httpStatus >= 500 && httpStatus <= 599) return 'server';
  if (typeof httpStatus === 'number' && httpStatus >= 400 && httpStatus <= 499) return 'client';
  return 'unknown';
}

function classSentence(cls) {
  return CLASS_SENTENCES[cls] || CLASS_SENTENCES.unknown;
}

// ---------------------------------------------------------------------------
// Event-log helpers. Everything the analysis states as fact is derived here
// from the run's own events — never from the class map or per-scenario text.
// ---------------------------------------------------------------------------

function indexEvents(events) {
  const failed = {};    // node -> [node:failed events, in order]
  const retried = {};   // node -> [node:retry events, in order]
  const succeeded = {}; // node -> last node:success event
  const cancelled = {}; // node -> true
  const started = {};   // node -> true (at least one node:start)
  for (const ev of events || []) {
    switch (ev.type) {
      case 'node:failed': (failed[ev.node] = failed[ev.node] || []).push(ev); break;
      case 'node:retry': (retried[ev.node] = retried[ev.node] || []).push(ev); break;
      case 'node:success': succeeded[ev.node] = ev; break;
      case 'node:cancelled': cancelled[ev.node] = true; break;
      case 'node:start': started[ev.node] = true; break;
    }
  }
  return { failed, retried, succeeded, cancelled, started };
}

// Config lookup (read-only input): the engine's failure objects carry the
// HTTP status in the scenario definition; events carry code + message.
function statusLookup(scenario, node) {
  const cfg = node === 'SNS'
    ? (scenario && scenario.sns)
    : (scenario && scenario.steps && scenario.steps[node]);
  return cfg && cfg.failure ? cfg.failure.httpStatus : undefined;
}

function maxRetriesOf(scenario, node) {
  const cfg = node === 'SNS'
    ? (scenario && scenario.sns)
    : (scenario && scenario.steps && scenario.steps[node]);
  return (cfg && Number.isInteger(cfg.maxRetries)) ? cfg.maxRetries : 0;
}

// "attempt 1" | "attempts 1 and 2" | "attempts 1, 2 and 3"
function attemptsPhrase(attempts) {
  if (attempts.length === 1) return `attempt ${attempts[0]}`;
  const list = attempts.length === 2
    ? `${attempts[0]} and ${attempts[1]}`
    : attempts.slice(0, -1).join(', ') + ' and ' + attempts[attempts.length - 1];
  return `attempts ${list}`;
}

// "Lambda" | "Lambda and S3" | "Lambda, S3 and Response"
function namesPhrase(names) {
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

// Exhausted-retry delays: "200ms backoff" | "200ms and 400ms backoff" | "…"
function exhaustedDelaysPhrase(delays) {
  const parts = delays.map((d) => `${d}ms`);
  const joined = parts.length === 1
    ? parts[0]
    : (parts.length === 2
        ? `${parts[0]} and ${parts[1]}`
        : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1]);
  return `${joined} backoff`;
}

function errorPhrase(ev, httpStatus) {
  const status = typeof httpStatus === 'number' ? ` (HTTP ${httpStatus})` : '';
  return `${ev.error}${status}: ${ev.message}`;
}

// ---------------------------------------------------------------------------
// build(): pure model. Returns { status, paragraphs:[{lead?, text}] } for a
// natural SUCCESS/FAILURE run, or null when no analysis may be rendered
// (CANCELLED, missing events, or a failure run without an identifiable
// stopped node).
// ---------------------------------------------------------------------------
function build(res, scenario) {
  if (!res || !Array.isArray(res.events)) return null;
  const status = res.finalStatus;
  if (status !== 'SUCCESS' && status !== 'FAILURE') return null;

  const { failed, retried, succeeded, cancelled, started } = indexEvents(res.events);
  const path = (scenario && Array.isArray(scenario.path)) ? scenario.path : [];
  const paragraphs = [];

  const strained = Object.keys(failed).filter((n) => n !== 'SNS');
  const snsFailures = failed['SNS'] || [];

  if (status === 'SUCCESS') {
    if (!strained.length && !snsFailures.length) {
      // Clean run: every mandatory service succeeded on its first attempt
      // (event-derived: a node only reaches attempt N>1 after a failure,
      // and no failure events exist here).
      paragraphs.push({ text: 'Every mandatory service succeeded on its first attempt:' });
      paragraphs.push({ text: `${path.join(' → ')}.` });
      if (res.nodes && res.nodes['SNS'] && succeeded['SNS']) {
        paragraphs.push({ text: 'The optional SNS notification was delivered alongside the request.' });
      }
      return { status, paragraphs };
    }

    // Strained mandatory node(s): failed, retried, recovered — run still SUCCESS.
    for (const node of strained) {
      const evs = failed[node];
      const last = evs[evs.length - 1];
      const httpStatus = statusLookup(scenario, node);
      const recovered = succeeded[node] ? succeeded[node].attempt : null;
      paragraphs.push({
        lead: 'Where it strained:',
        text: `${node} failed ${attemptsPhrase(evs.map((e) => e.attempt))} — ${errorPhrase(last, httpStatus)}.`
      });
      const cls = classify(last.error, httpStatus);
      let why = classSentence(cls);
      if (cls === 'throttling' && typeof httpStatus === 'number') {
        why += ` Although it returned HTTP ${httpStatus}, throttling is not a caller error — it is a capacity signal.`;
      }
      paragraphs.push({ lead: 'Why:', text: why });
      const retries = retried[node] || [];
      if (recovered !== null && retries.length) {
        if (evs.length === 1 && retries.length === 1) {
          paragraphs.push({
            lead: 'Retry story:',
            text: `Recovered on attempt ${recovered} after a ${retries[0].delayMs}ms backoff; the rest of the path ran clean and the request completed.`
          });
        } else {
          const delays = retries.map((r) => `${r.delayMs}ms`).join(', then ');
          paragraphs.push({
            lead: 'Retry story:',
            text: `Retried with backoff (${delays}); recovered on attempt ${recovered}. The request still completed successfully.`
          });
        }
      }
    }

    // Optional SNS branch failed while the mandatory request succeeded.
    if (snsFailures.length) {
      const last = snsFailures[snsFailures.length - 1];
      const httpStatus = statusLookup(scenario, 'SNS');
      if (!strained.length) {
        paragraphs.push({
          text: `The mandatory request completed: every mandatory service succeeded (${path.join(' → ')}).`
        });
      }
      const attemptText = snsFailures.length === 2
        ? 'both of its attempts'
        : `all ${snsFailures.length} attempts`;
      paragraphs.push({
        text: `Separately, the optional SNS branch failed on ${attemptText} — ${errorPhrase(last, httpStatus)}.`
      });
      paragraphs.push({
        lead: 'Why it did not change the outcome:',
        text: "SNS is an optional branch, not part of the mandatory request path. Its failure is logged as its own event and never changes the request's final status."
      });
    }
    return { status, paragraphs };
  }

  // FAILURE: identify the mandatory node whose final failure stopped the run.
  let stopped = null;
  for (const node of Object.keys(failed)) {
    if (node !== 'SNS' && failed[node].some((e) => e.final)) { stopped = node; break; }
  }
  if (!stopped) return null;

  const evs = failed[stopped];
  const last = evs[evs.length - 1];
  const httpStatus = statusLookup(scenario, stopped);
  const stoppedPhrase = evs.length === 1
    ? `on attempt ${evs[0].attempt}`
    : `on all ${evs.length} attempts`;
  paragraphs.push({
    lead: 'What stopped the request:',
    text: `${stopped} failed ${stoppedPhrase} — ${errorPhrase(last, httpStatus)}.`
  });

  const cls = classify(last.error, httpStatus);
  paragraphs.push({ lead: 'Why:', text: classSentence(cls) });

  // Retry story — read from the events, not the class map.
  const retries = retried[stopped] || [];
  if (!retries.length) {
    paragraphs.push({
      lead: 'Retry story:',
      text: `No retry was attempted (maxRetries ${maxRetriesOf(scenario, stopped)}).`
    });
  } else {
    const total = evs.length; // attempts actually made, from the event log
    const tail = (cls === 'server' || cls === 'throttling')
      ? ' A retryable error still fails when the cause is a real defect in the handler.'
      : '';
    paragraphs.push({
      lead: 'Retry story:',
      text: `Retries exhausted — maxRetries ${maxRetriesOf(scenario, stopped)} → ${total} total attempts (${exhaustedDelaysPhrase(retries.map((r) => r.delayMs))}).${tail}`
    });
  }

  // Downstream cancellations — from the run's node:cancelled events, in
  // mandatory path order after the stopped node.
  const afterIdx = path.indexOf(stopped);
  const downstreamCancelled = afterIdx >= 0
    ? path.slice(afterIdx + 1).filter((n) => cancelled[n])
    : [];
  if (downstreamCancelled.length === 1) {
    paragraphs.push({
      lead: 'Downstream:',
      text: `${downstreamCancelled[0]} was cancelled — the mandatory path cannot complete without ${stopped}.`
    });
  } else if (downstreamCancelled.length > 1) {
    paragraphs.push({
      lead: 'Downstream:',
      text: `${namesPhrase(downstreamCancelled)} were cancelled — when a mandatory node fails, the engine cancels every remaining mandatory node in path order.`
    });
  }

  // Optional SNS branch behavior on this failure run — event-derived.
  if (res.nodes && res.nodes['SNS']) {
    if (succeeded['SNS']) {
      paragraphs.push({
        text: `The optional SNS branch had already succeeded (it runs after Lambda, independent of the ${stopped} read).`
      });
    } else if (started['SNS'] && cancelled['SNS']) {
      paragraphs.push({ text: 'The optional SNS branch was cancelled mid-flight.' });
    } else if (failed['SNS']) {
      paragraphs.push({
        text: "The optional SNS branch also failed after its own retries; its failure is logged as its own event and never changes the request's final status."
      });
    } else if (cancelled['SNS']) {
      paragraphs.push({
        text: 'The optional SNS branch never started (it only runs after Lambda succeeds).'
      });
    }
  }

  return { status, paragraphs };
}

// ---------------------------------------------------------------------------
// render(): safe DOM rendering into the existing inspector pane. Returns
// true when an analysis was rendered, false otherwise (never throws on
// unknown input — an unrenderable run simply leaves the pane untouched).
// ---------------------------------------------------------------------------
function render(res, scenario) {
  const pane = document.getElementById('serviceInspector');
  if (!pane) return false;
  const model = build(res, scenario);
  if (!model) return false;

  const root = document.createElement('div');
  root.className = 'outcome-analysis';
  root.dataset.status = String(model.status).toLowerCase();

  const heading = document.createElement('h2');
  heading.className = 'outcome-heading';
  heading.textContent = `OUTCOME ANALYSIS — ${model.status}`;
  root.appendChild(heading);

  for (const p of model.paragraphs) {
    const el = document.createElement('p');
    el.className = 'oa-line';
    if (p.lead) {
      const lead = document.createElement('strong');
      lead.textContent = `${p.lead} `;
      el.appendChild(lead);
    }
    el.appendChild(document.createTextNode(p.text));
    root.appendChild(el);
  }

  pane.replaceChildren(root);
  return true;
}

export const OutcomeAnalysis = {
  render,
  build,
  classify,
  CLASS_SENTENCES
};
