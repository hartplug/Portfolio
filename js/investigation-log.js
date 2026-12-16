// investigation-log.js — P3.11 Investigation Log & Skill Profile.
//
// Extends P3.10's single-run Guided Incident Investigation into a persistent
// learning-progress experience. After each graded investigation the result is
// recorded (browser-local storage only, a dedicated namespaced versioned key)
// and rendered as: per-scenario progress, a six-axis practice-accuracy skill
// profile, a deterministic next-mission recommendation, and an honest
// save/don't-save confirmation.
//
// Boundaries honored:
//  • Read-only engine subscription via RequestEngine.on('*') — the module
//    never writes to the engine, the Execution Console, or any P3.10 state.
//  • Grading data comes ONLY from the public IncidentLab.getState() result
//    (post-submission labels and verdicts). No private grading keys are read,
//    reconstructed, or stored.
//  • Storage is isolated: key 'serverless-lab.investigation-log.v1' is owned
//    exclusively by this module. The engine's 'pt-phase2-engine-state' key is
//    never read or written here.
//  • Everything is browser-local: no accounts, no analytics, no server, no
//    cross-device synchronisation — and the UI says so.
//
// Structure: pure, DOM-free model + storage layer (Node-testable), then the
// browser singleton (document-guarded) mirroring the P3.9/P3.10 module shape.

import { RequestEngine } from './requestEngine.js';
import { IncidentLab } from './incident-lab.js';
import { executionScenarios } from './scenarioData.js';

const STORAGE_KEY = 'serverless-lab.investigation-log.v1';
const SCHEMA_VERSION = 1;

// Six skill axes — one per investigation question.
const SKILLS = [
  { id: 'q1', label: 'Failure location' },
  { id: 'q2', label: 'Error classification' },
  { id: 'q3', label: 'Retry and backoff interpretation' },
  { id: 'q4', label: 'Downstream execution' },
  { id: 'q5', label: 'Telemetry evidence' },
  { id: 'q6', label: 'Next-step engineering judgment' }
];

// Deterministic practice-scenario mapping. Each entry lists scenarios whose
// defining behavior (per the scenario registry descriptions) exercises that
// skill; listed in fixed order for deterministic recommendations.
const SKILL_SCENARIOS = {
  q1: ['s3-object-not-found', 'lambda-execution-failure'],
  q2: ['s3-object-not-found', 'api-validation-failure'],
  q3: ['lambda-execution-failure', 'dynamodb-throttling'],
  q4: ['api-validation-failure', 's3-object-not-found'],
  q5: ['sns-publishing-failure', 'successful-request'],
  q6: ['dynamodb-throttling', 'retry-and-recovery']
};

const QUESTION_IDS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'];

// ---------------------------------------------------------------------------
// Pure storage layer (injectable storage — Node-testable).
// ---------------------------------------------------------------------------

function isValidRecord(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return false;
  if (r.v !== SCHEMA_VERSION) return false;
  if (typeof r.runId !== 'string' || !r.runId) return false;
  if (typeof r.scenarioId !== 'string' || !r.scenarioId) return false;
  if (!Number.isInteger(r.score) || r.score < 0 || r.score > QUESTION_IDS.length) return false;
  if (typeof r.ts !== 'number' || !Number.isFinite(r.ts)) return false;
  for (const k of QUESTION_IDS) {
    if (typeof r.verdicts?.[k] !== 'boolean') return false;
    if (typeof r.answered?.[k] !== 'boolean') return false;
  }
  return true;
}

// storage: anything with getItem/setItem/removeItem (window.localStorage in
// the browser, an injectable fake in tests). Every read/write is guarded:
// malformed JSON, invalid records, unsupported versions and storage
// exceptions degrade to "no progress", never a crash.
function createLogStore(storage) {
  function load() {
    let raw;
    try {
      raw = storage.getItem(STORAGE_KEY);
    } catch (_) {
      return [];
    }
    if (!raw) return [];
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (_) {
      return []; // unreadable saved progress is discarded — the panel shows the empty state
    }
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidRecord); // invalid entries dropped individually
  }

  function save(record) {
    if (!isValidRecord(record)) return false;
    const records = load();
    if (records.some((r) => r.runId === record.runId)) return true; // exactly one record per runId
    records.push(record);
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (_) {
      return false; // quota/private-mode failures are reported honestly, never faked
    }
    return true;
  }

  function reset() {
    try {
      storage.removeItem(STORAGE_KEY);
      return true;
    } catch (_) {
      return false;
    }
  }

  return { load, save, reset };
}

