// learning-path.js — P3.12 Learning Path & Adaptive Practice.
//
// Turns the lab's seven scenarios into a three-stage, evidence-driven learning
// journey rendered above the P3.11 Investigation Log. Everything shown is
// DERIVED from the visitor's actual recorded investigations — stages and
// mastery are never invented, trends are labelled practice accuracy, and the
// path guides but never locks: every scenario stays freely runnable.
//
// Boundaries honored:
//  • Read-only access to P3.11's storage key 'serverless-lab.investigation-log.v1'
//    (owner policy amendment, P3.12.1 §3): P3.12 never writes to, deletes,
//    migrates, or re-schemas that key, never calls P3.11 reset, and never
//    modifies any P3.11 source file. The key is imported as a constant from
//    investigation-log.js rather than duplicated as a string here.
//  • Record validation, the six skill axes, and per-scenario statistics are
//    REUSED from investigation-log.js exports (isValidRecord,
//    createProgressModel) — no duplicated P3.11 calculations.
//  • No DOM dependency in the pure model; the browser singleton renders via
//    createElement/textContent only (safe-rendering rule).
//  • Milestone notices are session-only (in-memory set); no new persistent
//    storage key is introduced.
//  • Empty, malformed, unavailable storage degrades to the honest empty
//    state — never a crash, never invented progress.

import { STORAGE_KEY, isValidRecord, createProgressModel } from './investigation-log.js';
import { executionScenarios } from './scenarioData.js';

// ---------------------------------------------------------------------------
// Static stage curriculum. Each of the seven registry scenarios appears in
// exactly one stage; ordering follows the conceptual progression documented
// in P3.12.0 and reflected in the registry teaching notes: the clean path
// first, then simple terminal client errors, then retry semantics, backoff
// and recovery, retry exhaustion, and finally optional-branch isolation.
// ---------------------------------------------------------------------------
const STAGES = [
  {
    id: 'stage-1',
    name: 'Stage 1 \u2014 Foundations',
    rationale: 'Learn the healthy request path, then the failures that end it immediately.',
    scenarios: ['successful-request', 'api-validation-failure', 's3-object-not-found']
  },
  {
    id: 'stage-2',
    name: 'Stage 2 \u2014 Resilience',
    rationale: 'Understand retryable failures: transient errors, backoff and recovery.',
    scenarios: ['retry-and-recovery', 'dynamodb-throttling']
  },
  {
    id: 'stage-3',
    name: 'Stage 3 \u2014 Advanced',
    rationale: 'Handle exhausted retries and failures on the optional branch.',
    scenarios: ['lambda-execution-failure', 'sns-publishing-failure']
  }
];

// Mastery: an actual recorded investigation with a best score of at least
// MASTERY_THRESHOLD of 6. Never shown without a qualifying record.
const MASTERY_THRESHOLD = 5;
const TOTAL_QUESTIONS = 6;

// Skill-trend thresholds (fixed and documented; deterministic output).
// A trend needs at least 3 answered attempts AND at least 1 earlier attempt
// to compare the most recent 3 against — with exactly 3 attempts there is no
// baseline, so the honest answer is "not enough data yet".
const TREND_MIN_RECENT = 3;   // most recent attempts compared
const TREND_DELTA = 15;       // percentage-point change interpreted as movement

// ---------------------------------------------------------------------------
// Pure model (DOM-free, input-immutable, deterministic).
// ---------------------------------------------------------------------------

