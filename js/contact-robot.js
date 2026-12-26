/* The robot on the Contact page: he writes down what the visitor picks or types, says what is still missing, and ticks it off.
   js/contact.js still writes the real message and the two send links; this file never stores or sends anything. */
import { createGuide } from "./robot-guide.js?v=147";
const form = document.querySelector("[data-enquiry]"), area = document.querySelector(".cx"), side = document.querySelector(".cx-side"); area.classList.add("has-robot");
const guide = createGuide({ hosts: [document.querySelector("[data-bot-top]"), document.querySelector("[data-bot-side]")], hello: "Hello! Tell me what you need. I’ll write it down for Taiwo.", plain: () => area.classList.remove("has-robot") });
const NEED = { "AWS deployment": "AWS deployment. Up in the cloud we go! Noted.", "Cloud setup": "A cloud setup, done properly. Noted.", "IAM and cloud operations": "Who may open which door? Important! Noted.", "Document automation": "Too much paperwork? I know that feeling. Noted.", "Workflow automation": "My favourite! Less clicking, more thinking.", "Not sure yet": "That is fine. Just describe the problem below." };
const WHEN = { "As soon as possible": "Quick one! I’ll mark it for Taiwo.", "In the next month": "Next month. Written down.", "In 1 to 3 months": "Good, time to plan it well.", "Just exploring": "Looking around is welcome too." };
const short = (s, n = 24) => { s = s.replace(/\s+/g, " ").trim(); return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s; }, picked = (n) => [...form.querySelectorAll(`[name=${n}]:checked`)].map((i) => i.value), typed = (n) => form.elements[n].value.trim();
const read = () => ({ need: picked("need"), when: picked("when")[0], message: typed("message"), name: typed("name") }); let done = false, timer = 0;
const missing = (d) => !d.need.length && d.message.length < 12 ? "What do you need? Pick one, or write it in your own words." : d.message.length < 12 ? "Now tell me what is taking too much time." : !d.name ? "Almost there. What is your name?" : "";
function jot() {
  const d = read(), lines = [d.need.length ? short(d.need[0], 26) + (d.need.length > 1 ? ` +${d.need.length - 1}` : "") : "Need: ?", d.when || "When: ?", d.message ? `“${short(d.message, 17)}”` : "Problem: ?", d.name ? `From ${short(d.name, 20)}` : "From: ?"], have = [d.need.length, d.when, d.message.length >= 12, d.name], all = !missing(d);
  if (!all && done) { done = false; guide.clear(); } guide.note(lines); have.forEach((v, i) => { if (v) guide.tick(i); }); return [d, all];
}
function react(name, value) {
  const [d, all] = jot(), first = d.name.split(/\s+/)[0]; if (all && !done) { done = true; guide.stamp(); return guide.say(`All checked, ${short(first, 16)}! Now press a send button, and Taiwo will get back to you.`, { glad: 2 }); }
  guide.say(name === "need" ? (value ? NEED[value] : "Changed. Crossing that out.") : name === "when" ? WHEN[value] : name === "message" && d.message.length >= 12 ? `Got it. ${missing(d) || "That helps Taiwo understand."}` : name === "name" && d.name ? `Nice to meet you, ${short(first, 16)}! ${missing(d)}` : missing(d) || "Written down!");
}
form.addEventListener("input", (e) => { const f = e.target, tick = f.type === "checkbox" || f.type === "radio"; clearTimeout(timer); timer = setTimeout(() => react(f.name, tick && !f.checked ? "" : f.value), tick ? 40 : 850); });
side.addEventListener("click", (e) => { const mail = e.target.closest("[data-mail]"), wa = e.target.closest("[data-wa]"); if (!mail && !wa) return; clearTimeout(timer); jot(); const where = mail ? "your email" : "WhatsApp", gap = missing(read()); guide.fly(); guide.say(gap && !read().message && !read().need.length ? `Opening ${where}. Write what you need there, and Taiwo will get back to you.` : `Off it goes! Press send in ${where}, and Taiwo will get back to you.`); });
jot(); guide.box.guide = guide;
