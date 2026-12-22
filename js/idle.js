/* When nobody touches the page for a while it goes back to the office (intro/#idle) and rests there until someone enters.
   Any movement cancels it. It never leaves while text is typed in a form, while the tab is hidden, or inside the office's own monitor. */
(() => {
  if (top !== self) return;
  const QUIET = 110, NOTICE = 10; // seconds without a touch, then seconds of warning
  const office = new URL("../intro/#idle", document.currentScript.src).href;
  let last = Date.now(), warned = 0, note = null, veil = null;
  const wake = () => { if (veil) return; last = Date.now(); warned = 0; note?.remove(); note = null; };
  const typed = () => [...document.querySelectorAll("textarea, input:not([type=radio], [type=checkbox], [type=range], [type=hidden], [type=button], [type=submit])")].some((f) => f.value !== f.defaultValue);
  const warn = () => {
    warned = Date.now(); note = document.createElement("p"); note.setAttribute("role", "status"); note.textContent = "Still there? Going back to the office. Move to stay.";
    note.style.cssText = "position:fixed;z-index:9998;left:50%;bottom:max(24px,env(safe-area-inset-bottom));translate:-50% 0;width:max-content;max-width:calc(100vw - 32px);margin:0;padding:13px 20px;border:1px solid rgb(236 230 217/.28);border-radius:14px;background:rgb(12 12 16/.95);color:#ece6d9;font:14px/1.45 'Space Grotesk',system-ui,sans-serif;text-align:center;pointer-events:none";
    document.body.append(note);
  };
  const leave = () => {
    veil = document.createElement("div"); veil.style.cssText = "position:fixed;z-index:9999;inset:0;background:#08080c;opacity:0;transition:opacity .7s ease";
    document.body.append(veil); veil.offsetWidth; veil.style.opacity = 1; setTimeout(() => location.assign(office), 750);
  };
  for (const type of ["pointermove", "pointerdown", "wheel", "touchstart", "touchmove", "keydown", "scroll", "input"]) addEventListener(type, wake, { passive: true, capture: true });
  document.addEventListener("visibilitychange", wake);
  addEventListener("pageshow", (e) => { if (e.persisted) { veil?.remove(); veil = null; wake(); } });
  setInterval(() => {
    if (veil || document.hidden) return;
    if (warned) { if (Date.now() - warned >= NOTICE * 1000) leave(); } else if (Date.now() - last >= QUIET * 1000) typed() ? wake() : warn();
  }, 1000);
})();
