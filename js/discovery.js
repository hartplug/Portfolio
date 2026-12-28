/* Automation Discovery Studio, second version: pick a task, answer three questions, watch the same week of work by hand and with some steps automatic.
   Written new. The five process types and their risk questions come from js/automation-studio.js (the first version, kept unchanged).
   Everything stays in this file's memory: nothing is stored or sent. The visitor sends the brief from their own email app. */
import { createGuide } from "./robot-guide.js?v=147";
import { roll } from "./roll.js?v=162";
const EMAIL = "taiwophilip44@gmail.com", SUBJECT = "Automation workflow enquiry", MAX = 18, HAND = 26; // HAND: seconds the by-hand side takes to play
/* step: [name, machine, how a machine would do it, how a person does it, automatic at first] */
const TASKS = {
  invoices: { title: "Invoices", say: "Typing totals and chasing approval", task: "Processing invoices", unit: "invoices", volume: 60, minutes: 8, stuck: 2, icon: '<path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 15.5h5"/>', steps: [["Save the file", "scan", "Each invoice is filed the moment it arrives.", "Someone downloads and files each one.", 1], ["Type in the totals", "arm", "The amounts are read and filled in for you.", "Someone types every amount.", 1], ["Approve it", "check", "Small, expected amounts could pass by a rule.", "A manager looks and says yes or no.", 0], ["Mark it as paid", "press", "The tracker updates itself after approval.", "Someone updates the tracker.", 1]], risks: ["Who may see the invoices, and how long are they kept?", "What should happen when an amount is read wrongly?", "Who approves payments, and up to what amount?"] },
  messages: { title: "Customer messages", say: "Copying details and finding who replies", task: "Handling customer messages", unit: "messages", volume: 80, minutes: 6, stuck: 2, icon: '<path d="M4 5h16v11H10l-4 4v-4H4zM8 9h8M8 12h5"/>', steps: [["Copy the details", "arm", "Names and requests go straight into one list.", "Someone copies each message into a list.", 1], ["Check for repeats", "check", "Repeat messages are spotted and joined.", "Someone searches the list first.", 1], ["Choose who replies", "route", "Simple rules pass it to the right person.", "Someone reads it and decides.", 1], ["Write the reply", "press", "A ready first reply goes out straight away.", "A person answers in their own words.", 0]], risks: ["Have customers agreed to how their details are used?", "Which messages must always go to a person?", "Who owns the follow-up?"] },
  reports: { title: "Reports", say: "Copying numbers between files", task: "Building a regular report", unit: "reports", volume: 5, minutes: 90, stuck: 2, icon: '<path d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>', steps: [["Collect the numbers", "scan", "The numbers are pulled from each file on time.", "Someone opens and exports each file.", 1], ["Tidy the columns", "route", "The same clean-up runs every time.", "Someone fixes rows and dates.", 1], ["Check the totals", "check", "Totals that do not match are flagged.", "A person confirms the final figures.", 0], ["Send the report", "press", "It goes to the right people on schedule.", "Someone attaches it and sends it.", 1]], risks: ["Which file is the correct source?", "Who may see the figures?", "What happens when the totals do not match?"] },
  bookings: { title: "Bookings", say: "Reminders that depend on memory", task: "Sending booking reminders", unit: "bookings", volume: 40, minutes: 5, stuck: 3, icon: '<path d="M5 6h14v14H5zM5 10h14M9 3.5V7M15 3.5V7M9 14.5l2 2 4-4"/>', steps: [["Check the calendar", "scan", "Tomorrow's bookings are found each morning.", "Someone looks through the calendar.", 1], ["Write the reminder", "arm", "Name, date and time are filled in.", "Someone writes each message.", 1], ["Send it", "press", "It goes out at the time you choose.", "Someone sends them one by one.", 1], ["Handle changes", "route", "Simple changes update the calendar.", "A person speaks to the customer.", 0]], risks: ["Have customers agreed to get reminders?", "Which channel is approved for sending?", "What happens when a reminder is not delivered?"] },
  other: { title: "Something else", say: "Name your own task and steps", task: "", unit: "times", volume: 30, minutes: 10, stuck: 1, own: true, icon: '<path d="M12 5v14M5 12h14"/>', steps: [["Collect the details", "scan", "The details arrive in one place.", "Someone gathers them.", 1], ["Check them", "check", "Missing details are flagged.", "A person looks them over.", 0], ["Pass them on", "route", "Rules send them to the right place.", "Someone forwards them.", 1], ["Record the result", "press", "The record updates itself.", "Someone writes it down.", 1]], risks: ["Who owns this process?", "Which tools are used, and who may connect them?", "Which cases must always go to a person?"] },
};
const ALWAYS = ["What should happen if a connected tool stops working?", "How will we measure whether a small trial is worth it?"];
const MORE = [["tools", "Which tools do you use for it?", "For example: email, WhatsApp, a spreadsheet"], ["rules", "What must never go wrong?", "For example: payments need a manager's approval"], ["better", "What would you like to be easier?", "For example: every customer gets a reply the same day"]];

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], root = $("#discovery"), calm = matchMedia("(prefers-reduced-motion: reduce)"), small = matchMedia("(max-width: 700px)");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), num = (n) => n.toLocaleString("en-GB");
const span = (h) => { if (h <= 0) return "0 h"; if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`; return `${h >= 20 ? num(Math.round(h)) : Math.round(h * 10) / 10} h`; };
let key = "invoices", a = {}, scene = null, clock = 0, state = "ready", inView = false, raf = 0, last = 0;

function load(k) { const T = TASKS[k]; key = k; delete $("#ds-draft").dataset.edited; a = { ...a, volume: T.volume, minutes: T.minutes, stuck: T.stuck, auto: T.steps.map((s) => !!s[4]), names: T.steps.map((s) => s[0]), task: T.task, touched: new Set() }; }
const T = () => TASKS[key], name = (i) => a.names[i].trim() || `Step ${i + 1}`, task = () => a.task.trim() || "My repeated task";
/* the sums, in one place: hours now, and the share of steps still done by hand (the sticking point counts double) */
const now = () => a.volume * a.minutes / 60, weight = (i) => (i === a.stuck ? 2 : 1), share = () => a.auto.reduce((n, on, i) => n + (on ? 0 : weight(i)), 0) / 5;
const count = () => Math.min(MAX, Math.max(3, Math.round(a.volume))), length = () => Math.max(6.5, HAND * share());
const plan = () => { const N = count(), all = length(), travel = Math.min(3.4, all * .5); return { N, all, travel, gap: (all - travel) / Math.max(1, N - 1) }; };

/* ---------- the robot: his notes, and what he says ---------- */
const guide = createGuide({ hosts: [$("[data-bot-notes]"), $("[data-bot-check]")], hello: "Hello! Pick a task and I’ll take notes." });
const GOT = { invoices: "Invoices. I know that pile. Writing it down!", messages: "Customer messages. Nobody likes to wait. Noted!", reports: "Reports. So much copying! Noted.", bookings: "Bookings. No more forgotten reminders. Noted!", other: "Something new? I love it. What is it called?" };
const jot = () => guide.note([T().own ? (a.task.trim() || "My own task") : T().title, `${num(a.volume)} a week`, `${num(a.minutes)} min each`, { text: `Fix: ${name(a.stuck)}`, sore: true }, `= ${span(now())} a week`]);
const size = () => { const h = now(); return h >= 40 ? `${span(h)} a week? That is a full-time job!` : h >= 16 ? `${span(h)} a week. That is days of work, every week.` : h >= 7 ? `${span(h)}. That is a whole working day, every week.` : h >= 1 ? `Noted. About ${span(h)} a week.` : `Only ${span(h)} a week. This one may not be worth automating.`; };
let later = 0; const soon = (f, ms = 550) => { clearTimeout(later); later = setTimeout(() => { if (!checking) guide.say(f()); }, ms); };
const chat = (l, r) => { const h = now(); if (!clock) return ""; if (l >= 1) return `Finally! That took ${span(h)}.`; const w = clock - length(); if (share() < .95 && w > 0 && w < 3) return "Wait… they are finished already?"; if (l < .13) return `${num(a.volume)} ${T().unit}, all by hand. Here we go!`; if (l > .36 && l < .47) return "My arms are getting tired…"; if (l > .74 && l < .85) return "Still going…"; return ""; };

/* he checks the request before the visitor sends it from their own email app. Every line is about what they really chose */
let checking = 0, checked = false; const wait = (ms) => new Promise((f) => setTimeout(f, calm.matches ? 60 : ms));
const findings = () => { const h = now(), keep = h * share(), ex = example(), on = a.auto.filter(Boolean).length, s = name(a.stuck); return [
  T().own && !a.task.trim() ? "The task has no name yet. You can add one at the top." : `The task is clear: ${task().charAt(0).toLowerCase() + task().slice(1)}.`,
  ex.includes("volume") ? `${num(a.volume)} a week is still my example number. Change it if yours is different.` : `${num(a.volume)} a week. That is your own number.`,
  ex.includes("minutes") ? `${num(a.minutes)} minutes each is still my example number too.`.replace(ex.includes("volume") ? "" : " too", "") : `${num(a.minutes)} minutes each. That is your own number.`,
  a.auto[a.stuck] ? `“${s}” gets stuck, and you made it automatic.` : `“${s}” gets stuck, and a person keeps it for now.`,
  on === 4 ? `All of it is automatic. Someone should still check the results.` : on ? `About ${span(h - keep)} of ${span(h)} a week could run by itself.` : `Every step is by hand for now. That is fine to talk about too.`]; };
const heed = (i) => [T().own && !a.task.trim(), example().includes("volume"), example().includes("minutes"), false, a.auto.every(Boolean)][i];
const uncheck = () => { if (!checked && !checking) return; checking = 0; checked = false; guide.clear(); $("[data-checks]").innerHTML = ""; $("[data-hand]").hidden = false; $("[data-hand]").disabled = false; $("[data-hand] span").textContent = "Give it to the robot"; $("[data-mail]").hidden = true; $("[data-after]").textContent = AFTER[0]; };
const AFTER = ["He checks your request first. Nothing is sent yet.", "This opens your own email app with everything written. Taiwo gets it when you press send there.", "Your email app should be open now. Press send there to finish. Nothing opened? Copy the text below instead."];
async function handOver() {
  if (checking || checked) return; const id = checking = Date.now(), list = findings(), out = $("[data-checks]"), b = $("[data-hand]"); out.innerHTML = ""; b.disabled = true; b.querySelector("span").textContent = "He is checking…"; clearTimeout(later); guide.clear(); guide.say("Thank you! Let me check it.", { quiet: true }); await wait(1300);
  for (let i = 0; i < list.length; i++) { if (checking !== id) return; guide.tick(i); guide.say(["Hmm, let me see…", "Counting…", "Minutes…", "Here is the sore spot.", "Adding it up…"][i], { quiet: true }); const li = document.createElement("li"); li.textContent = list[i]; li.classList.toggle("is-note", !!heed(i)); out.append(li); await wait(1150); }
  if (checking !== id) return; guide.stamp(); await wait(750); if (checking !== id) return; const had = document.activeElement === b || document.activeElement === document.body; checking = 0; checked = true; b.hidden = true; $("[data-mail]").hidden = false; $("[data-after]").textContent = AFTER[1]; guide.say("All checked! Now send it, and Taiwo will get back to you.", { glad: 2.2 }); if (had) $("[data-mail]").focus({ preventScroll: true });
}

/* ---------- the clock: both sides share it ---------- */
const progress = () => ({ left: Math.min(1, clock / HAND), right: Math.min(1, clock / length()) });
function draw() {
  const p = plan(), q = progress(), h = now(), left = h * q.left, right = h * share() * q.right;
  scene?.sync({ N: p.N, left: q.left, t: clock, gap: p.gap, travel: p.travel, auto: a.auto, kinds: T().steps.map((s) => s[1]), moving: state === "running" && !calm.matches, live: clock > 0 && q.right < 1, hours: left, end: length() });
  scene?.talk(chat(q.left, q.right)); roll($("[data-left]"), span(left)); roll($("[data-right]"), span(right));
  $("[data-left-note]").textContent = q.left >= 1 ? "Finished" : clock ? "Still working" : "Ready"; $("[data-right-note]").textContent = q.right >= 1 ? "Finished" : clock ? "Working" : "Ready";
  $("[data-run] span").textContent = { ready: "Start the week", running: "Pause", paused: "Carry on", done: "Watch it again" }[state]; root.dataset.state = state;
}
function tick(t) { raf = 0; if (state !== "running") return; const dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t; if (inView && !document.hidden) { clock += dt; if (clock >= HAND) { clock = HAND; state = "done"; tell(); } draw(); } if (state === "running") raf = requestAnimationFrame(tick); }
function play() { if (state === "done" || state === "ready") clock = 0; if (calm.matches) { clock = HAND; state = "done"; tell(); return draw(); } state = "running"; last = 0; if (!raf) raf = requestAnimationFrame(tick); draw(); }
const again = () => { clock = 0; if (state === "ready" || calm.matches) return draw(); state = "running"; last = 0; if (!raf) raf = requestAnimationFrame(tick); draw(); };
const tell = () => { $("[data-live]").textContent = `The week is finished. By hand it takes ${span(now())}. ${share() ? `With your choices, a person still does about ${span(now() * share())}.` : "With every step automatic, someone still checks the results."}`; };

/* ---------- the page ---------- */

function result() {
  const h = now(), keep = h * share(), cover = h - keep, on = a.auto.filter(Boolean).length;
  roll($("[data-now]"), span(h)); roll($("[data-keep]"), span(keep)); $("[data-bar]").style.transform = `scaleX(${share()})`;
  const big = $("[data-big]"), about = esc(cap(T().own && !a.task.trim() ? "this task" : task())), line = on ? `${about} takes about <b></b> a week. The steps you made automatic cover about <b></b> of that.` : `${about} takes about <b></b> a week, all by hand. Make a step automatic to see what changes.`;
  if (big.line !== line) { const old = [...big.querySelectorAll("b")]; big.line = line; big.innerHTML = line; big.querySelectorAll("b").forEach((b, i) => { if (old[i]) b.replaceWith(old[i]); }); } // the numbers stay, so they can roll while the words change
  big.querySelectorAll("b").forEach((b, i) => roll(b, span(i ? cover : h)));
  $("[data-care]").textContent = on === 4 ? "With every step automatic, someone should still check the results now and then." : a.auto[a.stuck] ? "" : on ? `The place it gets stuck, “${name(a.stuck)}”, is still done by a person.` : "";
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const example = () => ["volume", "minutes"].filter((k) => !a.touched.has(k));
function brief() { // one set of facts for the paper and for the email
  const h = now(), keep = h * share(), ex = example();
  return { h, keep, cover: h - keep, sum: `${num(a.volume)} × ${num(a.minutes)} min`, note: ex.length === 2 ? "The numbers here are still the example ones." : ex.length ? `The ${ex[0] === "volume" ? "weekly amount" : "minutes"} here is still an example.` : "", more: MORE.filter(([k]) => (a[k] || "").trim()).map(([k, q]) => [q, a[k].trim()]), ask: [...T().risks, ...ALWAYS] };
}
function paper() {
  const b = brief(), li = (s) => `<li>${s}</li>`;
  $("[data-paper]").innerHTML = `<header><p><b>HARTPLUG</b> Automation brief</p><p>${new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(new Date())}</p></header>
    <h3>${esc(task())}</h3><p class="st-sub">A first idea to talk about. Not a finished plan, and not a promise.</p>${b.note ? `<p class="st-sample">${b.note}</p>` : ""}
    <dl class="st-figures"><div><dt>Time it takes now</dt><dd>${span(b.h)}</dd><dd>a week: ${b.sum}</dd></div><div><dt>Automatic steps cover about</dt><dd>${span(b.cover)}</dd><dd>an estimate, not measured</dd></div><div><dt>Still done by a person</dt><dd>${span(b.keep)}</dd><dd>a week</dd></div></dl>
    <div class="st-cols"><section><h4>How it could work</h4><ol class="ds-plan">${a.names.map((_, i) => li(`<b>${esc(name(i))}</b> <em>${a.auto[i] ? "Automatic" : "By a person"}</em>${i === a.stuck ? "<span>This is where it gets stuck today.</span>" : ""}`)).join("")}</ol></section>
    <section><h4>To settle before building</h4><ul>${b.ask.map((s) => li(esc(s))).join("")}</ul></section></div>${b.more.length ? `<div class="st-cols is-small ds-more">${b.more.map(([q, v]) => `<section><h4>${esc(q)}</h4><p>${esc(v)}</p></section>`).join("")}</div>` : ""}`;
  if (!$("#ds-draft").dataset.edited) $("#ds-draft").value = letter(); mail();
}
function letter() {
  const b = brief(); return ["Hello Philip,", "", "I used the Automation Discovery Studio on your website. I would like to talk about this task and get a quote.", "", `TASK: ${task()}`, `Time it takes now: about ${span(b.h)} a week (${num(a.volume)} x ${num(a.minutes)} min)`, `Automatic steps would cover about: ${span(b.cover)} (estimate)`, ...(b.note ? [`(${b.note})`] : []), "", "STEPS", ...a.names.map((_, i) => `${i + 1}. ${name(i)}: ${a.auto[i] ? "automatic" : "by a person"}${i === a.stuck ? " (gets stuck here today)" : ""}`), ...(b.more.length ? ["", "MORE DETAIL", ...b.more.map(([q, v]) => `- ${q} ${v}`)] : []), "", "TO SETTLE FIRST", ...b.ask.map((s) => `- ${s}`), "", "Regards,"].join("\n");
}
const mail = () => { $("[data-mail]").href = `mailto:${EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent($("#ds-draft").value)}`; };
function refresh() { uncheck(); jot(); result(); paper(); scene?.names(a.names.map((_, i) => name(i)), a.auto, a.stuck); $$("[data-stuck]").forEach((b, i) => { b.textContent = name(i); b.setAttribute("aria-pressed", String(i === a.stuck)); }); $$("[data-step]").forEach((el, i) => { el.classList.toggle("is-auto", a.auto[i]); el.classList.toggle("is-stuck", i === a.stuck); el.querySelector("[data-how]").textContent = T().steps[i][a.auto[i] ? 2 : 3]; el.querySelectorAll("input[type=radio]").forEach((r) => { r.checked = (r.value === "auto") === a.auto[i]; }); }); }
function build() {
  $$("[data-pick]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pick === key)));
  $("[data-own]").hidden = !T().own; $("#ds-task").value = T().own ? a.task : ""; $("[data-unit]").textContent = T().own ? "How many times a week?" : `How many ${T().unit} a week?`;
  for (const k of ["volume", "minutes"]) { $(`#ds-${k}`).value = a[k]; $(`#ds-${k}-r`).value = a[k]; slide(k); }
  $("[data-steps]").innerHTML = a.names.map((n, i) => `<li data-step><fieldset><legend><span class="ds-n">${i + 1}</span>${T().own ? `<label class="st-hide" for="ds-name-${i}">Name of step ${i + 1}</label><input id="ds-name-${i}" data-name="${i}" maxlength="28" autocomplete="off" value="${esc(n)}">` : esc(n)}</legend><div class="ds-switch"><label><input type="radio" name="ds-s${i}" value="hand"><span>By hand</span></label><label><input type="radio" name="ds-s${i}" value="auto"><span>Automatic</span></label></div><p data-how></p><p class="ds-stuck-note">Gets stuck here</p></fieldset></li>`).join("");
  refresh(); again();
}
const slide = (k) => { const r = $(`#ds-${k}-r`); r.style.setProperty("--p", `${(Math.min(r.max, Math.max(r.min, a[k])) - r.min) / (r.max - r.min) * 100}%`); };
const flip = (i, on = !a.auto[i]) => { a.auto[i] = on; refresh(); again(); };

