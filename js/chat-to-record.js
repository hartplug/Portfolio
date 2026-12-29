/* A small demo with fixed, made-up examples. Nothing typed, nothing sent, nothing stored. */
(() => {
  const box = document.querySelector("[data-cr]"); if (!box) return;
  const $ = (n) => box.querySelector(`[data-${n}]`), chat = $("chat"), check = $("check"), rows = $("rows"), todo = $("todo"), say = $("say"), next = $("next");
  const DAY = [
    { who: "Musa", text: "Good evening. I delivered 6 parcels in Wuse and spent 4,500 on fuel. One customer was not home.", say: "Musa has just sent a message.", items: [["Parcels", "6 parcels, Wuse", { parcels: 6 }], ["Fuel", "₦4,500", { fuel: 4500 }], ["To follow up", "Customer in Wuse was not home", { todo: 1 }]] },
    { who: "Ada", text: "Garki is done, 9 parcels. The bike needs new brake pads before Friday.", say: "Saved. Now Ada sends her report.", items: [["Parcels", "9 parcels, Garki", { parcels: 9 }], ["To follow up", "New brake pads for Ada’s bike, before Friday", { todo: 1 }]] },
    { who: "Ada", ask: "Hi Ada. How much did you spend on fuel today?", text: "Sorry, I forgot. 3,200.", say: "Ada’s fuel was missing, so a reminder asked for it.", items: [["Fuel", "₦3,200", { fuel: 3200 }]] },
  ];
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  let at, checking, book, notes, out;
  const bubble = (who, text, asking, i) => { const p = el("p", `cr-msg is-in-now${asking ? " is-asking" : ""}`), b = el("b", "", who); p.style.setProperty("--i", i * 5); p.append(b, text); chat.append(p); };
  const arrive = () => { const m = DAY[at]; if (m.ask) bubble("Reminder", m.ask, true, 0); bubble(m.who, m.text, false, m.ask ? 1 : 0); };
  const cell = (v, money, now) => { const t = el("td", now ? "is-new" : "", v === undefined ? "–" : money ? `₦${v.toLocaleString("en-NG")}` : String(v)); return t; };
  const record = (who, fresh = {}) => {
    rows.replaceChildren(...["Musa", "Ada"].map((n) => { const r = el("tr"), h = el("th", "", n); h.scope = "row"; r.append(h, cell(book[n].parcels, false, n === who && fresh.parcels), cell(book[n].fuel, true, n === who && fresh.fuel)); return r; }));
    if (at >= DAY.length) { const r = el("tr", "is-total"), h = el("th", "", "Total"), sum = (k) => ["Musa", "Ada"].reduce((n, w) => n + (book[w][k] || 0), 0); h.scope = "row"; r.append(h, cell(sum("parcels")), cell(sum("fuel"), true)); rows.append(r); }
    todo.replaceChildren(...(notes.length ? notes.map((t) => el("li", "", t)) : [el("li", "cr-wait", "Nothing yet.")]));
  };
  const wait = (t) => check.replaceChildren(el("p", "cr-wait", t));
  const read = () => { checking = true; out = new Set(); const ul = el("ul"); DAY[at].items.forEach(([k, v], i) => { const li = el("li", "cr-item is-in-now"), d = el("div"), b = el("button", "", "Leave out"); li.style.setProperty("--i", i); b.type = "button"; b.setAttribute("aria-label", `Leave out: ${v}`); b.setAttribute("aria-pressed", "false"); d.append(el("span", "", k), v); b.onclick = () => { const off = !out.has(i); off ? out.add(i) : out.delete(i); li.classList.toggle("is-out", off); b.textContent = off ? "Put back" : "Leave out"; b.setAttribute("aria-pressed", String(off)); }; li.append(d, b); ul.append(li); }); check.replaceChildren(ul); say.textContent = `${DAY[at].items.length === 1 ? "One detail" : `${DAY[at].items.length} details`} found. Check, then save.`; next.textContent = "Save to the record"; };
  const save = () => {
    const m = DAY[at], fresh = {}; m.items.forEach(([, v, put], i) => { if (out.has(i)) return; if (put.todo) notes.push(v); else { Object.assign(book[m.who], put); Object.assign(fresh, put); } });
    checking = false; at++; record(m.who, fresh); if (at < DAY.length) { wait("Saved. Waiting for the next message."); arrive(); say.textContent = DAY[at].say; next.textContent = "Read the message"; } else { wait("All checked."); say.textContent = "The day is closed. Nobody filled in a form."; next.textContent = "Start again"; }
  };
  const start = () => { at = 0; checking = false; book = { Musa: {}, Ada: {} }; notes = []; chat.replaceChildren(); arrive(); wait("Nothing to check yet."); record(); say.textContent = DAY[0].say; next.textContent = "Read the message"; };
  next.onclick = () => { if (at >= DAY.length) start(); else if (checking) save(); else read(); const p = innerWidth <= 900 && (checking ? check : at && at < DAY.length ? chat.lastElementChild : rows); if (p) p.closest(".cr-panel").scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  start(); next.hidden = false;
})();
