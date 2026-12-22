/* Automation Discovery Studio.
   Written fresh from the behaviour of the published bundle (assets/automationLab-DNt6Af04.js); the original source was not available.
   The process wording below is that bundle's own. Answers live only in this file's memory: nothing is stored or sent. */
const PROCESSES = {
  "Customer enquiries": {
    "volume": "About how many enquiries arrive each week?",
    "trigger": "A new enquiry is received",
    "actions": [
      "Capture agreed fields in one lead register",
      "Check for missing details or possible duplicates",
      "Route the enquiry to the agreed owner",
      "Record status and follow-up outcome"
    ],
    "benefit": "May reduce repeated copying and make follow-up status easier to see; no time saving has been measured.",
    "risks": [
      "Customer-data access and consent",
      "Duplicate or incomplete enquiries",
      "Who owns follow-up and exceptions"
    ]
  },
  "Document handling": {
    "volume": "About how many documents are handled each week?",
    "trigger": "A document is received or uploaded",
    "actions": [
      "Register the document and its source",
      "Check required fields and expected document type",
      "Route it to the appropriate reviewer",
      "Record approval, correction, or exception"
    ],
    "benefit": "May make document status and handoffs easier to track; accuracy and savings remain untested.",
    "risks": [
      "Sensitive information and retention",
      "Incorrect classification or extraction",
      "Access permissions and human approval"
    ]
  },
  "Scheduling and reminders": {
    "volume": "About how many bookings or reminders occur each week?",
    "trigger": "A booking or due date is confirmed",
    "actions": [
      "Check date, time, and required details",
      "Create or update the agreed schedule entry",
      "Send a reminder through an approved channel",
      "Route changes or delivery failures to a person"
    ],
    "benefit": "May make upcoming work more visible and reduce manual reminder steps; impact is not measured.",
    "risks": [
      "Time-zone and date accuracy",
      "Consent and notification preferences",
      "Rescheduling and failed delivery handling"
    ]
  },
  "Reporting and data entry": {
    "volume": "About how many records or reports are processed each week?",
    "trigger": "A new record or reporting period is ready",
    "actions": [
      "Collect only agreed source fields",
      "Validate required values and flag anomalies",
      "Prepare the record or report in the chosen destination",
      "Request human review before consequential updates"
    ],
    "benefit": "May reduce repeat entry and make checks more consistent; no accuracy or time result is guaranteed.",
    "risks": [
      "Source data quality and reconciliation",
      "Access to business or financial records",
      "Destination limits and approval requirements"
    ]
  },
  "Other repetitive process": {
    "volume": "About how often does this process happen each week?",
    "trigger": "The process reaches its agreed starting point",
    "actions": [
      "Capture only the information needed for the next step",
      "Check required fields and obvious exceptions",
      "Prepare a handoff to the appropriate owner",
      "Record the status and route uncertain cases to a person"
    ],
    "benefit": "May make a repetitive handoff more visible; benefit depends on the actual workflow and is unmeasured.",
    "risks": [
      "Unclear process ownership or exception rules",
      "Tool permissions and compatibility",
      "Data quality and review responsibilities"
    ]
  }
};

const STAGES = ["Problem", "Current workflow", "Tools & constraints", "Outcomes & priorities", "Illustrative brief", "Review & inquiry"];
const FREQUENCY = ["Several times a day", "Daily", "A few times a week", "Weekly", "Less often"];
const REVIEW = ["Review each item", "Review exceptions", "Approve before final action"];
const PRIORITY = ["Reduce repeated manual work", "Improve visibility or tracking", "Reduce missed handoffs", "Improve consistency or checks", "Not sure yet"];
const EMAIL = "taiwophilip@consultant.com", SUBJECT = "Automation workflow enquiry";