root.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return; if (b.dataset.pick) { if (b.dataset.pick !== key) { load(b.dataset.pick); build(); soon(() => GOT[key], 60); if (T().own) $("#ds-task").focus({ preventScroll: true }); } return; }
  if ("stuck" in b.dataset) { a.stuck = +b.dataset.stuck; refresh(); again(); soon(() => `“${name(a.stuck)}” is the sore spot. Marked in red.`, 60); } else if ("run" in b.dataset) { if (state === "running") { state = "paused"; draw(); } else play(); } else if ("copy" in b.dataset) copy(); else if ("hand" in b.dataset) handOver();
});
root.addEventListener("input", (e) => {
  const f = e.target; if (f.id === "ds-draft") { f.dataset.edited = "1"; return mail(); }
  const m = /^ds-(volume|minutes)(-r)?$/.exec(f.id); if (m) { const k = m[1], box = $(`#ds-${k}`), v = Math.round(+f.value), ok = f.value !== "" && v >= 1 && v <= +box.max; $(`#ds-${k}-e`).textContent = ok ? "" : `Enter a number from 1 to ${num(+box.max)}.`; box.toggleAttribute("aria-invalid", !ok); if (!ok) return; a[k] = v; a.touched.add(k); if (m[2]) box.value = v; else $(`#ds-${k}-r`).value = v; slide(k); refresh(); soon(size); return again(); }
  if (f.type === "radio") return flip(+f.name.slice(4), f.value === "auto"); if (f.id === "ds-task") { a.task = f.value; soon(() => a.task.trim() ? `“${a.task.trim()}”. Good name. Got it!` : GOT.other, 900); } else if (f.dataset.name) a.names[+f.dataset.name] = f.value; else if (f.dataset.more) a[f.dataset.more] = f.value; else return; refresh();
});
$("[data-mail]").addEventListener("click", () => { clearTimeout(later); guide.fly(); $("[data-after]").textContent = AFTER[2]; guide.say("Off it goes! Press send in your email, and Taiwo will get back to you."); });
async function copy() { const box = $("#ds-draft"), out = $("[data-copied]"); try { await navigator.clipboard.writeText(box.value); out.textContent = "Copied. Nothing was sent."; } catch { $("[data-letter]").open = true; box.focus(); box.select(); out.textContent = "Copying is blocked here. The text is selected, so you can copy it yourself."; } }