function createPathModel(inputRecords, registry) {
  const records = (Array.isArray(inputRecords) ? inputRecords.filter(isValidRecord) : [])
    .map((r) => JSON.parse(JSON.stringify(r))); // defensive copy — inputs stay untouched
  const reg = registry || {};
  const p311 = createProgressModel(records, reg); // reuse: scenario stats, skills, weakest-skill mission

  const statsById = new Map(p311.scenarioProgress().map((s) => [s.id, s]));

  function scenarioStatus(id) {
    const row = statsById.get(id);
    if (!row || !row.practised) return { id, status: 'not-started', best: null, attempts: 0 };
    const mastered = row.best !== null && row.best >= MASTERY_THRESHOLD;
    return {
      id,
      status: mastered ? 'mastered' : 'practised',
      best: row.best,
      attempts: row.attempts
    };
  }

  function stageView(stage) {
    const scenarios = stage.scenarios
      .filter((id) => Object.prototype.hasOwnProperty.call(reg, id))
      .map((id) => {
        const s = scenarioStatus(id);
        return {
          id,
          name: reg[id] ? reg[id].name : id,
          status: s.status,
          best: s.best,
          attempts: s.attempts
        };
      });
    const complete = scenarios.length > 0 && scenarios.every((s) => s.status === 'mastered');
    const touched = scenarios.some((s) => s.status !== 'not-started');
    return {
      id: stage.id,
      name: stage.name,
      rationale: stage.rationale,
      scenarios,
      complete,
      touched
    };
  }

  function stages() {
    return STAGES.map(stageView);
  }

  // Current stage = the earliest stage not fully mastered (deterministic,
  // fixed stage order is the tie-break). All stages mastered -> null.
  function currentStage() {
    return stageViewsCache().find((s) => !s.complete) || null;
  }

  // All-latest views, computed once per model use (records are frozen inside
  // this closure, so caching cannot break determinism).
  let cachedViews = null;
  function stageViewsCache() {
    if (!cachedViews) cachedViews = stages();
    return cachedViews;
  }

  // Guided next mission — deterministic decision order (owner-fixed):
  //  1. Guide through the current stage in its defined order.
  //  2. Skip scenarios already mastered.
  //  3. Only when every stage is complete, fall back to the existing P3.11
  //     weakest-skill recommendation.
  //  4. Every reason quotes actual recorded progress.
  function nextMission() {
    const cur = currentStage();
    if (!cur) {
      const p311m = p311.nextMission();
      if (!p311m) return null;
      return {
        scenarioId: p311m.scenarioId,
        name: p311m.name,
        stageName: null,
        reason: `You have completed every stage of the learning path. Keep practising \u2014 ${p311m.reason}`
      };
    }
    const next = cur.scenarios.find((s) => s.status !== 'mastered');
    if (!next) return null; // defensive: a complete stage cannot be current
    const pos = cur.scenarios.indexOf(next) + 1;
    const base = `${next.name} \u2014 ${cur.name}, scenario ${pos} of ${cur.scenarios.length}. ${reg[next.id].description}`;
    let detail;
    if (next.status === 'not-started') {
      detail = 'You have not investigated it yet \u2014 a recorded score of 5 or 6 masters it.';
    } else {
      detail = `Your best is ${next.best} of 6 across ${next.attempts} investigation${next.attempts === 1 ? '' : 's'} \u2014 a score of 5 or 6 masters it.`;
    }
    return {
      scenarioId: next.id,
      name: next.name,
      stageName: cur.name,
      reason: `${base} ${detail}`
    };
  }

  // Milestones — only stage completions, only from actual records.
  function milestones() {
    return stageViewsCache()
      .filter((s) => s.complete)
      .map((s) => ({
        id: s.id,
        label: `${s.name} complete`,
        detail: `You achieved at least ${MASTERY_THRESHOLD} of ${TOTAL_QUESTIONS} across all ${s.scenarios.length} scenario${s.scenarios.length === 1 ? '' : 's'} in ${s.name}.`
      }));
  }

  // Per-skill practice trend. Recent = last TREND_MIN_RECENT answered
  // attempts; earlier = everything before. Needs at least one earlier
  // attempt, otherwise there is nothing to compare against.
  function skillTrends() {
    const sorted = records.slice().sort((a, b) => a.ts - b.ts);
    return p311.skills().map((skill) => {
      const attempts = [];
      for (const r of sorted) {
        if (r.answered[skill.id]) attempts.push(r.verdicts[skill.id] === true);
      }
      if (attempts.length < TREND_MIN_RECENT) {
        return { id: skill.id, label: skill.label, trend: null, note: 'Not enough attempts yet to show a trend \u2014 keep investigating.' };
      }
      const recent = attempts.slice(-TREND_MIN_RECENT);
      const earlier = attempts.slice(0, attempts.length - TREND_MIN_RECENT);
      if (earlier.length === 0) {
        return { id: skill.id, label: skill.label, trend: null, note: 'Not enough earlier attempts yet to compare against \u2014 keep investigating.' };
      }
      const pct = (xs) => Math.round((xs.filter(Boolean).length * 100) / xs.length);
      const recentPct = pct(recent);
      const earlierPct = pct(earlier);
      const delta = recentPct - earlierPct;
      const trend = delta >= TREND_DELTA ? 'Improving' : (delta <= -TREND_DELTA ? 'Needs practice' : 'Steady');
      return {
        id: skill.id,
        label: skill.label,
        trend,
        note: `Practice accuracy on your last ${TREND_MIN_RECENT} attempts: ${recentPct}% (earlier attempts: ${earlierPct}%). Practice accuracy, not a validated measure of professional competence.`
      };
    });
  }

  return {
    recordCount: records.length,
    stages: stageViewsCache,
    currentStage,
    nextMission,
    milestones,
    skillTrends
  };
}

// ---------------------------------------------------------------------------
// Read-only record loading. Never writes; malformed or unavailable storage
// degrades to [] (the honest empty state).
// ---------------------------------------------------------------------------
function loadRecordsReadOnly(storage) {
  if (!storage) return [];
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
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(isValidRecord);
}