/* One-tap starting points. Every value is an invented example the visitor can edit. */
const PRESETS = {
  "Invoice processing": { category: "Document handling", task: "Copying invoice totals into the payment tracker", pain: "Totals are typed by hand, and mistakes are found late.", frequency: "Daily", currentSteps: "Invoice arrives by email\nSave the PDF to a folder\nType the totals into a spreadsheet\nAsk a manager to approve\nMark it as paid", bottleneck: "Invoices wait in the inbox for approval", exception: "A manager checks unusual amounts", volume: "60", minutes: "8", systems: "Email, shared drive, spreadsheet", constraints: "Financial records stay in approved storage; a manager approves payments", humanReview: "Approve before final action", desired: "Every invoice has a clear status and owner", priority: "Improve visibility or tracking", successSignal: "Fewer invoices waiting more than two days" },
  "Lead intake": { category: "Customer enquiries", task: "Copying new enquiries into the lead list", pain: "Enquiries arrive in several places, and some get no reply.", frequency: "Several times a day", currentSteps: "Enquiry arrives\nCopy the details into a sheet\nCheck for duplicates\nAssign a person\nSend the first reply", bottleneck: "Assigning a person to each new enquiry", exception: "Someone decides which enquiries are urgent", volume: "80", minutes: "6", systems: "Web form, email, WhatsApp, spreadsheet", constraints: "Customer consent; replies are approved by the team", humanReview: "Review exceptions", desired: "Every enquiry has an owner and a next step", priority: "Reduce missed handoffs", successSignal: "Share of enquiries answered the same day" },
  "Support triage": { category: "Customer enquiries", task: "Sorting support messages and passing them on", pain: "Messages are read twice before the right person sees them.", frequency: "Several times a day", currentSteps: "Message arrives\nRead and label it\nLook up the customer\nForward it to the right person\nFollow up", bottleneck: "Finding who should handle each message", exception: "Complaints and refunds go to a person", volume: "120", minutes: "4", systems: "Shared inbox, chat, customer list", constraints: "Customer data stays private; refunds need approval", humanReview: "Review exceptions", desired: "Messages reach the right person the first time", priority: "Reduce missed handoffs", successSignal: "Fewer messages forwarded more than once" },
  "Report generation": { category: "Reporting and data entry", task: "Building the weekly report from several files", pain: "Numbers are copied between files, and totals have to be rechecked.", frequency: "Weekly", currentSteps: "Export the data\nClean the columns\nCopy into the template\nCheck the totals\nSend the report", bottleneck: "Checking totals that do not match", exception: "Someone approves the final figures", volume: "5", minutes: "45", systems: "Spreadsheets, point of sale export, email", constraints: "Only approved staff see the figures", humanReview: "Approve before final action", desired: "The same report, prepared the same way each week", priority: "Improve consistency or checks", successSignal: "Fewer corrections after the report is sent" },
  "Booking reminders": { category: "Scheduling and reminders", task: "Sending reminders before each appointment", pain: "Reminders depend on someone remembering to send them.", frequency: "Daily", currentSteps: "Check tomorrow's bookings\nWrite each reminder\nSend it\nUpdate changes in the calendar", bottleneck: "Late changes that never reach the calendar", exception: "A person handles rescheduling", volume: "40", minutes: "5", systems: "Calendar, WhatsApp, spreadsheet", constraints: "Only contact people who agreed to reminders", humanReview: "Review exceptions", desired: "Every booking gets a reminder on time", priority: "Reduce repeated manual work", successSignal: "Fewer missed appointments" },
};
const TASKS = {
  "Customer enquiries": ["Copying new enquiries into the lead list", "Sending the same first reply", "Passing messages to the right person"],
  "Document handling": ["Copying invoice totals into the payment tracker", "Renaming and filing documents", "Chasing approvals"],
  "Scheduling and reminders": ["Sending reminders before each appointment", "Updating the calendar after changes", "Confirming bookings one by one"],
  "Reporting and data entry": ["Building the weekly report from several files", "Typing form answers into a spreadsheet", "Checking totals between two files"],
  "Other repetitive process": ["Copying details between two tools", "Asking for the same status updates", "Checking a list for missing items"],
};
const REQUIRED = [
  { category: "Choose a process type.", task: "Describe the repeated task.", pain: "Describe where effort or time is lost.", frequency: "Choose how often it happens." },
  { currentSteps: "Describe the current workflow.", bottleneck: "Describe the main bottleneck.", exception: "Describe what needs human judgment, or enter “Not sure yet”." },
  { systems: "List the tools or enter “Not sure yet”.", constraints: "List constraints or enter “None known yet”.", humanReview: "Choose how much human review should remain." },
  { desired: "Describe the desired outcome.", priority: "Choose a first priority.", successSignal: "Describe a possible success signal or enter “To be agreed”." },
];
const FIELDS = [["category", "task", "pain", "frequency"], ["currentSteps", "bottleneck", "exception", "volume", "minutes"], ["systems", "constraints", "humanReview"], ["desired", "priority", "successSignal"]];
const NAMES = { category: "process", task: "repeating task", pain: "pain point", frequency: "frequency", currentSteps: "current workflow", bottleneck: "bottleneck", exception: "human decision", volume: "weekly volume", minutes: "minutes each", systems: "tools", constraints: "constraints", humanReview: "human review", desired: "desired outcome", priority: "first priority", successSignal: "success signal" };
const TOTAL = REQUIRED.reduce((n, r) => n + Object.keys(r).length, 0);

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const list = $("#stage-list"), form = $("#stage-content"), panel = $("#studio-live"), strip = $("#studio-strip"), feedback = $("#feedback"), session = $(".automation-session");
const back = $("#back"), next = $("#continue"), clearB = $("#clear"), restartB = $("#restart");
const still = matchMedia("(prefers-reduced-motion: reduce)");
let stage = 0, reached = 0, a = {}, example = new Set(); // example: fields still holding an unedited preset value

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const has = (k) => !!String(a[k] ?? "").trim();
const info = () => PROCESSES[a.category] || PROCESSES["Other repetitive process"];
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
const ARROW = '<i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></i>';