$("[data-cards]").innerHTML = Object.entries(TASKS).map(([k, t]) => `<button type="button" data-pick="${k}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true">${t.icon}</svg><b>${t.title}</b><span>${t.say}</span></button>`).join("");
$("[data-stucks]").innerHTML = [0, 1, 2, 3].map((i) => `<button type="button" data-stuck="${i}" aria-pressed="false"></button>`).join("");
$("[data-extra]").innerHTML = MORE.map(([k, q, ph]) => `<div class="st-field"><label for="ds-${k}">${q}</label><textarea id="ds-${k}" data-more="${k}" rows="3" maxlength="260" placeholder="${ph}"></textarea></div>`).join("");
load(key); build(); root.guide = guide; root.lab = { get state() { return { key, clock, state, share: share(), now: now(), ...a }; }, flip, jump(t) { clock = t; draw(); } };

let begun = false, booted = false; const stage = $("[data-stage]");
const begin = () => { if (begun) return; begun = true; if (!calm.matches) play(); };
new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (e.intersectionRatio > .45) begin(); }, { threshold: [0, .5] }).observe(stage);
const plain = () => { scene = null; root.classList.remove("is-ready"); root.classList.add("is-plain"); };
async function boot() { if (booted) return; booted = true; try { const [{ supported }, { mountScene }] = await Promise.all([import("../labs/js/studio.js"), import("../labs/js/discovery-scene.js?v=149")]); if (!supported()) return plain(); scene = mountScene({ canvas: $("[data-canvas]"), layer: $("[data-labels]"), onPick: (i) => flip(i), small: small.matches }); scene.studio.lost = plain; draw(); refresh(); root.scene = scene; await scene.studio.start(); if (scene) root.classList.add("is-ready"); } catch (err) { console.warn("3D view unavailable:", err); plain(); } }
new IntersectionObserver(([e]) => { if (e.isIntersecting) boot(); }, { rootMargin: "500px" }).observe(stage);
/* a backup in case the browser never reports that the scene is on screen: look at its position until both have started */
const guard = setInterval(() => { if (begun && booted) return clearInterval(guard); const r = stage.getBoundingClientRect(), h = innerHeight; if (r.top < h + 500 && r.bottom > -500) boot(); if (Math.min(r.bottom, h) - Math.max(r.top, 0) > r.height * .45) { inView = true; begin(); } }, 700);