// ---------------------------------------------------------------------------
// Browser singleton (document-guarded; mirrors the P3.11 module shape).
// ---------------------------------------------------------------------------
export const LearningPath = (() => {
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  let announcedMilestones = new Set(); // session-only — no persistent milestone history

  function render() {
    const body = document.getElementById('lpathBody');
    if (!body) return;
    body.textContent = '';

    let model;
    try {
      model = createPathModel(loadRecordsReadOnly(typeof localStorage !== 'undefined' ? localStorage : null), executionScenarios);
    } catch (_) {
      model = createPathModel([], {});
    }
    const registryOk = model.stages().some((s) => s.scenarios.length > 0);
    if (!registryOk) {
      body.appendChild(el('p', 'lpath-empty', 'Learning path unavailable \u2014 the scenario registry could not be read.'));
      return;
    }

    // A. Three-stage overview
    const stagesH = el('h3', null, 'Three stages');
    stagesH.id = 'lpathStages';
    body.appendChild(stagesH);
    const cur = model.currentStage();
    const stageList = el('ul', 'lpath-stages');
    for (const stage of model.stages()) {
      const li = el('li', 'lpath-stage'
        + (cur && cur.id === stage.id ? ' lpath-stage-current' : '')
        + (stage.complete ? ' lpath-stage-complete' : ''));
      const head = el('span', 'lpath-stage-name', stage.name);
      li.appendChild(head);
      const stateText = stage.complete
        ? ' \u2014 complete'
        : (cur && cur.id === stage.id ? ' \u2014 your current stage' : '');
      li.appendChild(el('span', 'lpath-stage-state', stateText));
      li.appendChild(el('span', 'lpath-stage-rationale', stage.rationale));
      const scenUl = el('ul', 'lpath-scenarios');
      for (const s of stage.scenarios) {
        const sli = el('li', 'lpath-scenario');
        sli.appendChild(el('span', 'lpath-scenario-name', s.name));
        if (s.status === 'not-started') {
          sli.appendChild(el('span', 'lpath-scenario-status', 'Not started'));
        } else if (s.status === 'mastered') {
          sli.appendChild(el('span', 'lpath-scenario-status', `Mastered \u2014 best ${s.best} of ${TOTAL_QUESTIONS}`));
        } else {
          sli.appendChild(el('span', 'lpath-scenario-status', `Practised \u2014 best ${s.best} of ${TOTAL_QUESTIONS}`));
        }
        scenUl.appendChild(sli);
      }
      li.appendChild(scenUl);
      stageList.appendChild(li);
    }
    body.appendChild(stageList);

    // B. Guided next mission
    const missionH = el('h3', null, 'Guided next mission');
    missionH.id = 'lpathMission';
    body.appendChild(missionH);
    const mission = model.nextMission();
    if (mission) {
      const p = el('p', 'lpath-mission');
      p.appendChild(el('strong', null, `${mission.name}: `));
      p.appendChild(document.createTextNode(mission.reason));
      body.appendChild(p);
    }

    // C. Session-only milestone notices (earned milestones stay visible as
    // completed stages above; the notice itself appears once per session).
    const earned = model.milestones();
    for (const m of earned) {
      if (!announcedMilestones.has(m.id)) {
        announcedMilestones.add(m.id);
        const note = el('p', 'lpath-milestone');
        note.appendChild(el('strong', null, `Milestone reached \u2014 ${m.label}. `));
        note.appendChild(document.createTextNode(m.detail));
        body.appendChild(note);
      }
    }

    // D. Skill improvement trends (practice accuracy only)
    const trendH = el('h3', null, 'Skill improvement \u2014 practice accuracy over time');
    trendH.id = 'lpathTrends';
    body.appendChild(trendH);
    const trendList = el('ul', 'lpath-trends');
    for (const t of model.skillTrends()) {
      const li = el('li', 'lpath-trend');
      li.appendChild(el('span', 'lpath-trend-label', `${t.label}:`));
      if (t.trend === null) {
        li.appendChild(el('span', 'lpath-trend-value lpath-trend-na', t.note));
      } else {
        li.appendChild(el('span', 'lpath-trend-value', `${t.trend} \u2014 ${t.note}`));
      }
      trendList.appendChild(li);
    }
    body.appendChild(trendList);
  }

  if (typeof document !== 'undefined') {
    // The Learning Path depends only on P3.11's saved records. P3.11 re-renders
    // #invlogBody whenever it records a result, so observing that element is
    // the read-only wake-up: the path re-derives from storage after every
    // save. Nothing here writes to any P3.10/P3.11 surface.
    try {
      const invlogBody = document.getElementById('invlogBody');
      if (invlogBody) {
        new MutationObserver(() => {
          try { render(); } catch (_) { /* the path must never break the lab */ }
        }).observe(invlogBody, { childList: true, subtree: true });
      }
    } catch (_) { /* observer unavailable — initial render still runs */ }
    try {
      render();
    } catch (_) { /* failed initialization leaves an empty panel */ }
  }

  return {
    renderNow: render,
    milestoneState: () => ({ announced: Array.from(announcedMilestones) })
  };
})();

export { STAGES, MASTERY_THRESHOLD, TOTAL_QUESTIONS, createPathModel, loadRecordsReadOnly };