/* ----- what the answers add up to: plain sums, shown to the visitor ----- */
const pieces = (v, re) => String(v || "").split(re).map((s) => s.trim()).filter(Boolean);
const steps = () => pieces(a.currentSteps, /\n|→|->|;|\.\s|\bthen\b/i).map((s) => s.replace(/^(\d+[.)]|[-•*])\s*/, "").replace(/\.$/, "")).filter(Boolean);
const tools = () => (/^(not sure|none|unknown)/i.test(String(a.systems || "").trim()) ? [] : pieces(a.systems, /,|\n|;|\band\b/i));
const hours = () => { const v = +a.volume, m = +a.minutes; return has("volume") && has("minutes") && v > 0 && m > 0 ? v * m / 60 : null; };
const span = (h) => h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : `${h >= 10 ? Math.round(h).toLocaleString("en-GB") : Math.round(h * 10) / 10} h`;
const band = (n, table) => table.find(([min]) => n >= min)[1];
function friction() {
  const h = hours(), s = steps().length, t = tools().length;
  const parts = [
    ["How often it happens", 30, has("frequency") ? [30, 24, 16, 10, 4][FREQUENCY.indexOf(a.frequency)] : null],
    ["Time it takes each week", 25, h === null ? null : band(h, [[20, 25], [10, 20], [5, 14], [1, 8], [0, 3]])],
    ["Manual steps", 15, has("currentSteps") ? band(s, [[7, 15], [5, 11], [3, 7], [0, 3]]) : null],
    ["Tools involved", 15, has("systems") ? band(t, [[4, 15], [3, 11], [2, 7], [0, 3]]) : null],
    ["Checks by a person", 15, has("humanReview") ? [15, 5, 9][REVIEW.indexOf(a.humanReview)] : null],
  ];
  const known = parts.filter((p) => p[2] !== null);
  if (!known.length) return { score: null, parts, word: "Not scored yet", full: false };
  const score = known.reduce((n, p) => n + p[2], 0);
  return { score, parts, full: known.length === parts.length, word: score >= 65 ? "Heavy friction" : score >= 35 ? "Noticeable friction" : "Light friction" };
}
const answered = () => REQUIRED.reduce((n, r) => n + Object.keys(r).filter(has).length, 0);
const flow = () => [
  ["Trigger", info().trigger, has("category")],
  ["Capture", `Collect only the agreed details for: ${has("task") ? a.task.trim().replace(/\.$/, "") : "the described task"}.`, has("task")],
  ["Check", "Validate required information and identify exceptions before the next action.", has("exception")],
  ["Route", info().actions[2], has("systems")],
  ["Human review", has("humanReview") ? a.humanReview : "A person reviews uncertain or consequential cases.", has("humanReview")],
];