// ---------------------------------------------------------------------------
// Pure recording decision (Node-testable).
// ---------------------------------------------------------------------------

// captured: {runId, scenarioId} from run:start; st: public IncidentLab state.
// Records ONLY a fully graded investigation whose runId matches the captured
// run and whose scenario belongs to the registry. CANCELLED, invalidated,
// armed, active and mismatched states never record.
function shouldRecord(captured, st, registry) {
  if (!captured || !st) return false;
  if (st.phase !== 'graded') return false;
  if (typeof st.runId !== 'string' || st.runId !== captured.runId) return false;
  if (!Object.prototype.hasOwnProperty.call(registry, captured.scenarioId)) return false;
  if (!Array.isArray(st.results) || st.results.length !== QUESTION_IDS.length) return false;
  if (typeof st.score !== 'number') return false;
  return true;
}

// Builds the deterministic record from PUBLIC grading data only.
function buildRecord(st, scenarioId, ts) {
  const verdicts = {};
  const answered = {};
  for (const r of st.results) {
    verdicts[r.id] = r.correct === true;
    answered[r.id] = typeof r.submittedLabel === 'string' && r.submittedLabel !== '(no answer)';
  }
  return {
    v: SCHEMA_VERSION,
    runId: st.runId,
    scenarioId,
    score: st.score,
    verdicts,
    answered,
    ts
  };
}

// ---------------------------------------------------------------------------
// Pure progress model (Node-testable, no DOM, inputs never mutated).
// ---------------------------------------------------------------------------

function createProgressModel(inputRecords, registry) {
  const records = (Array.isArray(inputRecords) ? inputRecords.filter(isValidRecord) : [])
    .map((r) => JSON.parse(JSON.stringify(r))); // defensive copy — inputs stay untouched
  const reg = registry || {};

  function scenarioProgress() {
    return Object.keys(reg).map((id) => {
      const rs = records.filter((r) => r.scenarioId === id);
      const practised = rs.length > 0;
      const best = practised ? Math.max(...rs.map((r) => r.score)) : null;
      const latest = practised
        ? rs.reduce((a, b) => (b.ts >= a.ts ? b : a))
        : null;
      return {
        id,
        name: reg[id].name,
        attempts: rs.length,
        best,
        practised,
        latestScore: latest ? latest.score : null,
        latestTs: latest ? latest.ts : null
      };
    });
  }

  function skills() {
    return SKILLS.map((s) => {
      let correct = 0;
      let answered = 0;
      for (const r of records) {
        if (r.answered[s.id]) {
          answered += 1;
          if (r.verdicts[s.id]) correct += 1;
        }
      }
      return {
        id: s.id,
        label: s.label,
        correct,
        answered,
        // practice accuracy = correct / answered attempts; null = not yet practised
        pct: answered ? Math.round((correct * 100) / answered) : null
      };
    });
    }

  // Deterministic next mission:
  //  • empty profile → introductory scenario, explicitly flagged as such;
  //  • otherwise weakest practised skill (lowest pct, tie → lower question
  //    index), then its mapped scenarios in fixed order — first one whose
  //    best score is below 6, else the first mapped scenario;
  //  • the reason never invents capabilities: it quotes the weak skill, its
  //    measured accuracy, and the registry's own description wording.
  function nextMission() {
    const sk = skills();
    const practised = sk.filter((s) => s.pct !== null);
    if (practised.length === 0) {
      const introId = Object.prototype.hasOwnProperty.call(reg, 'successful-request')
        ? 'successful-request'
        : Object.keys(reg)[0];
      if (!introId) return null;
      return {
        scenarioId: introId,
        name: reg[introId].name,
        intro: true,
        reason: 'Your profile is not yet established — start with a clean successful request to learn the full request path, then investigate it.'
      };
    }
    const weakest = practised.reduce((a, b) => (b.pct < a.pct || (b.pct === a.pct && b.id < a.id) ? b : a));
    const candidates = (SKILL_SCENARIOS[weakest.id] || [])
      .filter((id) => Object.prototype.hasOwnProperty.call(reg, id));
    if (candidates.length === 0) return null;
    const stats = scenarioProgress();
    const bestOf = (id) => {
      const row = stats.find((x) => x.id === id);
      return row && row.practised ? row.best : null;
    };
    let chosen = candidates.find((id) => bestOf(id) === null || bestOf(id) < 6);
    if (!chosen) chosen = candidates[0];
    return {
      scenarioId: chosen,
      name: reg[chosen].name,
      intro: false,
      weakestSkill: weakest.label,
      weakestPct: weakest.pct,
      reason: `Weakest practised skill: ${weakest.label} (${weakest.pct}% practice accuracy). ${reg[chosen].name} is a focused run for this skill — ${reg[chosen].description}`
    };
  }

  return { records: records.length, scenarioProgress, skills, nextMission };
}

