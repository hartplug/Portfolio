/* Contact: turns the visitor's choices into a ready-written message, opened in their own email or WhatsApp.
   Nothing is stored or sent by this page. */
(() => {
  const form = document.querySelector("[data-enquiry]");
  if (!form) return;
  const side = document.querySelector(".cx-side"), card = side.querySelector(".cx-card"), mail = side.querySelector("[data-mail]"), wa = side.querySelector("[data-wa]"), copy = side.querySelector("[data-copy]"), status = side.querySelector("[role=status]");
  const address = decodeURIComponent(mail.href.replace(/^mailto:/, "").split("?")[0]), chat = wa.href; // both addresses live in contact.html
  const picked = (name) => [...form.querySelectorAll(`[name=${name}]:checked`)].map((i) => i.value), typed = (name) => form.elements[name].value.trim();
  const read = () => ({ need: picked("need").join(", "), when: picked("when")[0] || "", message: typed("message"), from: [typed("name"), typed("business")].filter(Boolean).join(", ") });
  const EMPTY = { need: "Pick one or more", when: "Not chosen yet", message: "Your message appears here as you type.", from: "Your name" };
  const compose = (d) => ["Hi Philip,", d.message, [d.need && `What I need: ${d.need}`, d.when && `Timing: ${d.when}`].filter(Boolean).join("\n"), d.from].filter(Boolean).join("\n\n");
  const ready = (d) => Boolean(d.need || d.message);

  const update = () => {
    const d = read(), text = ready(d) ? compose(d) : "";
    for (const key in EMPTY) { const el = card.querySelector(`[data-out=${key}]`); el.textContent = d[key] || EMPTY[key]; el.classList.toggle("is-empty", !d[key]); }
    mail.href = `mailto:${address}?subject=${encodeURIComponent(d.need ? `Project enquiry: ${d.need}` : "Portfolio project enquiry")}${text ? `&body=${encodeURIComponent(text.replace(/\n/g, "\r\n"))}` : ""}`;
    wa.href = `${chat}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
    status.textContent = "";
  };
  form.addEventListener("input", update);
  form.addEventListener("submit", (event) => event.preventDefault());

  mail.addEventListener("click", () => { status.textContent = `Opening your email app. If nothing opens, copy the message and send it to ${address}.`; });
  copy.addEventListener("click", async () => {
    const d = read();
    if (!ready(d)) { status.textContent = "Pick what you need or write a short message first."; form.elements.message.focus(); return; }
    const text = compose(d);
    try { await navigator.clipboard.writeText(text); } catch {
      const area = document.createElement("textarea"); area.value = text; area.style.cssText = "position:fixed;opacity:0"; document.body.append(area); area.select(); const ok = document.execCommand("copy"); area.remove(); copy.focus();
      if (!ok) { status.textContent = `This browser blocked copying. You can write to ${address}.`; return; }
    }
    status.textContent = `Copied. Paste it into WhatsApp or an email to ${address}.`;
  });

  if (matchMedia("(hover: hover) and (pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    side.addEventListener("pointermove", (event) => {
      const b = card.getBoundingClientRect(), x = (event.clientX - b.left) / b.width, y = Math.min(1, (event.clientY - b.top) / b.height);
      card.style.cssText = `--rx:${((.5 - y) * 5).toFixed(2)}deg;--ry:${((x - .5) * 7).toFixed(2)}deg;--mx:${(x * 100).toFixed(1)}%;--my:${(y * 100).toFixed(1)}%`;
    }, { passive: true });
    side.addEventListener("pointerleave", () => { card.style.cssText = ""; });
  }
  update();
})();