/* ----- side panel ----- */
let shown = 0, count = 0;
function live() {
  const f = friction(), h = hours(), n = answered(), sc = f.score ?? 0;
  if (!panel.firstChild) panel.innerHTML = `<h2>Your workflow, live</h2>
    <div class="st-meter"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50"/><circle class="st-arc" cx="60" cy="60" r="50" pathLength="100"/></svg><div><b data-score></b><span>of 100</span></div></div>
    <p class="st-word" data-word></p><p class="st-fine" data-scope></p>
    <dl class="st-facts"><div><dt>Time it takes now</dt><dd data-hours></dd></div><div><dt>Answers</dt><dd data-count></dd></div></dl>
    <h3>What drives the score</h3><ul class="st-bars">${f.parts.map(([t]) => `<li><span>${t}</span><em></em><i><u></u></i></li>`).join("")}</ul>
    <h3>Mapped workflow</h3><ol class="st-map">${flow().map(([t]) => `<li><b>${t}</b><span></span></li>`).join("")}</ol>
    <p class="st-fine">The score adds simple points from your answers. It is not a benchmark or a savings estimate.</p>`;
  const q = (s) => $(s, panel), arc = q(".st-arc"); arc.style.strokeDasharray = `${sc} 100`; arc.style.opacity = f.score === null ? 0 : 1;
  cancelAnimationFrame(count); const from = shown, t0 = performance.now(), dur = still.matches ? 0 : 450;
  const tickUp = (t) => { const p = dur ? Math.min(1, Math.max(0, (t - t0) / dur)) : 1; shown = Math.round(from + (sc - from) * (1 - (1 - p) ** 3)); q("[data-score]").textContent = f.score === null ? "–" : shown; if (p < 1) count = requestAnimationFrame(tickUp); }; tickUp(t0);
  q("[data-word]").textContent = f.word; q("[data-scope]").textContent = f.score === null ? "Choose how often the task happens to start the score." : f.full ? "Based on all five parts below." : "So far. It fills in as you answer.";
  q("[data-hours]").textContent = h === null ? "Add it in stage 2" : `${span(h)} a week`; q("[data-count]").textContent = `${n} of ${TOTAL}`;
  $$(".st-bars li", panel).forEach((li, i) => { const [, max, v] = f.parts[i]; $("em", li).textContent = v === null ? "–" : `${v} / ${max}`; $("u", li).style.transform = `scaleX(${v === null ? 0 : v / max})`; });
  $$(".st-map li", panel).forEach((li, i) => { const [, text, on] = flow()[i]; li.className = on ? "is-on" : ""; $("span", li).textContent = on ? text : "Waiting for your answer"; });
  strip.innerHTML = `<span><b>${f.score ?? "–"}</b> friction</span><span><b>${h === null ? "–" : span(h)}</b> a week</span><span><b>${n}/${TOTAL}</b> answers</span>`;
  clearB.disabled = stage > 3 || !FIELDS[stage].some(has);
}

/* ----- form pieces ----- */
const wrap = (k, label, control, { req = true, full = false, extra = "" } = {}) => `<div class="st-field${full ? " is-full" : ""}"><label for="f-${k}">${label}${req ? '<span aria-hidden="true"> *</span>' : " <small>Optional</small>"}</label>${control}${extra}<span class="st-error" id="e-${k}"></span></div>`;
const attrs = (k, req = true) => `id="f-${k}" name="${k}" aria-describedby="e-${k}"${req ? " required" : ""}`;
const text = (k, label, max, ph, o) => wrap(k, label, `<input type="text" autocomplete="off" maxlength="${max}" placeholder="${esc(ph)}" value="${esc(a[k])}" ${attrs(k)}>`, o);
const area = (k, label, max, ph, o) => wrap(k, label, `<textarea rows="${o?.rows || 3}" maxlength="${max}" placeholder="${esc(ph)}" ${attrs(k)}>${esc(a[k])}</textarea>`, o);
const number = (k, label, max, ph) => wrap(k, label, `<input type="number" inputmode="numeric" min="0" max="${max}" step="1" placeholder="${ph}" value="${esc(a[k])}" ${attrs(k, false)}>`, { req: false });
const select = (k, label, options, o) => wrap(k, label, `<select ${attrs(k)}><option value="">Choose one…</option>${options.map((v) => `<option${a[k] === v ? " selected" : ""}>${esc(v)}</option>`).join("")}</select>`, o);
const chips = (kind, label, values) => `<div class="st-chips" role="group" aria-label="${label}">${values.map((v) => `<button type="button" data-${kind}="${esc(v)}" aria-pressed="false">${esc(v)}</button>`).join("")}</div>`;
const taskChips = () => chips("task", "Example tasks", TASKS[a.category] || ["Copying invoice totals into the payment tracker", "Copying new enquiries into the lead list", "Building the weekly report from several files"]);