// ---------------------------------------------------------------------------
// Browser singleton (document-guarded; mirrors the P3.9/P3.10 module shape).
// ---------------------------------------------------------------------------

export const InvestigationLog = (() => {
  const store = createLogStore(typeof localStorage !== 'undefined' ? localStorage : null);

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  let recordedRunIds = new Set(store.load().map((r) => r.runId));
  // Honest status notices: 'saved' | 'failed' | 'cleared' | 'clear-failed' | null.
  // The message PERSISTS across renders until the next run clears it.
  let statusMessage = null;
  let resetArmed = false;

  const STATUS_TEXT = {
    saved: 'Investigation result saved in this browser.',
    failed: 'Could not save progress in this browser — the result was graded but not recorded.',
    cleared: 'Progress cleared.',
    'clear-failed': 'Could not clear saved progress in this browser.'
  };

  function render() {
    const body = document.getElementById('invlogBody');
    const status = document.getElementById('invlogStatus');
    if (!body) return;
    body.textContent = '';
    if (status) status.textContent = STATUS_TEXT[statusMessage] || '';

    const model = createProgressModel(store.load(), executionScenarios);

    // A. Scenario progress
    const scenH = el('h3', null, 'Scenario progress');
    scenH.id = 'invlogScenarios';
    body.appendChild(scenH);
    const scenList = el('ul', 'invlog-scenarios');
    for (const s of model.scenarioProgress()) {
      const li = el('li', 'invlog-scenario' + (s.practised ? '' : ' invlog-scenario-empty'));
      li.appendChild(el('span', 'invlog-scenario-name', s.name));
      if (s.practised) {
        li.appendChild(el('span', 'invlog-scenario-stat',
          `${s.attempts} investigation${s.attempts === 1 ? '' : 's'} \u2014 best ${s.best} of 6 \u2014 latest ${s.latestScore} of 6`));
      } else {
        li.appendChild(el('span', 'invlog-scenario-stat', 'not yet practised'));
      }
      scenList.appendChild(li);
    }
    body.appendChild(scenList);

    // B. Skill profile (accessible text + value, never colour alone)
    const skillH = el('h3', null, 'Skill profile \u2014 practice accuracy');
    skillH.id = 'invlogSkills';
    body.appendChild(skillH);
    const skillList = el('ul', 'invlog-skills');
    for (const s of model.skills()) {
      const li = el('li', 'invlog-skill');
      const label = el('span', 'invlog-skill-label', `${s.label}:`);
      li.appendChild(label);
      if (s.pct === null) {
        li.appendChild(el('span', 'invlog-skill-value invlog-skill-na', 'Not yet practised'));
      } else {
        const bar = el('span', 'invlog-bar-track');
        bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', `${s.label}: ${s.pct}% practice accuracy`);
        const fill = el('span', 'invlog-bar-fill');
        fill.style.width = `${s.pct}%`;
        bar.appendChild(fill);
        li.appendChild(bar);
        li.appendChild(el('span', 'invlog-skill-value', `${s.pct}%`));
      }
      skillList.appendChild(li);
    }
    body.appendChild(skillList);

    // C. Next mission
    const missionH = el('h3', null, 'Next mission');
    missionH.id = 'invlogMission';
    body.appendChild(missionH);
    const mission = model.nextMission();
    if (mission) {
      const p = el('p', 'invlog-mission');
      p.appendChild(el('strong', null, `${mission.name}: `));
      p.appendChild(document.createTextNode(mission.reason));
      body.appendChild(p);
    }

    // D. Reset progress (two-step, keyboard accessible)
    const controls = el('p', 'invlog-controls');
    if (!resetArmed) {
      const btn = el('button', 'invlog-reset', 'Reset progress');
      btn.id = 'invlogReset';
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Reset progress \u2014 opens a confirmation step');
      btn.addEventListener('click', () => {
        resetArmed = true;
        render();
        document.getElementById('invlogResetConfirm')?.focus();
      });
      controls.appendChild(btn);
    } else {
      const confirmBtn = el('button', 'invlog-reset-confirm', 'Confirm reset');
      confirmBtn.id = 'invlogResetConfirm';
      confirmBtn.type = 'button';
      confirmBtn.addEventListener('click', () => {
        resetArmed = false;
        statusMessage = store.reset() ? 'cleared' : 'clear-failed';
        if (statusMessage === 'cleared') recordedRunIds = new Set();
        render();
        document.getElementById('invlogReset')?.focus();
      });
      const cancelBtn = el('button', 'invlog-reset-cancel', 'Cancel');
      cancelBtn.id = 'invlogResetCancel';
      cancelBtn.type = 'button';
      cancelBtn.addEventListener('click', () => {
        resetArmed = false;
        render();
        document.getElementById('invlogReset')?.focus();
      });
      controls.appendChild(el('span', 'invlog-reset-warning', 'Erase all saved investigation progress in this browser?'));
      controls.appendChild(confirmBtn);
      controls.appendChild(cancelBtn);
    }
    body.appendChild(controls);
  }

  function recordIfEligible(captured) {
    let st = null;
    try {
      st = IncidentLab.getState();
    } catch (_) {
      return; // the log must never break the lab
    }
    if (typeof st.runId === 'string' && recordedRunIds.has(st.runId)) return; // cheap in-memory dedupe
    if (!shouldRecord(captured, st, executionScenarios)) return;
    const record = buildRecord(st, captured.scenarioId, Date.now());
    if (store.save(record)) {
      recordedRunIds.add(record.runId);
      statusMessage = 'saved';
    } else {
      statusMessage = 'failed';
    }
    render();
  }

  if (typeof document !== 'undefined') {
    let captured = null;
    RequestEngine.on('*', (ev) => {
      try {
        if (ev && ev.type === 'run:start') {
          captured = { runId: ev.runId, scenarioId: ev.scenario };
          statusMessage = null; // a new run clears the stale confirmation
          render();
          return;
        }
        if (captured) recordIfEligible(captured);
      } catch (_) { /* the log must never break engine determinism */ }
    });
    // Grading is a UI action (IncidentLab.submit) and may emit no engine
    // event afterwards, so the incident panel's own DOM is the second
    // read-only wake-up: whenever it re-renders, re-check the public state.
    // The observer only READS #incidentBody; it never writes to it or to any
    // P3.10 surface.
    try {
      const incidentBody = document.getElementById('incidentBody');
      if (incidentBody) {
        new MutationObserver(() => {
          try {
            if (captured) recordIfEligible(captured);
          } catch (_) { /* the log must never break the lab */ }
        }).observe(incidentBody, { childList: true, subtree: true });
      }
    } catch (_) { /* observer unavailable — engine events still drive recording */ }
    try {
      render();
    } catch (_) { /* failed initialization leaves an empty panel */ }
  }

  return {
    getState: () => ({ records: store.load().length }),
    renderNow: render
  };
})();

export { STORAGE_KEY, isValidRecord, createLogStore, shouldRecord, buildRecord, createProgressModel, SKILLS, SKILL_SCENARIOS };
