/* "Play the orb demo": steps through the AI Status Orb's four states by pressing its own buttons. The orb itself is not touched. */
const play = document.querySelector("[data-orb-demo]"), states = [...document.querySelectorAll(".orb-state")], label = play.querySelector("span");
let timer = 0, own = false;
const stop = () => { clearTimeout(timer); timer = 0; play.setAttribute("aria-pressed", "false"); label.textContent = "Play the orb demo"; };
const step = (i) => { if (i >= states.length) { stop(); return; } own = true; states[i].click(); own = false; timer = setTimeout(step, 2600, i + 1); };
play.addEventListener("click", () => { if (timer) { stop(); return; } play.setAttribute("aria-pressed", "true"); label.textContent = "Stop the demo"; step(0); });
states.forEach((b) => b.addEventListener("click", () => { if (!own && timer) stop(); })); // choosing a state by hand ends the demo