const quote = () => `<a class="cta" data-mail href="#"><span>Request a quote</span>${ARROW}</a>`;
const VIEWS = [
  ["Start with the friction.", "Choose one process. Describe the repeated task and the point where effort, time, or accuracy is lost.", () => `<div class="st-grid">
    ${select("category", "Which process is closest?", Object.keys(PROCESSES), { full: true, extra: `<p class="st-tip">Or start from an example. It fills every stage, and you can change anything.</p>${chips("preset", "Quick-start examples", Object.keys(PRESETS))}` })}
    ${text("task", "What task repeats?", 180, "For example, copying order details into a tracker", { full: true, extra: `<div data-tasks>${taskChips()}</div>` })}
    ${area("pain", "Where does time, effort, or accuracy get lost?", 280, "Describe what is frustrating or costly; avoid confidential details.")}
    ${select("frequency", "How often does it happen?", FREQUENCY)}</div>`],
  ["Map the current workflow.", "Describe how the work moves today, where it gets stuck, and what still needs human judgment.", () => `<div class="st-grid">
    ${area("currentSteps", "What usually happens, from start to finish?", 500, "One short step per line is enough.", { full: true, rows: 5 })}
    ${text("bottleneck", "Where does work wait, repeat, or get missed?", 220, "Name the handoff or step, if known")}
    ${text("exception", "What needs a person to decide or check?", 220, "Unknown is a valid answer")}
    ${number("volume", info().volume, 100000, "For example, 40")}
    ${number("minutes", "About how many minutes does each one take?", 1440, "For example, 6")}
    <p class="st-tip is-full">Typical trigger to investigate: ${esc(info().trigger)}. This is a prompt, not an assumption about your process.</p></div>`],
  ["Name the tools and boundaries.", "List systems and practical constraints. Do not enter credentials, customer records, or sensitive details.", () => `<div class="st-grid">
    ${area("systems", "Which tools, channels, or files are involved?", 300, "List known systems, separated by commas. Do not include passwords or access tokens.")}
    ${area("constraints", "What constraints must the design respect?", 300, "Privacy, approvals, budget, internet access, existing contracts…")}
    <fieldset class="st-field is-full" aria-describedby="e-humanReview"><legend>How much human review should remain?<span aria-hidden="true"> *</span></legend><div class="st-choices">${REVIEW.map((v) => `<label><input type="radio" name="humanReview" value="${v}"${a.humanReview === v ? " checked" : ""}><span>${v}</span></label>`).join("")}</div><span class="st-error" id="e-humanReview"></span></fieldset>
    <p class="st-tip is-full">Common questions to examine: ${esc(info().risks.join("; "))}.</p></div>`],
  ["Define a useful first outcome.", "Choose what matters most. Treat the success signal as something to measure later—not a promise.", () => `<div class="st-grid">
    ${area("desired", "What should be easier or better?", 260, "Describe the desired change, not a guaranteed result.", { full: true })}
    ${select("priority", "What matters most for a first step?", PRIORITY)}
    ${text("successSignal", "How could you tell a small pilot is useful?", 220, "A measurable signal can be agreed later")}</div>`],
  ["Review the illustrative brief.", "Check what came from you, what remains an assumption, and what still needs confirmation.", () => `${sheet()}<div class="st-handoff"><button type="button" class="st-ghost" data-copy>Copy brief</button><a class="st-ghost" data-mail href="#">Request a quote</a></div><p class="st-copied" data-copied role="status"></p>${manual()}<p class="st-tip">Request a quote opens a draft in your own email app. Nothing is sent by this page.</p>`],
  ["Prepare an inquiry you control.", "Review the draft and remove anything you do not want to share. This page will not send or submit your answers.", () => `<div class="st-mail"><p><span>To</span> ${EMAIL}</p><p><span>Subject</span> ${SUBJECT}</p><label class="st-hide" for="draft">Email draft</label><textarea id="draft" rows="18" spellcheck="true">${esc(letter())}</textarea></div>
    <div class="st-handoff"><button type="button" class="st-ghost" data-copy>Copy brief</button><a class="st-ghost" href="contact.html">Go to Contact</a>${quote()}</div><p class="st-copied" data-copied role="status"></p>
    <p class="st-tip">Request a quote opens this draft in your own email app, and you send it yourself. If the email opens without the text, use Copy brief and paste it in. This brief is deterministic browser output, not a live AI response. Do not include passwords, payment details, or information you are not comfortable sharing.</p>`],
];

/* ----- the brief ----- */
const ASSUMPTIONS = ["The described process and examples are accurate and representative.", "The named tools can support an approved, secure integration; this has not been checked.", "A process owner can confirm permissions, data handling, exception rules, and support responsibilities.", "No time, cost, accuracy, or revenue benefit has been measured or guaranteed."];
const questions = () => [...info().risks, "Which system is the authoritative source, and who may access it?", "What should happen when data is missing, duplicated, or a connected service is unavailable?", "What baseline and pilot measurement would confirm whether the change is worthwhile?", "Who approves, supports, and can pause the workflow?"];
const examples = () => (example.size === Object.keys(NAMES).length ? "This is an unchanged example, not a real process." : example.size ? `Example answers not yet changed: ${[...example].map((k) => NAMES[k]).join(", ")}.` : "");
const ul = (items) => `<ul>${items.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`;
function sheet() {
  const f = friction(), h = hours(), s = steps();
  return `<article class="st-sheet" aria-label="Illustrative brief"><header><p><b>HARTPLUG</b> Automation brief</p><p>${new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(new Date())}</p></header>
    <h3>${esc(a.task)}</h3><p class="st-sub">${esc(a.category)}. Illustrative first draft, not a live integration or a guaranteed outcome.</p>${example.size ? `<p class="st-sample">${esc(examples())}</p>` : ""}
    <dl class="st-figures"><div><dt>Friction score</dt><dd>${f.score}<small> / 100</small></dd><dd>${f.word}</dd></div><div><dt>Time it takes now</dt><dd>${h === null ? "–" : span(h)}</dd><dd>${h === null ? "Volume or minutes not given" : `a week: ${(+a.volume).toLocaleString("en-GB")} × ${+a.minutes} min`}</dd></div><div><dt>How often</dt><dd class="is-words">${esc(a.frequency)}</dd></div></dl>
    <div class="st-cols"><section><h4>The problem</h4><p>${esc(a.pain)}</p><h4>Where it gets stuck</h4><p>${esc(a.bottleneck)}</p><h4>Needs a person</h4><p>${esc(a.exception)}</p></section><section><h4>How it works today</h4><ol>${s.map((t) => `<li>${esc(t)}</li>`).join("")}</ol></section></div>
    <section class="st-route"><h4>Suggested workflow, not executed</h4><ol>${flow().map(([t, d]) => `<li><b>${t}</b><span>${esc(d)}</span></li>`).join("")}</ol><p>Actions to consider: ${esc(info().actions.join("; "))}.</p></section>
    <div class="st-cols"><section><h4>First outcome</h4><p>${esc(a.desired)}</p><h4>First priority</h4><p>${esc(a.priority)}</p><h4>Pilot signal</h4><p>${esc(a.successSignal)}</p></section><section><h4>Tools and channels</h4><p>${esc(a.systems)}</p><h4>Constraints</h4><p>${esc(a.constraints)}</p><h4>Potential benefit, unmeasured</h4><p>${esc(info().benefit)}</p></section></div>
    <div class="st-cols is-small"><section><h4>Assumptions to confirm</h4>${ul(ASSUMPTIONS)}</section><section><h4>Questions before implementation</h4>${ul(questions())}</section></div></article>`;
}
function brief() {
  const f = friction(), h = hours(), dash = (v) => v.map((s) => `- ${s}`), one = (k) => String(a[k]).trim();
  return ["INFORMATION I PROVIDED", ...dash([`Process: ${a.category}`, `Repeating task: ${one("task")}`, `Pain point: ${one("pain")}`, `Frequency: ${a.frequency}`, `Current workflow: ${steps().join(" > ")}`, `Bottleneck: ${one("bottleneck")}`, `Human decision / exception: ${one("exception")}`, ...(h === null ? [] : [`Time it takes now: about ${span(h)} a week (${+a.volume} x ${+a.minutes} min)`]), `Tools and channels: ${one("systems")}`, `Constraints: ${one("constraints")}`, `Human review preference: ${a.humanReview}`, `Desired outcome: ${one("desired")}`, `First priority: ${a.priority}`, `Possible success signal: ${one("successSignal")}`]), ...(example.size ? [`(${examples()})`] : []), "",
    "ILLUSTRATIVE DIRECTION", ...dash([`Friction score: ${f.score} of 100 (${f.word.toLowerCase()}; simple points, not a benchmark)`, ...flow().map(([t, d]) => `${t}: ${d}`), `Actions to consider: ${info().actions.join("; ")}.`, "Record status in an already approved system, after access, retention, and ownership are confirmed."]), "",
    "ASSUMPTIONS AND QUESTIONS TO CONFIRM", ...dash([...ASSUMPTIONS, ...questions()])].join("\n");
}
const letter = () => `Hello Philip,\n\nI used the Automation Discovery Studio to prepare this first-pass brief. I would like to discuss whether this workflow is suitable for further discovery, and a quote.\n\n${brief()}\n\nThis is an illustrative planning brief, not a live integration or a guaranteed outcome. I reviewed this email and will send it myself if I choose.\n\nRegards,`;
const draft = () => $("#draft")?.value ?? letter();
const manual = () => `<div class="st-manual" hidden><label for="manual">Copying is blocked here. Select this text and copy it yourself.</label><textarea id="manual" rows="8" readonly></textarea></div>`;
const mail = () => $$("[data-mail]", form).forEach((l) => { l.href = `mailto:${EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(draft())}`; });
async function copy() {
  const value = stage === 5 ? draft() : `Automation brief: ${a.task}\n\n${brief()}`, out = $("[data-copied]", form);
  try { await navigator.clipboard.writeText(value); out.textContent = "Copied to your clipboard. Nothing was sent."; const b = $("[data-copy]", form); b.classList.add("is-done"); setTimeout(() => b.classList.remove("is-done"), 1600); }
  catch { const box = $(".st-manual", form), t = box ? $("textarea", box) : $("#draft"); if (box) { box.hidden = false; t.value = value; } t.focus(); t.select(); out.textContent = "Copying is blocked here. The text is selected, so you can copy it yourself."; }
}

/* ----- moving through the stages ----- */
const say = (t = "", tone = "") => { feedback.textContent = t; feedback.className = `st-feedback ${tone}`; };
function progress() {
  list.innerHTML = STAGES.map((t, i) => { const done = i !== stage && i < reached && (i > 3 || Object.keys(REQUIRED[i]).every(has)); return `<li class="${i === stage ? "is-active" : done ? "is-done" : ""}"><button type="button" data-goto="${i}"${i === stage ? ' aria-current="step"' : ""}${i > reached ? " disabled" : ""}><span class="st-node">${done ? CHECK : i + 1}</span><span class="st-name">${esc(t)}${done ? '<span class="st-hide">, completed</span>' : ""}</span></button></li>`; }).join("");
  list.style.setProperty("--done", stage / 5);
}
function mark() { $$("[data-task]", form).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.task === a.task))); $$("[data-preset]", form).forEach((b) => { const p = PRESETS[b.dataset.preset]; b.setAttribute("aria-pressed", String(p.category === a.category && p.task === a.task)); }); }
function render(focus = true) {
  reached = Math.max(reached, stage); progress(); say(); const [title, lead, body] = VIEWS[stage];
  session.classList.toggle("is-wide", stage > 3);
  form.innerHTML = `<div class="st-stage"><p class="st-kicker">Stage ${stage + 1} of 6</p><h2 class="st-title" tabindex="-1">${title}</h2><p class="st-lead">${lead}</p>${body()}</div>`;
  back.disabled = stage === 0; next.hidden = stage === 5; $("span", next).textContent = stage === 4 ? "Review inquiry" : "Continue";
  mark(); live(); mail(); if (focus) $(".st-title", form).focus({ preventScroll: true });
}
const top = () => session.scrollIntoView({ behavior: still.matches ? "instant" : "smooth", block: "start" });
function valid() {
  if (stage > 3) return true; let first = null;
  for (const [k, msg] of Object.entries(REQUIRED[stage])) { const bad = !has(k), e = $(`#e-${k}`), f = $(`[name="${k}"]`, form); e.textContent = bad ? msg : ""; if (bad) { f.setAttribute("aria-invalid", "true"); first ||= [f, msg]; } }
  for (const k of ["volume", "minutes"]) { const f = $(`[name="${k}"]`, form); if (f && !f.validity.valid) { const m = `Enter a whole number from 0 to ${(+f.max).toLocaleString("en-GB")}, or leave it empty.`; $(`#e-${k}`).textContent = m; f.setAttribute("aria-invalid", "true"); first ||= [f, m]; } }
  if (!first) return true; first[0].focus(); say(first[1], "is-error"); return false;
}
function go(i) { if (i > stage && !valid()) return; if (i > 3) { const gap = REQUIRED.findIndex((r) => !Object.keys(r).every(has)); if (gap >= 0) { stage = gap; render(); valid(); top(); return; } } stage = i; render(); top(); }

list.addEventListener("click", (e) => { const b = e.target.closest("[data-goto]"); if (b && +b.dataset.goto !== stage) go(+b.dataset.goto); });
back.addEventListener("click", () => stage && go(stage - 1));
next.addEventListener("click", () => go(stage + 1));
form.addEventListener("submit", (e) => { e.preventDefault(); if (stage < 4) go(stage + 1); });
clearB.addEventListener("click", () => { FIELDS[stage].forEach((k) => { delete a[k]; example.delete(k); }); render(false); say("This stage’s answers are cleared. Restart clears every stage.", "is-ok"); });
restartB.addEventListener("click", () => { a = {}; example.clear(); stage = reached = 0; render(); top(); say("Answers cleared from this page’s memory.", "is-ok"); });
strip.addEventListener("click", () => panel.scrollIntoView({ behavior: still.matches ? "instant" : "smooth", block: "start" }));
form.addEventListener("input", (e) => {
  const f = e.target, k = f.name; if (f.id === "draft") { mail(); return; } if (!k || (f.type === "radio" && !f.checked)) return;
  a[k] = f.value; example.delete(k); $$(`[name="${k}"]`, form).forEach((x) => x.removeAttribute("aria-invalid")); const er = $(`#e-${k}`); if (er) er.textContent = ""; say();
  if (k === "category") $("[data-tasks]", form).innerHTML = taskChips(); mark(); live();
});
form.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return; if ("copy" in b.dataset) return void copy();
  if (b.dataset.task) { a.task = b.dataset.task; example.delete("task"); $("#f-task").value = a.task; $("#f-task").removeAttribute("aria-invalid"); $("#e-task").textContent = ""; mark(); live(); return; }
  if (b.dataset.preset) { // fills empty fields and earlier example values; anything the visitor typed stays, apart from the process and task they just chose
    for (const [k, v] of Object.entries(PRESETS[b.dataset.preset])) if (k === "category" || k === "task" || !has(k) || example.has(k)) { a[k] = v; example.add(k); }
    const name = b.dataset.preset; render(false); $(`[data-preset="${name}"]`, form).focus({ preventScroll: true }); say(`${name} example added to every stage. Change anything that does not match your work.`, "is-ok");
  }
});
render(false);
